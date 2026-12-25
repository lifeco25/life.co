"""The walls. This file is the reason life.co exists, so it is short enough to read in full.

Every text in the company is a Note, and every Note is either private or open.

1. Only an AI on this computer may read a private note.
2. Whatever is written from a private note is private too.
3. A private note becomes open in one place, scrub(). It swaps names, accounts and contacts for stand-ins
   such as [person 1]. The book that says who is who stays on this computer, and when an answer comes
   back, the names are put back in.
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
        raise Leak("A private document was about to leave this computer. The call was stopped.")


# What a small model may call a thing it found. Anything else becomes a [detail].
KINDS = ("person", "company", "school", "doctor", "place", "address", "contact", "number", "birthday")
KINDS += ("condition", "medicine", "name", "detail")
WORD = re.compile(r"\d[\d,.]*\d|\d|[^\W\d_]+")
PATTERNS = (
    ("contact", re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]*\w")),
    ("contact", re.compile(r"(?<![\w.$])\+?\d?[ .(-]{0,2}\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}(?!\w)")),
    ("number", re.compile(r"(?<![\w-])\d{3}-\d{2}-\d{4}(?![\w-])")),  # a tax number
    (
        "address",
        re.compile(
            r"(?<![\w$])\d{1,5} (?:[NSEW]\.? )?(?:[A-Z][\w']+ ){1,3}"
            r"(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Ct|Court|Way|Pl|Place|Ter|Pkwy)\b\.?"
        ),
    ),
    # Policy, account and card numbers: long, or letters and digits in one word. A date is neither.
    ("number", re.compile(r"(?<![\w$-])(?!\d{4}-\d\d-\d\d(?!\w))(?=[\w-]*\d{3})(?=[\w-]*[A-Z-])[A-Z\d]+(?:-[A-Z\d]+)+(?![\w-])")),
    ("number", re.compile(r"(?<![\w$,.-])(?:[A-Z]{1,4}\d{4,}|\d{6,}|\d{4}(?: \d{4}){2,3})(?![\w,-])")),
)  # fmt: skip
AMOUNT = re.compile(r"\$ ?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)")
TITLES = re.compile(r"\b(?:Dr|Mr|Mrs|Ms|St)\. $")
STANDIN = re.compile(r"\[(?:%s) \d+\]" % "|".join(KINDS), re.I)


def plain(text):
    return " ".join(w.casefold() for w in WORD.findall(text))


class Book:
    """Who is who. "Iris" goes out as [person 1] and comes back as "Iris"."""

    def __init__(self, rows=()):
        self.rows = {word: standin for word, standin in rows if word.strip()}  # "" means it may go out

    def add(self, word, kind="name"):
        word = " ".join(str(word).split()).strip(" .,;:!?\"'[]")
        kind = kind if kind in KINDS else "detail"
        if len(word) < 2 or not plain(word) or any(plain(word) == plain(w) for w in self.rows):
            return
        same = set(plain(word).split())
        for other, standin in self.rows.items():  # "Iris" and "Iris Pellam" are one person
            theirs = set(plain(other).split())
            if (
                standin
                and kind in ("person", "doctor", "company", "name")
                and (same < theirs or theirs < same)
            ):
                self.rows[word] = standin
                return
        taken = [int(s[1:-1].rsplit(" ", 1)[1]) for s in self.rows.values() if s.startswith(f"[{kind} ")]
        self.rows[word] = f"[{kind} {max(taken, default=0) + 1}]"

    def out(self, text):
        """Longest first, so that "Iris Pellam" does not leave her last name behind."""
        for word in sorted((w for w in self.rows if self.rows[w]), key=len, reverse=True):
            shape = r"\s+".join(re.escape(part) for part in word.split())
            text = re.sub(rf"(?<!\w){shape}(?!\w)", lambda _, w=word: self.rows[w], text, flags=re.I)
        return text

    def back(self, text):
        first = {}
        for word, standin in self.rows.items():
            first.setdefault(standin.lower(), word)
        return STANDIN.sub(lambda m: first.get(m[0].lower(), m[0]), text)


def names(text, documents, common=""):
    """Names that code can find alone: capitalized words that also stand in a document.

    A small model finds the rest. Two different readers miss different things."""
    ordinary = {w.casefold() for w in WORD.findall(common)} | {
        w for w in WORD.findall(documents) if w[0].islower()
    }
    big = {w.casefold() for w in WORD.findall(documents) if w[0].isupper()}
    title = {
        w.casefold() for w in WORD.findall(documents) if w[0].isupper() and not (len(w) > 1 and w.isupper())
    }
    found, last = [], None
    for m in WORD.finditer(text):
        word, low = m[0], m[0].casefold()
        low = low if low in big else low.removesuffix("s")
        starts = not text[: m.start()].strip(" \"'(") or text[: m.start()].rstrip(" \"'(")[-1] in ".!?:\n-*"
        named = len(word) > 1 and word[0].isupper() and low in big and low not in ordinary
        if named and (low in title or not starts):  # RENT on a bank line does not make "Rent" a name
            near = last is not None and re.fullmatch(r"[ &'-]{1,3}", text[last : m.start()])
            if near or (last is not None and TITLES.search(text[: m.start()]) and m.start() - last == 2):
                found[-1][1] = m.end()
            else:
                found.append([m.start(), m.end()])
            last = m.end()
        elif not named:
            last = None
    return [text[a:b] for a, b in found]


def scrub(text, book, documents="", common=""):
    """The only way from private to open. The book already holds what the small model found."""
    text = book.back(text)  # never two stand-ins for one name
    for kind, pattern in PATTERNS:
        for m in pattern.finditer(text):
            book.add(m[0], kind)
        text = book.out(text)
    for name in names(text, documents, common):
        book.add(name)
    long = {w for w in WORD.findall(documents) if len(re.sub(r"\D", "", w)) >= 5}
    amounts = {m.span(1) for m in AMOUNT.finditer(text)}
    for m in WORD.finditer(text):  # a bare number from a document is an account, a case or a code
        if m[0] in long and m.span() not in amounts:
            book.add(m[0], "number")
    return Note(AMOUNT.sub(lambda m: "$" + rounded(m[1]), book.out(text)), private=False)


def rounded(amount):
    """$6,243.18 points at one account on one day. $6,240 does not."""
    value = float(amount.replace(",", ""))
    return f"{int(round(value, -1)):,}" if value >= 100 else f"{value:.0f}" if value >= 1 else amount


def strays(text, sources):
    """Sentences with a number of three digits or more that stands in no document. The AI made it up."""
    clean = lambda t: re.sub(r"\.0+$", "", t.replace(",", "").rstrip("."))  # noqa: E731
    seen = {clean(t) for t in WORD.findall(sources)}
    return [w for w in WORD.findall(text) if len(re.sub(r"\D", "", w)) >= 3 and clean(w) not in seen]
