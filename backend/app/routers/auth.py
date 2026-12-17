import asyncio
import hashlib
import logging
import re
import secrets
from datetime import datetime, timedelta, timezone
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from .. import database
from ..config import settings
from ..models import AuthSession, User
from ..schemas import UserCreate, UserLogin, UserResponse, Token

router = APIRouter()
bearer = HTTPBearer(auto_error=False)
hasher = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=2)
dummy_hash = hasher.hash(secrets.token_urlsafe(32))
hash_slots = asyncio.Semaphore(4)
audit = logging.getLogger("security.auth")
roles = {"admin", "analyst", "viewer"}

def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)

def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("ascii")).hexdigest()

async def hash_password(password: str) -> str:
    async with hash_slots:
        return await asyncio.to_thread(hasher.hash, password)

def _verify(password, stored):
    try:
        return hasher.verify(stored, password)
    except (VerificationError, InvalidHashError):
        return False

async def verify_password(password, stored):
    async with hash_slots:
        return await asyncio.to_thread(_verify, password, stored)

def unauthorized():
    return HTTPException(401, "Invalid or expired credentials", headers={"WWW-Authenticate": "Bearer"})

async def session_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
                       db: AsyncSession = Depends(database.get_db)):
    if not credentials or not re.fullmatch(r"[A-Za-z0-9_-]{43}", credentials.credentials):
        raise unauthorized()
    digest = token_hash(credentials.credentials)
    result = await db.execute(
        select(User, AuthSession).join(AuthSession, User.id == AuthSession.user_id)
        .where(AuthSession.token_hash == digest, AuthSession.expires_at > now(), User.is_active.is_(True))
    )
    row = result.first()
    if row is None or row[0].role not in roles:
        raise unauthorized()
    return row

async def get_current_user(row=Depends(session_user)):
    return row[0]

def require_roles(*allowed):
    async def guard(user: User = Depends(get_current_user)):
        if user.role not in allowed:
            raise HTTPException(403, "Insufficient permissions")
        return user
    return guard

admin_only = require_roles("admin")
soc_staff = require_roles("admin", "analyst")
all_users = require_roles("admin", "analyst", "viewer")

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(user: UserCreate, admin: User = Depends(admin_only), db: AsyncSession = Depends(database.get_db)):
    record = User(username=user.username, email=str(user.email), role=user.role,
                  password_hash=await hash_password(user.password), is_active=True)
    db.add(record)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Account already exists") from None
    await db.refresh(record)
    audit.info("account_created actor=%s user_id=%s role=%s", admin.id, record.id, record.role)
    return record

@router.post("/login", response_model=Token)
async def login(payload: UserLogin, db: AsyncSession = Depends(database.get_db)):
    user = (await db.execute(select(User).where(User.username == payload.username))).scalar_one_or_none()
    # Legacy/default password hashes are intentionally rejected; reset offline before enabling access.
    valid_hash = user is not None and user.password_hash.startswith("$argon2id$")
    valid = await verify_password(payload.password, user.password_hash if valid_hash else dummy_hash)
    if not (valid_hash and valid and user.is_active and user.role in roles):
        audit.warning("login_failed")
        raise unauthorized()
    # Recheck the row under a lock after the costly password verification.
    verified_hash = user.password_hash
    locked = (await db.execute(select(User).where(User.id == user.id).with_for_update()
                               .execution_options(populate_existing=True))).scalar_one_or_none()
    if not locked or not locked.is_active or locked.role not in roles or locked.password_hash != verified_hash:
        raise unauthorized()
    token = secrets.token_urlsafe(32)
    await db.execute(delete(AuthSession).where(AuthSession.expires_at <= now()))
    db.add(AuthSession(token_hash=token_hash(token), user_id=locked.id,
                       expires_at=now() + timedelta(minutes=settings.session_minutes)))
    await db.commit()
    audit.info("login_success user_id=%s", locked.id)
    return Token(access_token=token, expires_in=settings.session_minutes * 60)

@router.get("/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)):
    return user

@router.post("/logout")
async def logout(row=Depends(session_user), db: AsyncSession = Depends(database.get_db)):
    await db.execute(delete(AuthSession).where(AuthSession.token_hash == row[1].token_hash))
    await db.commit()
    audit.info("logout user_id=%s", row[0].id)
    return {"message": "Signed out"}
