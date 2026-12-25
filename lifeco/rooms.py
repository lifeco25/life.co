"""The rooms: every team has a folder, and only that team reads what lies in it.

    company/documents/money/      the Money team's documents
    company/stand-ins.csv         who is who: "Iris" goes out as [person 1]

Every word that goes to any AI passes through think(), which asks walls.py first and writes down what
leaves this computer.
"""

import csv
import hashlib
import io
import json
import re
import threading
import time
from datetime import date
from pathlib import Path

from . import engine, files, sums, teams, walls
from .teams import BadFile
from .walls import Note, join, say

OFFICE = "front-office"
STANDINS = "stand-ins.csv"
SORTING = "sorting.csv"  # how a team's bank lines were sorted, for the owner to correct
KINDS = ", ".join(k for k in walls.KINDS if k != "name")
# An installed copy carries the teams inside the package. A downloaded folder has them next to it.
BUILT_IN = Path(__file__).resolve().parent / "built-in-teams"
BUILT_IN = BUILT_IN if BUILT_IN.is_dir() else BUILT_IN.parent.parent / "teams"


class Rooms:
    def __init__(self, home, ask=engine.ask, found=engine.found, built_in=BUILT_IN):
        self.home, self.built_in = Path(home), Path(built_in)
        self.cases = self.home / "cases"
        for folder in (self.cases, self.home / "documents", self.home / "teams"):
            folder.mkdir(parents=True, exist_ok=True)
        self.move_in()
        self.call, self.found, self.lock = ask, found, threading.RLock()
        old = {"private": "home", "open": "outside"}  # what version 0.1 called the two
        chosen = self.read_json(self.home / "settings.json", {})
        self.settings = {old.get(side, side): pick for side, pick in chosen.items()}
        for case in self.all():  # the computer was closed in the middle of a meeting
            if case["state"] == "working":
                self.update(
                    case["id"], state="stopped", doing={}, problem="life.co was closed in the middle of this."
                )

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

    # Teams and their documents
    def teams(self):
        return teams.load(self.built_in, self.home / "teams")

    def folder(self, team):
        if team not in self.teams():
            raise BadFile("There is no such team.")
        return self.home / "documents" / team

    def move_in(self):
        """Version 0.1 had a private and an open folder for each team. Now a team has one."""
        for path in sorted(self.home.glob("papers/*/*/*")):
            to = self.home / "documents" / path.parent.parent.name / path.name
            to.parent.mkdir(parents=True, exist_ok=True)
            path.replace(to if not to.exists() else to.with_name(f"{path.parent.name}-{path.name}"))

    def names(self, team):
        folder = self.folder(team)
        return [p.name for p in sorted(folder.iterdir()) if p.is_file()] if folder.is_dir() else []

    def document(self, team, name):
        path = self.folder(team) / files.safe_name(name)
        if not path.is_file():
            raise BadFile("That document is not there any more.")
        return path

    def keep(self, team, name, data):
        """Give a document to a team."""
        if self.teams()[team].web:
            raise BadFile("Research goes on the web, so it holds no documents. Give this to another team.")
        path = self.folder(team) / files.safe_name(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def take_out(self, team, name):
        """Out of the room, never deleted."""
        self.put_away(self.document(team, name))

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
        """Send one of your own teams away. Its documents stay where they are."""
        if key not in self.teams() or not self.is_yours(key):
            raise BadFile("Only teams you added can leave.")
        self.put_away(self.home / "teams" / f"{key}.md")

    def documents(self, team):
        """A team's own documents. Nobody opens another team's."""
        found = []
        for name in self.names(team):
            if name != SORTING:
                try:
                    found.append((name, Note(files.read(name, (self.folder(team) / name).read_bytes()))))
                except BadFile:
                    continue
        return found

    def sheets(self, team, room=24_000):
        """The documents as one note, cut to what a small model can hold."""
        found = self.documents(team)
        share = room // max(1, len(found))
        return join(
            *(Note(f"<document name='{n}'>\n{d.text[:share]}\n</document>", d.private) for n, d in found)
        )

    # Who is who. The book is a table that the owner can open and correct.
    def book(self):
        try:
            rows = csv.reader(io.StringIO((self.home / STANDINS).read_text(encoding="utf-8")))
            return walls.Book([(r[0], r[1].strip()) for r in rows if len(r) > 1 and r[0] != "word"])
        except OSError:
            return walls.Book()

    def keep_book(self, book):
        out = io.StringIO()
        csv.writer(out, lineterminator="\n").writerows([("word", "goes out as"), *book.rows.items()])
        self.write(self.home / STANDINS, out.getvalue())

    def common(self):
        """Words from our own public files are nobody's name."""
        if not hasattr(self, "_common"):
            public = "".join(p.read_text(encoding="utf-8") for p in self.built_in.glob("*.md"))
            days = [d.strftime("%A %B %a %b") for d in (date(2026, m, m) for m in range(1, 13))]
            self._common = " ".join([public, *days, *sums.CATEGORIES, *sums.CATEGORIES.values()])
        return self._common

    def look(self, text):
        """The AI on this computer reads a text once and lists what would tell a stranger who it is about."""
        mark, seen = (
            hashlib.sha256(text.encode()).hexdigest()[:16],
            self.read_json(self.home / "seen.json", []),
        )
        if mark in seen or not text.strip() or not self.reader():
            return
        for start in range(0, len(text), 6000):
            order = (
                f"<text>\n{text[start : start + 6200]}\n</text>\n\nA stranger will read this text and must not "
                "find out who it is about. List every name of a person, employer, school, doctor, shop, street or "
                "town, every contact detail, account or policy number and birthday, and every illness, injury, "
                "medical device and medicine. Copy each exactly as it stands, as short as possible. Leave out "
                "ordinary words, job titles, dates, times, amounts of money and names of months. Use an empty "
                f'list if there is nothing. Reply with JSON only: {{"hide": [{{"text": "...", "kind": "one of: '
                f'{KINDS}"}}]}}'
            )
            # If this fails, the whole meeting stops: a text that nobody checked does not go out.
            found = self.think_json(Note(order), ("hide",))["hide"]
            ordinary = {w.casefold() for w in walls.WORD.findall(self.common())}
            with self.lock:
                book = self.book()
                for row in found if isinstance(found, list) else []:
                    word = str(row.get("text", "") if isinstance(row, dict) else row).strip()
                    parts = [w.casefold() for w in walls.WORD.findall(word)]
                    if 0 < len(parts) <= 6 and word.casefold() in text.casefold():
                        if not all(p in ordinary or p.isdigit() for p in parts):
                            book.add(word, str(row.get("kind", "") if isinstance(row, dict) else "").lower())
                self.keep_book(book)
        with self.lock:
            seen = self.read_json(self.home / "seen.json", [])
            self.write(self.home / "seen.json", json.dumps([*seen[-2000:], mark]))

    def scrub(self, note, look=True):
        """What a frontier model gets instead of a private note. See walls.scrub()."""
        if not note.private or not note.text.strip():
            return note
        if look:
            self.look(note.text)
        everything = "\n".join(d.text for t in self.teams() for _, d in self.documents(t))
        with self.lock:
            book = self.book()
            clean = walls.scrub(note.text, book, everything, self.common())
            self.keep_book(book)
        return clean

    def back(self, thing, book=None):
        """The names, put back in. Only for the owner's eyes and for this computer."""
        book = book or self.book()
        if isinstance(thing, dict):
            return {k: self.back(v, book) for k, v in thing.items()}
        if isinstance(thing, list):
            return [self.back(v, book) for v in thing]
        return book.back(thing) if isinstance(thing, str) else thing

    # Calls. Every word that goes to any AI passes through think().
    def engine(self, private):
        ready = {e["id"]: e for e in self.found()}
        if private:
            ready = {k: e for k, e in ready.items() if e["local"]}
        chosen = self.settings.get("home" if private else "outside") or {}
        pick = chosen.get("engine") if chosen.get("engine") in ready else next(iter(ready), None)
        if not pick and private:
            raise engine.EngineError(f"Your documents need an AI on this computer. {engine.ollama_step()}")
        if not pick:
            raise engine.EngineError(f"No AI was found. {engine.ollama_step()}")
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
