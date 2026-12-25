"""A company in a temporary folder, with two stand-ins for the AI: one here, one in the cloud."""

import json
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from lifeco.meeting import Company  # noqa: E402

LOCAL = {"id": "ollama", "label": "Ollama", "models": ["small"], "web": False, "local": True}
CLOUD = {"id": "claude", "label": "Claude Code", "models": ["sonnet"], "web": True, "local": False}
BANK = """Date,Description,Amount
2026-09-01,BLUE HERON MARKET #221,-101.17
2026-09-15,MAPLE COURT APTS RENT,-1650.00
2026-10-02,BLUE HERON MARKET #221,-98.40
2026-10-10,GARDEN CENTER PAYROLL,2140.55
2026-10-30,QUILLFEATHER SAILS,-60.00
"""


class Case(unittest.TestCase):
    engines = [CLOUD, LOCAL]

    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.home = Path(folder.name)
        self.calls, self.asks, self.web, self.hide = [], ["money", "home"], [], []
        self.note = "You can put away 300 a month."
        self.consult, self.wish = [], ""  # whom a team asks, and what it wants to know from the owner
        self.company = Company(self.home, ask=self.answer, found=lambda: self.engines)

    def answer(self, engine, model, prompt, web=False):
        """The shape each step asks for."""
        self.calls.append({"engine": engine, "prompt": prompt, "web": web})
        if "Sort each bank line" in prompt:
            names = {"BLUE": "groceries", "MAPLE": "home", "SAILS": "fun"}
            rows = prompt.rsplit("\n\n", 1)[1].splitlines()
            rows = [r.split(". ", 1) if r[1:3] == ". " else (r, r) for r in rows]
            return json.dumps({n: next((c for k, c in names.items() if k in t), "") for n, t in rows})
        if "Do this step now" in prompt:
            return "# Letter\nMy policy is [policy number]. My insurer is [name of the insurer]. Rent: [monthly rent]."
        if '"web": [' in prompt:
            check = {a: {"team": t, "question": q} for a, t, q in self.consult}
            teams = [{"team": t, "who": "", "request": f"What do you know, {t}?"} for t in self.asks]
            teams = [{**t, "check": check.get(t["team"], "")} for t in teams]
            return json.dumps({"title": "Boat or no boat", "teams": teams, "web": self.web})
        if '"hide"' in prompt:
            return json.dumps({"hide": [{"text": w, "kind": k} for w, k in self.hide if w in prompt]})
        if '"ask": [' in prompt:
            asker = prompt.split(" team.")[0].rsplit(" ", 1)[-1].lower()
            return json.dumps({"ask": [{"team": t, "question": q} for a, t, q in self.consult if a == asker]})
        if '"answer": "..."' in prompt:
            return json.dumps({"answer": self.note})
        if '"totals"' in prompt:
            return json.dumps({"totals": ["groceries", "home"]})
        if '"facts"' in prompt:
            return json.dumps({"facts": [self.note]})
        if '"advice"' in prompt:
            return json.dumps({"notes": "", "advice": self.note, "ask_owner": self.wish})
        if '"guess"' in prompt:
            return '{"guess": "approve", "why": "You like small tests."}'
        if '"headline"' in prompt:
            steps = [{"what": "Write a letter", "who": "money"}, {"what": "Sail once", "who": "you"}]
            page = {"headline": "Rent first", "answer": "Rent one.", "next_steps": steps}
            return "Here it is:\n```json\n" + json.dumps(page) + "\n```"
        if '"objection"' in prompt:
            return '{"objection": "Nobody asked where it will be kept."}'
        if '"stance"' in prompt:
            said = {"stance": "Rent", "sure": "80%", "because": ["cheaper"], "changed": "The sum."}
            return json.dumps({**said, "ask_owner": self.wish})
        if "These blanks are" in prompt:
            quote = "Car policy PW-7741-K with Hartwell"
            rows = [
                {"blank": "policy number", "value": "PW-7741-K", "quote": quote},
                {"blank": "name of the insurer", "value": "Acme", "quote": quote},
            ]
            return json.dumps(
                {"found": [*rows, {"blank": "monthly rent", "value": "Hartwell", "quote": quote}]}
            )
        if '"right"' in prompt:
            return '{"right": [1]}'
        return "- A fact. https://example.org"

    def put(self, team, name, text):
        self.company.keep(team, name, text.encode())

    def outside(self):
        """Every text that an AI outside this computer was given."""
        return [c["prompt"] for c in self.calls if c["engine"] != "ollama"]

    def until(self, key, *states):
        for _ in range(900):
            case = self.company.case(key)
            if case["state"] in states:
                return case
            if case["state"] == "stopped" and "stopped" not in states:
                break
            time.sleep(0.01)
        self.fail(f"still {case['state']}: {case['problem']}")

    def hold(self, question="Should I buy a boat?", **how):
        """A whole meeting, up to the owner's decision."""
        key = self.company.open(question, **how)
        return key, self.until(key, "your call")
