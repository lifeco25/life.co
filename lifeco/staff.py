"""The staff. One Markdown file is one colleague.

The rule that matters most is enforced here: a colleague may see the owner's private profile or
use the web, never both. Only the researcher goes online, and only with questions the owner has read.
"""

import re
from dataclasses import dataclass
from pathlib import Path

RESERVED = ("chief", "researcher", "skeptic", "twin")  # they have a fixed seat in every meeting


class BadFile(ValueError):
    """A problem worded for the person who dropped the file."""


@dataclass(frozen=True)
class Member:
    key: str
    name: str
    job: str
    sees_you: bool
    web: bool
    team: str
    brief: str

    @property
    def card(self):
        return {
            "key": self.key,
            "name": self.name,
            "job": self.job,
            "sees_you": self.sees_you,
            "web": self.web,
            "team": self.team,
        }


def yes(value):
    return value.strip().lower() in ("yes", "true", "y", "1")


def parse(text, key):
    match = re.match(r"\s*---\s*\n(.*?)\n---\s*\n(.*)", text.replace("\r\n", "\n"), re.S)
    if not match:
        raise BadFile("A staff file starts with a few lines between two --- marks.")
    fields = dict(
        (part.strip().lower().replace(" ", "_"), value.strip().strip("\"'"))
        for part, _, value in (line.partition(":") for line in match[1].splitlines())
        if part.strip()
    )
    for needed in ("name", "job"):
        if not fields.get(needed):
            raise BadFile(f"The staff file has no `{needed}:` line.")
    member = Member(
        key=slug(key),
        name=fields["name"][:40],
        job=fields["job"][:160],
        sees_you=yes(fields.get("sees_you", "no")),
        web=yes(fields.get("web", "no")),
        team=" ".join(fields.get("team", "").split())[:24].capitalize() or "New here",
        brief=match[2].strip()[:6000],
    )
    if member.sees_you and member.web:
        raise BadFile("Nobody may see your profile and use the web. Set one of the two to no.")
    if member.web and member.key != "researcher":
        raise BadFile(
            "Only the researcher goes online. Set `web: no` and the chief will ask for you."
        )
    if not member.brief:
        raise BadFile("The staff file says nothing about how this colleague works.")
    return member


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:40] or "colleague"


def looks_like_staff(text):
    head = text.replace("\r\n", "\n").lstrip()[:800]
    return head.startswith("---\n") and "\nname:" in head and "\njob:" in head


def load(folder):
    members = {}
    for path in sorted(Path(folder).glob("*.md")):
        try:
            members[path.stem] = parse(path.read_text(encoding="utf-8"), path.stem)
        except (BadFile, UnicodeDecodeError):
            continue  # a broken file must not stop the company
    return members
