"""The page. Runs on this computer only and has no dependencies."""

import json
import os
import re
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from . import engine, files, meeting, rooms, teams
from .teams import BadFile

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
    company = meeting.Company(home)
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
            if path == "/api/left":
                return self.reply(company.left()[:200])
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
                    team, side = self.headers.get("X-Team") or "", self.headers.get("X-Side") or ""
                    return self.reply(drop(company, team, side, name, data))
                act = ACTIONS[self.path.removeprefix("/api/")]
                self.reply(act(company, json.loads(data or b"{}")) or {"ok": True})
            except (BadFile, engine.EngineError) as problem:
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


def asked(case):
    return list(dict.fromkeys(a["team"] for a in case.get("asked") or []))


def state(company):
    cases = company.all()
    short = ("id", "title", "question", "state", "verdict", "created", "private")
    here = company.teams()
    rows = []
    for key, team in here.items():
        papers = {side: company.names(key, side) for side in rooms.SIDES}
        rows.append({**team.card, "papers": papers, "yours": company.is_yours(key)})
    ready = company.found()
    ai = {"private": company.reader(), "open": None}
    if ready:
        ai["open"] = company.engine(private=False)
    return {
        "engines": ready,
        "ai": ai,
        "setup": engine.setup(ready),  # what is missing, what to do, and what works until then
        "teams": rows,
        "cases": [{**{k: c.get(k, "") for k in short}, "teams": asked(c)} for c in cases[:50]],
        "twin": company.score(),
        "left": len(company.left()),
    }


def drop(company, team, side, name, data):
    """A paper goes to the side of the room it was dropped on. A team file becomes a team."""
    if name.lower().endswith(".md"):
        text = data.decode("utf-8", "replace")
        if teams.looks_like_team(text):
            return {"joined": company.join_team(text, Path(name).stem).card}
    if not team:
        raise BadFile("Drop a paper on a team, so that it is clear who may read it.")
    files.read(name, data)  # complain now, while the person still has the file at hand
    company.keep(team, side, name, data)
    return {"kept": name, "team": team, "side": side}


def settings(company, body):
    side, pick, model = body["side"], body["engine"], body.get("model") or ""
    ready = {e["id"]: e for e in company.found()}
    if side not in rooms.SIDES or pick not in ready:
        raise BadFile("That AI is not ready on this computer.")
    if side == "private" and not ready[pick]["local"]:
        raise BadFile("Private papers are only for an AI on this computer.")
    if model and model not in ready[pick]["models"]:
        raise BadFile("That model is not available.")
    company.settings = {**company.settings, side: {"engine": pick, "model": model}}
    company.write(company.home / "settings.json", json.dumps(company.settings))


def read(company, body):
    path = company.paper(body["team"], body["side"], body["name"])
    return {"text": files.read(path.name, path.read_bytes())}


def write(company, body):
    name = files.safe_name(body["name"])
    if not name.endswith(".md"):
        raise BadFile("Only notes can be written here. Change other papers in their own program.")
    company.keep(body["team"], body["side"], name, (body["text"].strip() + "\n").encode())


ACTIONS = {
    "ask": lambda c, b: {"id": c.open(b["question"], bool(b.get("private")), b.get("team") or "")},
    "door": lambda c, b: c.door(b["id"], b["slips"]),
    "decide": lambda c, b: c.decide(b["id"], b["choice"], b.get("note", "")),
    "retry": lambda c, b: c.retry(b["id"]),
    "read": read,
    "write": write,
    "move": lambda c, b: c.move(b["team"], b["side"], b["name"]),
    "take-out": lambda c, b: c.take_out(b["team"], b["side"], b["name"]),
    "draft-about": lambda c, b: {"text": c.draft_about()},
    "leave": lambda c, b: c.leave(b["team"]),
    "settings": settings,
}
