"""Start life.co: python3 start.py"""

import os
import sys

if sys.version_info < (3, 10):
    sys.exit("life.co needs Python 3.10 or newer. Get it from https://www.python.org/downloads/")

import webbrowser
from pathlib import Path

from lifeco.server import serve


def main():
    # Everything about you is in this one folder. It can be anywhere, and Git never sees it.
    home = os.environ.get("LIFECO_COMPANY") or Path(__file__).resolve().parent / "company"
    server = serve(Path(home).expanduser())
    address = f"http://127.0.0.1:{server.server_address[1]}"
    print(
        f"\n  life.co is open at {address}\n  Close this window or press Ctrl+C to stop.\n",
        flush=True,
    )
    if "--no-browser" not in sys.argv:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Closed. Everything is saved in the company folder.")


if __name__ == "__main__":
    main()
