from contextlib import asynccontextmanager
from datetime import datetime, timezone
import logging
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from .config import settings
from .database import engine
from .models import Base, AuthSession, User
from sqlalchemy import select
from .routers import auth, logs, alerts, incidents, dashboard, threat_detection
from .security import SecurityMiddleware

@asynccontextmanager
async def lifespan(_):
    # Adds the new session table without altering or deleting existing records.
    async with engine.begin() as conn:
        if settings.environment == "production":
            # A production runtime account needs only data privileges.
            await conn.execute(select(AuthSession.token_hash).limit(1))
            await conn.execute(select(User.id).limit(1))
        else:
            await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()

api = FastAPI(title="Mini SIEM & SOC API", version="2.0.0", debug=False,
              docs_url=None, redoc_url=None, openapi_url=None,
              lifespan=lifespan, redirect_slashes=False)

@api.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError):
    # Pydantic errors may contain passwords or raw logs; never echo input.
    return JSONResponse({"detail": "Invalid request data"}, status_code=422)

@api.exception_handler(Exception)
async def internal_error(request: Request, exc: Exception):
    logging.getLogger("security.api").error("request_failed type=%s", type(exc).__name__)
    return JSONResponse({"detail": "Internal server error"}, status_code=500)

for router, prefix in [(auth,"auth"), (logs,"logs"), (alerts,"alerts"), (incidents,"incidents"),
                       (dashboard,"dashboard"), (threat_detection,"threat-detection")]:
    api.include_router(router.router, prefix=f"/api/{prefix}")

@api.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

app = SecurityMiddleware(CORSMiddleware(
    api, allow_origins=settings.allowed_origins, allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"],
    max_age=600,
))
