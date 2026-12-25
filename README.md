<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img src="docs/images/logo.svg" alt="life.co" height="92">
  </picture>
</h1>

<p align="center">
  <strong>The company that works for you.</strong><br>
  Teams of AI agents for your own life. Your private papers stay on your computer.
</p>

<p align="center">
  <a href="https://github.com/lifeco25/life.co/actions/workflows/test.yml"><img src="https://github.com/lifeco25/life.co/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://www.python.org/downloads/"><img src="https://img.shields.io/badge/python-3.10%2B-7d7784" alt="Python 3.10 or newer"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/dependencies-none-833f2a" alt="Nothing to install"></a>
  <a href="#which-ai-it-uses"><img src="https://img.shields.io/badge/local_models-Ollama-6a625b" alt="Local models through Ollama"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4a3336" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/images/banner.png" alt="Five people from five teams, each holding up a sheet of paper. Some words on the sheets are crossed out." width="100%">
</p>

What if you had an entire company working for you? One team would know your money, another your health, and a third would look after the house. You would ask a question, the right people would talk it over, and you would get one page to say yes or no to.

To be any good, they would have to read your bank statements and your doctor's notes. Most people do not want to upload those. So in life.co, a model on your own computer reads them and writes a short note. You read the note and cross out what you like. Then a smarter model, such as Claude, works from the note.

![A question is asked. Three teams read their private papers on this computer and hold up their notes, with names, balances and medical details crossed out. After the owner sends the notes, Claude writes one page to approve, send back or drop.](docs/images/demo.gif)

*This is a recorded meeting for a made-up family, with the waiting cut out. The script it wrote for a phone call said "Rent or mortgage: [blank]", and the model at home filled in the number.*

## Quick start

**1. Get a model for your own computer.** Install [Ollama](https://ollama.com/download) and run `ollama pull qwen3.5`. It needs about 7 GB of memory.

**2. Start life.co.** With [uv](https://docs.astral.sh/uv/), one line downloads and starts it. uv brings its own Python if you have none.

```sh
uvx --from git+https://github.com/lifeco25/life.co lifeco
```

With pipx, run `pipx run --spec git+https://github.com/lifeco25/life.co lifeco`. Started this way, life.co keeps your papers in a folder called `lifeco` in your home folder, and the first start says where it is. If something is missing, such as Ollama, the terminal says what to do next.

You can also get the whole folder. It needs [Python](https://www.python.org/downloads/) 3.10 or newer and no other packages.

```sh
git clone https://github.com/lifeco25/life.co
cd life.co
python3 start.py
```

Without Git, [download the ZIP](https://github.com/lifeco25/life.co/archive/refs/heads/main.zip), unpack it, and double-click `start.bat` on Windows or `start.command` on a Mac.

**3. Drop a paper on a team.** A bank export goes to Money and a lab result to Health. Then ask your first question.

If you have [Claude Code](https://claude.com/claude-code) or [Codex](https://developers.openai.com/codex/cli), choose it on the page and it writes the answers. Without one, the model on your computer does everything.

You can look around first. The page opens without any AI, and **Watch an example** plays the meeting above.

## How a question gets answered

1. The front office picks two or three teams and asks each for what it needs.
2. In each team, the model on your computer reads the private papers one at a time and writes down the facts that matter, such as a date, a limit or a cost. Bank lines are added up by ordinary code.
3. The notes come to you. Names, numbers and phrases from your papers are already crossed out, and the local model has looked a second time for anything that gives you away in other words. Click a word to hide it or show it.
4. The smarter model reads your question, the notes you sent and any paper you marked as open. One person on each team answers, another checks the answer, and a skeptic argues against the result.
5. You get one page. Approve it, send it back or drop it.
6. The local model fills in the names and amounts that the smarter model left blank. It has to quote your paper for each one. If it cannot, the blank stays.

| | Your private papers | The notes you sent | The web |
|---|---|---|---|
| **The model on your computer** | reads them, one team at a time | reads them | no access |
| **Claude or Codex** | no access | reads them | no access |
| **Research team** | no access | no access | searches for the questions you approved |

The page keeps a list called **What Claude has read**. It holds every text that was sent, word for word, and you can search it for your name. We found a mistake of our own there before the first release: the names of a few spending categories had been sent before anyone approved them. There is a test for that now.

You can also keep a whole question on your computer. Switch that on before you ask.

## Why the teams are separate

Agents that work together send each other messages that no person reads. In [a benchmark from 2026](https://arxiv.org/abs/2602.11510), private details leaked in 68.8% of the messages between agents, and in 27.2% of the final answers.

In life.co, Money cannot open what Health knows, and teams do not talk to each other. They write notes, and you can read all of them.

Local models will keep getting better. For now, [the ones that fit on a laptop are about 11 months behind the best ones](https://epoch.ai/data-insights/laptop-open-models-eci-gap), according to Epoch AI, and that gap has grown. They read a bank statement well enough today, and a harder question still goes better with a larger model. When the model on your computer is good enough for you, choose it for everything.

## The teams

| Team | Looks after | Its notes may say | They leave out |
|---|---|---|---|
| **Money** | income, bills, taxes, what you overpay for | monthly totals, what is left, what a choice would cost | shops, single payments, account numbers, balances |
| **Work** | jobs, raises, hard conversations, writing | what you can show for yourself, what to ask for | coworkers, pay slips, contracts, anything confidential |
| **Home** | the house, the car, trips, family | dates that work, what has to be done | names, addresses, school and travel details |
| **Health** | training, sleep, food, questions for your doctor | what you can do now, and what to avoid | diagnoses, medicines, test results, doctors |
| **Research** | looks things up on the web | facts, with links | |
| **Front office** | runs the meeting and writes your page | | |

Health only ever uses the model on your computer, even for papers you marked as open.

## Make your own team

A team is one Markdown file. Save this as `garden.md` and drop it on the page:

```markdown
---
name: Garden
job: Plans a garden that survives your schedule.
tells: what to plant, when, and how many hours a week it takes
keeps: the address, and the weeks when nobody is home
color: taupe
---
Plan for the time the owner really has, not the time they hope to have.

## Gardener: Chooses what to grow and when.
- Start with what can die without anyone being sad.
- Say what has to happen this week, and what can wait until spring.

## Neighbor: Checks the plan against real life.
- If a plant needs daily care, ask who will do it in July.
- Cut the plan in half if it needs more than two hours a week.
```

The new team gets its own card and its own papers, and no other team can open them. The first person answers and the last one checks. A team file is text, so it cannot run anything on your computer.

Your own teams stay in your folder. If you write one that would help others, [send it in](CONTRIBUTING.md).

## It learns how you decide

When you send a page back, you say what is wrong with it. The front office turns that into a line in `what-good-looks-like.md`, and later work is checked against it. You can read and edit the file.

One colleague is your twin. Before you decide, it writes down what it thinks you will choose, and you see afterward whether it was right.

## Your files

```
company/
  papers/money/private/     read on this computer only
  papers/money/open/        Claude or Codex may read these
  teams/                    teams you made
  cases/                    every meeting, as plain files
  left.jsonl                every text that was sent
```

There is no account and no server, and nothing is tracked. Git ignores this folder, so `git pull` updates the program and leaves your papers alone. If you started life.co with `uvx` or `pipx`, the folder is `lifeco` in your home folder. To keep the folder somewhere else, such as an encrypted drive, start with `LIFECO_COMPANY=/path/to/folder python3 start.py`.

## Which AI it uses

| | Private papers | Everything else | Good to know |
|---|---|---|---|
| [Ollama](https://ollama.com/download) | yes | yes | Free. On its own it gives weaker advice. |
| [Claude Code](https://claude.com/claude-code) | no | yes, and web research | Best tested. The recorded meeting uses it with a local 9B model. |
| [Codex](https://developers.openai.com/codex/cli) | no | yes | New. It has not been through a full meeting yet, so please report what you see. |

## What it gets wrong

- **Some private details will slip past the black bars.** They catch what is copied from your papers and often what is said in other words. Read each note before you send it.
- **Local models make mistakes.** Of 153 bank lines from our made-up family, a 9B model with a few rules in code sorted 139 the way we would. It was unsure about 5 and got 9 wrong, such as a department store filed under household. You can correct `sorting.csv`, and it remembers.
- **The separation is in the program.** Other software on your computer can still read the folder. [SECURITY.md](SECURITY.md) lists what is promised, with a test for each promise.
- **It gives advice and writes drafts.** It cannot send, buy, book or sign. For taxes, law and health, it tells you what to ask a professional.

## Not built yet

- [ ] Each team in its own sandbox, enforced by the operating system
- [ ] A small local tool that fetches new bank lines
- [ ] A tax team that reads your forms at home and prepares questions for your tax preparer
- [ ] A leak test that anyone can run on any team and any local model
- [ ] llama.cpp and LM Studio

If you are working on something close to this, [open an issue](https://github.com/lifeco25/life.co/issues) and say hello.

## Help out

You do not need to write code. The best teams come from people who know the work, such as a nurse, a landlord or a tax preparer. If you do write code, try to get a private word past the bars. [CONTRIBUTING.md](CONTRIBUTING.md) explains both, and [SECURITY.md](SECURITY.md) says how to report a leak.

If life.co is useful to you, a star helps other people find it.

[MIT license](LICENSE). The typeface is [Kumbh Sans](lifeco/page/font-license.txt), under the SIL Open Font License.
