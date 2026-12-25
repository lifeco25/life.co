<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img src="docs/images/logo.svg" alt="life.co" height="92">
  </picture>
</h1>

<p align="center">
  <strong>The company that works for you.</strong><br>
  Teams of AI agents for your own life. Your documents stay on your computer.
</p>

<p align="center">
  <a href="https://github.com/lifeco25/life.co/actions/workflows/test.yml"><img src="https://github.com/lifeco25/life.co/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://www.python.org/downloads/"><img src="https://img.shields.io/badge/python-3.10%2B-7d7784" alt="Python 3.10 or newer"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/dependencies-none-833f2a" alt="Nothing to install"></a>
  <a href="#which-ai-it-uses"><img src="https://img.shields.io/badge/local_models-Ollama-6a625b" alt="Local models through Ollama"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4a3336" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/images/banner.png" alt="Five teams of the company, each behind a white sheet that says what they are doing right now." width="100%">
</p>

What if you had an entire company working for you? One team would know your money, another your health, and a third would look after the house. They would talk to each other: Health asks Home which evening is free, and Home asks Money what is left this month. You would get one page to say yes or no to.

To be any good, they would have to read your bank statements and your doctor's notes. Most people do not want to upload those. So in life.co, a model on your own computer reads them. When a harder question needs a smarter model, such as Claude, names, accounts and medical details go out as stand-ins like `[person 1]`, and your computer puts the real ones back into the answer.

![A question is asked. Money, Home and Health read their documents and ask each other for what they need. Claude helps with the answer, and the front office brings one page to approve, send back or drop.](docs/images/demo.gif)

*This is a recorded meeting for a made-up family, with the waiting cut out.*

## Quick start

**1. Get a model for your own computer.** Install [Ollama](https://ollama.com/download) and run `ollama pull qwen3.5`. It needs about 7 GB of memory.

**2. Start life.co.** With [uv](https://docs.astral.sh/uv/), one line downloads and starts it. uv brings its own Python if you have none.

```sh
uvx --from git+https://github.com/lifeco25/life.co lifeco
```

With pipx, run `pipx run --spec git+https://github.com/lifeco25/life.co lifeco`. Started this way, life.co keeps your documents in a folder called `lifeco` in your home folder, and the first start says where it is. If something is missing, such as Ollama, the terminal says what to do next.

You can also get the whole folder. It needs [Python](https://www.python.org/downloads/) 3.10 or newer and no other packages.

```sh
git clone https://github.com/lifeco25/life.co
cd life.co
python3 start.py
```

Without Git, [download the ZIP](https://github.com/lifeco25/life.co/archive/refs/heads/main.zip), unpack it, and double-click `start.bat` on Windows or `start.command` on a Mac.

**3. Drop a document on a team.** A bank export goes to Money and a lab result to Health. Then click **Ask your company**. Type `@money` or `@health` if you want one team.

If you have [Claude Code](https://claude.com/claude-code) or [Codex](https://developers.openai.com/codex/cli), choose it on the page and it writes the answers. Without one, the model on your computer does everything.

You can look around first. The page opens without any AI, and **Watch an example** plays the meeting above.

## How a question gets answered

1. The front office picks the teams it needs and says who should check with whom.
2. In each team, the model on your computer reads that team's documents and writes down the facts that matter. Bank lines are added up by ordinary code.
3. Teams ask each other. Home knows the calendar and Money knows what is left, so nobody has to know everything. This part never leaves your computer.
4. Names, places, accounts, contacts, illnesses and medicines are swapped for stand-ins. Then the smarter model works out each team's answer, a second person on the team checks it, and a skeptic argues against the result.
5. You get one page. Approve it, send it back or drop it. If a team needs something only you know, it asks you and waits.
6. The names go back in on your computer, and the teams write what they promised: the letter, the plan, the questions for your doctor.

The page shows who is working on what, who waits for whom, what you approved, and every word the teams said to each other.

## What leaves your computer

| | Your documents | What the teams tell each other | Your question and the teams' notes | The web |
|---|---|---|---|---|
| **The model on your computer** | reads them, one team at a time | reads it | reads them | no access |
| **Claude or Codex** | no access | no access | gets them with stand-ins | no access |
| **Research team** | no access | no access | no access | searches for general questions |

Dates and rounded amounts do go out, because nobody can plan a budget without them. Health works on your computer from start to finish, and only its final advice is passed on. For a question that should not go out at all, tick **Use only the model on this computer**.

The page keeps a list called **What Claude has read**. It holds every text that was sent, word for word, and you can search it for your name. The list of stand-ins is a small table in your folder, `stand-ins.csv`, and you can add words to it.

**We are building for the day nothing has to be sent.** Today, [the models that fit on a laptop are about 11 months behind the best ones](https://epoch.ai/data-insights/laptop-open-models-eci-gap), according to Epoch AI. They read a bank statement well enough, and a harder question still goes better with a larger model. When the one on your computer is good enough for you, choose it for everything. The teams, the documents and the rules stay the same.

## Why the teams are separate

Agents that work together send each other messages that no person reads. In [a benchmark from 2026](https://arxiv.org/abs/2602.11510), private details leaked in 68.8% of the messages between agents, and in 27.2% of the final answers.

In life.co, each team has its own documents, its own way of working, and a line in its file that says what others may know and what stays in the team. Money cannot open what Health knows. It can ask, and Health answers with what its file allows. You can read all of it.

## The teams

| Team | Looks after | Others may know | Stays in the team |
|---|---|---|---|
| **Money** | income, bills, taxes, what you overpay for | monthly totals, what is left, what a choice would cost | shops, single payments, account numbers |
| **Work** | jobs, raises, hard conversations, writing | what you can show for yourself, what to ask for | coworkers, pay slips, contracts, anything confidential |
| **Home** | the house, the car, trips, family | dates that work, what has to be done | names, addresses, school and travel details |
| **Health** | training, sleep, food, questions for your doctor | what you can do now, and what to avoid | diagnoses, medicines, test results, doctors |
| **Research** | looks things up on the web | facts, with links | |
| **Front office** | runs the meeting and writes your page | | |

## Make your own team

A team is one Markdown file. Save this as `garden.md` and drop it on the page:

```markdown
---
name: Garden
job: Plans a garden that survives your schedule.
tells: what to plant, when, and how many hours a week it takes
keeps: the address, and the weeks when nobody is home
asks: home, money
goal: Something green that is still alive in August.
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

The new team gets its own card and its own documents, and no other team can open them. The first person answers and the last one checks. `asks:` names the teams it may ask, and without that line it may ask any of them. A team file is text, so it cannot run anything on your computer.

Three more lines are optional. `outside: answer` keeps the whole team on your local model, like Health. `outside: documents` lets the smarter model read the team's documents with stand-ins, which helps with long reports. `wants:` is the first document the team asks you for.

Other programs on your computer can show their work on a team's page, too. They write a small file, `board/<team>.json`, with tasks and messages.

Your own teams stay in your folder. If you write one that would help others, [send it in](CONTRIBUTING.md).

## It learns how you decide

When you send a page back, you say what is wrong with it. The front office turns that into a line in `what-good-looks-like.md`, and later work is checked against it. You can read and edit the file.

One colleague is your twin. Before you decide, it writes down what it thinks you will choose, and you see afterward whether it was right.

## Your files

```
company/
  documents/money/          one folder for each team, read on this computer
  teams/                    teams you made
  cases/                    every question, as plain files
  stand-ins.csv             who is who: which name goes out as [person 1]
  left.jsonl                every text that was sent
```

There is no account and no server, and nothing is tracked. Git ignores this folder, so `git pull` updates the program and leaves your documents alone. If you started life.co with `uvx` or `pipx`, the folder is `lifeco` in your home folder. To keep the folder somewhere else, such as an encrypted drive, start with `LIFECO_COMPANY=/path/to/folder python3 start.py`.

## Which AI it uses

| | Your documents | The harder thinking | Good to know |
|---|---|---|---|
| [Ollama](https://ollama.com/download) | yes | yes | Free. On its own it gives weaker advice. |
| [Claude Code](https://claude.com/claude-code) | no | yes, and web research | Best tested. The recorded meeting uses it with a local 9B model. |
| [Codex](https://developers.openai.com/codex/cli) | no | yes | New. It has not been through a full meeting yet, so please report what you see. |

## What it gets wrong

- **Some private details will slip through.** Code finds names and numbers that stand in your documents, and the local model looks for the rest. It misses things, and a story can give you away without a single name. Look at **What Claude has read** now and then, and tell us what you find.
- **Local models make mistakes.** Of 153 bank lines from our made-up family, a 9B model with a few rules in code sorted 139 the way we would. It was unsure about 5 and got 9 wrong, such as a department store filed under household. You can correct `sorting.csv`, and it remembers.
- **The separation is in the program.** Other software on your computer can still read the folder. [SECURITY.md](SECURITY.md) lists what is promised, with a test for each promise.
- **It gives advice and writes drafts.** It cannot send, buy, book or sign. For taxes, law and health, it tells you what to ask a professional.

## Not built yet

- [ ] Each team in its own sandbox, enforced by the operating system
- [ ] A small local tool that fetches new bank lines
- [ ] A tax team that reads your forms at home and prepares questions for your tax preparer
- [ ] A leak test that anyone can run on any team and any local model
- [ ] Teams that start on their own, such as Money on the day before rent is due
- [ ] llama.cpp and LM Studio

If you are working on something close to this, [open an issue](https://github.com/lifeco25/life.co/issues) and say hello.

## Help out

You do not need to write code. The best teams come from people who know the work, such as a nurse, a landlord or a tax preparer. If you do write code, try to get a name past the stand-ins. [CONTRIBUTING.md](CONTRIBUTING.md) explains both, and [SECURITY.md](SECURITY.md) says how to report a leak.

If life.co is useful to you, a star helps other people find it.

[MIT license](LICENSE). The typeface is [Kumbh Sans](lifeco/page/font-license.txt), under the SIL Open Font License.
