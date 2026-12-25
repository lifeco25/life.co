# Security

A name, an account or a medical detail that reaches an outside AI is the worst bug this program can have.

**Report a problem** through [a private report](https://github.com/lifeco25/life.co/security/advisories/new). Please do not open a public issue for it, and do not include anyone's real documents.

## What the program promises

Each line has a test, most of them in [`tests/test_walls.py`](tests/test_walls.py).

- A document, and anything written from it, is only read by an AI on this computer. The check sits in front of every call, in [`lifeco/walls.py`](lifeco/walls.py). If something is about to go wrong, the call does not happen.
- "On this computer" means Ollama on this machine. Ollama's cloud models and an Ollama on another machine do not count.
- There is one way out, the function `scrub()`. It swaps names, accounts, contacts, places and medical details for stand-ins such as `[person 1]`, and rounds amounts of money. Code looks for what stands in your documents, and the model on your computer looks for the rest. If that model fails, the question stops and nothing is sent.
- Without a model on this computer, documents stay closed, and only code scrubs your question.
- Your question goes through the same step. The names are put back on your computer.
- A team can open its own documents. It cannot open another team's. It can ask, and the other team answers on this computer.
- What teams say to each other is read by an AI on this computer. An outside AI gets the result, with stand-ins.
- A team with `outside: answer`, such as Health, thinks on this computer only. Its finished answer is passed on with stand-ins.
- A question you keep on this computer is never sent, and later questions do not mention it.
- A web search that would need a name is not made.
- Everything that goes to an AI outside is written down, word for word, in `company/left.jsonl`.
- No AI gets access to your files, a shell or your browser. It is sent text and it answers with text. Claude Code gets web search for general questions, and nothing else.
- A team is a text file. It cannot run code.
- The page can only be reached from your own computer, and other websites cannot send it orders.

## What it does not promise

- **Scrubbing will miss things.** Code reliably finds names and long numbers that stand in your documents. A name that stands nowhere, or something said in other words, such as "the doctor for your heart", is up to a small local model, which is good but not certain. Nobody asks you before a text is sent, so look at **What Claude has read** and tick **Use only the model on this computer** for what must not go out.
- **Stand-ins do not make you anonymous.** Dates, rounded amounts and the story itself are sent, because the answer depends on them.
- **The walls are in the program, not in the operating system.** All teams run as you, on your account. Another program on your computer can read the folder. Turn on disk encryption, and see "Not built yet" in the README.
- **What is sent is sent.** The AI company you choose receives the scrubbed text under its own privacy terms.
- **A team file is not a private document.** Its text is part of the instructions, so do not write secrets in it.
- For Codex, the switches that turn off its shell are set, but have not been checked in a full meeting yet.
