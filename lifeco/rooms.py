"""The rooms: every team has a folder, and the folder a paper lies in is its label.

    company/papers/money/private/   only an AI on this computer reads these
    company/papers/money/open/      any AI the owner uses may read these

A team is handed its own papers and nobody else's. Every word that goes to any AI passes through
think(), which asks walls.py first and writes down what leaves this computer.
"""

import json
import re
import threading
import time
from pathlib import Path

from . import engine, files, teams, walls
from .teams import BadFile
from .walls import Note, join, say

OFFICE = "front-office"
SORTING = "sorting.csv"  # how a team's bank lines were sorted, for the owner to correct
SIDES = ("private", "open")
# An installed copy carries the teams inside the package. A downloaded folder has them next to it.
BUILT_IN = Path(__file__).resolve().parent / "built-in-teams"
BUILT_IN = BUILT_IN if BUILT_IN.is_dir() else BUILT_IN.parent.parent / "teams"


class Rooms:
    def __init__(self, home, ask=engine.ask, found=engine.found, built_in=BUILT_IN):
        self.home, self.built_in = Path(home), Path(built_in)
        self.cases = self.home / "cases"
        for folder in (self.cases, self.home / "papers", self.home / "teams"):
            folder.mkdir(parents=True, exist_ok=True)
        self.call, self.found, self.lock = ask, found, threading.RLock()
        self.settings = self.read_json(self.home / "settings.json", {})
        for case in self.all():  # the computer was closed in the middle of a meeting
            if case["state"] == "working":
                self.update(case["id"], state="stopped", problem="life.co was closed mid-meeting.")

    # Storage: plain files that a person can read, copy and delete.
    # One thread at a time, because Windows does not replace a file that is being read.
    def read_json(self, path, default):
        with self.lock:
            try:
                return json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                return default

    def write(self, path, text):
        with self.lock:
            path.parent.mkdir(parents=True, exist_ok=True)
            draft = path.with_name(path.name + ".tmp")
            draft.write_text(text, encoding="utf-8")
            for wait in (0.05, 0.2, 0.5, 1):
                try:
                    return draft.replace(path)
                except PermissionError:  # a virus scanner or a backup has the file open
                    time.sleep(wait)
            draft.replace(path)

    def case(self, key):
        if not re.fullmatch(r"[a-z0-9-]{1,80}", key or ""):
            raise KeyError(key)
        case = self.read_json(self.cases / key / "case.json", None)
        if case is None:
            raise KeyError(key)
        return case

    def all(self):
        found = (self.read_json(p, None) for p in self.cases.glob("*/case.json"))
        return sorted((c for c in found if c), key=lambda c: c["created"], reverse=True)

    def update(self, key, **changes):
        with self.lock:
            case = self.case(key)
            case.update(changes)
            self.write(self.cases / key / "case.json", json.dumps(case, indent=1))
            return case

    def add(self, key, field, entry):
        with self.lock:
            self.update(key, **{field: self.case(key)[field] + [entry]})

    def busy(self, key, who, on=True):
        with self.lock:
            now = [w for w in self.case(key)["busy"] if w != who]
            self.update(key, busy=now + [who] if on else now)

    # Teams and their papers. The folder a paper lies in is its label.
    def teams(self):
        return teams.load(self.built_in, self.home / "teams")

    def folder(self, team, side):
        if team not in self.teams() or side not in SIDES:
            raise BadFile("There is no such team.")
        return self.home / "papers" / team / side

    def names(self, team, side):
        folder = self.folder(team, side)
        return [p.name for p in sorted(folder.iterdir()) if p.is_file()] if folder.is_dir() else []

    def paper(self, team, side, name):
        path = self.folder(team, side) / files.safe_name(name)
        if not path.is_file():
            raise BadFile("That paper is not there any more.")
        return path

    def keep(self, team, side, name, data):
        """Put a paper in a team's room."""
        if side == "private" and self.teams()[team].web:
            raise BadFile("Research goes on the web, so it may not hold private papers.")
        path = self.folder(team, side) / files.safe_name(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def move(self, team, side, name):
        """The owner opens a paper up, or takes it back inside."""
        path = self.paper(team, side, name)
        other = SIDES[1 - SIDES.index(side)]
        if other == "open" and not self.teams()[team].cloud:
            raise BadFile("This team never uses an AI outside this computer, so its papers stay private.")
        if (self.folder(team, other) / path.name).exists():
            raise BadFile("There is already a paper with that name on the other side.")
        self.keep(team, other, path.name, path.read_bytes())
        path.unlink()

    def take_out(self, team, side, name):
        """Out of the room, never deleted."""
        self.put_away(self.paper(team, side, name))

    def put_away(self, path):
        away = self.home / "taken-out"
        away.mkdir(exist_ok=True)
        path.replace(away / f"{time.strftime('%Y%m%d-%H%M%S')}-{path.name}")

    def join_team(self, text, name):
        team = teams.parse(text, name)
        if team.key in teams.FIXED:
            raise BadFile(f"{team.name} has a fixed place. Give your team another file name.")
        self.write(self.home / "teams" / f"{team.key}.md", text)
        return team

    def is_yours(self, key):
        return (self.home / "teams" / f"{key}.md").is_file()

    def leave(self, key):
        """Send one of your own teams away. Its papers stay where they are."""
        if key not in self.teams() or not self.is_yours(key):
            raise BadFile("Only teams you added can leave.")
        self.put_away(self.home / "teams" / f"{key}.md")

    def papers(self, team, private):
        """A team's own papers as notes. Nobody asks for another team's papers."""
        found = []
        for side in SIDES if private else ("open",):
            for name in self.names(team, side):
                if name == SORTING:
                    continue
                try:
                    text = files.read(name, (self.folder(team, side) / name).read_bytes())
                except BadFile:
                    continue
                found.append((name, Note(text, private=side == "private")))
        return found

    def secrets(self):
        """All private papers of all teams. Only code looks at this, to black out slips."""
        return "\n".join(p.text for t in self.teams() for _, p in self.papers(t, True) if p.private)

    def sheets(self, team, private, room=24_000):
        """The papers as one note, cut to what a small model can hold."""
        found = self.papers(team, private)
        share = room // max(1, len(found))
        return join(*(Note(f"<paper name='{n}'>\n{p.text[:share]}\n</paper>", p.private) for n, p in found))

    # Calls. Every word that goes to any AI passes through think().
    def engine(self, private):
        ready = {e["id"]: e for e in self.found()}
        if private:
            ready = {k: e for k, e in ready.items() if e["local"]}
        chosen = self.settings.get("private" if private else "open") or {}
        pick = chosen.get("engine") if chosen.get("engine") in ready else next(iter(ready), None)
        if not pick and private:
            raise engine.EngineError(
                "Private papers need an AI on this computer. Install Ollama and get a model, then retry."
            )
        if not pick:
            raise engine.EngineError("No AI was found. Install Claude Code, Codex or Ollama first.")
        model = chosen.get("model") if chosen.get("model") in ready[pick]["models"] else ""
        return {**ready[pick], "model": model or next(iter(ready[pick]["models"]), "")}

    def reader(self):
        """The AI on this computer, or None."""
        try:
            return self.engine(private=True)
        except engine.EngineError:
            return None

    def think(self, note, web=False):
        ai = self.engine(note.private)
        walls.guard(note, ai["local"])
        if not ai["local"]:
            self.log(ai, note.text, web)
        return Note(tidy(self.call(ai["id"], ai["model"], note.text, web=web)), note.private)

    def think_json(self, note, needs):
        return engine.ask_json(lambda extra: self.think(join(note, say(extra))).text, needs)

    def log(self, ai, text, web):
        """Everything that ever left this computer, word for word."""
        line = {"time": time.time(), "to": f"{ai['label']} {ai['model']}".strip(), "web": web, "text": text}
        with self.lock, open(self.home / "left.jsonl", "a", encoding="utf-8") as book:
            book.write(json.dumps(line) + "\n")

    def left(self):
        try:
            with self.lock, open(self.home / "left.jsonl", encoding="utf-8") as book:
                return [json.loads(line) for line in book][::-1]
        except OSError:
            return []


def tidy(text):
    """Models love the long dash. People reading a decision do not."""
    text = re.sub(r"(?<=[.,:;!?])[ \t]*\u2014[ \t]*(?=[^\s|])", " ", text)
    return re.sub(r"(?<=[^\s|])[ \t]*\u2014[ \t]*(?=[^\s|])", ", ", text)
