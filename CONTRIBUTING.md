# Help out

## Share a team

A team is one Markdown file in `teams/`. No code. The best ones come from someone who knows the work: a nurse, a landlord, a tax preparer, a parent of three.

- `name` and `job` are what people see. Write the job as one plain sentence.
- `tells` is what its notes may say. `keeps` is what they must leave out. These two lines matter most, so be exact. (The code calls a note a slip.)
- `cloud: no` means that no AI outside the computer ever works for this team. Use it when even the open part would be too much.
- `color` is one of `mauve`, `apricot`, `rust`, `taupe`, `chestnut`, `plum`.
- Every `## Name: job` is a person, with four or five lines on how they think. The last one checks the others, so make that one hard to please.

Before you send it, give the team a made-up private paper on your own page, ask it something, and read its note. In the pull request, show that note and say what the team left out. Never use a real paper.

## Try to break a wall

Get a word from a private paper to an AI outside without the owner clearing it. If you can, [report it privately](SECURITY.md). If you find something that the black bars miss, a failing test in `tests/test_walls.py` is the most useful thing you can send.

## Add an AI

Everything about engines is in [`lifeco/engine.py`](lifeco/engine.py). An engine gets text and returns text. It must run without access to files or a shell, and `is_local` must be true only when no text leaves the computer. Show in the pull request how you checked both.

## Change the code

```sh
python3 start.py --no-browser
python3 -m unittest discover tests
```

- The Python standard library only, so that nobody has to install packages.
- Keep the program small. If a team file can do it with words, leave it out of the code.
- The page loads nothing from the internet.
- Words on the page are short and plain. If something goes wrong, say what to do next.
- A change to who can see what needs a test that fails without it.

## Keep yourself out of it

Everything about you is in the `company/` folder, and Git ignores it. To be safe, keep it somewhere else and start with `LIFECO_COMPANY=~/my-company python3 start.py`. Look over screenshots and logs before you post them.
