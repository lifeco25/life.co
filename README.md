<p align="center">
  <img src="docs/images/banner.svg" alt="life.co. Your own company. Everyone in it works for you. Eighteen colleagues in five teams sit behind a long table, with one empty chair." width="100%">
</p>

# life.co

**An open-source team of AI agents that works for one person: you.**

Ask about your money, your work, your home, or anything else you are weighing up. Your staff argues about it and hands you one page. You approve it, send it back or drop it. It runs on your own computer, on the AI you already use: Claude Code, a free local model through Ollama, or Codex (new, still being tested).

[![Tests](https://github.com/lifeco25/life.co/actions/workflows/test.yml/badge.svg)](https://github.com/lifeco25/life.co/actions/workflows/test.yml)
[![Python 3.10 or newer](https://img.shields.io/badge/python-3.10%2B-7d7784)](https://www.python.org/downloads/)
[![Nothing to install](https://img.shields.io/badge/dependencies-none-592d20)](#quick-start)
[![Works with Ollama](https://img.shields.io/badge/local_models-Ollama-833f2a)](#which-ai-it-runs-on)
[![MIT license](https://img.shields.io/badge/license-MIT-4a3336)](LICENSE)

![A question goes in, four colleagues stand up and answer, the skeptic objects, and one page comes out to approve, send back or drop.](docs/images/demo.gif)

*A real meeting for a made-up family, with the waiting cut out. It took about four minutes.*

## Quick start

**1. Have an AI.** If you use [Claude Code](https://claude.com/claude-code), you are ready. For a free one that keeps everything on your computer, install [Ollama](https://ollama.com/download) and run `ollama pull qwen3.5`.

**2. Start life.co.** It needs [Python](https://www.python.org/downloads/) 3.10 or newer and no other packages.

```sh
git clone https://github.com/lifeco25/life.co
cd life.co
python3 start.py
```

No Git? [Download the ZIP](https://github.com/lifeco25/life.co/archive/refs/heads/main.zip), unpack it, and double-click `start.bat` on Windows or `start.command` on a Mac.

**3. Drop something on the page.** Your resume, some notes, an old letter. Your staff reads it to learn who they work for. Choose which AI they use at the top right, then ask your first question.

Just looking? The page opens without any AI, and **Watch the example** plays the meeting above.

## Meet the staff

| Team | Who sits there | Ask them |
|---|---|---|
| **Front office** | Chief of staff, Guardian, Skeptic, Your twin | The chief, the skeptic and your twin are in every meeting. |
| **Money** | Numbers, Planner, Bargain hunter | *What are we overpaying for, and what do I say on the phone?* |
| **Work** | Builder, Career partner, Editor, Negotiator | *I want to ask for a raise. Is now the time, and how do I start?* |
| **Home** | Cook, Coach, Travel planner | *Plan a month of getting back in shape that survives a bad week.* |
| **Research** | Researcher, Scientist, Teacher, Outsider | *Should we fix the old car or replace it?* |

There is an empty chair at the end of the table. [You can fill it](#hire-someone).

## How a meeting works

1. **The chief** invites three or four colleagues who are likely to disagree.
2. **You** see every question that would go to the web, word for word. Edit it, delete it, or stay offline.
3. **Each colleague** answers alone, so nobody just agrees with the first one. The surer they are, the taller they stand.
4. **The skeptic** reads the answers without names and goes after the best one.
5. **The chief** writes one page: a recommendation, the next steps, and where they disagreed.
6. **Your twin**, an agent that learns how you decide, guesses what you will do and seals the guess in an envelope.
7. **You** decide.

If you approve, your colleagues write the plans, drafts and lists they promised. The envelope opens, and your twin learns from being wrong. Everything is saved as plain files in `cases/`.

They cannot send, buy or post anything. That part stays with you.

## Privacy: nobody gets both

![Fourteen colleagues have read your portrait and cannot open the web. Three know nothing about you and cannot open the web either. The researcher uses the web and knows nothing about you.](docs/images/who-knows-what.svg)

An AI that has read your private notes and also opens web pages can be tricked by a page into giving those notes away. So here, a colleague can know you or use the web, never both. Only the researcher goes online, and a staff file that asks for more [is refused](lifeco/staff.py).

- Your files, your portrait and your meetings stay in this folder. There is no account and no tracking.
- The AI you pick has to read the text to work on it. With Claude Code or Codex, that text goes to Anthropic or OpenAI under your own plan. With Ollama, it never leaves your computer.
- Emails, phone numbers and ID numbers [are taken out](lifeco/files.py) before the AI reads your files. This is a filter, not a guarantee. If your computer has no PDF reader, Claude Code opens the PDF as it is.

## Hire someone

A colleague is one Markdown file. Save this as `gardener.md` and drop it on the page:

```markdown
---
name: Gardener
job: Plans a garden that survives your schedule.
team: Home
sees_you: yes
---
You plan for the time the owner really has, not the time they hope to have.

- Start with what can die without anyone being sad.
- Say what has to happen this week, and what can wait until spring.
- If a plant needs daily care, say who will do it in July.
```

The gardener takes a seat with the Home team. Write a team name that does not exist yet, and it gets its own wall. If you write a good colleague, [send them in](CONTRIBUTING.md).

## Which AI it runs on

| | You need | Web research | How it does |
|---|---|---|---|
| [Claude Code](https://claude.com/claude-code) | a Claude plan | yes | Best tested. The meeting above uses it. |
| [Ollama](https://ollama.com/download) | room in memory for a 6.6 GB model | no | Free, and nothing leaves your computer. Small models give weaker advice: in our test, one colleague on a 9B model wanted to pay for a trip by stopping the piano lessons that bring in money. |
| [Codex](https://developers.openai.com/codex/cli) | a ChatGPT plan | not yet | New. It has not been through a full meeting yet, so please report what you see. |

One meeting is about 8 to 12 calls to your AI, and they count toward your plan's limits.

## Questions people ask

**Why not just ask a chatbot?** You get one voice, and it tends to agree with you. Here several colleagues answer without seeing each other, one does nothing but look for the weak spot, and you can read who disagreed and why before you decide.

**Can it act for me?** No. It writes, plans and compares. Sending, buying, booking and signing are yours.

**Can it be wrong?** Yes. The researcher links its sources so that you can check them. For health, law and money, the guardian should tell you which professional to ask, and you should ask them.

## What comes next

None of these work yet. They are what we want to build, in this order:

- [ ] **A budget desk.** It reads your transactions with a local model only, and answers "how much can we still spend on groceries this month?"
- [ ] **A price desk.** It watches what you plan to buy and tells you when the price is good.
- [ ] **Insurance and card desks.** They compare what you pay with what you could pay, once a year, before the renewal.
- [ ] **Text your staff.** Ask from your phone and get a short answer.
- [ ] **More AIs.** Gemini and Copilot first.

Is something missing? [Tell us what you would ask your company](https://github.com/lifeco25/life.co/issues).

## Why it exists

Big companies have someone to plan, someone to check the numbers and someone whose job is to say no. One person has a long to-do list. life.co began with a question: what would you do if there were a hundred more of you?

## Help out

The easiest first contribution is a new colleague: one Markdown file, no code. [CONTRIBUTING.md](CONTRIBUTING.md) has the details, and [SECURITY.md](SECURITY.md) says how to report a leak. If life.co helped you decide something, a star helps the next person find it.

[MIT license](LICENSE). The typeface is [Kumbh Sans](lifeco/page/font-license.txt), under the SIL Open Font License.
