// The page. No framework, nothing loaded from the internet.
const TOKEN = document.querySelector("meta[name=lifeco]").content;
const $ = (id) => document.getElementById(id);
const SAMPLES = [
  ["Money", "What are we overpaying for, and what do I say on the phone?"],
  ["Work", "I want to ask for a raise. Is now the time, and how do I start?"],
  ["Health", "Plan a month of getting back in shape that survives a bad week."],
  ["Home", "Should we fix the old car or replace it?"],
];
const HIDDEN = "[blacked out]";
let S = null, shown = "", example = null, current = null, poll = 0, sent = null, draft = { text: "", kept: false };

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
const teams = () => [...(example ? example.teams : S.teams)].sort((a, b) => place(a) - place(b));
const team = (key) => teams().find((t) => t.key === key) || { key, name: key, color: "taupe", people: [], papers: { private: [], open: [] } };
const look = (key) => room(team(key).color);
const person = (key, box = "-66 -216 132 216") => h("span", { html: `<svg viewBox="${box}" aria-hidden="true">${figure(key)}</svg>` });
const face = (key, color) => h("span", { class: "face", style: room(color), html: `<svg viewBox="-50 -206 100 100" aria-hidden="true">${figure(key)}</svg>` });
const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const names = (keys) => new Intl.ListFormat("en").format(keys.map((k) => (k === "you" ? "You" : team(k).name)));
const ai = (side) => { const e = (example ? example.ai : S.ai)[side]; return e ? `${e.label}${e.model ? " " + e.model.replace(/:latest$/, "") : ""}` : ""; };
const link = (text, go) => h("button", { class: "link", onclick: go }, text);
const goto = (where) => { if (location.hash.slice(1) === where) draw(true); else location.hash = where; };

// Teams write Markdown. Text is always inserted as text, so nothing they write can run.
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

// The house: a room for each team, and a way from each room that stops just short of the front office.
let built = "", rooms = {};
function house(c, picked) {
  const all = teams().filter((t) => t.key !== "front-office"), now = JSON.stringify(all.map((t) => [t.key, t.name, t.color, t.people]));
  if (now !== built) {
    built = now; rooms = {};
    $("rooms").replaceChildren(...all.map((t) => (rooms[t.key] = h("button", { class: "room", style: room(t.color), onclick: () => { const at = (example ? "example/" : "") + "team/" + t.key; goto(location.hash === "#" + at ? (example ? "example" : "") : at); } },
      h("span", { class: "shell" }, h("span", { style: "display:contents", html: ROOF }), h("span", { class: "inside" },
        h("span", { html: `<svg class="thing" viewBox="0 0 120 120" aria-hidden="true"><path fill-rule="evenodd" d="${THINGS[t.key] || THINGS.other}"/></svg>` }),
        h("span", { class: "crew" }, t.people.slice(0, 4).map((p) => person(p.key))))),
      h("span", { class: "sign" }, h("strong", null, t.name), h("span")))))
      , h("button", { class: "room new", onclick: () => goto("new-team") }, h("span", { class: "shell" }, h("span", { style: "display:contents", html: ROOF }), h("span", { class: "inside" }, h("span", { html: '<svg class="plus" viewBox="0 0 34 34" aria-hidden="true"><path d="M14 0h6v14h14v6H20v14h-6V20H0v-6h14Z" fill="currentColor"/></svg>' }))), h("span", { class: "sign" }, h("strong", null, "Add a team"))));
    for (const el of Object.values(rooms)) new ResizeObserver(ways).observe(el);
    for (const [key, el] of Object.entries(rooms)) catches(el, key, "private");
    const office = team("front-office");
    $("office").replaceChildren(h("span", { class: "crew" }, office.people.map((p) => person(p.key))), h("span", { class: "words" }, h("strong", null, "Front office"), h("span", null, "Reads the slips, never the papers.")), h("span", { class: "thinks" }));
  }
  const busy = new Set(c ? c.busy : []), called = new Set(c ? [...c.asked.map((a) => a.team), ...(c.slips.some((s) => s.to === "web") ? ["research"] : [])] : []);
  $("house").classList.toggle("picked", !!picked && !!rooms[picked]); $("house").classList.toggle("meeting", !!c && called.size > 0 && c.state !== "done");
  for (const t of all) {
    const el = rooms[t.key], n = t.papers.private.filter((p) => p !== "sorting.csv").length, o = t.papers.open.length;
    const line = t.web ? "On the web" : n && o ? `${n} private, ${o} open` : n ? count(n, "private paper") : o ? count(o, "open paper") : "No papers yet";
    el.classList.toggle("open", picked === t.key); el.classList.toggle("busy", busy.has(t.key)); el.classList.toggle("called", called.has(t.key));
    el.querySelector(".sign span").textContent = busy.has(t.key) ? "Working" : line;
    el.setAttribute("aria-expanded", picked === t.key); el.setAttribute("aria-label", `${t.name} team. ${t.job} ${line}.`);
  }
  $("office").classList.toggle("busy", busy.has("front-office"));
  $("office").querySelector(".thinks").replaceChildren(...(ai("open") ? ["Thinks with", h("br"), h("strong", { style: "font-size:1rem" }, ai("open"))] : [""]));
  house.now = { c, picked, called }; ways();
  const first = $("rooms").querySelector(".busy, .open");
  if (first && $("rooms").scrollWidth > innerWidth && house.seen !== first) $("rooms").scrollTo({ left: first.offsetLeft - innerWidth / 5, behavior: "smooth" });
  house.seen = first;
}
const ROOF = '<svg class="roof" viewBox="0 0 200 52" preserveAspectRatio="none" aria-hidden="true"><path d="M0 52C1 39 12 33 36 28L201 -.2V52Z"/></svg>';

function ways() {
  const svg = $("ways"), box = svg.getBoundingClientRect(), H = box.height, parts = [], { c, picked, called } = house.now || {};
  const mid = box.width / 2, wide = innerWidth > 860 ? 26 : 16, top = 10, end = H - 10, m = (top + end) / 2;
  svg.setAttribute("viewBox", `0 0 ${box.width} ${H}`);
  for (const [key, el] of Object.entries(rooms)) {
    const t = team(key), r = el.getBoundingClientRect(), x = r.left - box.left + r.width / 2, to = mid + (x - mid) * 0.7;
    if (x < 0 || x > box.width) continue;
    const faint = (picked && rooms[picked] && picked !== key) || (c && c.state !== "done" && called.size && !called.has(key));
    parts.push(`<path d="M${x} ${top}C${x} ${m} ${to} ${m} ${to} ${end}" fill="none" stroke="${wall(t.color)}" stroke-width="${wide}" opacity="${faint ? 0.16 : 1}"/>`);
    if (c && c.state === "door" && c.slips.some((s) => (s.to === "web" ? "research" : s.team) === key)) parts.push(`<path class="slip" d="M${to - wide / 2 - 5} ${end - 24}h${wide + 10}v30h-${wide + 10}Z"/>`);
  }
  svg.innerHTML = parts.join("");
}

function tools() {
  const pick = (side, label) => {
    const list = S.engines.filter((e) => side === "open" || e.local), now = S.ai[side];
    if (!list.length) return side === "private" && h("label", null, label, h("a", { href: "https://ollama.com/download", target: "_blank", rel: "noreferrer" }, "needs a local AI"));
    return h("label", null, label, h("select", { onchange: async (e) => { const [engine, model] = e.target.value.split("|"); try { await api("settings", { side, engine, model }); await refresh(); } catch (p) { say(p.message); } } },
      list.flatMap((e) => (e.models.length ? e.models : [""]).map((m) => h("option", { value: `${e.id}|${m}`, selected: now && e.id === now.id && m === now.model }, `${e.label}${m ? " " + m : ""}`)))));
  };
  $("tools").replaceChildren(...[!example && pick("private", "Private papers"), !example && pick("open", "Everything else"),
    example ? link("Leave the example", () => goto("")) : link(S.left ? "What has left" : "Nothing has left", () => goto("left"))].filter(Boolean));
}

// Papers go where they are dropped: on a team's color they are private.
function catches(el, key, side) {
  const over = (on) => (e) => { e.preventDefault(); el.classList.toggle(el.classList.contains("half") ? "over" : "drop", on); };
  el.addEventListener("dragover", over(true)); el.addEventListener("dragleave", over(false));
  el.addEventListener("drop", (e) => { e.stopPropagation(); over(false)(e); take([...e.dataTransfer.files], key, side); });
}
async function take(list, key = "", side = "") {
  for (const file of list) {
    try {
      const r = await api("drop", file, { "X-Name": encodeURIComponent(file.name), "X-Team": key, "X-Side": side });
      say(r.joined ? `${r.joined.name} joins your company.` : `${team(r.team).name} has ${r.kept}. ${r.side === "private" ? "It is private." : "It is open."}`);
      if (r.joined) location.hash = "team/" + r.joined.key; else if (location.hash !== "#team/" + key) location.hash = "team/" + key;
    } catch (p) { say(p.message); }
  }
  await refresh(); draw(true);
}
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => { e.preventDefault(); take([...e.dataTransfer.files]); });

// Asking
function ask(to) {
  const box = h("textarea", { placeholder: to ? `Ask ${to.name} something` : "Ask a question, or describe something you want done.", "aria-label": "Your question", oninput: () => (draft.text = box.value) }); box.value = draft.text;
  const send = h("button", { class: "go", onclick: act(async () => { const { id } = await api("ask", { question: box.value, private: draft.kept, team: to ? to.key : "" }); draft = { text: "", kept: false }; location.hash = id; }) }, to ? `Ask ${to.name}` : "Ask");
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send.click(); });
  const note = h("small"), tell = () => { note.textContent = draft.kept ? `Only ${ai("private")} reads it.` : S.ai.open && !S.ai.open.local ? `${ai("open")} reads your question.` : "It stays on this computer."; };
  const knob = h("input", { type: "checkbox", checked: draft.kept, onchange: (e) => { draft.kept = e.target.checked; sheet.classList.toggle("kept", draft.kept); tell(); } });
  const local = S.ai.private && S.ai.open && !S.ai.open.local;
  const sheet = h("div", { class: "ask stack" + (draft.kept ? " kept" : "") }, h(to ? "h2" : "h1", null, to ? `Ask only ${to.name}` : "What do you need?"), box, h("div", { class: "row" }, send, local && h("label", { class: "keep" }, knob, h("i"), "Keep this question on this computer"), note)); tell();
  ask.box = box; return sheet;
}
const STATE = { working: "Working", door: "Waiting at the door", "your call": "Your call", stopped: "Stopped" };
const watch = () => h("button", { class: "go", onclick: act(replay) }, "Watch the example");
function home() {
  const demo = h("div", { class: "stack" }, h("h2", null, "See what stays and what goes"), h("p", null, "A made-up family wants a week at the ocean. Money reads 153 bank lines on this computer, and Health reads a doctor's note. Claude gets their slips, after you have read them."), h("p", null, watch()));
  if (!S.engines.length) return [h("div", { class: "stack" }, h("h1", null, "One thing is missing: an AI"), h("p", null, "life.co works with an AI you already have. Two are best: one on this computer for private papers, and a smarter one for the thinking. Set one up, then reload this page."),
    h("ul", { class: "list" }, [["https://ollama.com/download", "Ollama", "Free, and runs on this computer. After installing it, run: ollama pull qwen3.5"], ["https://claude.com/claude-code", "Claude Code", "Comes with a Claude plan."], ["https://developers.openai.com/codex/cli", "Codex", "Comes with a ChatGPT plan."]].map(([href, name, text]) => h("li", null, h("a", { href, target: "_blank", rel: "noreferrer" }, h("strong", null, name), h("span", { class: "soft" }, text)))))), demo];
  const past = S.cases.length > 0 && h("div", { class: "stack" }, h("h2", null, "Earlier"), h("ul", { class: "list" }, S.cases.map((c) => h("li", null, h("a", { href: "#" + c.id }, c.title || c.question, h("small", { class: "soft" }, STATE[c.state] || c.verdict, c.private && ", kept here"))))), h("p", null, link("Watch the example", act(replay))));
  const start = S.teams.some((t) => t.papers.private.length || t.papers.open.length);
  return [h("div", { class: "stack" }, ask(), !start && h("p", null, h("strong", null, "First time? "), "Drop a paper on a team. What lies on a team's color stays on this computer, and you see every word before it leaves."),
    h("h2", null, "Or try one of these"), h("ul", { class: "list" }, SAMPLES.map(([t, q]) => h("li", null, h("button", { onclick: () => { ask.box.value = draft.text = q; ask.box.focus(); } }, q, h("small", { class: "soft" }, t)))))), past || demo];
}

// Inside a room
function inside(t) {
  const live = !example, office = t.key === "front-office", opened = inside.read || {};
  const paper = (side) => (name) => {
    const at = side + "/" + name, box = opened.at === at && (opened.edit ? editor(t.key, side, name, opened.text) : h("div", { class: "read" }, opened.text));
    return h("li", null, h("button", { class: "link name", onclick: act(async () => { inside.read = opened.at === at ? null : { at, text: live ? (await api("read", { team: t.key, side, name })).text : example.texts[t.key + "/" + at] }; draw(true); }) }, name),
      live && t.cloud && !t.web && name !== "sorting.csv" && link(side === "private" ? "Open it up" : "Make it private", act(async () => { await api("move", { team: t.key, side, name }); say(side === "private" ? `${name} is open. ${ai("open") || "Any AI you use"} may read it now.` : `${name} is private again.`); inside.read = null; await refresh(); })),
      name === "sorting.csv" && h("small", { style: "flex-basis:100%;color:inherit;order:9" }, "How your bank lines were sorted. Correct it in any spreadsheet."),
      live && link("Take out", act(async () => { await api("take-out", { team: t.key, side, name }); say(`${name} is in the taken-out folder.`); inside.read = null; await refresh(); })), box);
  };
  const add = (side) => { const pick = h("input", { type: "file", multiple: true, hidden: true, onchange: (e) => take([...e.target.files], t.key, side) }); return h("p", null, pick, link("Add a paper", () => pick.click()), " or drop it here."); };
  const half = (side, title, text, body) => { const el = h("div", { class: "half " + (side === "private" ? "private" : "out"), style: room(t.color) }, h("h2", null, title), h("p", null, text), body); if (live && body) catches(el, t.key, side); return el; };
  const mine = ai("private"), theirs = ai("open");
  const private_ = t.web ? half("private", "Private", "This team goes on the web, so it may not hold a private paper.") : half("private", "Private", mine ? `Only ${mine} reads these, on this computer.` : "Nobody can read these yet. Private papers need an AI on this computer, such as Ollama.", [h("ul", { class: "papers" }, t.papers.private.map(paper("private"))), live && add("private")]);
  const open_ = !t.cloud ? half("open", "Open", "Nothing here. This team never uses an AI outside this computer.") : t.web ? half("open", "Open", "It gets the questions you have read at the door, and nothing else.") : half("open", "Open", `${theirs || "Any AI you use"} may read these.`, [h("ul", { class: "papers" }, t.papers.open.map(paper("open"))), live && add("open"), live && office && about(t)]);
  return [h("div", { class: "stack wide" }, h("div", null, h("h1", null, t.name), h("p", { class: "lead" }, t.job)), h("div", { class: "halves" }, private_, open_),
    h("div", { class: "pair" }, h("div", null, h("h2", null, office ? "What it gives you" : "What its slips may say"), h("p", null, cap(t.tells) + ".")), h("div", null, h("h2", null, "What it keeps back"), h("p", null, cap(t.keeps) + "."))),
    h("h2", null, "Who works here"), h("ul", { class: "crewlist" }, t.people.map((p, i) => h("li", null, face(p.key, t.color), h("div", null, h("strong", null, p.name), h("br"), p.job, i > 0 && i === t.people.length - 1 && !office && " Checks the others."))))),
    live && !office && !t.web && h("div", null, ask(t)), live && t.yours && h("p", null, "You added this team. ", link("Send it away", act(async () => { await api("leave", { team: t.key }); goto(""); await refresh(); })), " Its papers stay.")];
}
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1).replace(/\.$/, "");
function editor(key, side, name, text) {
  const box = h("textarea", { rows: 10, "aria-label": name }); box.value = text;
  return h("div", { style: "flex-basis:100%" }, box, h("div", { class: "row", style: "margin-top:.7rem" }, h("button", { class: "go", onclick: act(async () => { await api("write", { team: key, side, name, text: box.value }); say("Saved. It is open, so any AI you use may read it."); inside.read = null; await refresh(); }) }, "Save as an open paper"), link("Close", () => { inside.read = null; draw(true); })));
}
function about(t) {
  const has = t.papers.open.includes("about-you.md"), write = (text) => { inside.read = { at: "open/about-you.md", text, edit: true }; draw(true); };
  if (inside.read && inside.read.edit && !has) return editor(t.key, "open", "about-you.md", inside.read.text);
  return h("p", null, link(has ? "Change what they know about you" : "Write a page about you", act(async () => write(has ? (await api("read", { team: t.key, side: "open", name: "about-you.md" })).text : "# About you\n"))),
    t.papers.private.length > 0 && S.ai.private && [", or ", link("let your local AI draft it", act(async () => { say("Reading. This can take a minute."); write((await api("draft-about", {})).text); })), " from the private papers"], ".");
}
function newTeam() {
  return [h("div", { class: "stack" }, h("h1", null, "Add a team"), h("p", null, "A team is one text file: what it does, what its slips may say, what it keeps back, and who works there. It is only text, so it cannot run anything on your computer. Yours stays in your company folder and is never uploaded."),
    h("div", { class: "row" }, h("button", { class: "go", onclick: () => { h("a", { href: "data:text/markdown;charset=utf-8," + encodeURIComponent(GARDEN), download: "garden.md" }).click(); say("Saved as garden.md. Change it, then drop it on this page."); } }, "Get a file to fill in"), (() => { const pick = h("input", { type: "file", accept: ".md", hidden: true, onchange: (e) => take([...e.target.files]) }); return [pick, h("button", { class: "plain", onclick: () => pick.click() }, "Choose a team file")]; })())),
    h("div", { class: "stack" }, h("h2", null, "The rules it gets for free"), h("ul", { class: "list" }, ["No other team can open its papers.", "Private papers are read by your local AI only.", "Its slips stop at the door until you have read them."].map((x) => h("li", { style: "padding:.7rem 0" }, x))))];
}
const GARDEN = "---\nname: Garden\njob: Plans a garden that survives your schedule.\ntells: what to plant, when, and how many hours a week it takes\nkeeps: your address and when nobody is home\ncolor: taupe\n---\nPlan for the time the owner really has.\n\n## Gardener: Decides what grows and what goes.\nStart with what can die without anyone being sad. Say what has to happen this week.\n\n## Neighbor: Says what really happens in August.\nFind the week when nobody waters. Take out whatever does not survive it.\n";

// What has left this computer, word for word
function record() {
  const list = example ? example.left : sent;
  if (!list) return h("p", null, "Opening the record.");
  if (!list.length) return h("div", { class: "stack" }, h("h1", null, "Nothing has left this computer"), h("p", null, "When an AI outside this computer reads something, it is written down here, word for word."));
  const items = list.map((l) => {
    const who = l.text.match(/^You are (.+?) on the (.+?) team\./), when = new Date(l.time * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    return h("li", { class: "sent" }, h("details", null, h("summary", null, l.web ? "Research, for the web" : who ? `${who[2]}, ${who[1].toLowerCase()}` : "A note", h("small", null, `${l.to}, ${when}, ${count(l.text.trim().split(/\s+/).length, "word")}`)), h("pre", null, l.text)));
  });
  const found = h("p", { role: "status" }), all = count(list.length, "text");
  const check = (e) => {
    const word = e.target.value.trim(), hits = list.map((l) => l.text.toLowerCase().includes(word.toLowerCase())), n = hits.filter(Boolean).length;
    items.forEach((li, k) => { li.hidden = !!word && n > 0 && !hits[k]; });
    found.textContent = !word ? "" : n ? `In ${n} of ${all}, shown below.` : `Never left. It is in none of the ${all}.`;
  };
  return h("div", { class: "stack wide" }, h("h1", null, "What has left this computer"), h("p", null, `Every text that went to an AI outside, word for word, newest first.`),
    h("div", { class: "row check-left" }, h("label", { for: "find" }, "Check a name or a number"), h("input", { id: "find", type: "search", autocomplete: "off", oninput: check }), found), h("ul", { class: "list" }, items));
}

// The door. Names and numbers from private papers start blacked out. A click turns a word on or off.
let door = null;
function atDoor(c) {
  if (!door || door.id !== c.id) door = { id: c.id, slips: c.slips.map((s) => ({ ...s, held: false, edit: null, words: split(s.text, s.marks) })) };
  const stays = (s) => s.to !== "web" && !c.smart, out = door.slips.filter((s) => !stays(s)), web = out.filter((s) => s.to === "web"), rest = out.filter((s) => s.to !== "web");
  const final = (s) => (s.held ? null : s.edit !== null ? s.edit : s.words.map((w) => (w.out ? HIDDEN : w.t)).join("").replace(/(\[blacked out\])(\s*\[blacked out\])+/g, "$1"));
  const word = (w) => (/^\s+$/.test(w.t) ? " " : h("span", { class: "w" + (w.out ? " out" : ""), ...(w.out ? { role: "button", tabindex: 0, "aria-label": `Blacked out: ${w.t}. Press to show it.` } : {}), onclick: (e) => flip(e, w), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(e, w); } } }, w.t));
  const card = (s, title, where) => h("section", { class: "slip" + (s.held ? " held" : ""), style: look(s.to === "web" ? "research" : s.team) }, h("div", { class: "top" }, h("strong", null, title), h("span", null, where)),
    s.edit !== null ? (() => { const b = h("textarea", { "aria-label": "Slip from " + title, oninput: () => (s.edit = b.value) }); b.value = s.edit; return b; })()
      : h("div", { class: "words" }, lines(s.words).map((line) => h(line.item ? "span" : "div", { class: line.item ? "item" : "" }, line.words.map(word)))),
    h("div", { class: "row foot" }, h("label", { class: "check" }, h("input", { type: "checkbox", checked: s.held, onchange: (e) => { s.held = e.target.checked; draw(true); } }), "Keep this one inside"), s.edit === null ? link("Change the words", () => { s.edit = final({ ...s, held: false }); draw(true); }) : link("Undo my changes", () => { s.edit = null; draw(true); })));
  const send = (all) => act(async () => { const slips = door.slips.map((s) => (all ? final(s) : null)); if (example) return example.go(slips); await api("door", { id: c.id, slips }); door = null; await tick(); });
  return h("div", { class: "stack" }, h("h1", { class: "you" }, "Read what would leave"), h("p", null, `This is all ${ai("open")} gets from these teams. Names and numbers from your papers start blacked out, and so do numbers your local AI made up. Click any word to black it out or bring it back.`),
    h("div", { class: "slips" }, rest.map((s) => card(s, team(s.team).name, s.lines ? `Written from ${count(s.lines, "bank line")} and ${count(Math.max(0, s.papers - 1), "other paper")}` : `Written from ${count(s.papers, "private paper")}`)), web.length > 0 && h("section", { class: "slip", style: look("research") }, h("div", { class: "top" }, h("strong", null, "Research"), h("span", null, "Looks this up on the web")), web.map((s) => h("div", { class: "ask-web" + (s.held ? " held" : "") }, h("div", { class: "words" }, s.words.map(word)), h("label", { class: "check" }, h("input", { type: "checkbox", checked: s.held, onchange: (e) => { s.held = e.target.checked; draw(true); } }), "Do not ask"))))),
    h("div", { class: "row" }, h("button", { class: "go", onclick: send(true) }, "Let these out"), h("button", { class: "plain", onclick: send(false) }, "Keep everything inside")));
}
function lines(words) {
  const out = [{ words: [] }];
  for (const w of words) /\n/.test(w.t) ? out.push({ words: [] }) : out[out.length - 1].words.push(w);
  return out.filter((l) => l.words.length).map((l) => (l.words[0].t === "-" ? { item: true, words: l.words.slice(2) } : l));
}
function flip(e, w) { w.out = !w.out; const el = e.currentTarget; el.classList.toggle("out", w.out); if (w.out) { el.setAttribute("role", "button"); el.tabIndex = 0; } }
function split(text, marks) {
  let at = 0;
  return text.split(/(\s+)/).filter(Boolean).flatMap((t) => {
    const letters = [...t], from = at, parts = []; // Python counts an emoji as one letter, so we do, too
    at += letters.length;
    if (/^\s+$/.test(t)) return [{ t, out: false }];
    let done = 0;
    for (const [a, b] of marks.map(([a, b]) => [Math.max(done, a - from), Math.min(letters.length, b - from)])) {
      if (b <= a) continue;
      parts.push({ t: letters.slice(done, a).join(""), out: false }, { t: letters.slice(a, b).join(""), out: true }); // keep the comma, hide the name
      done = b;
    }
    return [...parts, { t: letters.slice(done).join(""), out: false }].filter((x) => x.t);
  });
}

// A meeting
function meeting(c) {
  const main = [], side = [h("div", { class: "stack" }, h("h2", null, "You asked"), h("p", null, c.question), c.private && h("p", null, "You kept this question here. No AI outside this computer has seen it."),
    c.closed.length > 0 && h("p", null, `${names(c.closed)} could not open its private papers. That needs an AI on this computer.`), example && h("p", { class: "soft" }, "The family is made up. The meeting is real, with the waiting cut short."))];
  if (c.state === "stopped") main.push(h("div", { class: "stack" }, h("h1", null, "The meeting stopped"), h("p", null, c.problem), h("p", null, h("button", { class: "go", onclick: act(async () => { await api("retry", { id: c.id }); await tick(); }) }, "Try again"))));
  if (c.state === "door") main.push(atDoor(c));
  if (c.page) main.push(page(c));
  else if (c.state === "working") main.push(h("div", { class: "stack" }, h("h1", null, c.title || "Reading your question"), h("p", { class: "lead" }, now(c))));
  if (c.answers.length) main.push(h("div", { class: "stack" }, h("h2", null, "What each team said"), h("div", { class: "answers" }, c.answers.map((a) => h("div", { class: "answer" + (a.private ? " here" : ""), style: look(a.team) },
    h("div", { class: "tag" }, h("strong", null, team(a.team).name), a.sure != null ? `${a.sure}% sure` : "From its slip"),
    h("div", { class: "said" }, h("p", null, inline(a.stance)), a.because.length > 0 && h("details", null, h("summary", null, "Why"), h("ul", null, a.because.map((b) => h("li", null, inline(b))))), a.changed && h("p", { class: "soft" }, `${a.checked} corrected it: `, inline(a.changed))))))));
  if (c.objection) side.push(h("div", { class: "objection" }, h("h2", null, "The skeptic objects"), h("p", null, inline(c.objection.objection)), c.objection.missing && h("p", null, h("strong", null, "Missing: "), c.objection.missing), c.objection.cheap_test && h("p", null, h("strong", null, "Cheapest test: "), c.objection.cheap_test)));
  const slips = c.slips.filter((s) => s.cleared && c.state !== "door");
  if (slips.length) side.push(h("div", { class: "stack" }, h("h2", null, "What went through the door"), slips.filter((s) => s.to !== "web").map((s) => h("details", null, h("summary", null, `${team(s.team).name}'s slip`), h("p", { style: "white-space:pre-wrap" }, s.cleared))), slips.some((s) => s.to === "web") && h("details", null, h("summary", null, "Questions for the web"), h("ul", null, slips.filter((s) => s.to === "web").map((s) => h("li", null, s.cleared)))), h("p", null, link("Everything that left", () => goto(example ? "example/left" : "left")))));
  if (c.facts) side.push(h("details", null, h("summary", null, "What Research found"), markdown(c.facts)));
  return [h("div", { class: "stack", style: "display:grid;gap:2.6rem" }, main), h("aside", { style: "display:grid;gap:2rem" }, side)];
}
function now(c) {
  const b = c.busy, who = b[0];
  if (!b.length || who === "front-office") return c.answers.length ? "The front office is writing your page." : "The front office is choosing whom to ask.";
  if (who === "research" && b.length === 1) return "Research is on the web. It does not know who asked.";
  if (!c.slips.some((s) => s.cleared !== null) && !c.answers.length && c.slips.length < c.asked.length && !c.facts && !c.passed) return `${names(b)} is reading its private papers with ${ai("private") || "a local AI"}. Nothing leaves this computer.`;
  return b.length > 1 ? `${names(b)} are writing, each without seeing the others.` : `${names(b)} is writing. A second person checks it.`;
}
function page(c) {
  const d = c.page, note = h("textarea", { rows: 2, placeholder: "What should change? Your teams keep it as a rule.", "aria-label": "Note to your teams" });
  const choose = (choice) => act(async () => {
    if (example) return example.decide(choice);
    if (choice === "back" && !note.value.trim()) { note.focus(); throw new Error("Say what should change, so they can do better."); }
    await api("decide", { id: c.id, choice, note: note.value }); await tick(); await refresh();
  });
  const again = !c.verdict && (c.rounds || []).at(-1);
  return h("article", { class: "stack" + (d.private ? " here" : ""), style: d.private ? room("mauve") : "" }, again && h("p", { class: "soft" }, "A new answer after your note: " + again.note), h("h1", { class: c.state === "your call" ? "you" : "" }, d.headline), h("p", { class: "lead" }, inline(d.answer)),
    h("ul", { class: "steps" }, d.next_steps.map((s) => h("li", null, h("strong", { class: s.who === "you" ? "you" : "" }, s.who === "you" ? "You" : team(s.who).name), h("span", null, inline(s.what))))),
    d.disagreement && h("p", null, h("strong", null, "Where they disagreed. "), inline(d.disagreement)), d.change_my_mind && h("p", null, h("strong", null, "What would change this. "), d.change_my_mind),
    c.state === "your call" && [note, h("div", { class: "row" }, h("button", { class: "go", onclick: choose("approve") }, "Approve"), h("button", { class: "plain", onclick: choose("back") }, "Send back"), h("button", { class: "plain", onclick: choose("drop") }, "Drop it"), c.sealed && h("small", null, "Your twin has guessed what you will do."))],
    c.verdict && h("p", null, h("strong", null, { approved: "You approved it. ", dropped: "You dropped it. " }[c.verdict] || "You sent it back. "), c.note, c.twin && ` Your twin ${c.twin.right ? "knew" : "was wrong"}. It said ${{ approve: "you would approve", back: "you would send it back", drop: "you would drop it" }[c.twin.guess]}: ${c.twin.why}`, !example && S.twin.of > 1 && ` It has been right ${S.twin.right} of ${S.twin.of} times.`),
    c.verdict === "approved" && c.busy.length > 0 && h("p", null, h("strong", null, names(c.busy)), " is writing what it promised."),
    c.work.length > 0 && [h("h2", null, "Finished work"), c.work.map((w) => h("div", { class: w.private ? "here" : "", style: look(w.team) }, h("details", null, h("summary", null, `${team(w.team).name}: ${w.what}`), w.filled > 0 && h("p", null, h("strong", null, `Written by ${ai("open")} with blanks. ${ai("private")} filled in ${count(w.filled, "blank")} here, on this computer.`)), markdown(w.text), !example && h("small", null, `Saved in your company folder: cases/${c.id}/work/${w.file}`))))]);
}

// The example is a recorded meeting, played back step by step. It waits at the door and at the decision.
async function replay() {
  const full = await api("example"), f = full.case, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  example = { ...full, full: f }; door = null; built = "";
  const c = { ...f, state: "working", busy: ["front-office"], asked: [], slips: [], facts: "", answers: [], objection: null, page: null, sealed: false, twin: null, verdict: "", note: "", work: [], title: "", rounds: [] };
  const mine = example, show = async (change, ms) => { if (example !== mine) return; Object.assign(c, change); example.now = c; draw(true); await wait(ms); };
  location.hash = "example"; scrollTo({ top: 0 });
  await show({}, 1500); await show({ title: f.title, asked: f.asked, busy: [] }, 500);
  for (const s of f.slips.filter((x) => x.to !== "web")) await show({ busy: [s.team] }, 2200);
  const fresh = f.slips.map((s) => ({ ...s, cleared: null }));
  example.go = async (slips) => {
    await show({ state: "working", passed: true, slips: f.slips.map((s, i) => ({ ...s, cleared: slips[i] })), busy: ["research"] }, 1700); scrollTo({ top: 0, behavior: "smooth" });
    await show({ facts: f.facts, busy: f.asked.map((a) => a.team) }, 1400);
    for (const a of f.answers) await show({ answers: [...c.answers, a], busy: c.busy.filter((k) => k !== a.team) }, 1300);
    await show({ busy: ["front-office"] }, 1300); await show({ objection: f.objection }, 1800); await show({ page: f.page, rounds: f.rounds.slice(0, -1), sealed: true, busy: [], state: "your call" }, 0);
  };
  example.decide = async (choice) => { const t = f.rounds[f.rounds.length - 1].twin; await show({ state: "done", verdict: { approve: "approved", back: "sent back", drop: "dropped" }[choice], twin: { ...t, right: t.guess === choice }, work: choice === "approve" ? f.work : [] }, 0); };
  await show({ slips: fresh, busy: [], state: "door" }, 0);
}

function draw(force) {
  const key = location.hash.slice(1), playing = key.startsWith("example") && example, c = playing ? example.now : key && !/^(team\/|left$|new-team$|example)/.test(key) ? current : null;
  const now = JSON.stringify([S, c, key, sent && sent.length]);
  if (!force && now === shown) return;
  const typing = document.activeElement && document.activeElement.tagName === "TEXTAREA" && !force && $("desk").contains(document.activeElement);
  shown = now; tools(); const picked = key.startsWith("team/") ? key.slice(5) : key.startsWith("example/team/") ? key.slice(13) : ""; house(c, picked);
  if (typing) return; // never take a sentence away from someone who is writing it
  const view = picked ? inside(team(picked)) : key === "left" || key === "example/left" ? record() : key === "new-team" ? newTeam() : c ? meeting(c) : key ? h("p", null, "Opening.") : home();
  $("desk").replaceChildren(...[view].flat(9).filter(Boolean));
}
async function refresh() { S = await api("state"); draw(); }
async function tick() {
  clearTimeout(poll);
  const key = location.hash.slice(1);
  if (key === "left") { try { sent = await api("left"); draw(true); } catch (p) { say(p.message); } return; }
  if (!key || /^(team\/|new-team|example)/.test(key)) return;
  try { current = await api("case/" + encodeURIComponent(key)); draw(); } catch (p) { say(p.message); location.hash = ""; return; }
  if (current.state === "working") poll = setTimeout(tick, 900);
}
addEventListener("hashchange", async () => { current = null; inside.read = null; if (!location.hash.startsWith("#example") && example) { example = null; built = ""; } if (!example) await refresh(); draw(true); tick(); });
addEventListener("resize", ways);
$("office").addEventListener("click", () => goto(location.hash === "#team/front-office" ? "" : (example ? "example/" : "") + "team/front-office"));

if (location.hash.startsWith("#example")) location.hash = "";
refresh().then(tick).catch((p) => say(p.message));
