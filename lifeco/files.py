"""Read what the person drops on the page: notes, a resume, old letters."""

import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path
from xml.etree import ElementTree

from .staff import BadFile

LIMIT = 10_000_000
KEEP = 40_000  # characters per file, enough for a long resume or a year of notes
TEXT = (".md", ".txt", ".csv", ".json", ".tex", ".rtf", ".html", ".org", ".yaml", ".yml")
WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
PRIVATE = [
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[email]"),
    (re.compile(r"(?<![\w.])\+?\d?[ .(-]{0,2}\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}(?!\w)"), "[phone]"),
    (re.compile(r"(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)"), "[id number]"),
]


def scrub(text):
    """Take out contact details before any model sees them. Names are handled in the portrait."""
    for pattern, label in PRIVATE:
        text = pattern.sub(label, text)
    return text


def safe_name(name):
    name = re.sub(r"[^\w. -]+", "_", Path(name.replace("\\", "/")).name).strip(". ")
    return name[:80] or "note.txt"


def read(name, data):
    """Plain text from a dropped file, or a BadFile that says what to do instead."""
    if len(data) > LIMIT:
        raise BadFile(f"{name} is larger than 10 MB. Drop a shorter version.")
    kind = Path(name).suffix.lower()
    if kind == ".docx":
        text = word(name, data)
    elif kind == ".pdf":
        text = pdf(name, data)
    elif kind in TEXT or not kind:
        text = data.decode("utf-8", "replace")
    else:
        raise BadFile(f"{name} is not a kind of file I can read. Use PDF, Word (.docx) or text.")
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if len(text) < 3:
        raise BadFile(f"I found no text in {name}. If it is a scan, paste the text instead.")
    return text[:KEEP]


def word(name, data):
    try:
        with tempfile.TemporaryFile() as handle:
            handle.write(data)
            with zipfile.ZipFile(handle) as pack:
                if pack.getinfo("word/document.xml").file_size > 5 * LIMIT:
                    raise BadFile(f"{name} is too large to read.")
                root = ElementTree.fromstring(pack.read("word/document.xml"))
    except (zipfile.BadZipFile, KeyError, ElementTree.ParseError):
        raise BadFile(f"{name} could not be opened. Save it again as .docx or as text.") from None
    rows = ("".join(t.text or "" for t in p.iter(f"{WORD}t")) for p in root.iter(f"{WORD}p"))
    return "\n".join(rows)


def pdf(name, data):
    """Use whatever PDF reader this computer has: pypdf, pdftotext, or Claude Code."""
    with tempfile.TemporaryDirectory(prefix="lifeco-") as folder:
        path = Path(folder) / "file.pdf"
        path.write_bytes(data)
        for reader in (with_pypdf, with_pdftotext, with_claude):
            text = reader(path)
            if text and text.strip():
                return text
    raise BadFile(f"I could not read {name} here. Save it as .docx or paste the text.")


def with_pypdf(path):
    try:
        from pypdf import PdfReader

        return "\n".join(page.extract_text() or "" for page in PdfReader(str(path)).pages)
    except Exception:  # noqa: BLE001 - not installed, or a PDF it cannot read; try the next one
        return ""


def quiet(line, **extra):
    try:
        done = subprocess.run(line, capture_output=True, timeout=180, **extra)
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return done.stdout.decode("utf-8", "replace") if done.returncode == 0 else ""


def with_pdftotext(path):
    program = shutil.which("pdftotext")
    return quiet([program, "-layout", str(path), "-"]) if program else ""


def with_claude(path):
    """Claude Code can open PDFs. It gets one tool, in a folder that holds only this file."""
    program = shutil.which("claude")
    if not program:
        return ""
    line = [program, "-p", "--no-session-persistence", "--safe-mode", "--strict-mcp-config"]
    line += ["--tools", "Read", "--allowedTools", "Read(./file.pdf)", "--model", "haiku"]
    order = b"Read file.pdf. Reply with its full text and nothing else. If you cannot, reply NONE."
    text = quiet(line, input=order, cwd=path.parent)
    return "" if text.strip() == "NONE" else text
