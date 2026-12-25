"""The walls. This file is the reason life.co exists, so it is short enough to read in full.

Every text in the company is a Note, and every Note is either private or open.

1. Only an AI on this computer may read a private note.
2. Whatever is written from a private note is private too.
3. A private note becomes open in one place, the door, and only as the exact words the owner read.
"""

import re
from dataclasses import dataclass


class Leak(Exception):
    """A private note was about to reach an AI outside this computer. The call never happens."""


@dataclass(frozen=True)
class Note:
    text: str
    private: bool = True  # whoever forgets to say so is on the safe side


def say(text):
    """Our own words, such as instructions. Never use this for anything the owner gave us."""
    return Note(text, private=False)


def join(*notes):
    """One private part makes the whole private."""
    if not all(isinstance(n, Note) for n in notes):
        raise TypeError("Only notes can be joined, so that nothing loses its label.")
    return Note("\n\n".join(n.text for n in notes if n.text), any(n.private for n in notes))


def guard(note, local):
    """The last line before every AI call."""
    if note.private and not local:
        raise Leak("A private paper was about to leave this computer. The call was stopped.")


def door(words):
    """The only way from private to open. `words` is what the owner approved on the page."""
    return Note(words, private=False)


HIDDEN = "[blacked out]"
CONTACT = re.compile(
    r"[\w.+-]+@[\w-]+\.[\w.-]+"  # email
    r"|(?<![\w.])\+?\d?[ .(-]{0,2}\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}(?!\w)"  # phone
    r"|(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)"  # tax number
)
TOKEN = re.compile(r"\d[\d,.]*\d|\d|[^\W\d_]+")


def traces(text, papers, known=""):
    """Where a slip repeats a private paper: names, numbers and whole phrases.

    Returns [start, end] pairs. The page blacks them out before the owner sees the slip, and the
    owner can uncover what is harmless. `known` is text that is open already. This catches copies,
    not meaning: "you see a heart doctor" has no trace in it. That is why a person stands at the door.
    """
    spans = [m.span() for m in CONTACT.finditer(text)]
    plain = lambda token: token.casefold().replace(",", "").rstrip(".")  # noqa: E731
    known = {plain(t) for t in TOKEN.findall(known)}
    source = [plain(t) for t in TOKEN.findall(papers)]
    seen = {form for t in source for form in ((t, t + "s", t.removesuffix("s")) if len(t) > 3 else (t,))}
    phrases = {tuple(source[i : i + 5]) for i in range(len(source) - 4)}
    found = [(m.start(), m.end(), m[0], plain(m[0])) for m in TOKEN.finditer(text)]
    for start, end, raw, token in found:
        if token in known or token not in seen:
            continue
        number = raw[0].isdigit() and len(re.sub(r"\D", "", raw)) >= 3
        name = raw[0].isupper() and len(raw) > 1
        if number or name:
            spans.append((start, end))
    for i in range(len(found) - 4):
        run = found[i : i + 5]
        if tuple(t[3] for t in run) in phrases and any(t[3] not in known for t in run):
            spans.append((run[0][0], run[-1][1]))
    return merge(spans)


def named(text, words, known=""):
    """Where a slip says something that a second reader, an AI on this computer, wants kept back."""
    known = {t.casefold() for t in TOKEN.findall(known)}
    spans = []
    for word in words if isinstance(words, list) else []:
        parts = TOKEN.findall(word) if isinstance(word, str) else []
        if 0 < len(parts) <= 6 and not all(p.casefold() in known for p in parts):
            spans += [m.span() for m in re.finditer(rf"(?<!\w){re.escape(word.strip())}(?!\w)", text, re.I)]
    return merge(spans)


def merge(spans):
    merged = []
    for start, end in sorted(spans):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(end, merged[-1][1])
        else:
            merged.append([start, end])
    return merged


def strays(text, sources):
    """Numbers of three digits or more that stand in no paper and no sum. The AI made them up."""
    plain = lambda t: re.sub(r"\.0+$", "", t.replace(",", "").rstrip("."))  # noqa: E731
    seen = {plain(t) for t in TOKEN.findall(sources)}
    numbers = [m for m in TOKEN.finditer(text) if len(re.sub(r"\D", "", m[0])) >= 3]
    return [list(m.span()) for m in numbers if plain(m[0]) not in seen]


def black_out(text, spans):
    for start, end in sorted(spans, reverse=True):
        text = text[:start] + HIDDEN + text[end:]
    return text
