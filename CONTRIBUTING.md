# Help out

## Add a colleague

One Markdown file in `staff/`. No code. The page draws a face for them from their file name, and always the same one. To choose the face yourself, add a line to `CAST` in [`lifeco/page/art.js`](lifeco/page/art.js).

- `name` and `job` are what people see. Write the job as one plain sentence.
- `sees_you` is `yes` if they need your portrait. The best critics do not. Only the researcher goes online, so leave `web` out.
- `team` is where they sit: `Front office`, `Money`, `Work`, `Home` or `Research`. A new name makes a new team.
- Below the second `---`, say how they think, in four or five lines. The best ones disagree with the staff that is already there.

Before you send it, drop the file on your own page and hold a meeting where it matters. In the pull request, tell us the question you asked and what this colleague said that nobody else did. Use a made-up question if the real one is private.

## Add an AI

Everything about engines is in [`lifeco/engine.py`](lifeco/engine.py). Text goes in, text comes out. Gemini and Copilot are not supported yet and would help many people.

An engine must run without access to files or a shell. It only goes on the web when it is called with `web=True`. Show in the pull request how you checked that.

## Change the code

```sh
python3 start.py --no-browser
python3 -m unittest discover tests
```

- The Python standard library only. Nothing to install is the point.
- The page loads nothing from the internet.
- Words on the page are short and plain. If something goes wrong, say what to do next.
- A change to who can see what needs a test.

## Keep yourself out of it

Your files, portrait and meetings are in `you/` and `cases/`, and Git ignores both. Look over screenshots and logs before you post them.
