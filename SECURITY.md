# Security

life.co reads private files, so a leak matters more here than a crash.

**Report a problem** through [a private report](https://github.com/lifeco25/life.co/security/advisories/new). Please do not open a public issue for it, and do not include anyone's real files.

What the program promises:

- No colleague gets both your private portrait and the web.
- Nothing goes to the web before you have seen the exact words.
- AI engines run without access to your files or a shell. The one exception is a PDF that nothing else can read: Claude Code may open that single file, copied into an empty folder. For Codex, the switches that turn off its shell are set, but have not been checked in a full meeting yet.
- The page is only reachable from your own computer, and other websites cannot send it orders.

What it does not promise:

- The filter for emails, phone numbers and ID numbers can miss some.
- The AI company you choose receives the text you give your staff. Its own privacy terms apply.
- Other programs and people using your computer account can read the folder.
