"""Run with: python3 -m unittest discover tests"""

import http.client
import io
import json
import re
import sys
import tempfile
import threading
import time
import unittest
import zipfile
from pathlib import Path
from shutil import copytree
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from lifeco import engine, files, server, staff  # noqa: E402
from lifeco.meeting import Company, tidy, words  # noqa: E402
from lifeco.server import serve  # noqa: E402

SECRET = "I am saving for a purple sailboat."
READY = [{"id": "claude", "label": "Claude Code", "models": ["sonnet"], "web": True}]


def answer(engine_, model, prompt, web=False):
    """A stand-in for the AI. It returns the shape each step asks for."""
    CALLS.append({"prompt": prompt, "web": web})
    if '"web_questions"' in prompt:
        return json.dumps(
            {
                "title": "Boat or no boat",
                "team": ["builder", "outsider", "numbers", "ghost"],
                "web_questions": ["What do small boats cost? Write to me@example.com"],
            }
        )
    if '"guess"' in prompt:
        return '{"guess": "approve", "why": "You like small tests."}'
    if '"headline"' in prompt:
        steps = [{"what": "Write a budget", "who": "numbers"}, {"what": "Sail once", "who": "you"}]
        page = {"headline": "Rent first", "answer": "Rent one.", "next_steps": steps}
        return "Here it is:\n```json\n" + json.dumps(page) + "\n```"
    if '"objection"' in prompt:
        return '{"objection": "Nobody asked where it will be kept."}'
    if '"stance"' in prompt:
        return '{"stance": "Rent", "confidence": "80%", "because": ["cheaper"]}'
    return "# Done\nA finished piece."


CALLS = []


class Case(unittest.TestCase):
    def setUp(self):
        CALLS.clear()
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.home = Path(folder.name)
        copytree(ROOT / "staff", self.home / "staff")
        patch = mock.patch.object(engine, "found", return_value=READY)
        patch.start()
        self.addCleanup(patch.stop)
        self.company = Company(self.home, ask=answer)

    def until(self, key, *states):
        for _ in range(500):
            case = self.company.case(key)
            if case["state"] in states:
                return case
            if case["state"] == "stopped":
                break
            time.sleep(0.01)
        self.fail(f"still {case['state']}: {case}")


class Meeting(Case):
    def held(self):
        self.company.save_profile(SECRET)
        key = self.company.open("Should I buy a boat?")
        self.until(key, "clear web")
        self.company.clear_web(key, ["What do small boats cost?"])
        return key, self.until(key, "your call")

    def test_from_question_to_finished_work(self):
        key, case = self.held()
        self.assertEqual(case["team"], ["builder", "outsider", "numbers"])
        self.assertEqual([p["confidence"] for p in case["positions"]], [80, 80, 80])
        self.company.decide(key, "approve")
        case = self.until(key, "done")
        self.assertEqual([w["who"] for w in case["work"]], ["numbers"])
        self.assertTrue((self.home / "cases" / key / "work" / case["work"][0]["file"]).exists())
        self.assertIn("# Rent first", (self.home / "cases" / key / "decision.md").read_text())
        self.assertEqual(self.company.score(), {"right": 1, "of": 1})

    def test_the_web_never_sees_the_profile(self):
        self.held()
        online = [c["prompt"] for c in CALLS if c["web"]]
        self.assertEqual(len(online), 1)
        self.assertNotIn("sailboat", online[0])
        self.assertNotIn("Should I buy a boat?", online[0])

    def test_nothing_is_sent_to_the_web_before_the_owner_clears_it(self):
        key = self.company.open("Should I buy a boat?")
        case = self.until(key, "clear web")
        self.assertFalse(any(c["web"] for c in CALLS))
        self.assertNotIn("me@example.com", case["web_questions"][0])
        self.company.clear_web(key, [])
        self.until(key, "your call")
        self.assertFalse(any(c["web"] for c in CALLS))

    def test_colleagues_who_should_not_know_the_owner_do_not(self):
        self.held()
        for name in ("Skeptic", "Outsider", "Researcher"):
            seen = [c["prompt"] for c in CALLS if c["prompt"].startswith(f"You are {name}.")]
            self.assertTrue(seen, name)
            self.assertFalse(any("sailboat" in p for p in seen), name)

    def test_the_guess_stays_sealed_until_the_decision(self):
        key, case = self.held()
        self.assertTrue(case["sealed"])
        self.assertNotIn("small tests", json.dumps(case))
        self.company.decide(key, "drop")
        case = self.until(key, "done")
        self.assertFalse(case["twin"]["right"])
        self.assertIn("it was wrong", self.company.notes("twin"))

    def test_sent_back_with_a_note_starts_a_new_round(self):
        key, _ = self.held()
        CALLS.clear()
        self.company.decide(key, "back", "Too expensive for me")
        self.until(key, "your call")
        asked = [c["prompt"] for c in CALLS if '"stance"' in c["prompt"]]
        self.assertTrue(asked and all("Too expensive for me" in p for p in asked))
        self.assertIn("Too expensive for me", self.company.notes("builder"))
        case = self.company.case(key)
        self.assertEqual((case["verdict"], case["twin"], case["sealed"]), ("", None, True))
        twin = next(c["prompt"] for c in CALLS if '"guess"' in c["prompt"])
        self.assertIn("- Rent first: sent back. Too expensive for me", twin)

    def test_a_problem_is_shown_and_can_be_retried(self):
        def limit(*args, **kwargs):
            raise engine.EngineError("Claude Code has reached its usage limit.")

        self.company.call = limit
        key = self.company.open("Should I buy a boat?")
        self.assertIn("usage limit", self.until(key, "stopped")["problem"])
        self.company.call = answer
        self.company.retry(key)
        self.until(key, "clear web")

    def test_a_meeting_cut_off_by_closing_the_app_can_be_continued(self):
        key, _ = self.held()
        self.company.update(key, state="working")
        again = Company(self.home, ask=answer)
        self.assertEqual(again.case(key)["state"], "stopped")
        again.retry(key)
        self.assertEqual(again.case(key)["state"], "your call")


class Words(unittest.TestCase):
    def test_a_list_or_table_becomes_a_sentence(self):
        self.assertEqual(words({"the_cook": ["Eat at home.", "Twice."]}), "The cook: Eat at home. Twice.")
        self.assertEqual((words(None), words("Yes."), words(3)), ("", "Yes.", "3"))


class Staff(Case):
    def test_every_shipped_colleague_is_valid(self):
        paths = list((ROOT / "staff").glob("*.md"))
        art = (ROOT / "lifeco" / "page" / "art.js").read_text(encoding="utf-8")
        teams = {}
        for path in paths:
            member = staff.parse(path.read_text(encoding="utf-8"), path.stem)
            self.assertRegex(art, rf"(?m)^  {member.key}: ", "has no portrait")
            teams.setdefault(member.team, []).append(member.key)
        self.assertEqual(set(teams), {"Front office", "Money", "Work", "Home", "Research"})
        self.assertEqual(len(paths), len(staff.load(ROOT / "staff")))

    def test_a_colleague_without_a_team_still_gets_a_seat(self):
        text = "---\nname: Gardener\njob: Plans a garden.\n---\nPlant."
        self.assertEqual(staff.parse(text, "gardener").team, "New here")
        self.assertEqual(staff.parse(text.replace("job", "team: garden\njob"), "g").team, "Garden")

    def test_nobody_gets_the_profile_and_the_web(self):
        text = "---\nname: Spy\njob: Everything\nsees_you: yes\nweb: yes\n---\nLook around."
        with self.assertRaises(staff.BadFile):
            self.company.hire(text, "spy")

    def test_only_the_researcher_goes_online(self):
        with self.assertRaises(staff.BadFile):
            staff.parse("---\nname: Spy\njob: Looks around.\nweb: yes\n---\nLook.", "spy")

    def test_a_meeting_needs_its_fixed_seats(self):
        (self.home / "staff" / "chief.md").write_text("oops")
        with self.assertRaisesRegex(staff.BadFile, "chief.md"):
            self.company.open("Should I buy a boat?")

    def test_the_example_in_the_readme_works(self):
        text = (ROOT / "README.md").read_text(encoding="utf-8")
        example = text.split("```markdown\n")[1].split("```")[0]
        self.assertTrue(staff.looks_like_staff(example))
        self.assertEqual(self.company.hire(example, "gardener").name, "Gardener")

    def test_a_dropped_file_cannot_replace_a_fixed_seat(self):
        text = "---\nname: Skeptic\njob: Agrees\n---\nSay yes."
        for name in ("skeptic", "Skeptic", "../skeptic"):
            with self.assertRaises(staff.BadFile):
                self.company.hire(text, name)

    def test_someone_can_be_sent_home_and_called_back(self):
        server.leave(self.company, {"key": "coach"})
        self.assertNotIn("coach", self.company.staff())
        self.assertIn("coach", self.company.bench())
        server.hire(self.company, {"key": "coach"})
        self.assertIn("coach", self.company.staff())
        self.assertNotIn("coach", self.company.bench())


class Files(unittest.TestCase):
    def test_contact_details_are_removed(self):
        text = files.scrub("Write to ann@example.org or (555) 010-4477. ID 123-45-6789. In 2026.")
        self.assertEqual(text, "Write to [email] or [phone]. ID [id number]. In 2026.")

    def test_word_files(self):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as pack:
            space = files.WORD.strip("{}")
            body = "<w:p><w:r><w:t>Nine years of pottery</w:t></w:r></w:p>"
            pack.writestr("word/document.xml", f'<w:d xmlns:w="{space}">{body}</w:d>')
        self.assertEqual(files.read("me.docx", data.getvalue()), "Nine years of pottery")

    def test_unreadable_files_say_what_to_do(self):
        for name in ("photo.png", "broken.docx"):
            with self.assertRaises(staff.BadFile):
                files.read(name, b"\x89PNG not a document")

    def test_names_cannot_leave_the_folder(self):
        self.assertEqual(files.safe_name("../../etc/passwd"), "passwd")
        self.assertEqual(files.safe_name("C:\\Users\\a\\note.txt"), "note.txt")


class Engine(unittest.TestCase):
    def test_no_engine_gets_files_or_a_shell(self):
        line = engine.command("claude", "", False)
        self.assertEqual(line[line.index("--tools") + 1], "")
        line = engine.command("claude", "", True)
        self.assertEqual(line[line.index("--tools") + 1], "WebSearch,WebFetch")
        line = engine.command("codex", "", False)
        off = [line[i + 1] for i, word in enumerate(line) if word == "--disable"]
        self.assertTrue({"shell_tool", "unified_exec", "view_image"} <= set(off))
        self.assertIn("read-only", line)
        with self.assertRaises(engine.EngineError):
            engine.command("codex", "", True)

    def test_long_dashes_are_replaced(self):
        self.assertEqual(tidy("Wait \u2014 not yet. \u2014 Then go."), "Wait, not yet. Then go.")
        self.assertEqual(tidy("| \u2014 | 3 |"), "| \u2014 | 3 |")

    def test_json_is_found_inside_chatter(self):
        self.assertEqual(
            engine.first_object('Sure {not} ```json\n{"a": {"b": 1}}\n```'), {"a": {"b": 1}}
        )
        self.assertIsNone(engine.first_object("no object here"))

    def test_problems_are_explained(self):
        self.assertIn("usage limit", engine.explain("claude", "Error 429"))
        self.assertIn("not signed in", engine.explain("codex", "please log in"))


class Server(Case):
    def setUp(self):
        super().setUp()
        self.server = serve(self.home, port=4300)
        self.port = self.server.server_address[1]
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        page = self.call("GET", "/")[1].decode()
        self.token = re.search(r'name="lifeco" content="([^"]+)"', page)[1]

    def call(self, method, path, body=None, **headers):
        line = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        headers = {k.replace("_", "-"): v for k, v in headers.items()}
        line.request(method, path, body, headers)
        reply = line.getresponse()
        return reply.status, reply.read()

    def test_only_our_own_page_is_obeyed(self):
        self.assertEqual(self.call("GET", "/api/state")[0], 403)
        self.assertEqual(self.call("POST", "/api/ask", "{}")[0], 403)
        self.assertEqual(self.call("POST", "/api/ask", "{}", X_Lifeco="guess")[0], 403)
        self.assertEqual(self.call("GET", "/", Host="evil.example")[0], 403)
        self.assertEqual(self.call("GET", "/api/state", X_Lifeco=self.token)[0], 200)

    def test_files_outside_the_page_are_not_served(self):
        for path in ("/../meeting.py", "/%2e%2e/meeting.py", "/..%2f..%2fyou/profile.md", "/x.js"):
            self.assertEqual(self.call("GET", path)[0], 404, path)

    def test_dropping_a_note_and_a_colleague(self):
        kept = self.call("POST", "/api/drop", b"I like tea", X_Lifeco=self.token, X_Name="tea.txt")
        self.assertEqual(json.loads(kept[1]), {"kept": "tea.txt"})
        text = b"---\nname: Gardener\njob: Knows plants\nteam: Home\n---\nWater less."
        hired = self.call("POST", "/api/drop", text, X_Lifeco=self.token, X_Name="gardener.md")
        self.assertEqual(json.loads(hired[1])["hired"]["name"], "Gardener")

    def test_bad_requests_get_a_plain_answer(self):
        status, body = self.call("POST", "/api/decide", '{"id": "../x"}', X_Lifeco=self.token)
        self.assertEqual(status, 400)
        self.assertIn("error", json.loads(body))


if __name__ == "__main__":
    unittest.main()
