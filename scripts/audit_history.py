"""Lightweight redacted historical secret check; not a replacement for a dedicated scanner."""
import re
import subprocess
from pathlib import PurePosixPath

def git(*args):
    return subprocess.check_output(["git", *args])

patterns = {
    "private-key": re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
    "provider-token": re.compile(rb"(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16}|sk-(?:proj-)?[A-Za-z0-9_-]{24,}|xox[baprs]-[A-Za-z0-9-]{20,})"),
    "credential-in-db-url": re.compile(rb"(?i)(?:mysql(?:\+\w+)?|postgres(?:ql)?(?:\+\w+)?)://[^\s/:]+:[^\s@]+@"),
    "literal-secret-setting": re.compile(rb"""(?im)^\s*(?:[\w]*?(?:password|passwd|jwt_secret|secret_key|api_key|access_token|root_password))[\w]*\s*[:=]\s*["']?[^\s$"'{}<>]+"""),
    "default-login-reference": re.compile(rb"(?i)(?:default (?:admin|password|credentials)|password_hash\s*,\s*role)"),
}
commits = git("rev-list","--all").decode().splitlines()
found = {}
for commit in commits:
    for path in git("ls-tree","-r","--name-only",commit).decode().splitlines():
        name = PurePosixPath(path).name
        if name.endswith((".lock", ".png", ".jpg", ".woff", ".gif")) or name == "package-lock.json":
            continue
        data = git("show",f"{commit}:{path}")
        if b"\x00" in data:
            continue
        types = {label for label,pat in patterns.items() if pat.search(data)}
        if (name == ".env" or name.startswith(".env.") and name != ".env.example" or name.endswith((".key",".pem",".pfx",".p12"))):
            types.add("sensitive-filename")
        for typ in types:
            found.setdefault((path,typ),set()).add(commit[:7])
print(f"Scanned {len(commits)} reachable commits; candidate locations only (not secret values).")
for (path,typ), refs in sorted(found.items()):
    print(f"{typ}: {path} ({', '.join(sorted(refs))})")
