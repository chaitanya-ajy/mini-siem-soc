"""Create local Docker configuration without printing or overwriting secrets."""
import os
import secrets
from pathlib import Path

root = Path(__file__).resolve().parents[1]
path = root / ".env"
password = secrets.token_hex(32)
root_password = secrets.token_hex(32)
content = (
    "ENVIRONMENT=development\n"
    "MYSQL_DATABASE=siem_soc\n"
    "MYSQL_USER=siem_app\n"
    f"MYSQL_PASSWORD={password}\n"
    f"MYSQL_ROOT_PASSWORD={root_password}\n"
    f"DATABASE_URL=mysql+aiomysql://siem_app:{password}@db:3306/siem_soc\n"
    "CORS_ORIGINS=\n"
    "DB_PRIVATE_NETWORK=true\n"
)
try:
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
        file.write(content)
except FileExistsError:
    raise SystemExit(".env already exists. No changes made.")
print("Created .env with generated credentials (mode 0600).")
