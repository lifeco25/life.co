"""The page. Runs on this computer only and has no dependencies."""

import json
import os
import re
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from . import engine, files, meeting, teams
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
                    return self.reply(company.back(company.case(unquote(path[10:]))))
                except KeyError:
                    return self.reply({"error": "There is no such question."}, 404)
            if path == "/api/left":
                rows = [{"word": w, "standin": s} for w, s in company.book().rows.items()]
                return self.reply({"sent": company.left()[:200], "book": rows})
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
                    return self.reply(drop(company, self.headers.get("X-Team") or "", name, data))
                act = ACTIONS[self.path.removeprefix("/api/")]
                self.reply(act(company, json.loads(data or b"{}")) or {"ok": True})
            except (BadFile, engine.EngineError) as problem:
                self.reply({"error": str(problem)}, 400)
            except (KeyError, IndexError, ValueError, TypeError, AttributeError):
                self.reply({"error": "I did not understand that."}, 400)

    class Server(ThreadingHTTPServer):
        allow_reuse_address = os.name != "nt"  # on Windows this would share a port, not reuse it

    for number in range(port, port + 20):
        try:
            return Server(("127.0.0.1", number), Handler)
        except OSError:
            continue
    raise SystemExit("life.co could not find a free port between 4224 and 4243.")


SHOWN = (
    "id",
    "title",
    "question",
    "state",
    "verdict",
    "created",
    "doing",
    "asked",
    "questions",
    "ticked",
    "talk",
)


def state(company):
    """Everything the page shows, except the full text of a meeting."""
    here, cases = company.teams(), company.all()[:40]
    rows = [
        {**team.card, "documents": company.names(key), "yours": company.is_yours(key)}
        for key, team in here.items()
    ]
    ready = company.found()
    return {
        "engines": ready,
        "ai": {"home": company.reader(), "outside": company.engine(private=False) if ready else None},
        "setup": engine.setup(ready),  # what is missing, what to do, and what works until then
        "teams": rows,
        "cases": company.back([short(c, n < 12) for n, c in enumerate(cases)]),
        "board": board(company, here),
        "twin": company.score(),
        "left": len(company.left()),
    }


def short(case, talk=True):
    page, row = case["page"] or {}, {k: case[k] for k in SHOWN}
    row["talk"] = row["talk"] if talk else []
    work = [{k: w.get(k) for k in ("team", "who", "what", "file", "at")} for w in case["work"]]
    return {**row, "headline": page.get("headline", ""), "steps": page.get("next_steps", []), "work": work}


def board(company, here):
    """Other programs on this computer can show their work on a team's page. They write board/<team>.json:
    {"tasks": [{"who", "what", "state", "waits", "at"}], "talk": [{"from", "who", "to", "text", "at"}]}"""
    found = {}
    for path in sorted((company.home / "board").glob("*.json")):
        rows = company.read_json(path, {})
        if path.stem in here and isinstance(rows, dict):
            lists = {k: rows.get(k) for k in ("tasks", "talk")}
            found[path.stem] = {
                k: [r for r in v if isinstance(r, dict)][:60] for k, v in lists.items() if isinstance(v, list)
            }
    return found


def drop(company, team, name, data):
    """A document goes to the team it was dropped on. A team file becomes a team."""
    if name.lower().endswith(".md"):
        text = data.decode("utf-8", "replace")
        if teams.looks_like_team(text):
            return {"joined": company.join_team(text, Path(name).stem).card}
    if not team:
        raise BadFile("Drop a document on a team, so that it is clear who may read it.")
    files.read(name, data)  # complain now, while the person still has the file at hand
    company.keep(team, name, data)
    return {"kept": name, "team": team}


def settings(company, body):
    side, pick, model = body["side"], body["engine"], body.get("model") or ""
    ready = {e["id"]: e for e in company.found()}
    if side not in ("home", "outside") or pick not in ready:
        raise BadFile("That AI is not ready on this computer.")
    if side == "home" and not ready[pick]["local"]:
        raise BadFile("Documents are only read by an AI on this computer.")
    if model and model not in ready[pick]["models"]:
        raise BadFile("That model is not available.")
    company.settings = {**company.settings, side: {"engine": pick, "model": model}}
    company.write(company.home / "settings.json", json.dumps(company.settings))


def read(company, body):
    path = company.document(body["team"], body["name"])
    return {"text": files.read(path.name, path.read_bytes())}


def write(company, body):
    name = files.safe_name(body["name"])
    if not name.endswith(".md"):
        raise BadFile("Only notes can be written here. Change other documents in their own program.")
    company.keep(body["team"], name, (body["text"].strip() + "\n").encode())


ACTIONS = {
    "ask": lambda c, b: {"id": c.open(b["question"], bool(b.get("home")))},
    "answer": lambda c, b: c.answer_team(b["id"], int(b["question"]), b["text"]),
    "tick": lambda c, b: c.tick(b["id"], b["step"]),
    "decide": lambda c, b: c.decide(b["id"], b["choice"], b.get("note", "")),
    "retry": lambda c, b: c.retry(b["id"]),
    "read": read,
    "write": write,
    "take-out": lambda c, b: c.take_out(b["team"], b["name"]),
    "draft-about": lambda c, b: {"text": c.draft_about()},
    "leave": lambda c, b: c.leave(b["team"]),
    "settings": settings,
}
