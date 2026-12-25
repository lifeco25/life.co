"""Start life.co the two ways a person does, and fetch what the first visit needs.

Run with: python tests/check_install.py

1. From a copy of this folder, with start.py, the way a download is started.
2. From a wheel built here and installed in a fresh virtual environment, with the lifeco command.

Both run twice, the second time from a folder with a space in its name. The wheel is built once,
in that folder, and goes into a fresh virtual environment in each. Nothing touches your own home
folder: each start gets a made-up one.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import venv
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
TEAMS = {"front-office", "health", "home", "money", "research", "work"}
SKIP = shutil.ignore_patterns(".git", "company", "dist", "build", "__pycache__", ".ruff_cache", ".venv")


def fetch(address, path, token=""):
    with urlopen(Request(address + path, headers={"X-Lifeco": token}), timeout=10) as reply:
        return reply.read()


def visit(line, home, cwd):
    """Start life.co, fetch the page, the teams and the example, then stop it. Returns what it printed."""
    env = {**os.environ, "HOME": str(home), "USERPROFILE": str(home), "PYTHONUNBUFFERED": "1"}
    env.pop("LIFECO_COMPANY", None)
    home.mkdir(parents=True, exist_ok=True)
    run = subprocess.Popen(
        [*line, "--no-browser"], cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
    )
    timer = threading.Timer(60, run.kill)
    timer.start()
    said = ""
    try:
        while "Ctrl+C" not in said:
            out = run.stdout.readline()
            if not out:
                raise SystemExit(f"{line} stopped before it was ready:\n{said}")
            said += out
        address = re.search(r"open at (http://127\.0\.0\.1:\d+)", said)[1]
        page = fetch(address, "/").decode()
        token = re.search(r'name="lifeco" content="([^"]+)"', page)[1]
        state = json.loads(fetch(address, "/api/state", token))
        example = json.loads(fetch(address, "/api/example", token))
        for name in re.findall(r'(?:src|href)="/?([a-z0-9-]+\.[a-z0-9]+)"', page):
            fetch(address, "/" + name)
    finally:
        timer.cancel()
        run.terminate()
        run.wait(10)
    found = {t["key"] for t in state["teams"]}
    assert found == TEAMS, f"teams: {found}"
    assert example["frames"], "the example has no meeting"
    return said


def pip(env):
    """pip in a fresh virtual environment, made on first use."""
    python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.exists():
        venv.create(env, with_pip=True)
    return [str(python), "-m", "pip", "-q", "--disable-pip-version-check"]


def check(base, wheel):
    source, home, env = base / "life.co", base / "home", base / "env"
    said = visit([sys.executable, str(source / "start.py")], home, source)
    assert (source / "company" / "documents").is_dir(), "start.py did not keep documents next to itself"
    assert not (home / "lifeco").exists(), "start.py used the home folder"
    assert str(source / "company") in said, said

    subprocess.run([*pip(env), "install", "--no-index", str(wheel)], check=True)
    shutil.rmtree(source)  # the installed copy must not need this folder

    python = pip(env)[0]
    said = visit([str(Path(python).parent / "lifeco")], home, home)
    assert (home / "lifeco" / "documents").is_dir(), "the lifeco command did not use the home folder"
    assert "made a folder" in said and str(home / "lifeco") in said, said
    assert "Your documents are in" in visit([python, "-m", "lifeco"], home, home)


def main():
    began = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="lifeco-check-", ignore_cleanup_errors=True) as folder:
        bases = [Path(folder).resolve() / name for name in ("plain", "with a space")]
        for base in bases:
            shutil.copytree(ROOT, base / "life.co", ignore=SKIP)
        # One wheel for both, built in the folder with a space, because a home folder can have one.
        spaced = bases[-1]
        subprocess.run(
            [*pip(spaced / "env"), "wheel", "--no-deps", "-w", folder, str(spaced / "life.co")], check=True
        )
        wheel = next(Path(folder).glob("lifeco-*.whl"))
        for base in bases:
            check(base, wheel)
            print(f"ok: {base.name}", flush=True)
    print(f"Both took {time.monotonic() - began:.0f} s on Python {sys.version.split()[0]}, {sys.platform}.")


if __name__ == "__main__":
    main()
