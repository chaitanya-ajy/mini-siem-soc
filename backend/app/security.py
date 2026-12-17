"""Bounded request handling and defense-in-depth headers (single-process limits)."""
from collections import OrderedDict
import hashlib
import json
import re
from time import monotonic
from starlette.responses import JSONResponse
from starlette.datastructures import Headers, MutableHeaders
from .config import settings

MAX_BODY = 128 * 1024
MAX_BUCKETS = 10000

class SecurityMiddleware:
    def __init__(self, app):
        self.app = app
        self.buckets = OrderedDict()

    def allowed(self, key, limit, now):
        bucket = self.buckets.get(key)
        if bucket is None or now >= bucket[0] + 60:
            if bucket is None and len(self.buckets) >= MAX_BUCKETS:
                # Fail closed instead of resetting a live bucket to bypass limits.
                # Eviction is limited to fully expired entries.
                while self.buckets:
                    oldest, value = next(iter(self.buckets.items()))
                    if now < value[0] + 60:
                        return False
                    self.buckets.pop(oldest)
            self.buckets[key] = [now, 1]
            self.buckets.move_to_end(key)
            return True
        if bucket[1] >= limit:
            return False
        bucket[1] += 1
        return True

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        async def secured_send(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["Cache-Control"] = "no-store"
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
                headers["Referrer-Policy"] = "no-referrer"
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
                if settings.environment == "production":
                    headers["Strict-Transport-Security"] = "max-age=31536000"
            await send(message)

        async def reject(code, detail, headers=None):
            await JSONResponse({"detail": detail}, status_code=code, headers=headers)(scope, receive, secured_send)

        headers = Headers(scope=scope)
        path = scope["path"].rstrip("/")
        method = scope["method"]
        client = scope.get("client")
        ip = client[0] if client else "unknown"
        time = monotonic()
        login = path == "/api/auth/login" and method == "POST"
        if not self.allowed(("global",), 3000, time) or not self.allowed(("ip", ip), settings.rate_limit_per_minute, time):
            return await reject(429, "Too many requests", {"Retry-After": "60"})
        if login and (not self.allowed(("login_global",), 100, time) or not self.allowed(("login", ip), settings.login_limit_per_minute, time)):
            return await reject(429, "Too many login attempts", {"Retry-After": "60"})
        try:
            length = int(headers.get("content-length", "0"))
            if length < 0:
                raise ValueError()
        except ValueError:
            return await reject(400, "Invalid content length")
        if length > MAX_BODY:
            return await reject(413, "Request too large")
        if len(scope.get("query_string", b"")) > 4096:
            return await reject(414, "Query too large")
        if method in {"POST", "PUT", "PATCH", "DELETE"}:
            # Count the actual ASGI body, including chunked requests.
            body = bytearray()
            while True:
                msg = await receive()
                if msg["type"] == "http.disconnect":
                    return
                body.extend(msg.get("body", b""))
                if len(body) > MAX_BODY:
                    return await reject(413, "Request too large")
                if not msg.get("more_body", False):
                    break
            if body and headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
                return await reject(415, "Expected application/json")
            if login:
                try:
                    payload = json.loads(body)
                    username = payload.get("username") if isinstance(payload, dict) else None
                except (ValueError, UnicodeError, RecursionError):
                    username = None
                if isinstance(username, str) and re.fullmatch(r"[a-zA-Z0-9_.-]{1,50}", username):
                    key = hashlib.sha256(username.casefold().encode("ascii")).hexdigest()
                    if not self.allowed(("account", key), 10, time):
                        return await reject(429, "Too many login attempts", {"Retry-After": "60"})
            delivered = False
            async def replay():
                nonlocal delivered
                if delivered:
                    return await receive()
                delivered = True
                return {"type":"http.request", "body":bytes(body), "more_body":False}
            return await self.app(scope, replay, secured_send)
        return await self.app(scope, receive, secured_send)
