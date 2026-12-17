"""Regression tests use only ephemeral SQLite data; no actual credentials."""
import os
import secrets
from datetime import timedelta
import pytest

os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["CORS_ORIGINS"] = "https://soc.example.test"
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from app.main import app
from app.models import User, AuthSession
from app.database import AsyncSessionLocal
from app.routers.auth import hash_password, now, token_hash

@pytest.fixture()
def context():
    app.buckets.clear()
    passwords = {role: secrets.token_urlsafe(24) for role in ["admin", "analyst", "viewer", "disabled"]}
    async def seed():
        async with AsyncSessionLocal() as db:
            for role, password in passwords.items():
                db.add(User(username=role, email=f"{role}@example.com",
                            role=role if role != "disabled" else "viewer",
                            password_hash=await hash_password(password), is_active=role != "disabled"))
            await db.commit()
    with TestClient(app) as client:
        client.portal.call(seed)
        yield client, passwords

def login(context, role="admin"):
    client, passwords = context
    response = client.post("/api/auth/login", json={"username":role, "password":passwords[role]})
    assert response.status_code == 200, response.text
    assert "refresh_token" not in response.json()
    assert response.json()["expires_in"] == 1800
    return {"Authorization":f"Bearer {response.json()['access_token']}"}

@pytest.mark.parametrize("path", ["/api/logs/", "/api/alerts/", "/api/incidents/", "/api/dashboard/summary", "/api/threat-detection/rules", "/api/auth/me"])
def test_all_data_requires_auth(context, path):
    assert context[0].get(path).status_code == 401

def test_roles_and_admin_registration(context):
    client, _ = context
    viewer, analyst, admin = [login(context, role) for role in ("viewer", "analyst", "admin")]
    user = {"username":"new-user", "email":"new-user@example.com", "password":secrets.token_urlsafe(24), "role":"admin"}
    assert client.post("/api/auth/register", json=user).status_code == 401
    assert client.post("/api/auth/register", json=user, headers=viewer).status_code == 403
    assert client.post("/api/auth/register", json=user, headers=analyst).status_code == 403
    assert client.get("/api/dashboard/summary", headers=viewer).status_code == 200
    assert client.get("/api/dashboard/top-ips", headers=viewer).status_code == 403
    for path in ["/api/logs/", "/api/alerts/", "/api/incidents/", "/api/threat-detection/rules"]:
        assert client.get(path, headers=viewer).status_code == 403
        assert client.get(path, headers=analyst).status_code == 200
    created = client.post("/api/auth/register", json=user, headers=admin)
    assert created.status_code == 201
    assert "password" not in created.json() and "password_hash" not in created.json()
    assert client.post("/api/auth/register", json={**user,"username":"other","role":"root"}, headers=admin).status_code == 422

def test_session_digest_revocation_and_expiry(context):
    client, _ = context
    header = login(context)
    raw = header["Authorization"].split()[1]
    async def check():
        async with AsyncSessionLocal() as db:
            session = (await db.execute(select(AuthSession))).scalar_one()
            assert session.token_hash == token_hash(raw)
            assert session.token_hash != raw
            user = (await db.execute(select(User).where(User.username=="admin"))).scalar_one()
            assert user.password_hash.startswith("$argon2id$")
    client.portal.call(check)
    assert client.get("/api/auth/me", headers=header).status_code == 200
    assert client.post("/api/auth/logout", headers=header).status_code == 200
    assert client.get("/api/auth/me", headers=header).status_code == 401
    header = login(context)
    async def expire():
        async with AsyncSessionLocal() as db:
            await db.execute(update(AuthSession).values(expires_at=now()-timedelta(seconds=1)))
            await db.commit()
    client.portal.call(expire)
    assert client.get("/api/auth/me", headers=header).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization":"Bearer old.jwt.token"}).status_code == 401

def test_disabled_and_live_role_changes(context):
    client, passwords = context
    assert client.post("/api/auth/login", json={"username":"disabled","password":passwords["disabled"]}).status_code == 401
    header = login(context)
    async def change(role=None, active=True):
        async with AsyncSessionLocal() as db:
            await db.execute(update(User).where(User.username=="admin").values(role=role or "admin",is_active=active))
            await db.commit()
    client.portal.call(change,"viewer")
    assert client.get("/api/logs/", headers=header).status_code == 403
    client.portal.call(change,"viewer",False)
    assert client.get("/api/auth/me", headers=header).status_code == 401

def test_legacy_hash_is_invalid(context):
    client, passwords = context
    async def legacy():
        async with AsyncSessionLocal() as db:
            await db.execute(update(User).where(User.username=="admin").values(password_hash="legacy-invalid"))
            await db.commit()
    client.portal.call(legacy)
    assert client.post("/api/auth/login",json={"username":"admin","password":passwords["admin"]}).status_code == 401

def test_validation_rule_permissions_and_log_evidence(context):
    client, _ = context
    analyst, admin = login(context,"analyst"), login(context)
    rule = {"name":"Test rule","condition_field":"action","operator":"contains","value":"denied","severity":"high"}
    assert client.post("/api/threat-detection/rules",json=rule,headers=analyst).status_code == 403
    assert client.post("/api/threat-detection/rules",json={**rule,"operator":"regex"},headers=admin).status_code == 422
    created = client.post("/api/threat-detection/rules",json=rule,headers=admin)
    assert created.status_code == 201
    rule_id = created.json()["id"]
    assert client.patch(f"/api/threat-detection/rules/{rule_id}",json={"enabled":False},headers=analyst).status_code == 403
    assert client.delete(f"/api/threat-detection/rules/{rule_id}",headers=analyst).status_code == 403
    log = {"raw_log":"<img src=x onerror=alert(1)>","source_ip":"192.0.2.1","action":"denied"}
    response = client.post("/api/logs/",json=log,headers=analyst)
    assert response.status_code == 201, response.text
    assert response.json()["raw_log"] == log["raw_log"]  # preserved as evidence; React renders text
    assert client.post("/api/logs/",json={**log,"source_port":70000},headers=analyst).status_code == 422
    assert client.post("/api/logs/",json={**log,"source_ip":"bad-ip"},headers=analyst).status_code == 422
    assert client.post("/api/logs/",json={**log,"unknown":"extra"},headers=analyst).status_code == 422
    assert client.get("/api/alerts/",headers=analyst).json()["total"] >= 1
    assert client.post("/api/incidents/",json={"title":"  "},headers=analyst).status_code == 422
    incident = client.post("/api/incidents/",json={"title":"Investigate"},headers=analyst)
    assert incident.status_code == 201, incident.text
    assert client.patch(f"/api/incidents/{incident.json()['id']}/status",json={"status":"fake"},headers=analyst).status_code == 422
    assert client.get("/api/incidents/",headers=analyst).json()["total"] == 1
    assert client.delete(f"/api/threat-detection/rules/{rule_id}",headers=admin).status_code == 204

def test_cors_headers_limits_and_exposed_files(context):
    client,_ = context
    allowed = client.options("/api/auth/login",headers={"Origin":"https://soc.example.test","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"})
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "https://soc.example.test"
    assert "access-control-allow-credentials" not in allowed.headers
    blocked = client.options("/api/auth/login",headers={"Origin":"https://untrusted.test","Access-Control-Request-Method":"POST"})
    assert blocked.status_code == 400
    assert "access-control-allow-origin" not in blocked.headers
    response = client.get("/api/health")
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    for path in ["/.env","/.git/config","/docs","/openapi.json","/redoc"]:
        assert client.get(path).status_code == 404
    assert client.post("/api/auth/login",content=b"x"*150000,headers={"Content-Type":"application/json"}).status_code == 413
    secret = secrets.token_urlsafe(20)
    response = client.post("/api/auth/login",json={"password":secret})
    assert response.status_code == 422
    assert secret not in response.text

def test_login_rate_limit(context):
    client, _ = context
    for _ in range(10):
        assert client.post("/api/auth/login",json={"username":"unknown","password":secrets.token_urlsafe(16)}).status_code == 401
    response = client.post("/api/auth/login",json={"username":"unknown","password":secrets.token_urlsafe(16)},headers={"X-Forwarded-For":"203.0.113.9"})
    assert response.status_code == 429
    assert response.headers["retry-after"] == "60"
