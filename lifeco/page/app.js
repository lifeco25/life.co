// The page. No framework, nothing loaded from the internet.
const TOKEN = document.querySelector("meta[name=lifeco]").content;
const $ = (id) => document.getElementById(id);
const SAMPLES = {
  money: "What are we overpaying for, and what do I say on the phone?",
  health: "Which evenings this week could I train, and what should I start with?",
  home: "Should we fix the old car or replace it?",
  work: "I want to ask for a raise. Is now the time, and how do I start?",
};
let S = null, shown = "", example = null, current = null, poll = 0, sent = null, open = {};

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === "html") el.innerHTML = v; // only our own drawings
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat(9)) if (kid != null && kid !== false && kid !== "") el.append(kid);
  return el;
}

async function api(path, body, extra) {
  const options = { headers: { "X-Lifeco": TOKEN, ...extra } };
  if (body !== undefined) Object.assign(options, { method: "POST", body: body instanceof Blob ? body : JSON.stringify(body) });
  let reply;
  try { reply = await fetch("/api/" + path, options); } catch { throw new Error("life.co is not running. Start it again, then reload this page."); }
  const data = await reply.json();
  if (!reply.ok) throw new Error(data.error);
  return data;
}

function say(text) {
  $("toast").textContent = text; $("toast").hidden = false;
  clearTimeout(say.timer); say.timer = setTimeout(() => ($("toast").hidden = true), 6000);
}

// Run a button's work once, show that it is working, and put any problem on the page.
const act = (work) => async (event) => {
  const button = event.currentTarget; button.disabled = true;
  try { await work(); } catch (problem) { say(problem.message); } finally { button.disabled = false; }
};

// Teams
const ORDER = ["money", "health", "home", "work", "research"], place = (t) => (ORDER.indexOf(t.key) + 9) % 9; // yours come last
const all = () => (example || S).teams;
const teams = () => all().filter((t) => t.key !== "front-office").sort((a, b) => place(a) - place(b));
const team = (key) => all().find((t) => t.key === key) || { key, name: key, color: "taupe", people: [], documents: [] };
const cases = () => (example ? [example.now] : S.cases);
const look = (key) => room(team(key).color);
const mate = (key, who) => team(key).people.find((p) => p.key === who) || team(key).people[0] || { key, name: team(key).name };
const person = (key) => h("span", { html: `<svg viewBox="-66 -216 132 216" aria-hidden="true">${figure(key)}</svg>` });
const head = (key, who) => (key === "you" ? h("span", { class: "me" }) : h("span", { class: "head", style: look(key), html: `<svg viewBox="-46 -206 92 92" aria-hidden="true">${figure(mate(key, who).key)}</svg>` }));
const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1).replace(/\.$/, "");
const names = (keys) => new Intl.ListFormat("en").format(keys.map((k) => (k === "you" ? "you" : k === "front-office" ? "the front office" : team(k).name)));
const outside = () => { const e = (example || S).ai.outside; return e && !e.local ? e.label.replace(/ Code$/, "") : "an AI outside"; };
const svg = (cls, box, body) => h("span", { style: "display:contents", html: `<svg class="${cls}" viewBox="${box}" aria-hidden="true">${body}</svg>` });
const link = (text, go) => h("button", { class: "link", onclick: go }, text);
const goto = (where) => { if (location.hash.slice(1) === where) draw(true); else location.hash = where; };
const at = (path) => (example ? "example/" : "") + path;
function ago(time) {
  const m = (Date.now() / 1000 - time) / 60;
  if (example || !time) return "";
  return m < 2 ? "just now" : m < 60 ? `${Math.round(m)} min ago` : m < 1440 ? count(Math.round(m / 60), "hour") + " ago" : new Date(time * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Teams write Markdown. Text is always inserted as text, so nothing they write can run.
function inline(text) {
  const out = []; let last = 0;
  for (const m of String(text).matchAll(/\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)<>]+)/g)) {
    out.push(text.slice(last, m.index)); last = m.index + m[0].length;
    if (m[1]) out.push(h("strong", null, inline(m[1])));
    else if (m[2]) out.push(h("code", null, m[2]));
    else out.push(h("a", { href: m[4] || m[5], target: "_blank", rel: "noreferrer" }, m[3] || m[5]));
  }
  return [...out, String(text).slice(last)];
}
function markdown(text) {
  const box = h("div", { class: "md" }); let list = null, table = null;
  for (const line of String(text).split("\n")) {
    const head = line.match(/^#{1,4}\s+(.*)/), item = line.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)/), row = line.match(/^\s*\|(.+)\|\s*$/);
    if (item) { if (!list) box.append((list = h("ul"))); list.append(h("li", null, inline(item[1]))); table = null; continue; }
    list = null;
    if (row) {
      const cells = (tag) => h("tr", null, row[1].split("|").map((c) => h(tag, null, inline(c.trim()))));
      if (!table) box.append(h("div", { class: "scroll" }, (table = h("table", null, cells("th")))));
      else if (!/^[\s|:-]+$/.test(row[1])) table.append(cells("td"));
      continue;
    }
    table = null;
    if (head) box.append(h("h2", null, inline(head[1])));
    else if (/^\s*([-*_])\1{2,}\s*$/.test(line)) box.append(h("hr"));
    else if (line.trim()) box.append(h("p", null, inline(line)));
  }
  return box;
}


// What everybody is doing. It is worked out from the questions, and from board/*.json for work done by other programs.
const RANK = { you: 0, works: 1, waits: 2, done: 3 };
function tasks() {
  const out = [];
  for (const c of cases()) {
    const about = { id: c.id, on: c.title || c.question }, steps = c.page ? c.page.next_steps : c.steps || [];
    for (const [key, d] of Object.entries(c.doing || {})) out.push({ ...about, team: key, who: d.who, what: d.what, state: d.waits ? "waits" : "works", waits: d.waits, at: d.since });
    if (c.state === "your call") out.push({ ...about, team: "front-office", kind: "page", what: c.page ? c.page.headline : c.headline, state: "you", at: c.created });
    if (c.state === "stopped") out.push({ ...about, team: "front-office", kind: "stopped", what: c.title || c.question, state: "you", at: c.created });
    if (c.state !== "working" && c.verdict !== "dropped") (c.questions || []).forEach((q, n) => out.push({ ...about, team: q.team, who: q.who, kind: "question", n, what: q.text, answer: q.answer, state: q.answer ? "done" : "you", at: c.created }));
    if (c.verdict === "approved") steps.forEach((s, n) => s.who === "you" && out.push({ ...about, team: "front-office", kind: "step", n, what: s.what, state: (c.ticked || []).includes(n) ? "done" : "you", at: c.created }));
    for (const a of c.asked || []) if (c.state !== "working" && c.state !== "stopped") out.push({ ...about, team: a.team, who: a.who, kind: "request", what: a.request, verdict: c.verdict, state: c.state === "your call" ? "waits" : "done", waits: "you", at: c.created });
    for (const w of c.work || []) out.push({ ...about, team: w.team, who: w.who, kind: "work", what: w.what, state: "done", at: w.at });
  }
  for (const [key, b] of Object.entries((!example && S.board) || {})) for (const t of b.tasks || []) out.push({ ...t, team: key, state: t.state in RANK ? t.state : "works" });
  return out.sort((a, b) => RANK[a.state] - RANK[b.state] || (b.at || 0) - (a.at || 0));
}
function status(t, list = tasks()) {
  const mine = list.filter((x) => x.team === t.key), x = mine[0];
  const about = x && (x.kind === "request" ? x.on : x.what);
  if (x && x.state === "you") return { state: "you", who: x.who, say: "Asks you", text: about };
  if (x && x.state === "works") return { state: "works", who: x.who, say: "Working", text: about };
  if (x && x.state === "waits") return { state: "waits", who: x.who, say: `Waiting for ${names([x.waits])}`, text: /^Waiting for/.test(about) ? x.on : about };
  if (x) return { state: "done", who: x.who, say: "Finished", text: about };
  if (t.web) return { state: "free", say: "Free", text: "Looks things up on the web" };
  const n = t.documents.filter((d) => d !== "sorting.csv").length;
  return { state: "free", say: n ? "Free" : "Could use", text: n ? `Knows ${count(n, "document")}` : t.wants || "a first document" };
}

// One picture for the whole company: people from a team, behind the sheet that says what they are doing.
const ROOF = '<svg class="roof" viewBox="0 0 200 52" preserveAspectRatio="none" aria-hidden="true"><path d="M0 52C1 39 12 33 36 28L201 -.2V52Z"/></svg>';
const WIDE = '<svg class="roof" viewBox="0 0 1000 52" preserveAspectRatio="none" aria-hidden="true"><path d="M0 52C.5 38 7 32 26 30L1001 -.2V52Z"/></svg>';
const roof = (wide) => h("span", { style: "display:contents", html: wide ? WIDE : ROOF });
const grip = (people, holds) => h("span", { class: "grip", "aria-hidden": "true" }, people.map((k) => h("span", { html: holds.includes(k) ? `<svg viewBox="-66 0 132 20">${hands(k)}</svg>` : "" })));
function card(key, sign, now, { tag = "button", people = team(key).people.slice(0, 4).map((p) => p.key), wide = false, cls = "", ...props } = {}, ...more) {
  const holds = wide ? people : [people[people.length > 1 ? 1 : 0]];
  return h(tag, { class: `room ${now.state || ""} ${wide ? "wide" : ""} ${cls}`, style: look(key), ...props }, roof(wide),
    h("span", { class: "inside" }, sign && h("span", { class: "sign" }, sign), h("span", { class: "crew" }, people.map((k) => { const p = person(k); if (k === now.who) p.className = "on"; return p; }))),
    h("span", { class: "sheet" }, grip(people, holds), now.say && h("small", null, now.state === "you" && h("i", { class: "dot" }), now.say), now.text && h("span", { class: "now" }, now.text), more));
}

// The front room: every team, as many floors as they need, and every floor is full.
let built = "", rooms = {};
function house() {
  const list = tasks(), row = teams(), now = JSON.stringify(row.map((t) => [t, status(t, list)]));
  if (now === built && $("rooms")) return $("house");
  built = now; rooms = {};
  const box = h("section", { id: "house", "aria-label": "Your teams" }, h("div", { id: "rooms" }, row.map((t) => {
    const s = status(t, list);
    return catches((rooms[t.key] = card(t.key, h("strong", null, t.name), s, { onclick: () => goto(at("team/" + t.key)), "aria-label": `${t.name}. ${s.say || ""} ${s.text}` })), t);
  }), !example && h("button", { class: "room new", onclick: () => goto("new-team") }, roof(), h("span", { class: "inside" }, h("span", { class: "sign" }, h("strong", null, "Add a team")), svg("plus", "0 0 34 34", '<path d="M14 0h6v14h14v6H20v14h-6V20H0v-6h14Z" fill="currentColor"/>')))));
  return box;
}
function floors() {
  if (!$("rooms")) return;
  const n = $("rooms").children.length, w = $("rooms").clientWidth, phone = innerWidth < 720;
  const most = Math.max(2, Math.floor((w + 10) / (phone ? 160 : 186))), rows = Math.ceil(n / most), across = Math.ceil(n / rows);
  $("rooms").style.gridTemplateColumns = rows === 1 ? `repeat(${n - 1}, 1fr) minmax(112px, .5fr)` : `repeat(${across}, 1fr)`;
  $("rooms").lastChild.style.gridColumn = rows > 1 ? `span ${across * rows - n + 1}` : "";
  $("rooms").dataset.floors = Math.min(rows, 3);
}


// What waits for the owner, one line each
const VERB = { page: "Decide", question: "Answer", step: "Do", stopped: "Look at" };
function row(t) {
  const tick = t.kind === "step", answered = t.kind === "question" && t.state === "you" && open[t.id + t.n];
  const go = () => (t.kind === "question" && t.state === "you" ? ((open[t.id + t.n] = !open[t.id + t.n]), draw(true)) : goto(example ? "example" : t.id));
  const note = t.state === "waits" ? (t.waits === "you" && t.kind === "request" ? "Waiting for your yes" : `Waiting for ${names([t.waits])}`) : t.state === "works" ? "Working on it" : t.kind === "question" ? (t.answer ? `You said: ${t.answer}` : `${mate(t.team, t.who).name} asked you`) : t.kind === "page" ? "Waiting for your yes" : t.kind === "stopped" ? "Stopped" : t.kind === "request" ? (t.verdict ? `You ${t.verdict} it` : "Done") : tick ? (t.state === "done" ? "You did it" : "Yours to do") : "Done";
  return h("li", { class: t.state }, tick ? h("input", { type: "checkbox", checked: t.state === "done", "aria-label": t.what, onchange: async () => { if (example) return; await api("tick", { id: t.id, step: t.n }); await refresh(); } }) : head(t.team, t.who),
    h("div", null, t.id ? h("button", { class: "what", onclick: go }, t.what) : h("span", { class: "what" }, t.what), h("small", null, [note, t.on && t.on !== t.what && t.kind !== "stopped" ? t.on : "", ago(t.at)].filter(Boolean).join(". ")),
      answered && reply(t.id, t.n)));
}
function reply(id, n) {
  const box = h("textarea", { rows: 1, "aria-label": "Your answer", placeholder: "They keep your answer, so nobody asks twice." });
  return h("div", { class: "stack" }, box, h("button", { class: "plain", onclick: act(async () => { if (example) return say("This is a recording. In your own company, they would go on with your answer."); await api("answer", { id, question: n, text: box.value }); open = {}; await refresh(); await tick(); }) }, "Answer"));
}
function forYou() {
  const mine = tasks().filter((t) => t.state === "you"), going = cases().filter((c) => c.state === "working");
  if (!mine.length && !going.length) return null;
  const most = open.all ? 99 : 4;
  return h("section", { class: "foryou" }, mine.length > 0 && [h("h2", null, "For you"), h("ul", { class: "tasks" }, mine.slice(0, most).map(row)), mine.length > most && link(`Show all ${mine.length}`, () => { open.all = true; draw(true); })],
    going.length > 0 && h("ul", { class: "tasks" }, going.map((c) => h("li", { class: "works" }, head(Object.keys(c.doing)[0] || "front-office"), h("div", null, h("button", { class: "what", onclick: () => goto(c.id) }, c.question), h("small", null, `${cap(names(Object.keys(c.doing).length ? Object.keys(c.doing) : ["front-office"]))} ${Object.keys(c.doing).length > 1 ? "are" : "is"} on it`))))));
}
function setup() {
  if (example || !S.setup.length) return null;
  return h("section", { class: "setup" }, S.setup.slice(0, 1).map((s) => h("p", null, inline(s.next), " ", h("span", { class: "soft" }, s.until))));
}

// Who said what to whom
const SAYS = { asks: "asks", answers: "answers", checks: "checked it", objects: "disagrees", proposes: "suggests", "hands over": "finished", approve: "approved it", back: "sent it back", drop: "dropped it" };
function talk(lines, mine) {
  let on = "";
  return h("ol", { class: "talk" }, lines.map((l) => {
    const title = l.on && l.on !== on && h("li", { class: "about" }, (on = l.on));
    const self = l.from === "you", word = SAYS[l.kind] || "to", inner = l.from === l.to || ["proposes", "hands over", "approve", "back", "drop"].includes(l.kind);
    const verb = self ? { asks: "ask", answers: "answer" }[l.kind] || word : word;
    return [title, h("li", { style: self ? "" : look(l.from), class: self ? "self" : l.from === l.to ? "inner" : "" }, head(l.from, l.who),
      h("div", null, h("small", null, h("strong", null, self ? "You" : mate(l.from, l.who).name), self ? "" : mine === l.from ? "" : ` (${team(l.from).name})`, ` ${verb}`, inner ? "" : ` ${names([l.to])}`), h("p", null, inline(l.text))))];
  }));
}

// One question, from the first request to the finished work
function meeting(c) {
  const out = [h("h1", { class: "asked" }, c.question)], work = c.state === "working";
  const called = [...new Set([...c.asked.map((a) => a.team), ...(c.web && c.web.length ? ["research"] : [])])], done = new Map(c.answers.map((a) => [a.team, a]));
  if (c.state === "stopped") out.push(h("div", { class: "stack" }, h("p", { class: "lead" }, inline(c.problem)), h("p", null, h("button", { class: "go", onclick: act(async () => { await api("retry", { id: c.id }); await tick(); }) }, "Try again"))));
  const beside = [], wishes = c.questions.map((q, n) => ({ ...q, n })).filter((q) => !q.answer);
  if (c.page && c.state !== "working" && wishes.length) beside.push(h("ul", { class: "tasks" }, wishes.map((q) => h("li", { class: "you" }, head(q.team, q.who), h("div", null, h("strong", null, q.text), h("small", null, `${mate(q.team, q.who).name} on the ${team(q.team).name} team asks you`), reply(c.id, q.n))))));
  if (work && !c.page) {
    const seat = (key) => {
      const d = c.doing[key], a = done.get(key);
      const s = d ? { state: d.waits ? "waits" : "works", who: d.who, text: d.what } : a ? { state: "done", who: a.who, say: a.sure ? `${a.sure}% sure` : "Answered", text: a.stance } : key === "research" && c.facts ? { state: "done", text: "Found what it was asked for" } : { state: "free", text: key === "research" ? "Next" : key === "front-office" ? (c.asked.length ? "Waiting for the teams" : "Choosing who to ask") : "Next" };
      return card(key, h("strong", null, team(key).name), { say: { works: "Working", waits: `Waiting for ${names([(d && d.waits) || "you"])}` }[s.state], ...s, text: d && /^Waiting for/.test(d.what) ? "An answer it needs" : s.text }, { onclick: () => goto(at("team/" + key)) });
    };
    out.push(h("div", { class: "called" }, [...called, "front-office"].map(seat)));
  }
  if (c.closed.length) out.push(h("p", null, `${names(c.closed)} could not open its documents. That needs an AI on this computer.`));
  const lines = c.talk.slice(1).filter((l) => !(c.page && l.kind === "proposes"));
  if (c.page) {
    if (lines.length) beside.push(h("details", { open: open.talk, ontoggle: (e) => { open.talk = e.target.open; } }, h("summary", null, "How they got there"), talk(lines), c.facts && [h("h2", null, "What Research found"), markdown(c.facts)],
      h("p", { class: "soft" }, c.home ? "All of this stayed on this computer." : ["The teams talked to each other on this computer. ", link(`See what ${outside()} read`, () => goto(at("left"))), "."])));
    out.push(h("div", { class: "decide" }, page(c), h("aside", null, beside)));
  } else if (lines.length) out.push(talk(lines.reverse())); // while they work, the newest is on top
  return out;
}
function page(c) {
  const d = c.page, note = h("textarea", { rows: 2, placeholder: "What should change? They will remember it.", "aria-label": "Note to your teams" });
  const decide = (choice) => act(async () => {
    if (example) return example.decide(choice);
    if (choice === "back" && !note.value.trim()) { note.focus(); throw new Error("Say what should change."); }
    await api("decide", { id: c.id, choice, note: note.value }); await tick(); await refresh();
  });
  const before = !c.verdict && (c.rounds || []).at(-1), busy = Object.keys(c.doing);
  return card("front-office", null, { state: c.state === "your call" ? "you" : "" }, { tag: "section", wide: true, cls: "page" },
    h("article", { class: "stack" }, before && h("p", { class: "soft" }, "Changed after your note: " + before.note), h("h2", { class: "big" }, d.headline), h("p", { class: "lead" }, inline(d.answer)),
      h("ul", { class: "steps" }, d.next_steps.map((s, n) => h("li", null, head(s.who), h("strong", null, s.who === "you" ? "You" : team(s.who).name), h("span", null, inline(s.what))))),
      (d.disagreement || d.change_my_mind || c.objection) && h("details", null, h("summary", null, "Where they disagreed"), d.disagreement && h("p", null, inline(d.disagreement)), c.objection && h("p", null, h("strong", null, "The skeptic: "), inline(c.objection.objection)), d.change_my_mind && h("p", null, h("strong", null, "What would change this: "), inline(d.change_my_mind))),
      c.state === "your call" && [note, h("div", { class: "row" }, h("button", { class: "go", onclick: decide("approve") }, "Approve"), h("button", { class: "plain", onclick: decide("back") }, "Send back"), h("button", { class: "plain", onclick: decide("drop") }, "Drop it"), c.sealed && h("small", null, "Your twin has already guessed what you will choose."))],
      c.verdict && h("p", null, h("strong", null, { approved: "You approved it. ", dropped: "You dropped it. " }[c.verdict] || "You sent it back. "), c.note, c.twin && ` Your twin guessed ${c.twin.right ? "right" : "wrong"}. ${c.twin.why}`, !example && S.twin.of > 1 && ` It has been right ${S.twin.right} of ${S.twin.of} times.`),
      c.verdict && busy.length > 0 && h("ul", { class: "tasks" }, busy.map((k) => h("li", { class: "works" }, head(k, c.doing[k].who), h("div", null, h("span", { class: "what" }, c.doing[k].what), h("small", null, "Working on it"))))),
      c.work.length > 0 && h("div", { class: "work" }, c.work.map((w) => h("details", { style: look(w.team) }, h("summary", null, head(w.team, w.who), w.what), markdown(w.text), w.filled > 0 && h("small", null, `${count(w.filled, "blank")} filled in on this computer. `), !example && h("small", null, `Saved in your company folder: cases/${c.id}/work/${w.file}`))))));
}

// A team's own page: who works there, what they are on, what they say, and behind a click what they know
function inside(t) {
  const list = tasks().filter((x) => x.team === t.key), front = t.key === "front-office", live = !example;
  const lines = [...cases().flatMap((c) => (c.talk || []).map((l) => ({ ...l, on: c.title || c.question }))), ...(((live && S.board[t.key]) || {}).talk || [])].filter((l) => l.from === t.key || l.to === t.key).sort((a, b) => a.at - b.at);
  const seat = (p) => {
    const x = list.find((y) => y.who === p.key && y.state !== "done") || list.find((y) => y.who === p.key), key = t.key + p.key;
    const s = !x ? { text: p.job } : { state: x.state, who: p.key, say: { you: "Asked you", works: "Working on", waits: `Waiting for ${names([x.waits || "you"])}`, done: "Finished" }[x.state], text: x.what };
    return card(t.key, null, s, { tag: "section", people: [p.key], cls: "seat" }, h("details", { open: open[key], ontoggle: (e) => { open[key] = e.target.open; } }, h("summary", null, p.name), x && h("p", null, p.job), markdown(p.brief || "")));
  };
  const gets = { notes: `Its notes, without names`, documents: "Its documents, without names", answer: "Only its finished answer, without names" }[t.outside];
  const fact = (name, text) => h("div", null, h("strong", null, name), h("p", null, cap(text)));
  const told = lines.filter((l) => !(l.from === "you" && l.kind === "asks" && !front));
  return [h("section", { class: "hall", style: room(t.color) }, h("h1", null, t.name), h("p", { class: "lead" }, t.goal || t.job)),
    h("div", { class: "seats" }, t.people.map(seat)),
    (list.length > 0 || told.length > 0) && h("div", { class: "two" },
      h("section", null, h("h2", null, "Tasks"), list.length ? h("ul", { class: "tasks" }, list.slice(0, open.tasks ? 99 : 8).map(row)) : h("p", { class: "soft" }, "Nothing open."), !open.tasks && list.length > 8 && link(`Show all ${list.length}`, () => { open.tasks = true; draw(true); })),
      h("section", null, h("h2", null, "Conversations"), told.length ? [talk(open.told ? told : told.slice(-7), t.key), !open.told && told.length > 7 && link("Show earlier", () => { open.told = true; draw(true); })] : h("p", { class: "soft" }, "Quiet so far."))),
    h("div", { class: "behind" },
      !t.web && h("details", { open: open["docs" + t.key] ?? (front || (!list.length && live)), ontoggle: (e) => { open["docs" + t.key] = e.target.open; } }, h("summary", null, t.documents.length ? count(t.documents.length, "document") : "Documents"), documents(t)),
      h("details", null, h("summary", null, "Who may know what"), h("div", { class: "facts" }, fact("Others may know", t.tells), fact("Stays in the team", t.keeps), !front && !t.web && fact("May ask", t.asks.length ? names(t.asks.filter((k) => all().some((x) => x.key === k))) : "Every other team"), gets && !t.web && fact(`${cap(outside())} gets`, gets))),
      live && t.yours && link("Remove this team", act(async () => { await api("leave", { team: t.key }); goto(""); await refresh(); say("Removed. Its documents stay in your folder."); })))];
}
function documents(t) {
  const pick = h("input", { type: "file", multiple: true, hidden: true, onchange: (e) => take([...e.target.files], t.key) }), front = t.key === "front-office", now = open.read;
  const see = (name) => act(async () => { open.read = now && now.name === name ? null : { name, text: example ? example.texts[`${t.key}/${name}`] : (await api("read", { team: t.key, name })).text }; draw(true); });
  const note = (name) => ({ "sorting.csv": "How your bank lines were sorted. Correct it in any spreadsheet program.", "what-good-looks-like.md": "Written when you send something back.", "what-you-told-us.md": "Your answers to this team's questions." }[name]);
  const about = !example && front && !t.documents.includes("about-you.md");
  return h("div", { class: "stack" }, h("ul", { class: "papers", style: look(t.key) }, t.documents.map((name) => h("li", null, h("span", { class: "name" }, name), note(name) && h("small", null, note(name)), link(now && now.name === name ? "Close" : "Open", see(name)), !example && name.endsWith(".md") && now && now.name === name && !now.edit && link("Edit", () => { now.edit = true; draw(true); }), !example && link("Take out", act(async () => { await api("take-out", { team: t.key, name }); await refresh(); say("It is in the folder taken-out."); })),
      now && now.name === name && (now.edit ? editor(t.key, name, now.text) : h("div", { class: "read", tabindex: 0 }, now.text))))),
    now && now.edit && !t.documents.includes(now.name) && editor(t.key, now.name, now.text),
    !example && h("div", { class: "row" }, pick, h("button", { class: "plain", onclick: () => pick.click() }, "Add a document"), h("span", { class: "soft" }, t.documents.length ? "Or drop it on the page. Only this team opens it." : `${cap(t.wants || "Anything it should know")}. Drop it on the page. Only this team opens it.`)),
    about && h("p", null, link("Write a page about you", () => { open.read = { name: "about-you.md", text: "# About you\n", edit: true }; draw(true); }), t.documents.length > 0 && S.ai.home && [", or ", link("let the model on this computer draft it", act(async () => { say("Reading. This can take a minute."); open.read = { name: "about-you.md", text: (await api("draft-about", {})).text, edit: true }; draw(true); }))], "."));
}
function editor(key, name, text) {
  const box = h("textarea", { rows: 10, "aria-label": name }); box.value = text;
  return h("div", { class: "stack edit" }, box, h("div", { class: "row" }, h("button", { class: "go", onclick: act(async () => { await api("write", { team: key, name, text: box.value }); open.read = null; say("Saved."); await refresh(); draw(true); }) }, "Save"), link("Close", () => { open.read = null; draw(true); })));
}
// A document dropped on a team belongs to that team
function catches(el, t) {
  if (example || t.web) return el;
  const over = (on) => (e) => { if (!e.dataTransfer.types.includes("Files")) return; e.preventDefault(); e.stopPropagation(); el.classList.toggle("drop", on); if (!on && e.type === "drop") take([...e.dataTransfer.files], t.key); };
  el.addEventListener("dragover", over(true)); el.addEventListener("dragleave", over(false)); el.addEventListener("drop", over(false));
  return el;
}
async function take(files, key) {
  for (const file of files) {
    try {
      const got = await api("drop", file, { "X-Name": encodeURIComponent(file.name), "X-Team": key || "" });
      if (got.joined) { say(`${got.joined.name} joined your company.`); goto("team/" + got.joined.key); } else say(`${team(got.team).name} has it.`);
    } catch (p) { say(p.message); }
  }
  await refresh(); draw(true);
}
addEventListener("dragover", (e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); });
addEventListener("drop", (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); const key = location.hash.slice(1); if (!example) take([...e.dataTransfer.files], key.startsWith("team/") ? key.slice(5) : ""); });

function newTeam() {
  const pick = h("input", { type: "file", accept: ".md", hidden: true, onchange: (e) => take([...e.target.files]) });
  return [h("div", { class: "making" }, h("div", { class: "stack" }, h("h1", null, "Add a team"), h("p", { class: "lead" }, "A team is one text file. It says who works there, what they want to get done, whom they may ask, and what stays in the team."),
      h("div", { class: "row" }, h("button", { class: "go", onclick: () => { h("a", { href: "data:text/markdown;charset=utf-8," + encodeURIComponent(GARDEN), download: "garden.md" }).click(); say("Saved as garden.md. Change it in any text editor, then drop it on this page."); } }, "Get one to start from"), pick, h("button", { class: "plain", onclick: () => pick.click() }, "Choose a team file"))),
    h("div", { class: "room", style: room("taupe") }, roof(), h("span", { class: "inside" }, h("span", { class: "sign" }, h("strong", null, "Garden")), h("span", { class: "crew" }, person("gardener"), person("neighbor"))), h("span", { class: "sheet" }, grip(["gardener", "neighbor"], ["gardener"]), h("span", { class: "now" }, "The one in the file"))))];
}
const GARDEN = "---\nname: Garden\njob: Plans a garden that survives your schedule.\ntells: what to plant, when, and how many hours a week it takes\nkeeps: your address and when nobody is home\nasks: home, money\ngoal: Something green that is still alive in August.\nwants: a list of what grows now\ncolor: taupe\n---\nPlan for the time the owner really has.\n\n## Gardener: Decides what grows and what goes.\nStart with what can die without anyone being sad. Say what has to happen this week.\n\n## Neighbor: Says what really happens in August.\nFind the week when nobody waters. Take out whatever does not survive it.\n";


// Everything an AI outside this computer has read, and who is who
function choose(side, label) {
  const list = S.engines.filter((e) => side === "outside" || e.local), now = S.ai[side];
  return h("select", { "aria-label": label, onchange: async (e) => { const [engine, model] = e.target.value.split("|"); try { await api("settings", { side, engine, model }); await refresh(); draw(true); } catch (p) { say(p.message); } } },
    list.flatMap((e) => (e.models.length ? e.models : [""]).map((m) => h("option", { value: `${e.id}|${m}`, selected: now && e.id === now.id && m === now.model }, `${e.label}${m ? " " + m.replace(/:latest$/, "") : ""}`))));
}
function record() {
  const got = example ? { sent: example.left, book: example.book } : sent;
  if (!got) return h("p", null, "Opening.");
  const list = got.sent, book = got.book.filter((b) => b.standin), who = outside();
  const items = list.map((l) => {
    const by = l.text.match(/^You are (.+?) on the (.+?) team\./), when = new Date(l.time * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    return h("li", { class: "sent" }, h("details", null, h("summary", null, l.web ? "Research, on the web" : by ? `${by[2]}, ${by[1].toLowerCase()}` : "Text", h("small", null, example ? count(l.text.trim().split(/\s+/).length, "word") : `${l.to}, ${when}`)), h("pre", null, standins(l.text))));
  });
  const found = h("p", { role: "status" }), n = count(list.length, "text");
  const check = (e) => {
    const word = e.target.value.trim(), hits = list.map((l) => l.text.toLowerCase().includes(word.toLowerCase())), k = hits.filter(Boolean).length;
    items.forEach((li, i) => { li.hidden = !!word && k > 0 && !hits[i]; });
    found.textContent = !word ? "" : k ? `In ${k} of ${n}` : `Not in any of the ${n}`;
  };
  return [h("div", { class: "stack" }, h("h1", null, `What ${who} has read`),
      h("p", { class: "lead" }, `Your documents are read on this computer. For the hard thinking, the teams ask ${who} for now, and names, accounts and medical details go out as stand-ins. Once a model on this computer is good enough, nothing needs to be sent.`),
      !example && S.engines.length > 0 && h("p", { class: "row" }, S.engines.some((e) => e.local) && h("label", null, "Reads your documents ", choose("home", "Reads your documents")), h("label", null, "Does the thinking ", choose("outside", "Does the thinking")))),
    book.length > 0 && h("details", null, h("summary", null, `${count(book.length, "name")} that ${book.length === 1 ? "stays" : "stay"} here`), h("table", { class: "book" }, book.map((b) => h("tr", null, h("td", null, b.word), h("td", null, standins(b.standin))))), !example && h("p", { class: "soft" }, "To add or change one, open stand-ins.csv in your company folder.")),
    list.length ? h("div", { class: "stack" }, h("div", { class: "row check-left" }, h("label", { for: "find" }, "Look for a name or a number"), h("input", { id: "find", type: "search", autocomplete: "off", oninput: check }), found), h("ul", { class: "list" }, items)) : h("p", null, "Nothing yet.")];
}
const standins = (text) => text.split(/(\[(?:[a-z]+) \d+\])/).map((part, n) => (n % 2 ? h("mark", null, part) : part));
function earlier() {
  return [h("h1", null, "Earlier questions"), S.cases.length ? h("ul", { class: "tasks" }, S.cases.map((c) => h("li", null, head(c.asked[0] ? c.asked[0].team : "front-office"), h("div", null, h("button", { class: "what", onclick: () => goto(c.id) }, c.question), h("small", null, [c.headline, { working: "Working on it", "your call": "Waiting for your yes", stopped: "Stopped", done: c.verdict ? `You ${c.verdict} it` : "" }[c.state], ago(c.created)].filter(Boolean).join(". ")))))) : h("p", null, "None yet.")];
}

// The front office. A small box at the top of every page. A click brings its people forward.
let draft = "", only = false;
function pill(key) {
  const t = key ? team(key) : null, front = team("front-office");
  $("chat").replaceChildren(h("button", { id: "pill", onclick: () => unfold(t && t.key !== "front-office" ? `@${t.key} ` : ""), "aria-haspopup": "dialog", style: look("front-office") }, h("span", { class: "heads" }, front.people.map((p) => head("front-office", p.key))), h("span", null, "Ask ", t && t.key !== "front-office" ? t.name : h("span", null, "your company"))));
}
function unfold(start = "") {
  if ($("office")) return;
  const front = team("front-office"), crew = front.people.map((p) => p.key), list = teams().filter((t) => !t.web);
  if (start && !draft.trim()) draft = start;
  const first = (draft.match(/^@([\w-]+)/) || [])[1], box = h("textarea", { rows: 3, "aria-label": "Your question", placeholder: SAMPLES[first] || "Can we afford a week at the ocean this July?" }); box.value = draft;
  const word = () => (box.value.slice(0, box.selectionStart).match(/(?:^|\s)@([\w-]*)$/) || [])[1];
  const add = (key) => { const at = box.selectionStart, w = word(), before = box.value.slice(0, at - (w === undefined ? 0 : w.length + 1)); box.value = `${before}${before && !/\s$/.test(before) ? " " : ""}@${key} ${box.value.slice(at).trimStart()}`; draft = box.value; box.focus(); mark(); };
  const chips = list.map((t) => h("button", { class: "chip", onclick: () => add(t.key), style: look(t.key) }, head(t.key), "@" + t.key));
  const mark = () => { const w = word(); chips.forEach((c, n) => { c.hidden = !!w && !list[n].key.startsWith(w.toLowerCase()); c.classList.toggle("on", new RegExp(`@${list[n].key}\\b`).test(box.value)); }); };
  const go = act(async () => {
    if (example) { fold(); return say("This is a recording. Go back to your own company to ask."); }
    const got = await api("ask", { question: box.value, home: only }); draft = ""; only = false; fold(); await refresh(); goto(got.id);
  });
  const button = h("button", { class: "go", onclick: go }, "Ask");
  box.addEventListener("input", () => { draft = box.value; mark(); });
  box.addEventListener("keydown", (e) => {
    const w = word(), hit = w !== undefined && list.find((t) => t.key.startsWith(w.toLowerCase()));
    if (hit && (e.key === "Tab" || (e.key === "Enter" && w !== hit.key && w))) { e.preventDefault(); add(hit.key); } else if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); button.click(); }
  });
  const keep = (example || S).ai.outside && !(example || S).ai.outside.local && (example || S).ai.home;
  const panel = card("front-office", h("strong", null, "Front office"), {}, { tag: "div", people: crew, wide: true, id: "office", role: "dialog", "aria-modal": "true", "aria-label": "Front office" },
    box, h("div", { class: "chips", role: "group", "aria-label": "Ask one team" }, chips), h("div", { class: "row" }, button, keep && h("label", { class: "check" }, h("input", { type: "checkbox", checked: only, onchange: (e) => { only = e.target.checked; } }), "Use only the model on this computer")));
  $("veil").hidden = false; $("chat").append(panel); document.body.classList.add("asking"); mark(); box.focus(); box.setSelectionRange(box.value.length, box.value.length);
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return fold();
    if (e.key !== "Tab" || e.defaultPrevented) return;
    const can = [...panel.querySelectorAll("textarea, button:not([hidden]), input")], end = e.shiftKey ? can[0] : can.at(-1);
    if (document.activeElement === end) { e.preventDefault(); (e.shiftKey ? can.at(-1) : can[0]).focus(); }
  });
}
function fold() {
  const panel = $("office"); if (!panel) return;
  document.body.classList.remove("asking"); $("veil").hidden = true; panel.id = ""; panel.classList.add("folding"); setTimeout(() => panel.remove(), 260); if ($("pill")) $("pill").focus();
}

// Small things at the bottom
function foot(key) {
  const where = [example ? ["Stop the example", () => goto("")] : ["Watch an example", replay], !example && S.cases.length > 0 && ["Earlier questions", () => goto("earlier")], [`What ${outside()} has read`, () => goto(at("left"))], ["What they know about you", () => goto(at("team/front-office"))]];
  return [h("nav", { "aria-label": "More" }, where.filter(Boolean).map(([text, go]) => link(text, go))), !key && h("p", null, `Your documents stay on this computer. ${cap(outside())} helps with the thinking for now, without the names, until a model at home can do it all.`)];
}

// The example is a recorded meeting. Every change is played back in the order it happened, with the waiting cut out.
async function replay() {
  const full = await api("example"), frames = [...full.frames], c = structuredClone(full.start), mine = { ...full, now: c };
  example = mine; built = ""; open = {}; location.hash = "example"; scrollTo({ top: 0 });
  const play = async () => {
    while (frames.length && example === mine) {
      const { talk: said, wait, ...rest } = frames.shift();
      Object.assign(c, rest); if (said) c.talk = [...c.talk, ...said];
      draw(true);
      if (c.state === "your call" && !c.verdict) return;
      await new Promise((r) => setTimeout(r, wait));
    }
  };
  mine.decide = async (choice) => {
    if (choice === "approve") return play();
    Object.assign(c, { state: "done", verdict: { back: "sent back", drop: "dropped" }[choice] }); frames.length = 0; draw(true);
  };
  await play();
}

function draw(force) {
  if (!S) return;
  const key = location.hash.slice(1), path = key.replace(/^example\/?/, ""), playing = key.startsWith("example") && example;
  const picked = path.startsWith("team/") ? path.slice(5) : "", fixed = !!picked || ["left", "new-team", "earlier"].includes(path), c = fixed ? null : playing ? example.now : key ? current : null;
  const now = JSON.stringify([example ? example.now : S, c, key, sent]);
  if (!force && now === shown) return;
  if (!force && document.activeElement && document.activeElement.tagName === "TEXTAREA" && $("desk").contains(document.activeElement)) return; // never take a sentence away from someone who is writing it
  shown = now; document.body.classList.toggle("home", !key);
  if (!$("office")) pill(picked);
  const view = picked ? inside(team(picked)) : path === "left" ? record() : path === "new-team" ? newTeam() : path === "earlier" ? earlier() : c ? meeting(c) : key ? h("p", null, "Opening.") : [house(), setup(), forYou()];
  settle([view].flat(9).filter(Boolean)); $("foot").replaceChildren(...foot(key).filter(Boolean)); floors();
}
// Whoever was not there a moment ago walks up. Everyone else stays put.
let seen = 0;
function settle(view) {
  $("desk").replaceChildren(...view);
  const lines = $("desk").querySelectorAll(".talk > li"); lines.forEach((li, n) => { if (seen && n < lines.length - seen && $("desk").querySelector(".called")) li.classList.add("arrives"); }); seen = lines.length;
}
async function refresh() { S = await api("state"); draw(); }
async function tick() {
  clearTimeout(poll);
  const key = location.hash.slice(1), fixed = /^(team\/|new-team|earlier|example)/.test(key);
  if (key === "left") { try { if (!S) S = await api("state"); sent = await api("left"); draw(true); } catch (p) { say(p.message); } return; }
  try {
    if (key && !fixed) { current = await api("case/" + encodeURIComponent(key)); draw(); }
    if (!example) await refresh();
  } catch (p) { if (key && !fixed && !current) location.hash = ""; }
  if (!S && !example) $("desk").replaceChildren(h("p", null, "life.co is not running. Start it again, then reload this page."));
  if (!example) poll = setTimeout(tick, S && S.cases.some((c) => c.state === "working") ? 1000 : 8000);
}
addEventListener("hashchange", async () => { fold(); current = null; open = { talk: open.talk }; seen = 0; if (!location.hash.startsWith("#example") && example) { example = null; built = ""; } scrollTo({ top: 0 }); if (!example) await refresh(); draw(true); tick(); });
addEventListener("resize", floors);
$("veil").addEventListener("click", fold);

if (location.hash.startsWith("#example")) location.hash = "";
tick();
