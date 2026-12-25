# Security

A private detail that reaches an outside AI without your approval is the worst bug this program can have.

**Report a problem** through [a private report](https://github.com/lifeco25/life.co/security/advisories/new). Please do not open a public issue for it, and do not include anyone's real papers.

## What the program promises

Each line has a test, most of them in [`tests/test_walls.py`](tests/test_walls.py).

- A private paper, and anything written from it, is only read by an AI on this computer. The check sits in front of every call, in [`lifeco/walls.py`](lifeco/walls.py). If something is about to go wrong, the call does not happen.
- "On this computer" means Ollama on this machine. Ollama's cloud models and an Ollama on another machine do not count.
- A team can open its own papers. It cannot open another team's. The front office gets the notes that teams write.
- Every call made inside a room stays on this computer, whatever it is about. Until you press Send, an outside AI has seen your question and the front office's open papers, and nothing else.
- A note that would leave this computer waits until you have read it. The outside AI gets the text you approved, unchanged.
- Nothing goes to the web except questions you have read.
- Everything that goes to an AI outside is written down, word for word, in `company/left.jsonl`.
- No AI gets access to your files, a shell or your browser. It is sent text and it answers with text. Claude Code gets web search for the questions you cleared, and nothing else.
- A team is a text file. It cannot run code.
- The page can only be reached from your own computer, and other websites cannot send it orders.

## What it does not promise

- **The black bars will miss things.** Code reliably finds names, numbers and phrases copied from your papers. What is said in other words, such as "you are seeing a heart doctor", is up to a second look by a small local model, which is good but not certain. Read the notes before you send them.
- **The walls are in the program, not in the operating system.** All teams run as you, on your account. Another program on your computer can read the folder. Turn on disk encryption, and see "Not built yet" in the README.
- **What you open up is open.** The AI company you choose receives your question, your open papers and the notes you sent, under its own privacy terms.
- **A team file is not a private paper.** Its text is part of the instructions, so do not write secrets in it.
- For Codex, the switches that turn off its shell are set, but have not been checked in a full meeting yet.
