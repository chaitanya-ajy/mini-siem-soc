import ssl
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy.engine import make_url
from .config import settings

url = make_url(settings.database_url.get_secret_value())
if url.drivername.startswith("mysql"):
    url = url.set(drivername="mysql+aiomysql")
elif url.drivername == "sqlite":
    url = url.set(drivername="sqlite+aiosqlite")
args = {}
if settings.db_ssl_ca and url.drivername.startswith("mysql"):
    args["ssl"] = ssl.create_default_context(cafile=str(settings.db_ssl_ca))
engine = create_async_engine(url, echo=False, hide_parameters=True, pool_pre_ping=True, connect_args=args)
if url.drivername.startswith("sqlite"):
    @event.listens_for(engine.sync_engine, "connect")
    def enable_foreign_keys(connection, _):
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
Base = declarative_base()

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
