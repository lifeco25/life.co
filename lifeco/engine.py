"""Use the AI the person already has. Text goes in, text comes out.

No engine may touch files or run commands. Only a call with web=True can reach the internet.
`is_local` decides which engine may read private papers. walls.py holds every call to that answer.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

OLLAMA = os.environ.get("OLLAMA_HOST", "127.0.0.1:11434")
OLLAMA = (OLLAMA if "://" in OLLAMA else f"http://{OLLAMA}").replace("0.0.0.0", "127.0.0.1")
LABELS = {
    "claude": "Claude Code",
    "codex": "Codex",
    "ollama": "Ollama",
}
MODELS = {"claude": ["sonnet", "opus", "haiku"], "codex": []}
WEB = ("claude",)  # Codex joins once its web search is proven to work without file access
# What a person needs to get going, for each operating system. Any other system gets the Linux words.
PULL = "ollama pull qwen3.5"
SHELLS = {"win32": "PowerShell window", "darwin": "Terminal window", "linux": "terminal window"}
# These words show in the terminal as well as on the page, so they name the page.
RELOAD = "reload the life.co page in your browser"
GET_OLLAMA = {
    "win32": "Install Ollama from https://ollama.com/download.",
    "darwin": "Install Ollama from https://ollama.com/download and open it.",
    "linux": "Install Ollama with `curl -fsSL https://ollama.com/install.sh | sh`.",
}
OLLAMA_APPS = [Path("/Applications/Ollama.app/Contents/MacOS/Ollama")]
if os.environ.get("LOCALAPPDATA"):
    OLLAMA_APPS.append(Path(os.environ["LOCALAPPDATA"], "Programs", "Ollama", "ollama.exe"))
# Codex reads files through its shell, so the shell is switched off rather than sandboxed.
CODEX_OFF = (
    "shell_tool unified_exec apps plugins hooks memories multi_agent view_image image_generation "
    "browser_use computer_use in_app_browser"
).split()


class EngineError(Exception):
    """A problem worded for the person who sees it."""


def command(engine, model, web):
    """The exact command line. Tests check that no engine is given files or a shell."""
    if web and engine not in WEB:
        raise EngineError(f"{LABELS[engine]} has no web access in life.co.")
    program = shutil.which(engine) or engine
    if engine == "claude":
        tools = "WebSearch,WebFetch" if web else ""
        line = [program, "-p", "--no-session-persistence", "--safe-mode", "--strict-mcp-config"]
        line += ["--tools", tools]
        return line + (["--allowedTools", tools] if web else []) + ["--model", model or "sonnet"]
    if engine == "codex":
        line = [program, "exec", "--ephemeral", "--skip-git-repo-check"]
        line += ["--ignore-user-config", "--sandbox", "read-only"]
        for feature in CODEX_OFF:
            line += ["--disable", feature]
        return line + ["--color", "never"] + (["--model", model] if model else []) + ["-"]
    raise EngineError(f"There is no engine called {engine}.")


def ollama_models():
    """What Ollama has here, or None when it does not answer. Its cloud models look alike in the list
    but run on its servers, so they are left out."""
    try:
        with urlopen(f"{OLLAMA}/api/tags", timeout=1.5) as reply:
            models = json.load(reply)["models"]
        return [
            m["name"]
            for m in models
            if "embed" not in m["name"]
            and not m["name"].endswith(("-cloud", ":cloud"))
            and not m.get("remote_host")
            and not m.get("remote_model")
        ]
    except (URLError, OSError, KeyError, ValueError, TypeError, AttributeError):
        return None


def is_local(engine, model=""):
    """True only when the text stays on this computer. When in doubt, it does not."""
    here = urlsplit(OLLAMA).hostname in ("127.0.0.1", "localhost", "::1")
    return engine == "ollama" and here and not str(model).endswith(("-cloud", ":cloud"))


def found():
    """Engines ready on this computer, best first."""
    ready = [name for name in ("claude", "codex") if shutil.which(name)]
    rows = [{"id": e, "label": LABELS[e], "models": MODELS[e], "web": e in WEB} for e in ready]
    if models := ollama_models():
        rows.append({"id": "ollama", "label": LABELS["ollama"], "models": models, "web": False})
    return [{**row, "local": is_local(row["id"])} for row in rows]


def ollama_step(system=sys.platform):
    """The next step toward an AI on this computer, in words for this operating system."""
    system = system if system in SHELLS else "linux"
    if not is_local("ollama"):
        return (
            f"OLLAMA_HOST sends text to {OLLAMA}, another computer. "
            "Remove the OLLAMA_HOST setting and start life.co again."
        )
    models = ollama_models()
    if models is None and (shutil.which("ollama") or any(p.is_file() for p in OLLAMA_APPS)):
        start = (
            "Run `ollama serve` in a terminal and leave it open."
            if system == "linux"
            else "Open the Ollama app."
        )
        return f"Ollama is installed but not running. {start} Then {RELOAD}."
    if models is None:  # a window that was open before the install does not know the new program yet
        return f"{GET_OLLAMA[system]} Then open a new {SHELLS[system]}, run `{PULL}`, and {RELOAD}."
    return f"Ollama is running but has no model yet. Run `{PULL}` in a {SHELLS[system]}, then {RELOAD}."


def cloud_step(system=sys.platform):
    """The next step toward a smarter AI outside this computer."""
    system = system if system in SHELLS else "linux"
    window = SHELLS[system]
    get = (
        "irm https://claude.ai/install.ps1 | iex"
        if system == "win32"
        else "curl -fsSL https://claude.ai/install.sh | bash"
    )
    return (
        f"For better answers, add Claude Code. Run `{get}` in a {window}. When it is done, close "
        f"life.co and open a new {window}. Run `claude` there to sign in, then start life.co again from that "
        "window. Codex works too, if you have ChatGPT."
    )


def setup(ready, system=sys.platform):
    """What is missing on this computer, the next step for each, and what works until then."""
    here = [e["label"] for e in ready if e["local"]]
    away = [e["label"] for e in ready if not e["local"]]
    steps = []
    if not here:
        until = (
            f"Until then, {away[0]} answers from your question and your open papers. Private papers wait."
            if away
            else 'Until then, "Watch an example" plays a recorded meeting, and you can drop papers on the teams.'
        )
        need = "Private papers need an AI on this computer."
        steps.append({"for": "private", "next": f"{need} {ollama_step(system)}", "until": until})
    if not away:
        until = (
            "Until then, Ollama does all the thinking on this computer. The answers are weaker, and Research "
            "cannot use the web."
            if here
            else "This one can wait. Ollama alone runs a whole meeting."
        )
        steps.append({"for": "open", "next": cloud_step(system), "until": until})
    return steps


def explain(engine, text):
    low = text.lower()
    label = LABELS[engine]
    if any(w in low for w in ("usage limit", "rate limit", "429", "quota", "limit reached")):
        return f"{label} has reached its usage limit. Wait for the reset or pick another engine."
    if any(w in low for w in ("log in", "login", "unauthorized", "authenticate", "api key")):
        return f"{label} is not signed in. Run `{engine}` once in a terminal, sign in, then retry."
    if "unknown option" in low or "unexpected argument" in low:
        return f"This version of {label} is too old. Update it, then retry."
    last = text.strip().splitlines()[-1][:200] if text.strip() else "it gave no answer"
    return f"{label} stopped: {last}"


def ask(engine, model, prompt, web=False, timeout=420):
    if engine == "ollama":
        return ask_ollama(model, prompt, timeout)
    with tempfile.TemporaryDirectory(prefix="lifeco-") as empty:
        try:
            done = subprocess.run(
                command(engine, model, web),
                input=prompt,
                cwd=empty,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout,
            )
        except FileNotFoundError:
            raise EngineError(f"{LABELS[engine]} was not found on this computer.") from None
        except subprocess.TimeoutExpired:
            raise EngineError(f"{LABELS[engine]} took too long. Try again.") from None
    if done.returncode or not done.stdout.strip():
        raise EngineError(explain(engine, done.stderr + "\n" + done.stdout))
    return done.stdout.strip()


def ask_ollama(model, prompt, timeout):
    model = model or next(iter(ollama_models() or []), "")
    if not model:
        raise EngineError(ollama_step())
    body = {"model": model, "prompt": prompt, "stream": False, "think": False}
    body["options"] = {"num_ctx": 16384, "temperature": 0}  # it reads and copies, it does not dream
    request = Request(
        f"{OLLAMA}/api/generate", json.dumps(body).encode(), {"Content-Type": "application/json"}
    )
    try:
        with urlopen(request, timeout=timeout) as reply:
            text = json.load(reply).get("response", "").strip()
    except (URLError, OSError, ValueError) as problem:
        if ollama_models() is None:
            raise EngineError(ollama_step()) from None
        raise EngineError(f"Ollama stopped: {str(problem)[:160]}") from None
    if not text:
        raise EngineError(f"{model} gave an empty answer. Try another model.")
    return text


def first_object(text):
    """The first complete JSON object in an answer, or None."""
    start = text.find("{")
    while start >= 0:
        try:
            value, _ = json.JSONDecoder(strict=False).raw_decode(text[start:])
            if isinstance(value, dict):
                return value
        except ValueError:
            pass
        start = text.find("{", start + 1)
    return None


def ask_json(ask_once, needs):
    """Get a JSON object with the given keys, and give the engine a second chance."""
    for extra in ("", "Your last answer could not be read. Reply with the JSON object only."):
        value = first_object(ask_once(extra))
        if value is not None and all(key in value for key in needs):
            return value
    raise EngineError("The answer could not be read twice in a row. A larger model may help.")
