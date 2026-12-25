"""Start life.co: python3 start.py"""

import sys

if sys.version_info < (3, 10):
    sys.exit("life.co needs Python 3.10 or newer. Get it from https://www.python.org/downloads/")

from pathlib import Path

from lifeco.__main__ import main

if __name__ == "__main__":
    main(Path(__file__).resolve().parent / "company")
