"""Start life.co. The `lifeco` command runs this, and so does start.py in a downloaded folder."""

import os
import sys
import webbrowser
from pathlib import Path

from . import engine
from .server import serve


def main(home=None):
    # Everything about you is in this one folder. It can be anywhere, and Git never sees it.
    home = Path(os.environ.get("LIFECO_COMPANY") or home or Path.home() / "lifeco").expanduser()
    new = not home.exists()
    server = serve(home)
    address = f"http://127.0.0.1:{server.server_address[1]}"
    print(f"\n  life.co is open at {address}", flush=True)
    print(f"  {'life.co made a folder for your documents:' if new else 'Your documents are in'} {home}\n")
    for step in engine.setup(engine.found()):
        print(f"  {step['next']}\n  {step['until']}\n")
    print("  Close this window or press Ctrl+C to stop.\n", flush=True)
    if "--no-browser" not in sys.argv:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Closed. Everything is saved in the company folder.")


if __name__ == "__main__":
    main()
