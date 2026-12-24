// The page. No framework, nothing loaded from the internet.
const TOKEN = document.querySelector("meta[name=lifeco]").content;
const $ = (id) => document.getElementById(id);
const SAMPLES = [
  ["Money", "What are we overpaying for, and what do I say on the phone?"],
  ["Work", "I want to ask for a raise. Is now the time, and how do I start?"],
  ["Home", "Plan a month of getting back in shape that survives a bad week."],
  ["Research", "Should we fix the old car or replace it?"],
];
let S = null, shown = "", panel = "", example = null, poll = 0;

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

const card = (key) => [...(example ? example.staff : S.staff), ...(S ? S.bench : [])].find((m) => m.key === key) || { key, name: key, job: "", team: "New here" };
const face = (key) => h("span", { class: "face", style: `--wall:${teamColors(card(key).team).wall}`, html: `<svg viewBox="-50 -206 100 100" aria-hidden="true">${figure(key)}</svg>` });
const names = (keys) => new Intl.ListFormat("en").format(keys.map((k) => card(k).name));
const CHAIR = '<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M20 130V66M80 130V66" stroke="#f2c381" stroke-width="7"/><path d="M14 20C14 8 30 4 50 4S86 8 86 20V66H14Z" fill="#f2c381"/><path d="M50 22v28M36 36h28" stroke="#140f10" stroke-width="7"/><path d="M8 82H92V96H8Z" fill="#d9a35c"/></svg>';

// Colleagues write Markdown. Text is always inserted as text, so nothing they write can run.
function inline(text) {
  const out = []; let last = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)<>]+)/g)) {
    out.push(text.slice(last, m.index)); last = m.index + m[0].length;
    if (m[1]) out.push(h("strong", null, inline(m[1])));
    else if (m[2]) out.push(h("code", null, m[2]));
    else out.push(h("a", { href: m[4] || m[5], target: "_blank", rel: "noreferrer" }, m[3] || m[5]));
  }
  return [...out, text.slice(last)];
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

// The company across the table. In a meeting the ones who were called rise, and whoever is surer stands taller.
// The row is built once and then only changed, so people move instead of being replaced.
let row = "", seats = {}, cheered = "";
function company(c) {
  const people = example ? example.staff : S.staff, now = JSON.stringify(people);
  if (now !== row) {
    row = now; seats = {};
    const teams = {};
    for (const m of people) (teams[m.team] ||= []).push(m);
    const order = Object.keys(teams).sort((a, b) => teamColors(a).order - teamColors(b).order || a.localeCompare(b));
    const seat = (m) => (seats[m.key] = h("button", { class: "seat", style: `--i:${Object.keys(seats).length}`, onclick: () => open("staff:" + m.key) },
      h("span", { html: `<svg viewBox="-66 -216 132 216" aria-hidden="true">${figure(m.key)}</svg>` }), h("span", { class: "sure" }), h("span", { class: "tip", "aria-hidden": "true" }, m.name)));
    $("staff").replaceChildren(...order.map((name) => { const look = teamColors(name); return h("div", { class: "team", style: `--n:${teams[name].length};--wall:${look.wall};--letters:${look.letters}` }, h("h2", null, name), h("div", { class: "seats" }, teams[name].map(seat))); }),
      h("button", { class: "chair", onclick: () => open("bench"), html: "<span>Hire someone</span>" + CHAIR }));
  }
  const busy = new Set(c ? c.busy : []), said = new Map((c ? c.positions : []).map((p) => [p.who, p.confidence]));
  if (c) for (const [who, done] of [["researcher", c.facts], ["skeptic", c.objection], ["chief", c.decision], ["twin", c.sealed]]) if (done) said.set(who, null);
  for (const m of people) {
    const el = seats[m.key], sure = said.get(m.key), number = sure != null ? sure + "%" : "", works = busy.has(m.key);
    el.classList.toggle("busy", works); el.classList.toggle("said", said.has(m.key));
    el.style.setProperty("--lift", number ? `${((50 - sure) * 0.28).toFixed(1)}%` : "0%");
    el.children[1].textContent = number;
    el.setAttribute("aria-label", `${m.name}. ${works ? "Working now." : number ? number + " sure." : m.job}`);
  }
  $("staff").classList.toggle("meeting", !!c && c.verdict !== "approved");
  if (c && c.verdict === "approved" && cheered !== c.id) { cheered = c.id; $("staff").classList.add("cheer"); setTimeout(() => $("staff").classList.remove("cheer"), 2200); }
  // On a phone the row is wider than the screen, so bring whoever is working into view.
  const first = $("staff").querySelector(".busy");
  if (first && $("staff").scrollWidth > innerWidth) $("staff").scrollTo({ left: $("staff").scrollLeft + first.getBoundingClientRect().left - innerWidth / 3, behavior: "smooth" });
}

function tools() {
  const pick = S.settings.engine || (S.engines[0] || {}).id, model = S.settings.model || "";
  const choices = S.engines.flatMap((e) => [h("option", { value: e.id + "|", selected: e.id === pick && !model }, e.label), ...e.models.map((m) => h("option", { value: `${e.id}|${m}`, selected: e.id === pick && m === model }, `${e.label.split(" (")[0]}: ${m}`))]);
  $("tools").replaceChildren(...[
    S.twin.of > 0 && h("span", { title: "How often your twin guessed your decision" }, `Twin right ${S.twin.right} of ${S.twin.of}`),
    location.hash && h("button", { class: "link", onclick: () => { example = null; panel = ""; location.hash = ""; draw(true); } }, "New question"),
    h("button", { class: "link", onclick: () => open("you") }, "Your portrait"),
    choices.length > 0 && h("select", { "aria-label": "Which AI they use", onchange: async (e) => {
      const [engine, model] = e.target.value.split("|");
      try { await api("settings", { engine, model }); await refresh(); } catch (p) { say(p.message); }
    } }, choices),
  ].filter(Boolean));
}

const open = (what) => { panel = panel === what ? "" : what; draw(true); if (panel) $("desk").scrollIntoView({ block: "nearest" }); };
const back = () => h("button", { class: "link", onclick: () => open(panel) }, "Close");

function sidePanel() {
  if (panel === "you") return portrait();
  if (panel === "bench") return h("div", { class: "sheet wide" }, h("h2", null, "Hire someone"),
    h("p", null, "A colleague is one small text file: a name, a job, a team and a few lines on how they think. Drop it anywhere on this page and they take a seat."),
    h("div", { class: "row" }, h("button", { class: "go", onclick: template }, "Get a file to fill in"), back()),
    S.bench.length > 0 && [h("h2", null, "At home right now"), h("ul", { class: "people" }, S.bench.map((m) => h("li", { class: "who" }, face(m.key), h("div", null, h("div", { class: "name" }, m.name), h("small", null, m.job)),
      h("button", { class: "plain", onclick: act(async () => { await api("hire", { key: m.key }); say(`${m.name} is back.`); await refresh(); }) }, "Call back"))))]);
  if (panel.startsWith("staff:")) {
    const m = card(panel.slice(6)), fixed = ["chief", "researcher", "skeptic", "twin"].includes(m.key);
    return h("div", { class: "sheet wide" }, h("div", { class: "who" }, face(m.key), h("div", null, h("h2", null, m.name), h("p", null, m.job))),
      h("p", null, m.sees_you ? "Has read your portrait, so has no internet." : m.web ? "Uses the web, so knows nothing about you." : "Knows nothing about you and has no internet.", " Nobody gets both. You can change how they work in ", h("code", null, `staff/${m.key}.md`), "."),
      h("div", { class: "row" }, !fixed && !example && h("button", { class: "plain", onclick: act(async () => { await api("leave", { key: m.key }); panel = ""; await refresh(); }) }, "Send home for now"), back()));
  }
}

function template() {
  const text = "---\nname: Gardener\njob: Plans a garden that survives your schedule.\nteam: Home\nsees_you: yes\n---\nYou plan for the time the owner really has.\n\n- Say what has to happen this week and what can wait.\n- If a plant needs daily care, say who will do it in July.\n";
  const a = h("a", { href: "data:text/markdown;charset=utf-8," + encodeURIComponent(text), download: "gardener.md" }); a.click();
  say("Saved as gardener.md. Change it, then drop it here.");
}

function portrait() {
  const box = h("textarea", { rows: 16, "aria-label": "Your portrait" }); box.value = S.profile;
  if (!S.profile) return h("div", { class: "sheet wide" }, meet());
  return h("div", { class: "sheet wide" }, h("h2", null, "How your staff sees you"), h("p", null, "This is all they know. Change anything. It stays in the ", h("code", null, "you"), " folder on this computer."), box,
    h("div", { class: "row" }, h("button", { class: "go", onclick: act(async () => { await api("profile", { text: box.value }); say("Saved."); await refresh(); }) }, "Save"),
      h("button", { class: "plain", onclick: act(async () => { say("Reading your files again."); await api("meet-me", { text: "" }); say("Your portrait is new."); await refresh(); }) }, "Write it again from my files"), back()),
    S.files.length > 0 && h("small", null, "Made from: " + S.files.join(", ")));
}

function meet() {
  const words = h("textarea", { rows: 5, placeholder: "What you do, what you are good at, how you like to decide, what you want more of." });
  const picker = h("input", { type: "file", multiple: true, hidden: true, onchange: (e) => take([...e.target.files]) });
  return [h("h1", null, "First, who do they work for?"),
    h("p", null, "Your staff should think the way you would want. Give them something to go on."),
    h("div", { class: "zone" }, h("p", { class: "name" }, "Drop your resume, notes or old letters anywhere on this page."), h("p", null, "PDF, Word or text. ", h("button", { class: "link", onclick: () => picker.click() }, "Choose files"), picker, " instead."),
      S.files.length > 0 && h("p", null, "Ready: " + S.files.join(", "))),
    words,
    h("div", { class: "row" }, h("button", { class: "go", onclick: act(async () => { say("Reading. This takes a few seconds."); await api("meet-me", { text: words.value }); panel = "you"; await refresh(); }) }, "Write my portrait"),
      h("button", { class: "plain", onclick: () => { sessionStorage.skip = 1; draw(true); } }, "Skip for now")),
    h("small", null, "Your files stay in this folder. The AI you choose reads their text, without emails, phone numbers and ID numbers. With Ollama even that stays on this computer.")];
}

function home() {
  const aside = (...kids) => h("aside", { class: "aside" }, kids);
  const demo = [h("h2", null, "See a real meeting first"), h("p", null, "A made-up family wants a week at the sea and saves almost nothing. Watch where the money comes from. It takes a minute."), h("p", null, watch())];
  if (!S.engines.length) return [h("div", { class: "sheet" }, h("h1", null, "One thing is missing: an AI"), h("p", null, "life.co uses an AI you already have. Set up one of these, then reload this page."),
    h("ul", null, h("li", null, h("a", { href: "https://ollama.com/download", target: "_blank", rel: "noreferrer" }, "Ollama"), ", free and private, runs on this computer. Then run ", h("code", null, "ollama pull qwen3.5"), "."),
      h("li", null, h("a", { href: "https://claude.com/claude-code", target: "_blank", rel: "noreferrer" }, "Claude Code"), " with a Claude plan."),
      h("li", null, h("a", { href: "https://developers.openai.com/codex/cli", target: "_blank", rel: "noreferrer" }, "Codex"), " with a ChatGPT plan."))), aside(demo)];
  if (!S.profile && !sessionStorage.skip) return [h("div", { class: "sheet" }, meet()), aside(demo)];
  const box = h("textarea", { class: "big", placeholder: "Ask a question, or describe something you want done.", "aria-label": "Your question" });
  const ask = act(async () => { const { id } = await api("ask", { question: box.value }); location.hash = id; });
  const send = h("button", { class: "go", onclick: ask }, "Call the meeting");
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) ask({ currentTarget: send }); });
  const past = S.cases.length > 0 && [h("h2", null, "Past meetings"), h("ul", { class: "tasks" }, S.cases.map((c) => h("li", null, h("a", { href: "#" + c.id }, c.title || c.question, h("small", { class: "soft" }, STATE[c.state] || c.verdict)))))];
  const samples = [h("h2", null, "Or hand them one of these"), h("ul", { class: "tasks" }, SAMPLES.map(([team, q]) => h("li", null, h("button", { onclick: () => { box.value = q; box.focus(); } }, q, h("small", { class: "soft" }, team)))))];
  return [h("div", { class: "stack" }, h("div", { class: "sheet" }, h("h1", null, "What should your company work on?"), box, h("div", { class: "row" }, send, h("small", null, "They argue. You get one page and the last word."))),
      !past && h("div", { class: "aside demo" }, h("div", { class: "trio" }, ["planner", "bargain", "traveler"].map(face)), h("div", null, demo))),
    aside(past || samples)];
}
const STATE = { working: "Working", "clear web": "Needs you", "your call": "Your call", stopped: "Stopped" };
const watch = () => h("button", { class: "link", onclick: act(replay) }, "Watch the example");

function meeting(c) {
  const live = !example, main = [], side = [];
  if (example) side.push(h("p", null, "This is an example. The family is made up, the answers come from a real meeting, and the waiting is cut short."), h("p", null, h("button", { class: "link", onclick: () => { example = null; location.hash = ""; draw(true); } }, "Leave the example")));
  side.push(h("h2", null, "You asked"), h("p", null, c.question));
  if (c.state === "clear web") {
    const rows = c.web_questions.map((q) => { const i = h("textarea", { class: "whole", rows: Math.ceil(q.length / (innerWidth > 860 ? 70 : 30)) + 1, "aria-label": "Web question" }); i.value = q; return i; });
    const send = (list) => act(async () => { await api("clear-web", { id: c.id, questions: list() }); await tick(); });
    main.push(h("div", { class: "sheet" }, h("h1", null, "May the researcher look this up?"), h("p", null, "Only these questions go to the web. The researcher knows nothing about you. Edit or empty any of them."),
      rows, h("div", { class: "row" }, h("button", { class: "go", onclick: send(() => rows.map((r) => r.value.replace(/\s+/g, " "))) }, "Send these"), h("button", { class: "plain", onclick: send(() => []) }, "Do not use the web"))));
  }
  if (c.state === "stopped") main.push(h("div", { class: "sheet" }, h("h1", null, "The meeting stopped"), h("p", null, c.problem), h("div", { class: "row" }, h("button", { class: "go", onclick: act(async () => { await api("retry", { id: c.id }); await tick(); }) }, "Try again"))));
  if (c.decision) main.push(page(c, live));
  else if (c.busy.length) main.push(h("div", { class: "sheet" }, h("h1", null, c.title || "Reading your question"), h("p", { class: "lead" }, NOW[c.busy[0]] || (c.busy.length > 1 ? `${names(c.busy)} are writing their answers, each alone.` : `${names(c.busy)} is still writing.`))));
  if (c.objection) side.push(h("div", { class: "sheet objection" }, h("div", { class: "who" }, face("skeptic"), h("div", null, h("h2", null, "The skeptic objects"), h("div", { class: "soft" }, "Read the answers without names"))),
    h("p", null, inline(c.objection.objection)), c.objection.missing && h("p", null, h("strong", null, "Still missing: "), c.objection.missing), c.objection.cheap_test && h("p", null, h("strong", null, "Cheapest way to find out: "), c.objection.cheap_test)));
  if (c.facts) side.push(h("details", null, h("summary", null, "What the researcher found"), markdown(c.facts)));
  const out = [h("div", { class: "stack" }, main), h("aside", { class: "aside" }, side)];
  if (c.positions.length) out.push(h("section", { class: "wide" }, h("h2", { class: "table-title" }, c.decision ? "How they got there" : "On the table so far"), h("div", { class: "voices" }, c.positions.map((p) => h("div", { class: "sheet" },
    h("div", { class: "who" }, face(p.who), h("div", null, h("div", { class: "name" }, card(p.who).name), h("small", null, `${p.confidence}% sure`))),
    h("p", null, inline(p.stance)), h("details", null, h("summary", null, "Why"), h("ul", null, p.because.map((b) => h("li", null, inline(b)))), p.would_change_my_mind && h("p", { class: "soft" }, "Would change their mind: " + p.would_change_my_mind)))))));
  return out;
}
const NOW = { chief: "The chief of staff is on it.", researcher: "The researcher is looking things up, without knowing who asked.", skeptic: "The skeptic is reading the answers without names, looking for the weak spot." };

function page(c, live) {
  const d = c.decision, note = h("textarea", { rows: 2, placeholder: "A note for your staff (needed to send it back)", "aria-label": "Note" });
  const choose = (choice) => act(async () => {
    if (!live) return decideExample(choice);
    if (choice === "back" && !note.value.trim()) { note.focus(); throw new Error("Say what should change, so they can do better."); }
    await api("decide", { id: c.id, choice, note: note.value }); await tick(); await refresh();
  });
  const again = live && !c.verdict && (c.rounds || []).at(-1);
  return h("article", { class: "sheet decision" }, again && h("p", { class: "soft" }, "New answer after your note: " + again.note), h("h1", null, d.headline), h("p", { class: "lead" }, inline(d.answer)),
    h("h2", null, "Next steps"), h("ul", { class: "steps" }, d.next_steps.map((s) => h("li", { class: s.who === "you" ? "you" : "" }, h("b", null, s.who === "you" ? "You" : card(s.who).name), h("span", null, inline(s.what))))),
    d.disagreement && [h("h2", null, "Where they disagreed"), h("p", null, inline(d.disagreement))],
    d.change_my_mind && h("p", { class: "soft" }, h("strong", null, "What would change this: "), d.change_my_mind),
    c.sealed && !c.twin && h("div", { class: "sealed" }, h("span", { class: "envelope", html: '<svg viewBox="0 0 62 42"><path d="M0 0H62V42H0Z" fill="#f2c381"/><path d="M0 0L31 26L62 0Z" fill="#d9a35c"/><circle cx="31" cy="24" r="8" fill="#7a1431"/></svg>' }), h("p", null, h("strong", null, "Your twin has guessed what you will do. "), "It opens when you decide.")),
    c.state === "your call" && [note, h("div", { class: "row" }, h("button", { class: "go", onclick: choose("approve") }, "Approve"), h("button", { class: "plain", onclick: choose("back") }, "Send back"), h("button", { class: "plain", onclick: choose("drop") }, "Drop it"))],
    c.verdict && h("p", null, h("strong", null, { approved: "You approved it. ", dropped: "You dropped it. " }[c.verdict] || "You sent it back. "), c.note),
    c.twin && h("div", { class: "sealed" }, face("twin"), h("p", null, h("strong", null, c.twin.right ? "Your twin knew. " : "Your twin was wrong, and will remember. "), `Its guess: ${{ approve: "you approve", back: "you send it back", drop: "you drop it" }[c.twin.guess]}. ${c.twin.why}`)),
    c.verdict === "approved" && c.busy.length > 0 && h("p", null, h("strong", null, names(c.busy)), c.busy.length > 1 ? " are writing what they promised." : " is writing what they promised."),
    c.work.length > 0 && [h("h2", null, "Finished work"), c.work.map((w) => h("details", null, h("summary", null, `${card(w.who).name}: ${w.what}`), markdown(w.text), live && h("small", null, `Saved as cases/${c.id}/work/${w.file}`)))]);
}

// The example is a recorded meeting, played back step by step.
async function replay() {
  const full = await api("example"); example = { staff: full.staff, full: full.case }; panel = ""; location.hash = "example";
  const c = { ...full.case, state: "working", busy: ["chief"], positions: [], facts: "", objection: null, decision: null, sealed: false, twin: null, verdict: "", note: "", work: [], title: "" };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const show = async (change, ms) => { if (!example) return; Object.assign(c, change); example.now = c; draw(true); await wait(ms); };
  await show({}, 1300); await show({ title: full.case.title, busy: ["researcher"] }, 1900);
  await show({ facts: full.case.facts, busy: [...full.case.team] }, 1500);
  for (const p of full.case.positions) await show({ positions: [...c.positions, p], busy: c.busy.filter((k) => k !== p.who) }, 1300);
  await show({ busy: ["skeptic"] }, 1500); await show({ objection: full.case.objection, busy: ["chief"] }, 2200);
  await show({ decision: full.case.decision, sealed: true, busy: [], state: "your call" }, 0);
}
function decideExample(choice) {
  const f = example.full, t = f.rounds[0].twin, c = example.now;
  Object.assign(c, { state: "done", verdict: { approve: "approved", back: "sent back", drop: "dropped" }[choice], twin: { ...t, right: t.guess === choice }, work: choice === "approve" ? f.work : [] });
  draw(true);
}

let current = null;
function draw(force) {
  const key = location.hash.slice(1), c = example ? example.now : key ? current : null;
  const now = JSON.stringify([S, c, panel, key]);
  if (!force && now === shown) return;
  shown = now; tools(); company(c);
  $("desk").replaceChildren(...[panel && sidePanel(), ...[c ? meeting(c) : key && !example ? h("div", { class: "sheet" }, h("p", null, "Opening the meeting.")) : home()].flat(9)].filter(Boolean));
}
async function refresh() { S = await api("state"); draw(); }
async function tick() {
  clearTimeout(poll);
  const key = location.hash.slice(1);
  if (example || !key) return;
  try { current = await api("case/" + encodeURIComponent(key)); draw(); } catch (p) { say(p.message); location.hash = ""; return; }
  if (current.state === "working") poll = setTimeout(tick, 900);
}
addEventListener("hashchange", async () => { current = null; if (location.hash !== "#example") example = null; panel = ""; if (!example) { await refresh(); draw(true); tick(); } });

async function take(list) {
  let kept = 0;
  for (const file of list) {
    try {
      const r = await api("drop", file, { "X-Name": encodeURIComponent(file.name) });
      if (r.hired) say(`${r.hired.name} starts today.`); else kept++;
    } catch (p) { say(p.message); }
  }
  if (kept) say(S.profile ? "Got it. Open your portrait and write it again to use it." : "Got it. Now press Write my portrait.");
  await refresh();
}
let depth = 0;
addEventListener("dragenter", (e) => { e.preventDefault(); depth++; $("dropper").hidden = false; });
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; $("dropper").hidden = true; } });
addEventListener("drop", (e) => { e.preventDefault(); depth = 0; $("dropper").hidden = true; take([...e.dataTransfer.files]); });

if (location.hash === "#example") location.hash = "";
refresh().then(tick).catch((p) => say(p.message));
