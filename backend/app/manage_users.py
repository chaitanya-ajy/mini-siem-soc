"""Offline administrator CLI. Passwords are read from a hidden terminal prompt."""
import argparse
import asyncio
import getpass
import sys
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from pydantic import ValidationError
from .database import engine, AsyncSessionLocal
from .models import Base, User, AuthSession
from .routers.auth import hash_password
from .schemas import UserCreate

def prompt_password():
    if not sys.stdin.isatty():
        raise SystemExit("Use an interactive TTY to enter passwords.")
    password = getpass.getpass("New password (12–128 characters): ")
    if password != getpass.getpass("Confirm password: ") or not 12 <= len(password) <= 128:
        raise SystemExit("Passwords must match and meet the length requirement.")
    return password

async def run(args):
    if args.command == "init-db":
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        print("Database schema initialized.")
        return
    async with AsyncSessionLocal() as db:
        if args.command == "list":
            for user in (await db.execute(select(User).order_by(User.id))).scalars():
                print(f"{user.id} {user.username!r} role={user.role!r} active={bool(user.is_active)}")
            return
        if args.command == "create":
            try:
                payload = UserCreate(username=args.username, email=args.email, role=args.role, password=prompt_password())
            except ValidationError:
                raise SystemExit("Invalid account fields.") from None
            db.add(User(username=payload.username, email=str(payload.email), role=payload.role,
                        password_hash=await hash_password(payload.password), is_active=True))
            try:
                await db.commit()
            except IntegrityError:
                await db.rollback()
                raise SystemExit("Account already exists; use reset-password instead.") from None
            print("Account created.")
            return
        user = (await db.execute(select(User).where(User.username == args.username).with_for_update())).scalar_one_or_none()
        if not user:
            raise SystemExit("Account not found.")
        if args.command == "reset-password":
            user.password_hash = await hash_password(prompt_password())
        elif args.command == "disable":
            user.is_active = False
        elif args.command == "enable":
            if not user.password_hash.startswith("$argon2id$"):
                raise SystemExit("Reset the legacy password first.")
            user.is_active = True
        elif args.command == "set-role":
            user.role = args.role
        await db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
        await db.commit()
        print("Account updated; all previous sessions revoked.")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    create = sub.add_parser("create")
    create.add_argument("username"); create.add_argument("email")
    create.add_argument("--role", choices=["admin", "analyst", "viewer"], default="viewer")
    for command in ("reset-password", "disable", "enable", "set-role"):
        p = sub.add_parser(command); p.add_argument("username")
        if command == "set-role":
            p.add_argument("role", choices=["admin", "analyst", "viewer"])
    sub.add_parser("list")
    sub.add_parser("init-db")
    asyncio.run(run(parser.parse_args()))

if __name__ == "__main__":
    main()
