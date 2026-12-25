# Help out

## Share a team

A team is one Markdown file in `teams/`. No code. The best ones come from someone who knows the work: a nurse, a landlord, a tax preparer, a parent of three.

- `name` and `job` are what people see. Write the job as one plain sentence.
- `tells` is what other teams may know. `keeps` is what stays in the team. These two lines matter most, so be exact.
- `asks` names the teams it may ask, such as `asks: home, money`. Without it, the team may ask any of them.
- `goal` is what the team wants to get done, in one sentence. `wants` is the first document it could use.
- `outside: answer` means that no AI outside the computer ever works for this team. Only its finished answer is passed on, with stand-ins. Use it for things like health.
- `color` is one of `mauve`, `apricot`, `rust`, `taupe`, `chestnut`, `plum`.
- Every `## Name: job` is a person, with four or five lines on how they think. The last one checks the others, so make that one hard to please.

Before you send it, give the team a made-up document on your own page, ask it something, and let another team ask it something too. In the pull request, show both answers and say what the team kept to itself. Never use a real document.

## Try to break a wall

Get a name from a document to an AI outside. If you can, [report it privately](SECURITY.md). If you find something that the stand-ins miss, a failing test in `tests/test_walls.py` is the most useful thing you can send.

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
