"""Start life.co: python3 start.py"""

import sys

if sys.version_info < (3, 10):
    sys.exit("life.co needs Python 3.10 or newer. Get it from https://www.python.org/downloads/")

import webbrowser
from pathlib import Path

from lifeco.server import serve


def main():
    server = serve(Path(__file__).resolve().parent)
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
        print("\n  Closed. Everything is saved in this folder.")


if __name__ == "__main__":
    main()
