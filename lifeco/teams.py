"""The teams. One Markdown file is one team, and a team is only text: it cannot run code.

Teams that everyone gets live in teams/. Yours live in your company folder, which Git never sees.
"""

import re
from dataclasses import asdict, dataclass
from pathlib import Path

FIXED = ("front-office", "research")  # one runs the meetings, the other goes on the web
COLORS = ("mauve", "apricot", "rust", "taupe", "chestnut", "plum")


class BadFile(ValueError):
    """A problem worded for the person who dropped the file."""


@dataclass(frozen=True)
class Person:
    key: str
    name: str
    job: str
    brief: str


@dataclass(frozen=True)
class Team:
    key: str
    name: str
    job: str
    tells: str  # what it may tell the front office
    keeps: str  # what never goes on a slip
    cloud: bool  # may an AI outside this computer read its open papers?
    web: bool
    color: str
    brief: str
    people: tuple

    def person(self, key=""):
        return next((p for p in self.people if p.key == key), self.people[0])

    def checker(self, author):
        """The last person in the file checks the others. Nobody checks their own work."""
        others = [p for p in self.people if p.key != author.key]
        return others[-1] if others else None

    @property
    def card(self):
        card = {k: v for k, v in asdict(self).items() if k not in ("brief", "people")}
        return {**card, "people": [{"key": p.key, "name": p.name, "job": p.job} for p in self.people]}


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:40] or "team"


def looks_like_team(text):
    head = text.replace("\r\n", "\n").lstrip()
    return head.startswith("---\n") and "\nname:" in head[:900] and "\n## " in head


def parse(text, key):
    text = text.replace("\r\n", "\n")
    match = re.match(r"\s*---\s*\n(.*?)\n---\s*\n(.*)", text, re.S)
    if not match:
        raise BadFile("A team file starts with a few lines between two --- marks.")
    fields = dict(
        (part.strip().lower(), value.strip().strip("\"'"))
        for part, _, value in (line.partition(":") for line in match[1].splitlines())
        if part.strip()
    )
    for needed in ("name", "job", "tells", "keeps"):
        if not fields.get(needed):
            raise BadFile(f"The team file has no `{needed}:` line.")
    key = slug(key)
    brief, *sections = re.split(r"(?m)^## +", match[2])
    people = []
    for section in sections[:6]:
        title, _, body = section.partition("\n")
        name, _, job = title.partition(":")
        if name.strip() and body.strip():
            people.append(Person(slug(name), name.strip()[:40], job.strip()[:160], body.strip()[:4000]))
    if not people:
        raise BadFile("A team needs at least one person: a line such as `## Planner: What they do`.")
    yes = lambda field, default: fields.get(field, default).lower() in ("yes", "true")  # noqa: E731
    if yes("web", "no") and key != "research":
        raise BadFile("Only Research goes on the web. Take out `web:` and the front office will ask.")
    color = fields.get("color", "").lower()
    return Team(
        key=key,
        name=fields["name"][:24],
        job=fields["job"][:200],
        tells=fields["tells"][:300],
        keeps=fields["keeps"][:300],
        cloud=yes("cloud", "yes"),
        web=yes("web", "no"),
        color=color if color in COLORS else COLORS[sum(map(ord, key)) % len(COLORS)],
        brief=brief.strip()[:4000],
        people=tuple(people),
    )


def load(*folders):
    """Later folders win, so a file of yours replaces the one that came with life.co."""
    found = {}
    for folder in folders:
        for path in sorted(Path(folder).glob("*.md")):
            try:
                found[path.stem] = parse(path.read_text(encoding="utf-8"), path.stem)
            except (BadFile, UnicodeDecodeError):
                continue  # one broken file must not stop the company
    return found
