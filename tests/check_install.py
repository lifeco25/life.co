"""Start life.co the two ways a person does, and fetch what the first visit needs.

Run with: python tests/check_install.py

1. From a copy of this folder, with start.py, the way a download is started.
2. From a wheel built here and installed in a fresh virtual environment, with the lifeco command.

Both run twice, the second time from a folder with a space in its name. Nothing touches your own
home folder: each start gets a made-up one.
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
    assert example["case"]["slips"], "the example has no slips"
    return said


def check(base):
    source, home = base / "life.co", base / "home"
    shutil.copytree(ROOT, source, ignore=SKIP)

    said = visit([sys.executable, str(source / "start.py")], home, source)
    assert (source / "company" / "papers").is_dir(), "start.py did not keep papers next to itself"
    assert not (home / "lifeco").exists(), "start.py used the home folder"
    assert str(source / "company") in said, said

    wheels, env = base / "wheels", base / "env"
    venv.create(env, with_pip=True)
    bin_ = env / ("Scripts" if os.name == "nt" else "bin")
    python = bin_ / ("python.exe" if os.name == "nt" else "python")
    pip = [str(python), "-m", "pip", "-q", "--disable-pip-version-check"]
    subprocess.run([*pip, "wheel", "--no-deps", "-w", str(wheels), str(source)], check=True)
    subprocess.run([*pip, "install", "--no-index", str(next(wheels.glob("lifeco-*.whl")))], check=True)
    shutil.rmtree(source)  # the installed copy must not need this folder

    said = visit([str(bin_ / "lifeco")], home, home)
    assert (home / "lifeco" / "papers").is_dir(), "the lifeco command did not use the home folder"
    assert "made a folder" in said and str(home / "lifeco") in said, said
    assert "Your papers are in" in visit([str(python), "-m", "lifeco"], home, home)


def main():
    began = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="lifeco-check-", ignore_cleanup_errors=True) as folder:
        for name in ("plain", "with a space"):
            check(Path(folder).resolve() / name)
            print(f"ok: {name}", flush=True)
    print(f"Both took {time.monotonic() - began:.0f} s on Python {sys.version.split()[0]}, {sys.platform}.")


if __name__ == "__main__":
    main()
