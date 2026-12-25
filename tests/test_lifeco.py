"""Run with: python3 -m unittest discover tests"""

import http.client
import io
import json
import re
import threading
import unittest
import zipfile
from unittest import mock

from fake import BANK, CLOUD, LOCAL, ROOT, Case

from lifeco import engine, files, server, sums, teams
from lifeco.meeting import Company, words
from lifeco.rooms import tidy
from lifeco.server import serve


class Meeting(Case):
    def test_from_question_to_finished_work(self):
        key, case = self.hold()
        self.assertEqual([a["team"] for a in case["asked"]], ["money", "home"])
        self.assertEqual({a["sure"] for a in case["answers"]}, {80})
        self.assertEqual({a["checked"] for a in case["answers"]}, {"numbers", "family"})
        self.company.decide(key, "approve")
        case = self.until(key, "done")
        self.assertEqual([w["team"] for w in case["work"]], ["money"])
        self.assertTrue((self.home / "cases" / key / "work" / case["work"][0]["file"]).exists())
        self.assertIn("# Rent first", (self.home / "cases" / key / "decision.md").read_text())

    def test_the_web_gets_a_question_without_details(self):
        self.web = ["What do small boats cost? Write to me@example.com", "What do small boats cost?"]
        self.hold()
        online = [c["prompt"] for c in self.calls if c["web"]]
        self.assertEqual(len(online), 1)
        self.assertEqual(online[0].count("- What do small boats cost?"), 1)
        self.assertNotIn("Should I buy a boat?", online[0])

    def test_a_team_can_be_asked_by_name(self):
        _, case = self.hold("@work @Health, should I buy a boat?")
        self.assertEqual([a["team"] for a in case["asked"]], ["work", "health"])
        self.assertEqual(case["question"], "should I buy a boat?")
        asked = self.company.mentions("Ask @home what @nobody, @front-office or me@money.example think")
        self.assertEqual(asked, ("Ask Home what @nobody, Front office or me@money.example think", ["home"]))

    def test_the_owner_can_follow_who_talks_to_whom(self):
        self.put("home", "calendar.txt", "Free in July.")
        self.consult = [("money", "home", "When is the boat needed?")]
        key, case = self.hold()
        said = [(line["from"], line["to"], line["kind"]) for line in case["talk"]]
        for line in (
            ("you", "front-office", "asks"),
            ("front-office", "money", "asks"),
            ("money", "home", "asks"),
            ("home", "money", "answers"),
            ("money", "money", "checks"),
            ("money", "front-office", "answers"),
            ("front-office", "front-office", "objects"),
            ("front-office", "you", "proposes"),
        ):
            self.assertIn(line, said)
        self.assertEqual(case["doing"], {})
        self.company.decide(key, "approve")
        self.assertEqual(self.until(key, "done")["talk"][-1]["kind"], "hands over")

    def test_a_question_to_the_owner_waits_and_the_answer_is_kept(self):
        self.asks, self.wish = ["money"], "When does the loan end?"
        key, case = self.hold()
        self.assertEqual([(q["team"], q["answer"]) for q in case["questions"]], [("money", "")])
        self.wish = ""
        self.calls.clear()
        self.company.answer_team(key, 0, "In April.")
        case = self.until(key, "your call")
        self.assertEqual([q["answer"] for q in case["questions"]], ["In April."])
        self.assertTrue(any("When does the loan end? In April." in c["prompt"] for c in self.calls))
        self.assertIn("In April.", self.company.documents("money")[0][1].text)

    def test_the_owner_ticks_off_their_own_steps(self):
        key, _ = self.hold()
        self.company.decide(key, "approve")
        self.until(key, "done")
        self.company.tick(key, 1)
        self.assertEqual(self.company.case(key)["ticked"], [1])
        self.company.tick(key, 1)
        self.assertEqual(self.company.case(key)["ticked"], [])

    def test_the_guess_stays_sealed_until_the_decision(self):
        self.put("front-office", "about-you.md", "You like tea.")
        key, case = self.hold()
        self.assertTrue(case["sealed"])
        self.assertNotIn("small tests", json.dumps(case))
        self.company.decide(key, "drop")
        self.assertFalse(self.until(key, "done")["twin"]["right"])
        self.assertEqual(self.company.score(), {"right": 0, "of": 1})

    def test_what_the_owner_says_becomes_a_rule_for_everyone(self):
        key, _ = self.hold()
        self.calls.clear()
        self.company.decide(key, "back", "Too expensive for me")
        self.until(key, "your call")
        checks = [c["prompt"] for c in self.calls if "wrote this draft" in c["prompt"]]
        self.assertTrue(checks and all("Too expensive for me" in p for p in checks))
        self.assertEqual(self.company.names("front-office"), ["what-good-looks-like.md"])

    def test_a_problem_is_shown_and_can_be_retried(self):
        def limit(*args, **kwargs):
            raise engine.EngineError("Claude Code has reached its usage limit.")

        self.company.call = limit
        key = self.company.open("Should I buy a boat?")
        self.assertIn("usage limit", self.until(key, "stopped")["problem"])
        self.company.call = self.answer
        self.company.retry(key)
        self.until(key, "your call")

    def test_a_meeting_cut_off_by_closing_the_app_can_be_continued(self):
        key, _ = self.hold()
        self.company.update(key, state="working")
        again = Company(self.home, ask=self.answer, found=lambda: self.engines)
        self.assertEqual(again.case(key)["state"], "stopped")
        again.retry(key)
        self.assertEqual(again.case(key)["state"], "your call")

    def test_a_list_or_table_becomes_a_sentence(self):
        self.assertEqual(words({"the_cook": ["Eat at home.", "Twice."]}), "The cook: Eat at home. Twice.")
        self.assertEqual((words(None), words("Yes."), words(3)), ("", "Yes.", "3"))


TEAM = """---
name: Garden
job: Plans a garden.
tells: what to plant
keeps: the address
---
## Gardener: Plants
Water less.
"""


class Teams(Case):
    def test_every_shipped_team_is_valid(self):
        art = (ROOT / "lifeco" / "page" / "art.js").read_text(encoding="utf-8")
        found = teams.load(ROOT / "teams")
        self.assertEqual(set(found), {"front-office", "money", "work", "home", "health", "research"})
        for team in found.values():
            self.assertGreaterEqual(len(team.people), 2, "one works, one checks")
            for person in team.people:
                self.assertRegex(art, rf'(?m)^  "?{person.key}"?: ', "has no portrait")
        self.assertEqual([t.key for t in found.values() if t.web], ["research"])
        others = {k: t.outside for k, t in found.items() if t.outside != "notes"}
        self.assertEqual(others, {"health": "answer", "front-office": "documents"})
        for team in found.values():
            self.assertLessEqual(set(team.asks), set(found))
            self.assertTrue(team.goal)

    def test_a_team_file_says_what_is_missing(self):
        for line in ("name", "job", "tells", "keeps"):
            with self.assertRaisesRegex(teams.BadFile, line):
                teams.parse(re.sub(rf"(?m)^{line}:.*\n", "", TEAM), "garden")
        with self.assertRaisesRegex(teams.BadFile, "at least one person"):
            teams.parse(TEAM.split("##")[0], "garden")

    def test_only_research_goes_on_the_web(self):
        with self.assertRaises(teams.BadFile):
            teams.parse(TEAM.replace("job:", "web: yes\njob:"), "garden")
        with self.assertRaises(teams.BadFile):
            self.put("research", "note.txt", "secret")

    def test_your_own_team_joins_and_leaves_and_its_documents_stay(self):
        self.company.join_team(TEAM, "garden")
        self.put("garden", "beds.txt", "Two beds.")
        self.assertTrue(self.company.is_yours("garden"))
        self.company.leave("garden")
        self.assertNotIn("garden", self.company.teams())
        self.assertTrue((self.home / "documents" / "garden" / "beds.txt").exists())
        with self.assertRaises(teams.BadFile):
            self.company.leave("money")
        for name in ("front-office", "Research", "../research"):
            with self.assertRaises(teams.BadFile):
                self.company.join_team(TEAM, name)

    def test_one_broken_file_does_not_stop_the_company(self):
        (self.home / "teams" / "oops.md").write_text("oops")
        self.assertIn("money", self.company.teams())

    def test_the_folders_of_version_0_1_become_one(self):
        for side in ("private", "open"):
            path = self.home / "papers" / "work" / side / "resume.txt"
            path.parent.mkdir(parents=True)
            path.write_text(side)
        again = Company(self.home, ask=self.answer, found=lambda: self.engines)
        self.assertEqual(again.names("work"), ["private-resume.txt", "resume.txt"])
        again.take_out("work", "resume.txt")
        self.assertTrue(list((self.home / "taken-out").iterdir()))

    def test_an_old_team_file_that_kept_away_from_the_cloud_still_does(self):
        self.assertEqual(teams.parse(TEAM.replace("job:", "cloud: no\njob:"), "garden").outside, "answer")
        with self.assertRaisesRegex(teams.BadFile, "outside"):
            teams.parse(TEAM.replace("job:", "outside: everything\njob:"), "garden")

    def test_the_example_in_the_readme_works(self):
        text = (ROOT / "README.md").read_text(encoding="utf-8")
        example = text.split("```markdown\n")[1].split("```")[0]
        self.assertTrue(teams.looks_like_team(example))
        self.assertGreaterEqual(len(self.company.join_team(example, "garden").people), 2)


class Sums(unittest.TestCase):
    def test_banks_write_the_same_thing_in_different_ways(self):
        card = "Transaction Date,Posted Date,Description,Amount\n10/01/2026,10/02/2026,CAFE,4.50\n10/03/2026,10/04/2026,BOOKS,20\n10/05/2026,10/05/2026,PAYMENT,-24.50\n"
        both = (
            "Date;".replace(";", ",")
            + 'Description,Debit,Credit\n2026-10-01,CAFE,"1,004.50",\n2026-10-02,PAY,,2000\n'
        )
        self.assertEqual([a for _, _, a in sums.bank_lines(BANK)], [-101.17, -1650, -98.4, 2140.55, -60])
        self.assertEqual([a for _, _, a in sums.bank_lines(card)], [-4.5, -20, 24.5])
        self.assertEqual([a for _, _, a in sums.bank_lines(both)], [-1004.5, 2000])
        self.assertEqual(sums.bank_lines("Name,Age\nAnn,4\n"), [])
        self.assertEqual(sums.bank_lines("just a note, with a date 2026-10-01"), [])

    def test_an_ai_that_does_not_agree_with_itself_is_not_believed(self):
        answers = iter(['{"1": "fun"}', '{"YMCA 22": "health"}'])
        lines = sums.bank_lines("Date,Description,Amount\n2026-10-01,YMCA 22,-30\n")
        self.assertEqual(sums.sort(lines, lambda _: next(answers)), {"YMCA": "not sure"})

    def test_what_the_line_settles_is_not_left_to_an_ai(self):
        rows = "2026-10-01,HARBOR DENTAL DIR DEP,1689.20\n2026-10-02,TRANSFER TO SAVINGS,-100\n2026-10-03,CHECK 118,-40\n"
        lines = [
            (d, w, a) for d, w, a in sums.bank_lines("Date,Description,Amount\n" + rows + "2026-10-04,X,-1\n")
        ]
        got = sums.sort(lines, lambda _: '{"1": "fun", "X": "fun"}')
        self.assertEqual(sorted(got.values()), ["card payments and transfers", "fun", "money in", "not sure"])

    def test_totals_are_rounded_so_that_no_payment_shows(self):
        lines = sums.bank_lines("Date,Description,Amount\n2026-10-01,A,-101.17\n2026-10-09,B,-502.60\n")
        self.assertEqual(
            sums.totals(lines, {"A": "groceries", "B": "travel"})[0], {"travel": 500, "groceries": 100}
        )

    def test_leaving_totals_out_does_not_break_the_sum(self):
        table = {"money in": 1000, "home": 500, "health": 90, "fun": 60, "left over": 350}
        short = sums.shorten(table, {"home"})
        self.assertEqual(
            short, {"money in": 1000, "home": 500, "everything else (health, fun)": 150, "left over": 350}
        )

    def test_what_is_left_over_is_worked_out_by_code(self):
        lines = sums.bank_lines(
            "Date,Description,Amount\n2026-10-01,P,900\n2026-10-02,A,-300\n2026-10-09,B,-1000\n"
        )
        want = {"P": "money in", "A": "groceries", "B": "home"}
        self.assertEqual(sums.totals(lines, want)[0]["spent beyond the money in"], 400)
        self.assertEqual(sums.totals(lines[:2], want)[0]["left over"], 600)


class Files(unittest.TestCase):
    def test_word_files(self):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as pack:
            space = files.WORD.strip("{}")
            body = "<w:p><w:r><w:t>Nine years of pottery</w:t></w:r></w:p>"
            pack.writestr("word/document.xml", f'<w:d xmlns:w="{space}">{body}</w:d>')
        self.assertEqual(files.read("me.docx", data.getvalue()), "Nine years of pottery")

    def test_unreadable_files_say_what_to_do(self):
        for name in ("photo.png", "broken.docx"):
            with self.assertRaises(teams.BadFile):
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

    def test_only_an_ai_on_this_computer_counts_as_local(self):
        self.assertTrue(engine.is_local("ollama", "qwen3.5:9b"))
        self.assertFalse(engine.is_local("claude"))
        self.assertFalse(engine.is_local("ollama", "gpt-oss:120b-cloud"))
        with mock.patch.object(engine, "OLLAMA", "http://192.168.1.20:11434"):
            self.assertFalse(engine.is_local("ollama", "qwen3.5:9b"))

    def test_ollama_models_that_run_in_a_cloud_are_left_out(self):
        listed = [
            {"name": "small"},
            {"name": "big-cloud"},
            {"name": "sly", "remote_host": "https://ollama.com"},
        ]
        reply = io.BytesIO(json.dumps({"models": listed}).encode())
        with mock.patch.object(engine, "urlopen", return_value=reply):
            self.assertEqual(engine.ollama_models(), ["small"])

    def test_long_dashes_are_replaced(self):
        self.assertEqual(tidy("Wait \u2014 not yet. \u2014 Then go."), "Wait, not yet. Then go.")
        self.assertEqual(tidy("| \u2014 | 3 |"), "| \u2014 | 3 |")

    def test_json_is_found_inside_chatter(self):
        self.assertEqual(engine.first_object('Sure {not} ```json\n{"a": {"b": 1}}\n```'), {"a": {"b": 1}})
        self.assertIsNone(engine.first_object("no object here"))

    def test_problems_are_explained(self):
        self.assertIn("usage limit", engine.explain("claude", "Error 429"))
        self.assertIn("not signed in", engine.explain("codex", "please log in"))

    def ollama(self, models, installed=False):
        """Pretend Ollama answers with these models, or not at all for None."""
        for patch in (
            mock.patch.object(engine, "ollama_models", return_value=models),
            mock.patch.object(engine.shutil, "which", return_value="/bin/ollama" if installed else None),
            mock.patch.object(engine, "OLLAMA_APPS", ()),
        ):
            patch.start()
            self.addCleanup(patch.stop)

    def test_the_next_step_fits_this_computer(self):
        self.ollama(None)
        self.assertIn("ollama.com/install.sh", engine.ollama_step("linux"))
        self.assertIn("open a new PowerShell window", engine.ollama_step("win32"))
        self.assertIn("open a new Terminal window", engine.ollama_step("darwin"))
        self.assertIn("install.ps1", engine.cloud_step("win32"))
        self.assertIn("install.sh", engine.cloud_step("darwin"))
        # A program installed a moment ago is unknown to the window that was already open.
        self.assertIn("open a new PowerShell window. Run `claude` there", engine.cloud_step("win32"))
        said = [engine.ollama_step(s) for s in ("win32", "darwin", "linux")]
        self.ollama(None, installed=True)
        self.assertIn("`ollama serve`", engine.ollama_step("linux"))
        self.assertIn("Open the Ollama app", engine.ollama_step("darwin"))
        said += [engine.ollama_step(s) for s in ("win32", "darwin", "linux")]
        self.ollama([])
        self.assertIn("has no model yet. Run `ollama pull qwen3.5`", engine.ollama_step("win32"))
        said += [engine.ollama_step(s) for s in ("win32", "darwin", "linux")]
        for text in said:  # the terminal shows these too, and it has no "this page"
            self.assertIn("reload the life.co page in your browser", text)
        with mock.patch.object(engine, "OLLAMA", "http://192.168.1.20:11434"):
            self.assertIn("Remove the OLLAMA_HOST setting", engine.ollama_step("linux"))

    def test_each_missing_ai_says_what_works_until_then(self):
        self.ollama(None)
        alone = engine.setup([])
        self.assertEqual([s["for"] for s in alone], ["private", "open"])
        self.assertIn("Watch an example", alone[0]["until"])
        self.assertIn("Install Ollama", alone[0]["next"])
        cloud_only = engine.setup([CLOUD])
        self.assertEqual([s["for"] for s in cloud_only], ["private"])
        self.assertIn("Claude Code answers", cloud_only[0]["until"])
        local_only = engine.setup([LOCAL])
        self.assertEqual([s["for"] for s in local_only], ["open"])
        self.assertIn("Research cannot use the web", local_only[0]["until"])
        self.assertEqual(engine.setup([CLOUD, LOCAL]), [])

    def test_when_ollama_stops_the_problem_says_how_to_start_it(self):
        self.ollama(None, installed=True)
        with mock.patch.object(engine, "urlopen", side_effect=engine.URLError("refused")):
            with self.assertRaisesRegex(engine.EngineError, "installed but not running"):
                engine.ask_ollama("small", "Hello", 5)
        self.ollama([])
        with self.assertRaisesRegex(engine.EngineError, "ollama pull"):
            engine.ask_ollama("", "Hello", 5)


class Server(Case):
    def setUp(self):
        super().setUp()
        patch = mock.patch.object(engine, "found", return_value=[CLOUD, LOCAL])
        patch.start()
        self.addCleanup(patch.stop)
        self.server = serve(self.home, port=4300)
        self.port = self.server.server_address[1]
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        page = self.call("GET", "/")[1].decode()
        self.token = re.search(r'name="lifeco" content="([^"]+)"', page)[1]

    def call(self, method, path, body=None, **headers):
        line = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        line.request(method, path, body, {k.replace("_", "-"): v for k, v in headers.items()})
        reply = line.getresponse()
        return reply.status, reply.read()

    def test_only_our_own_page_is_obeyed(self):
        self.assertEqual(self.call("GET", "/api/state")[0], 403)
        self.assertEqual(self.call("POST", "/api/ask", "{}")[0], 403)
        self.assertEqual(self.call("POST", "/api/ask", "{}", X_Lifeco="guess")[0], 403)
        self.assertEqual(self.call("GET", "/", Host="evil.example")[0], 403)
        self.assertEqual(self.call("GET", "/api/state", X_Lifeco=self.token)[0], 200)

    def test_the_page_is_told_what_is_missing(self):
        self.company.found = lambda: [CLOUD]
        with mock.patch.object(engine, "ollama_models", return_value=[]):
            state = server.state(self.company)
        self.assertEqual([s["for"] for s in state["setup"]], ["private"])
        self.assertIn("ollama pull", state["setup"][0]["next"])

    def test_files_outside_the_page_are_not_served(self):
        for path in ("/../meeting.py", "/%2e%2e/meeting.py", "/..%2f..%2fcompany/left.jsonl", "/x.js"):
            self.assertEqual(self.call("GET", path)[0], 404, path)

    def drop(self, name, body, **where):
        reply = self.call("POST", "/api/drop", body, X_Lifeco=self.token, X_Name=name, **where)
        return reply[0], json.loads(reply[1])

    def test_a_document_goes_to_the_team_it_was_dropped_on(self):
        kept = self.drop("bank.csv", BANK.encode(), X_Team="money")
        self.assertEqual(kept, (200, {"kept": "bank.csv", "team": "money"}))
        self.assertEqual(self.drop("bank.csv", b"x,y,z")[0], 400)
        self.assertEqual(self.drop("bank.csv", b"x,y,z", X_Team="../you")[0], 400)
        self.assertEqual(self.drop("garden.md", TEAM.encode())[1]["joined"]["name"], "Garden")
        state = json.loads(self.call("GET", "/api/state", X_Lifeco=self.token)[1])
        money = next(t for t in state["teams"] if t["key"] == "money")
        self.assertEqual(money["documents"], ["bank.csv"])

    def test_documents_cannot_be_given_to_an_ai_outside(self):
        body = json.dumps({"side": "home", "engine": "claude", "model": "sonnet"})
        status, reply = self.call("POST", "/api/settings", body, X_Lifeco=self.token)
        self.assertEqual(status, 400)
        self.assertIn("this computer", json.loads(reply)["error"])

    def test_other_programs_can_show_their_work_on_a_team(self):
        self.company.write(self.home / "board" / "money.json", '{"tasks": [{"what": "Sort the mail"}, 3]}')
        self.company.write(self.home / "board" / "nobody.json", '{"tasks": [{"what": "Hide"}]}')
        self.company.write(self.home / "board" / "home.json", "oops")
        board = server.state(self.company)["board"]
        self.assertEqual(board, {"money": {"tasks": [{"what": "Sort the mail"}]}, "home": {}})

    def test_the_page_gets_the_names_and_the_record_keeps_the_stand_ins(self):
        self.hide = [("Odalys", "person")]
        self.hold("Should I buy a boat with Odalys?")
        self.assertIn("Odalys", json.dumps(server.state(self.company)["cases"]))
        self.assertEqual(self.company.book().rows, {"Odalys": "[person 1]"})
        self.assertNotIn("Odalys", json.dumps(self.company.left()))

    def test_bad_requests_get_a_plain_answer(self):
        status, body = self.call("POST", "/api/decide", '{"id": "../x"}', X_Lifeco=self.token)
        self.assertEqual(status, 400)
        self.assertIn("error", json.loads(body))


if __name__ == "__main__":
    unittest.main()
