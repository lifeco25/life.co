"""The page. Runs on this computer only and has no dependencies."""

import json
import os
import re
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from . import engine, files, staff
from .meeting import Company

PAGE = Path(__file__).parent / "page"
KINDS = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
}
POLICY = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'"


def serve(home, port=4224):
    company = Company(home)
    # Another website open in the same browser could try to send orders here. It cannot read this
    # token, and a changed Host header is refused, so only our own page is obeyed.
    token = secrets.token_urlsafe(24)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def reply(self, body, code=200, kind="application/json"):
            if not isinstance(body, bytes):
                body = json.dumps(body).encode()
            self.send_response(code)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Security-Policy", POLICY)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            self.wfile.write(body)

        def allowed(self, posting):
            host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
            if host not in ("127.0.0.1", "localhost"):
                return False
            needs = posting or self.path.startswith("/api/")
            return not needs or secrets.compare_digest(self.headers.get("X-Lifeco") or "", token)

        def do_GET(self):
            if not self.allowed(False):
                return self.reply({"error": "Open the address shown in the terminal."}, 403)
            path = urlsplit(self.path).path
            if path == "/api/state":
                return self.reply(state(company))
            if path.startswith("/api/case/"):
                try:
                    return self.reply(company.case(unquote(path[10:])))
                except KeyError:
                    return self.reply({"error": "There is no such meeting."}, 404)
            if path == "/api/example":
                return self.reply((PAGE.parent / "example.json").read_bytes())
            name = "index.html" if path == "/" else path.lstrip("/")
            target = PAGE / name
            if not re.fullmatch(r"[a-z0-9-]+\.[a-z0-9]+", name) or not target.is_file():
                return self.reply({"error": "Not found."}, 404)
            body = target.read_bytes()
            if name == "index.html":
                body = body.replace(b"{{token}}", token.encode())
            self.reply(body, kind=KINDS[target.suffix])

        def do_POST(self):
            if not self.allowed(True):
                return self.reply({"error": "Reload the page and try again."}, 403)
            size = int(self.headers.get("Content-Length") or 0)
            if size > files.LIMIT:
                self.close_connection = True
                return self.reply({"error": "That is larger than 10 MB."}, 413)
            data = self.rfile.read(size)
            try:
                if self.path == "/api/drop":
                    name = files.safe_name(unquote(self.headers.get("X-Name") or ""))
                    return self.reply(drop(company, name, data))
                act = ACTIONS[self.path.removeprefix("/api/")]
                self.reply(act(company, json.loads(data or b"{}")) or {"ok": True})
            except (staff.BadFile, engine.EngineError) as problem:
                self.reply({"error": str(problem)}, 400)
            except (KeyError, ValueError, TypeError, AttributeError):
                self.reply({"error": "I did not understand that."}, 400)

    class Server(ThreadingHTTPServer):
        allow_reuse_address = os.name != "nt"  # on Windows this would share a port, not reuse it

    for number in range(port, port + 20):
        try:
            return Server(("127.0.0.1", number), Handler)
        except OSError:
            continue
    raise SystemExit("life.co could not find a free port between 4224 and 4243.")


def state(company):
    people, cases = company.staff(), company.all()
    short = ("id", "title", "question", "state", "verdict", "created")
    dropped = [p.name for p in sorted((company.you / "files").iterdir()) if p.is_file()]
    return {
        "engines": engine.found(),
        "settings": company.settings,
        "profile": company.profile,
        "files": dropped,
        "staff": [m.card for m in people.values()],
        "bench": [m.card for m in company.bench().values()],
        "cases": [{k: c.get(k, "") for k in short} for c in cases[:50]],
        "twin": company.score(),
    }


def drop(company, name, data):
    """One drop zone for everything: a staff file becomes a colleague, the rest is about you."""
    if name.lower().endswith(".md"):
        text = data.decode("utf-8", "replace")
        if staff.looks_like_staff(text):
            return {"hired": company.hire(text, Path(name).stem).card}
    files.read(name, data)  # complain now, while the person still has the file at hand
    (company.you / "files" / name).write_bytes(data)
    return {"kept": name}


def hire(company, body):
    path = company.home / "bench" / f"{staff.slug(body['key'])}.md"
    if not path.is_file():
        raise staff.BadFile("That colleague is not at home right now.")
    return {"hired": company.hire(path.read_text(encoding="utf-8"), path.stem).card}


def leave(company, body):
    """Send a colleague home. The file is moved, never deleted."""
    key = staff.slug(body["key"])
    path = company.home / "staff" / f"{key}.md"
    if key in staff.RESERVED or not path.is_file():
        raise staff.BadFile("This colleague has a fixed seat.")
    if len([k for k in company.staff() if k not in staff.RESERVED]) <= 2:
        raise staff.BadFile("Keep at least two colleagues, or there is nobody to disagree.")
    (company.home / "bench").mkdir(exist_ok=True)
    path.replace(company.home / "bench" / path.name)


def settings(company, body):
    ready = {e["id"]: e for e in engine.found()}
    if body["engine"] not in ready:
        raise staff.BadFile("That AI is not ready on this computer.")
    model = body.get("model") or ""
    if model and model not in ready[body["engine"]]["models"]:
        raise staff.BadFile("That model is not available.")
    company.settings = {"engine": body["engine"], "model": model}
    company.write(company.you / "settings.json", json.dumps(company.settings))


def note(company, body):
    text = body["text"].strip()
    if text:
        company.write(company.you / "files" / "in-your-words.md", text + "\n")
    company.meet_owner()


ACTIONS = {
    "ask": lambda c, b: {"id": c.open(b["question"])},
    "clear-web": lambda c, b: c.clear_web(b["id"], b["questions"]),
    "decide": lambda c, b: c.decide(b["id"], b["choice"], b.get("note", "")),
    "retry": lambda c, b: c.retry(b["id"]),
    "meet-me": note,
    "profile": lambda c, b: c.save_profile(b["text"]),
    "hire": hire,
    "leave": leave,
    "settings": settings,
}
