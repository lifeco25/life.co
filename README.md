<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img src="docs/images/logo.svg" alt="life.co" height="92">
  </picture>
</h1>

<p align="center">
  <strong>Private AI teams for your own life.</strong><br>
  A local model reads your papers. A smarter one sees only the slips you let through.
</p>

<p align="center">
  <a href="https://github.com/lifeco25/life.co/actions/workflows/test.yml"><img src="https://github.com/lifeco25/life.co/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://www.python.org/downloads/"><img src="https://img.shields.io/badge/python-3.10%2B-7d7784" alt="Python 3.10 or newer"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/dependencies-none-833f2a" alt="Nothing to install"></a>
  <a href="#which-ai-it-uses"><img src="https://img.shields.io/badge/local_models-Ollama-6a625b" alt="Local models through Ollama"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4a3336" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/images/banner.svg" alt="A row of rooms, one for each team. Each room keeps its papers inside. White slips with black bars go through a gap to the front office, where you decide." width="100%">
</p>

The best AI models run on somebody else's computer. The questions that matter most, such as money, health, taxes and work, need papers you would never hand to a stranger. life.co keeps the two apart, and you hold the door.

![A question goes in. Three teams read their private papers with a local model. Their slips stop at the door, with names, balances and medical details blacked out. After the owner lets them through, a smarter model writes one page to approve, send back or drop.](docs/images/demo.gif)

*A real meeting for a made-up family, with the waiting cut out. Claude never learned who has the back problem or what the rent is. It wrote "Rent or mortgage: [blank]", and the local model filled in the number at home.*

## Quick start

**1. Get a local model.** Install [Ollama](https://ollama.com/download) and run `ollama pull qwen3.5`. It needs about 7 GB of memory. This is the one that reads your private papers.

**2. Start life.co.** It needs [Python](https://www.python.org/downloads/) 3.10 or newer and no other packages.

```sh
git clone https://github.com/lifeco25/life.co
cd life.co
python3 start.py
```

No Git? [Download the ZIP](https://github.com/lifeco25/life.co/archive/refs/heads/main.zip), unpack it, and double-click `start.bat` on Windows or `start.command` on a Mac.

**3. Drop a paper into a room.** A bank export goes to Money, a lab result to Health. Everything you drop is private until you say otherwise. Then ask your first question.

If you have [Claude Code](https://claude.com/claude-code) or [Codex](https://developers.openai.com/codex/cli), you can choose it for the thinking that needs no private paper. Without one, everything stays on your computer.

Just looking? The page opens without any AI, and **Watch the example** plays the meeting above.

## Who reads what

| | Your private papers | The slips you let through | The web |
|---|---|---|---|
| **Local AI**, on your computer | one team at a time | yes | no |
| **Cloud AI**, if you use one | **never** | yes | no |
| **Research team** | never | never | only the questions you have read |

1. **The front office** splits your question and asks two or three teams for what it needs.
2. **Inside each room**, a local model reads one paper at a time and writes down the facts that matter: a date, a limit, a cost. Bank lines are added up by ordinary code, not by a model.
3. **At the door**, every slip stops. Code has blacked out names, numbers and phrases from your papers, and a second look by the local model hides what gives you away in other words. You click any word to hide it or bring it back.
4. **Outside**, the smarter model puts the facts together. It works with your question, the words you approved and any paper you marked open. One person on each team answers, another one checks, and a skeptic attacks the result.
5. **You** get one page. Approve it, send it back or drop it.
6. **Back inside**, the local model fills in the names and numbers that the cloud was never shown. It has to quote the paper for each one, or the blank stays blank.

Do not take our word for it. **What has left** on the page shows every text that went to a cloud model, word for word. Type your own name into its box, and it tells you whether it ever left. That page already caught a mistake of ours before release: the names of a few spending categories had gone out before the door. Now nothing said inside a room can leave, and a test makes sure of it.

If even the question is private, mark it, and the whole meeting stays on your computer.

## Why teams, and why walls

When agents work together, they send each other messages that nobody reads, and that is where private details get out. In [a 2026 benchmark](https://arxiv.org/abs/2602.11510), 68.8% of the messages between agents leaked, compared with 27.2% of the final answers.

So here, every team works behind a wall. Money cannot see what Health knows, and the two never talk to each other. What reaches the front office is a slip that you can read. The program stays small because it does one thing, which is to guard the walls. Everything a team knows how to do is text, and you can change it.

Will local models soon make this unnecessary? [Epoch AI measured it in December 2026](https://epoch.ai/data-insights/laptop-open-models-eci-gap): models that fit on a laptop trail the best ones by 11.2 months on average, and the gap has been growing. They can read a bank statement today. For the hard thinking, you will probably want both for a while. When a local model is good enough for you, use it for everything, and nothing leaves at all.

## The teams

| Team | What it looks after | What its slips may say | What they keep back |
|---|---|---|---|
| **Money** | income, bills, taxes, what you overpay for | monthly totals, what is left, what a choice would cost | shops, single payments, account numbers, balances |
| **Work** | jobs, raises, hard conversations, writing | what you can show for yourself, what to ask for | coworkers, pay slips, contracts, anything confidential |
| **Home** | the house, the car, trips, family | dates that work, what has to be done | names, addresses, school and travel details |
| **Health** | training, sleep, food, questions for your doctor | what you can do now, and what to avoid | diagnoses, medicines, test results, doctors |
| **Research** | looks things up on the web | facts, with links | nothing, because it may not hold a private paper |
| **Front office** | runs the meeting and hands you the page | | nothing, because it only sees slips |

Health is stricter than the rest: no cloud model ever works in that room, not even on papers you marked open.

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

It gets its own room, its own papers and its own wall. The first person answers and the last one checks. A team file is only text, so it cannot run code or open a door.

Your own teams stay on your computer. If you write one that would help others, [send it in](CONTRIBUTING.md).

## It learns what good looks like

When you send a page back, you say what is wrong. The front office turns that into a line in `what-good-looks-like.md`, and from then on the checkers measure the work against it. The file is yours. You can read it, change it, and take it to another model. One colleague, your twin, guesses your decision before every meeting ends and seals the guess in an envelope, so you can see how well the company knows you.

## Your company is a folder

```
company/
  papers/money/private/     only a local model reads these
  papers/money/open/        your cloud model may read these
  teams/                    teams you made for yourself
  cases/                    every meeting, as plain files
  left.jsonl                everything that ever left
```

There is no account, no server and no tracking. Git ignores this folder, so `git pull` updates the program and never touches your papers. To keep it somewhere else, such as an encrypted drive, start with `LIFECO_COMPANY=/path/to/folder python3 start.py`.

## Which AI it uses

| | Private papers | Everything else | Good to know |
|---|---|---|---|
| [Ollama](https://ollama.com/download) | yes | yes | Free. Alone, it keeps everything at home, but the advice is weaker. |
| [Claude Code](https://claude.com/claude-code) | never | yes, and web research | Best tested. The meeting above uses it with a local 9B model. |
| [Codex](https://developers.openai.com/codex/cli) | never | yes | New. It has not been through a full meeting yet, so please report what you see. |

## Honest limits

- **You are the last check.** The black bars catch what is copied from your papers, and often what is said in other words. They will miss things. Read the slips.
- **Local models make mistakes.** On the 153 bank lines of our made-up family, a 9B model with some rules in code sorted 139 the way we would. It was unsure about 5 and got 9 wrong, such as a department store filed under household. You can correct `sorting.csv`, and it remembers.
- **The walls are in the program.** They do not protect you from other software on your computer. [SECURITY.md](SECURITY.md) lists what is promised, with a test for each promise.
- **It gives advice and drafts, nothing more.** It cannot send, buy, book or sign. For taxes, law and health, it tells you what to ask a professional.

## What comes next

None of this works yet. It is what we want to build, in this order:

- [ ] **Walls in the operating system,** so that each room runs in its own locked box.
- [ ] **Fetchers.** A small local tool that brings in new bank lines, so you do not have to export them.
- [ ] **A tax room.** Reads your forms at home and prepares the questions for your tax preparer.
- [ ] **A leak test anyone can run** against any team and any local model, with a public score.
- [ ] **More engines,** starting with llama.cpp and LM Studio.

Working on something close to this? [Open an issue](https://github.com/lifeco25/life.co/issues) and say hello.

## Help out

You do not need to write code. A good team comes from someone who knows the work, such as a nurse, a landlord or a tax preparer. If you do write code, try to break a wall. [CONTRIBUTING.md](CONTRIBUTING.md) explains both, and [SECURITY.md](SECURITY.md) says how to report a leak.

If you want private papers to stay private while AI gets smarter, a star helps other people find this.

[MIT license](LICENSE). The typeface is [Kumbh Sans](lifeco/page/font-license.txt), under the SIL Open Font License.
