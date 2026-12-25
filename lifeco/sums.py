"""Bank lines in, monthly totals out. A local AI may sort the lines. The adding up is done here."""

import csv
import io
import re
from collections import defaultdict
from datetime import datetime

from .engine import first_object

CATEGORIES = {
    "groceries": "supermarkets and warehouse stores",
    "eating out": "restaurants, coffee, fast food, food delivery",
    "gas": "fuel for a car",
    "car": "repairs, tires, parts, parking, registration",
    "loans": "car loans, student loans, personal loans",
    "home": "rent, mortgage, hardware stores, furniture, house repairs",
    "utilities": "water, power, trash, and the gas company that heats the house",
    "phone and internet": "cell carriers and cable companies",
    "subscriptions": "monthly streaming, news, storage, memberships",
    "insurance": "insurance companies only",
    "health": "doctors, dentists, pharmacies, labs, gyms and fitness clubs",
    "children": "school, tuition, camps, dance and music lessons, youth sports",
    "clothes": "clothing and shoe stores",
    "household": "general and discount stores that sell a bit of everything",
    "travel": "flights, hotels, trains, rides",
    "fun": "movies, games, music, books, hobby and craft stores",
    "gifts": "flowers, cards, donations",
    "money in": "pay, client payments, refunds from a tax office",
    "card payments and transfers": "paying a credit card, moving money between your own accounts",
    "fees": "bank fees and interest",
    "not sure": "Amazon, PayPal, Venmo, checks, cash: the line does not say what was bought",
}
DATES = ("%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y", "%d.%m.%Y", "%Y/%m/%d", "%d %b %Y", "%b %d, %Y")
COLUMNS = {
    "date": ("transaction date", "date", "posted date", "posting date", "posted"),
    "what": ("description", "payee", "merchant", "name", "details", "memo", "transaction"),
    "amount": ("amount", "amount (usd)", "value"),
    "out": ("debit", "withdrawal", "withdrawals", "money out", "paid out"),
    "in": ("credit", "deposit", "deposits", "money in", "paid in"),
}


def money(text):
    text = str(text or "").strip()
    minus = text.startswith(("-", "(")) or text.endswith("-")
    digits = re.sub(r"[^\d.]", "", text)
    try:
        return -float(digits) if minus else float(digits)
    except ValueError:
        return None


def when(text):
    for shape in DATES:
        try:
            return datetime.strptime(str(text or "").strip()[:12].strip(), shape).date()
        except ValueError:
            continue
    return None


def bank_lines(text):
    """[(date, what, amount)] with money out below zero, or [] when this is not a bank file."""
    rows = list(csv.reader(io.StringIO(text.lstrip("\ufeff"))))
    for skip, head in enumerate(rows[:8]):
        names = [cell.strip().lower() for cell in head]
        at = {k: next((names.index(n) for n in v if n in names), None) for k, v in COLUMNS.items()}
        if at["date"] is not None and at["what"] is not None:
            break
    else:
        return []
    if at["amount"] is None and at["out"] is None:
        return []
    lines = []
    for row in rows[skip + 1 :]:
        cell = lambda k: row[at[k]] if at[k] is not None and at[k] < len(row) else ""  # noqa: B023, E731
        day, amount = when(cell("date")), money(cell("amount"))
        if amount is None:
            out, into = money(cell("out")), money(cell("in"))
            amount = -abs(out) if out else abs(into) if into else None
        if day and amount:
            lines.append((day, " ".join(cell("what").split())[:90], amount))
    # A credit card file writes what you spent as a plus. Most lines are spending, so ask the lines.
    if at["amount"] is not None and sum(a > 0 for _, _, a in lines) > len(lines) / 2:
        lines = [(d, w, -a) for d, w, a in lines]
    return lines


def key(what):
    """The same shop every week is one question, not fifty."""
    return re.sub(r"[\W\d_]+", " ", what).strip().upper()[:60] or what.upper()


# What the line itself settles. No AI is asked.
CLEAR = (
    (
        re.compile(r"\btransfer|\be-?payment|payment.{0,4}thank you|credit card p(ay)?m", re.I),
        "card payments and transfers",
    ),
    (re.compile(r"\b(zelle|venmo|paypal|cash app|atm withdrawal|check)\b", re.I), "not sure"),
)


def sort(lines, ask, known=None):
    """{key: category}. The AI sorts every shop twice, asked in two different ways. If it does not
    agree with itself, the shop counts as "not sure" and the owner can settle it in sorting.csv."""
    known, todo = dict(known or {}), {}
    for _, what, amount in sorted(lines, key=lambda line: line[2]):  # spending first
        name = key(what)
        if name in known or name in todo:
            continue
        clear = next((c for pattern, c in CLEAR if pattern.search(what)), None)
        if clear or amount > 0:  # a paycheck from a dentist is a paycheck, not a dentist
            known[name] = clear or "money in"
        else:
            todo[name] = what
    listed = "\n".join(f"{name}: {what}" for name, what in CATEGORIES.items() if name != "money in")
    rule = (
        "Sort each bank line into exactly one category. Think of what kind of business it is.\n"
        f"Categories:\n{listed}\n\nReply with JSON only, "
    )
    names, votes = list(todo), defaultdict(list)
    for i in range(0, len(names), 11):
        part = names[i : i + 11]
        numbered = "\n".join(f"{n}. {todo[k]}" for n, k in enumerate(part, 1))
        said = first_object(ask(f'{rule}one category for each number: {{"1": "category"}}\n\n{numbered}'))
        for n, k in enumerate(part, 1):
            votes[k].append(str((said or {}).get(str(n), "")).strip().lower())
        plain = "\n".join(todo[k] for k in part)
        said = first_object(
            ask(f'{rule}and repeat each line exactly as the key: {{"BANK LINE": "category"}}\n\n{plain}')
        )
        by_name = {key(str(k)): str(v).strip().lower() for k, v in (said or {}).items()}
        for k in part:
            votes[k].append(by_name.get(k, ""))
    for k in names:
        one, two = votes[k]
        known[k] = one if one == two and one in CATEGORIES and one != "money in" else "not sure"
    return known


def totals(lines, sorted_by):
    """{category: dollars a month}, rounded to 10 so that no single payment shows, and what is left over."""
    if not lines:
        return {}, 0
    days = [d for d, _, _ in lines]
    months = max(1.0, ((max(days) - min(days)).days + 1) / 30.44)
    sums = defaultdict(float)
    for _, what, amount in lines:
        sums[sorted_by.get(key(what), "not sure")] += amount
    rounded = {c: int(round(abs(v) / months, -1)) for c, v in sums.items()}
    table = {c: v for c, v in sorted(rounded.items(), key=lambda x: -x[1]) if v}
    if table.get("money in"):
        left = 2 * table["money in"] - sum(table.values())
        table["left over" if left >= 0 else "spent beyond the money in"] = abs(left)
    return table, months


def shorten(table, wanted):
    """Only the wanted totals. The rest becomes one number, so that the parts still add up."""
    always = [c for c in table if c == "money in" or c not in CATEGORIES]
    others = [c for c in table if c not in wanted and c not in always]
    rest = {f"everything else ({', '.join(others)})": sum(table[c] for c in others)} if others else {}
    short = {c: v for c, v in table.items() if c in wanted and c not in always}
    head = {"money in": table["money in"]} if "money in" in table else {}
    return {
        **head,
        **short,
        **rest,
        **{c: table[c] for c in always if c != "money in"},
    }


def read_sorting(text):
    rows = csv.reader(io.StringIO(text))
    return {r[0]: r[1].strip().lower() for r in rows if len(r) > 1 and r[1].strip().lower() in CATEGORIES}


def write_sorting(known):
    out = io.StringIO()
    csv.writer(out, lineterminator="\n").writerows([("bank line", "category"), *sorted(known.items())])
    return out.getvalue()


def report(table, months, count):
    """The totals as plain lines."""
    span = f"{months:.0f} months" if months >= 1.5 else "one month"
    head = f"Dollars a month, rounded, from {span} of bank lines:"
    return "\n".join([head, *(f"- {name}: {value:,}" for name, value in table.items())])


__all__ = ["CATEGORIES", "bank_lines", "read_sorting", "report", "shorten", "sort", "totals", "write_sorting"]
