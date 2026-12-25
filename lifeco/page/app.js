// The page. No framework, nothing loaded from the internet.
const TOKEN = document.querySelector("meta[name=lifeco]").content;
const $ = (id) => document.getElementById(id);
const SAMPLES = {
  money: "What are we overpaying for, and what do I say on the phone?",
  health: "Plan a month of getting back in shape that survives a bad week.",
  home: "Should we fix the old car or replace it?",
  work: "I want to ask for a raise. Is now the time, and how do I start?",
};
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
const person = (key) => h("span", { html: `<svg viewBox="-66 -216 132 216" aria-hidden="true">${figure(key)}</svg>` });
const face = (key, color) => h("span", { class: "face", style: room(color), html: `<svg viewBox="-50 -206 100 100" aria-hidden="true">${figure(key)}</svg>` });
const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const names = (keys) => new Intl.ListFormat("en").format(keys.map((k) => (k === "you" ? "You" : team(k).name)));
const ai = (side) => { const e = (example ? example.ai : S.ai)[side]; return e ? `${e.label}${e.model ? " " + e.model.replace(/:latest$/, "") : ""}` : ""; };
const outside = () => { const e = (example ? example.ai : S.ai).open; return e && !e.local ? e.label.replace(/ Code$/, "") : "an AI outside"; };
const svg = (cls, box, body) => h("span", { style: "display:contents", html: `<svg class="${cls}" viewBox="${box}" aria-hidden="true">${body}</svg>` });
const link = (text, go) => h("button", { class: "link", onclick: go }, text);
const goto = (where) => { if (location.hash.slice(1) === where) draw(true); else location.hash = where; };

// Teams write Markdown. Text is always inserted as text, so nothing they write can run.
function inline(text) {
  const out = []; let last = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)<>]+)|(\[blacked out\])/g)) {
    out.push(text.slice(last, m.index)); last = m.index + m[0].length;
    if (m[1]) out.push(h("strong", null, inline(m[1])));
    else if (m[2]) out.push(h("code", null, m[2]));
    else if (m[6]) out.push(h("span", { class: "gone", role: "img", "aria-label": "crossed out" }));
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

// One picture for everything that moves in the company: somebody from a team holds up a sheet of paper.
const ROOF = '<svg class="roof" viewBox="0 0 200 52" preserveAspectRatio="none" aria-hidden="true"><path d="M0 52C1 39 12 33 36 28L201 -.2V52Z"/></svg>';
const WIDE = '<svg class="roof" viewBox="0 0 1000 52" preserveAspectRatio="none" aria-hidden="true"><path d="M0 52C.5 38 7 32 26 30L1001 -.2V52Z"/></svg>';
const lead = (key) => (team(key).people[0] || { key }).key;
function holder(key, title, status, body, { who = [lead(key)], wide = false, cls = "" } = {}) {
  return h("section", { class: `holder ${wide ? "wide" : ""} ${cls}`, style: look(key) }, h("span", { style: "display:contents", html: wide ? WIDE : ROOF }),
    h("div", { class: "stand" }, h("div", { class: "sign" }, h("strong", null, title), h("span", null, status)), h("div", { class: "bearers" }, who.map(person))),
    h("div", { class: "sheet" }, h("div", { class: "grip", "aria-hidden": "true" }, who.map((k) => h("span", { html: `<svg viewBox="-66 0 132 20">${hands(k)}</svg>` }))), body));
}
const writing = () => h("div", { class: "writing", "aria-hidden": "true" }, [92, 78, 86, 54].map((w) => h("i", { style: `width:${w}%` })));

// The teams. They fill as many floors as they need, and every floor is full.
let built = "", rooms = {};
function house(c, picked) {
  const all = teams().filter((t) => t.key !== "front-office"), now = JSON.stringify(all.map((t) => [t.key, t.name, t.color, t.people]));
  if (now !== built) {
    built = now; rooms = {};
    const base = () => (example ? "example/" : "") + "team/";
    $("rooms").replaceChildren(...all.map((t) => (rooms[t.key] = h("button", { class: "room", style: room(t.color), onclick: () => goto(location.hash === "#" + base() + t.key ? (example ? "example" : "") : base() + t.key) },
      h("span", { class: "shell" }, h("span", { style: "display:contents", html: ROOF }), h("span", { class: "inside" },
        svg("thing", "0 0 120 120", `<path fill-rule="evenodd" d="${THINGS[t.key] || THINGS.other}"/>`),
        h("span", { class: "crew" }, t.people.slice(0, 4).map((p) => person(p.key))))),
      h("span", { class: "sign" }, h("strong", null, t.name), h("span")))))
      , h("button", { class: "room new", onclick: () => goto("new-team") }, h("span", { class: "shell" }, h("span", { style: "display:contents", html: ROOF }), h("span", { class: "inside" }, svg("plus", "0 0 34 34", '<path d="M14 0h6v14h14v6H20v14h-6V20H0v-6h14Z" fill="currentColor"/>'))), h("span", { class: "sign" }, h("strong", null, "Add a team"))));
    for (const [key, el] of Object.entries(rooms)) catches(el, key, "private");
  }
  floors();
  const busy = new Set(c ? c.busy : []), called = new Set(c ? atFront(c) : []);
  $("house").classList.toggle("meeting", called.size > 0);
  for (const t of all) {
    const el = rooms[t.key], n = t.papers.private.filter((p) => p !== "sorting.csv").length, o = t.papers.open.length;
    const line = t.web ? "Searches the web" : n && o ? `${n} private, ${o} open` : n ? count(n, "private paper") : o ? count(o, "open paper") : "No papers yet";
    el.classList.toggle("open", picked === t.key); el.classList.toggle("busy", busy.has(t.key)); el.classList.toggle("called", called.has(t.key)); el.classList.toggle("away", !!c && atFront(c).includes(t.key));
    el.querySelector(".sign span").textContent = busy.has(t.key) ? "Working" : picked === t.key ? "Open above" : line;
    el.setAttribute("aria-expanded", picked === t.key); el.setAttribute("aria-label", `${t.name} team. ${t.job} ${line}.`);
  }
}
const inMeeting = (c) => [...new Set([...c.asked.map((a) => a.team), ...(c.slips.some((s) => s.to === "web") ? ["research"] : [])])];
const atFront = (c) => (c.state === "working" || c.state === "door" ? inMeeting(c) : []);
function floors() {
  const n = $("rooms").children.length, w = $("rooms").clientWidth, phone = innerWidth < 720;
  const most = Math.max(2, Math.floor((w + 10) / (phone ? 160 : 186))), rows = Math.ceil(n / most), across = Math.ceil(n / rows);
  $("rooms").style.gridTemplateColumns = rows === 1 ? `repeat(${n - 1}, 1fr) minmax(112px, .52fr)` : `repeat(${across}, 1fr)`;
  $("rooms").lastChild.style.gridColumn = rows > 1 ? `span ${across * rows - n + 1}` : "";
  $("rooms").dataset.floors = Math.min(rows, 3);
}

// Which AI does what. Each choice sits next to the thing it reads.
function choose(side, label) {
  const list = S.engines.filter((e) => side === "open" || e.local), now = S.ai[side];
  return h("select", { "aria-label": label, onchange: async (e) => { const [engine, model] = e.target.value.split("|"); try { await api("settings", { side, engine, model }); await refresh(); draw(true); } catch (p) { say(p.message); } } },
    list.flatMap((e) => (e.models.length ? e.models : [""]).map((m) => h("option", { value: `${e.id}|${m}`, selected: now && e.id === now.id && m === now.model }, `${e.label}${m ? " " + m.replace(/:latest$/, "") : ""}`))));
}
function reader(where) {
  const local = !example && S.engines.some((e) => e.local);
  $("reader").replaceChildren(...(where && !where.includes("team/") ? [] : example ? ["This family is made up. Open a team to see its papers."]
    : local ? ["Drop a paper on a team. ", choose("private", "The AI that reads private papers"), " reads it on this computer."]
    : ["Private papers need an AI on this computer. ", h("a", { href: "https://ollama.com/download", target: "_blank", rel: "noreferrer" }, "Get Ollama"), ", it is free."]));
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
      say(r.joined ? `${r.joined.name} is part of your company now.` : r.side === "private" ? `${team(r.team).name} has ${r.kept}. It is private.` : `${team(r.team).name} has ${r.kept}. ${cap(outside())} may read it.`);
      if (r.joined) location.hash = "team/" + r.joined.key; else if (location.hash !== "#team/" + key) location.hash = "team/" + key;
    } catch (p) { say(p.message); }
  }
  await refresh(); draw(true);
}
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => { e.preventDefault(); take([...e.dataTransfer.files]); });

// Asking
function ask(to) {
  const sample = SAMPLES[to ? to.key : Object.keys(SAMPLES)[new Date().getDate() % 4]];
  const box = h("textarea", { placeholder: sample ? "For example: " + sample : "What should they look into?", "aria-label": to ? `Your question for ${to.name}` : "What do you need?", oninput: () => (draft.text = box.value) }); box.value = draft.text;
  const send = h("button", { class: "go", onclick: act(async () => { const { id } = await api("ask", { question: box.value, private: draft.kept, team: to ? to.key : "" }); draft = { text: "", kept: false }; location.hash = id; }) }, "Ask");
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send.click(); });
  const local = S.ai.private && S.ai.open && !S.ai.open.local, note = h("span", { class: "answers-with" });
  const tell = () => note.replaceChildren(...(draft.kept ? [`Answered by ${ai("private")}`] : ["Answered by ", choose("open", "The AI that answers")]));
  const knob = h("input", { type: "checkbox", checked: draft.kept, onchange: (e) => { draft.kept = e.target.checked; tell(); } }); tell();
  ask.box = box;
  return [h("h2", { class: "big" }, to ? `Ask only ${to.name}` : "What do you need?"), box, h("div", { class: "row" }, send, note, local && h("label", { class: "keep" }, knob, h("i"), "Keep it on this computer"))];
}
const STATE = { working: "Working", door: "Has notes for you to read", "your call": "Waiting for your answer", stopped: "Stopped", approved: "Approved", dropped: "Dropped", "sent back": "Sent back" };
const office = (title, status, body, cls) => holder("front-office", title, status, body, { who: team("front-office").people.slice(0, 3).map((p) => p.key), wide: true, cls });
function sign(c, key) {
  const left = example ? 0 : S.left, home = !key;
  $("said").replaceChildren(...(home ? [h("h1", null, "The company that works for you."), h("ul", null, h("li", null, link("Watch an example", act(replay))), left > 0 && h("li", null, link(`What ${outside()} has read`, () => goto("left"))), h("li", null, link("What they know about you", () => goto("team/front-office"))))]
    : [c ? h("p", { class: "asked" }, c.question) : "", example && h("p", null, link("Leave the example", () => goto("")))]).filter(Boolean));
}
function home() {
  if (!S.engines.length) return office("Front office", "", [h("h2", { class: "big" }, "First, connect an AI"), h("p", null, "Two are best: one on this computer for private papers, and a smarter one for the answers. Install them, then reload this page."),
    h("ul", { class: "list" }, [["https://ollama.com/download", "Ollama", "Free. It runs on this computer. After installing it, run: ollama pull qwen3.5"], ["https://claude.com/claude-code", "Claude Code", "Comes with a Claude plan."], ["https://developers.openai.com/codex/cli", "Codex", "Comes with a ChatGPT plan."]].map(([href, name, text]) => h("li", null, h("a", { href, target: "_blank", rel: "noreferrer" }, h("strong", null, name), h("span", { class: "soft" }, text)))))]);
  return office("Front office", "", ask(), "desk-sheet");
}
// Below the teams: how it works for someone new, and past questions for everyone else.
function below(where) {
  if (where) return [];
  if (S.cases.length) return [h("h2", null, "Earlier"), h("ul", { class: "past" }, S.cases.slice(0, 12).map((c) => h("li", null, h("a", { href: "#" + c.id }, h("strong", null, c.title || c.question), h("span", null, STATE[c.verdict || c.state] || ""), h("span", { class: "heads" }, (c.teams || []).slice(0, 5).map((k) => h("span", { class: "head", style: look(k), html: `<svg viewBox="-46 -206 92 92" aria-hidden="true">${figure(lead(k))}</svg>` })))))))];
  const bar = (w) => h("i", { class: "bar", style: `width:${w}em` });
  return [h("h2", null, "How a question gets answered"), h("ol", { class: "how" },
    h("li", null, holder("money", "Money", "", h("table", null, [["Harbor Market", "84.12"], ["Lakeside Power", "143.90"], ["Paycheck", "2,880.00"]].map(([a, b]) => h("tr", null, h("td", null, a), h("td", null, b))))), h("p", null, `Money reads your bank statement on this computer.`)),
    h("li", null, holder("money", "Money", "", h("p", null, "Left over each month: $430. The ", bar(4), " loan costs $", bar(2.4), " a month.")), h("p", null, `It writes a short note. You cross out what ${outside()} should not see.`)),
    h("li", null, holder("front-office", "Front office", "", h("p", null, h("strong", null, "Yes, one week in July."), " Save $430 a month until June and book a hotel you can cancel.")), h("p", null, `${cap(outside())} reads the notes and answers on one page.`))),
    h("p", null, h("button", { class: "go", onclick: act(replay) }, "Watch an example"))];
}

// Inside a room: private papers lie on the team's color, open ones on white.
function inside(t) {
  const live = !example, front = t.key === "front-office", opened = inside.read || {}, mine = ai("private");
  const paper = (side) => (name) => {
    const at = side + "/" + name, box = opened.at === at && (opened.edit ? editor(t.key, side, name, opened.text) : h("div", { class: "read" }, opened.text));
    return h("li", null, h("button", { class: "link name", onclick: act(async () => { inside.read = opened.at === at ? null : { at, text: live ? (await api("read", { team: t.key, side, name })).text : example.texts[t.key + "/" + at] }; draw(true); }) }, name),
      live && t.cloud && !t.web && name !== "sorting.csv" && link(side === "private" ? `Let ${outside()} read it` : "Make it private", act(async () => { await api("move", { team: t.key, side, name }); say(side === "private" ? `${cap(outside())} may read ${name} now.` : `${name} is private again.`); inside.read = null; await refresh(); })),
      name === "sorting.csv" && h("small", { class: "about" }, "How your bank lines were sorted. You can correct it in any spreadsheet."),
      live && link("Take out", act(async () => { await api("take-out", { team: t.key, side, name }); say(`${name} is in the taken-out folder.`); inside.read = null; await refresh(); })), box);
  };
  const add = (side) => { const pick = h("input", { type: "file", multiple: true, hidden: true, onchange: (e) => take([...e.target.files], t.key, side) }); return h("p", null, pick, link("Add a paper", () => pick.click()), " or drop it here."); };
  const half = (side, title, text, body) => { const el = h("div", { class: "half " + side }, h("h2", null, title), h("p", null, text), body); if (live && body) catches(el, t.key, side); return el; };
  const shut = t.web ? half("private", "Private papers", "None. This team searches the web, so it may not hold any.")
    : half("private", "Private papers", mine ? `Read by ${mine}, on this computer.` : "Nobody can read these yet. That takes an AI on this computer, such as Ollama.", [h("ul", { class: "papers" }, t.papers.private.map(paper("private"))), live && add("private")]);
  const open = !t.cloud ? half("open", "Open papers", "None. This team only uses the AI on this computer.")
    : t.web ? half("open", "Web searches", "You read each question before it is searched.")
    : half("open", "Open papers", `${cap(outside())} may read these.`, [h("ul", { class: "papers" }, t.papers.open.map(paper("open"))), live && add("open"), live && front && about(t)]);
  return [h("section", { class: "hall", style: room(t.color) }, h("span", { style: "display:contents", html: WIDE }), h("div", { class: "floor" },
      h("div", { class: "welcome" }, h("div", null, h("h1", null, t.name), h("p", { class: "lead" }, t.job)), h("div", { class: "crew" }, t.people.map((p) => person(p.key)))),
      h("div", { class: "halves" }, shut, open))),
    !front && h("p", { class: "says" }, h("strong", null, "Its notes say "), t.tells.replace(/\.$/, ""), ". ", h("strong", null, "They leave out "), t.keeps.replace(/\.$/, ""), "."),
    live && !front && !t.web && h("div", { class: "only" }, ask(t)),
    h("div", null, h("h2", null, "Who works here"), h("ul", { class: "crewlist" }, t.people.map((p, i) => h("li", null, face(p.key, t.color), h("div", null, h("strong", null, p.name), h("br"), p.job, i > 0 && i === t.people.length - 1 && !front && !/^Checks/.test(p.job) && " Checks the others."))))),
    live && t.yours && h("p", null, "You added this team. ", link("Remove it", act(async () => { await api("leave", { team: t.key }); goto(""); await refresh(); })), ". Its papers stay in your folder.")];
}
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1).replace(/\.$/, "");
function editor(key, side, name, text) {
  const box = h("textarea", { rows: 10, "aria-label": name }); box.value = text;
  return h("div", { style: "flex-basis:100%" }, box, h("div", { class: "row", style: "margin-top:.7rem" }, h("button", { class: "go", onclick: act(async () => { await api("write", { team: key, side, name, text: box.value }); say(`Saved. ${cap(outside())} may read it.`); inside.read = null; await refresh(); }) }, "Save as an open paper"), link("Close", () => { inside.read = null; draw(true); })));
}
function about(t) {
  const has = t.papers.open.includes("about-you.md"), write = (text) => { inside.read = { at: "open/about-you.md", text, edit: true }; draw(true); };
  if (inside.read && inside.read.edit && !has) return editor(t.key, "open", "about-you.md", inside.read.text);
  return h("p", null, link(has ? "Change what they know about you" : "Write a page about you", act(async () => write(has ? (await api("read", { team: t.key, side: "open", name: "about-you.md" })).text : "# About you\n"))),
    t.papers.private.length > 0 && S.ai.private && [", or ", link("let your local AI draft it", act(async () => { say("Reading. This can take a minute."); write((await api("draft-about", {})).text); })), " from the private papers"], ".");
}
function newTeam() {
  const pick = h("input", { type: "file", accept: ".md", hidden: true, onchange: (e) => take([...e.target.files]) });
  return [h("div", { class: "making" }, h("div", { class: "stack" }, h("h1", null, "Add a team"), h("p", { class: "lead" }, "A team is one text file. It says what the team does, who works there, and what its notes leave out."),
      h("div", { class: "row" }, h("button", { class: "go", onclick: () => { h("a", { href: "data:text/markdown;charset=utf-8," + encodeURIComponent(GARDEN), download: "garden.md" }).click(); say("Saved as garden.md. Change it in any text editor, then drop it on this page."); } }, "Get a team to start from"), pick, h("button", { class: "plain", onclick: () => pick.click() }, "Choose a team file")),
      h("p", { class: "soft" }, "The file stays in your company folder. Other teams cannot open the new team's papers, and you read its notes before they are sent.")),
    h("div", { class: "room", style: room("taupe") }, h("span", { class: "shell" }, h("span", { style: "display:contents", html: ROOF }), h("span", { class: "inside" }, h("span", { class: "crew" }, person("gardener"), person("neighbor")))), h("span", { class: "sign" }, h("strong", null, "Garden"), h("span", null, "The one in the file"))))];
}
const GARDEN = "---\nname: Garden\njob: Plans a garden that survives your schedule.\ntells: what to plant, when, and how many hours a week it takes\nkeeps: your address and when nobody is home\ncolor: taupe\n---\nPlan for the time the owner really has.\n\n## Gardener: Decides what grows and what goes.\nStart with what can die without anyone being sad. Say what has to happen this week.\n\n## Neighbor: Says what really happens in August.\nFind the week when nobody waters. Take out whatever does not survive it.\n";

// Every text that went to an AI outside this computer
function record() {
  const list = example ? example.left : sent;
  if (!list) return h("p", null, "Opening.");
  const title = h("h1", null, `What ${outside()} has read`);
  if (!list.length) return h("div", { class: "stack" }, title, h("p", null, "Nothing yet. Every text you send is kept here."));
  const items = list.map((l) => {
    const who = l.text.match(/^You are (.+?) on the (.+?) team\./), when = new Date(l.time * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    return h("li", { class: "sent" }, h("details", null, h("summary", null, l.web ? "Research, on the web" : who ? `${who[2]}, ${who[1].toLowerCase()}` : "Text", h("small", null, `${l.to}, ${when}, ${count(l.text.trim().split(/\s+/).length, "word")}`)), h("pre", null, l.text)));
  });
  const found = h("p", { role: "status" }), all = count(list.length, "text");
  const check = (e) => {
    const word = e.target.value.trim(), hits = list.map((l) => l.text.toLowerCase().includes(word.toLowerCase())), n = hits.filter(Boolean).length;
    items.forEach((li, k) => { li.hidden = !!word && n > 0 && !hits[k]; });
    found.textContent = !word ? "" : n ? `In ${n} of ${all}` : `Not in any of the ${all}`;
  };
  return h("div", { class: "stack" }, title, h("div", { class: "row check-left" }, h("label", { for: "find" }, "Look for a name or a number"), h("input", { id: "find", type: "search", autocomplete: "off", oninput: check }), found), h("ul", { class: "list" }, items));
}

// The door. Names and numbers from private papers start crossed out. A click turns a word on or off.
let door = null;
function atDoor(c) {
  if (!door || door.id !== c.id) door = { id: c.id, slips: c.slips.map((s) => ({ ...s, held: false, edit: null, words: split(s.text, s.marks) })) };
  const stays = (s) => s.to !== "web" && !c.smart, out = door.slips.filter((s) => !stays(s)), web = out.filter((s) => s.to === "web"), rest = out.filter((s) => s.to !== "web");
  const final = (s) => (s.held ? null : s.edit !== null ? s.edit : s.words.map((w) => (w.out ? HIDDEN : w.t)).join("").replace(/(\[blacked out\])(\s*\[blacked out\])+/g, "$1"));
  const word = (w) => (/^\s+$/.test(w.t) ? " " : h("span", { class: "w" + (w.out ? " out" : ""), ...(w.out ? { role: "button", tabindex: 0, "aria-label": `Crossed out: ${w.t}. Press to show it.` } : {}), onclick: (e) => flip(e, w), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(e, w); } } }, w.t));
  const hold = (s, text) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: s.held, onchange: (e) => { s.held = e.target.checked; draw(true); } }), text);
  const card = (s) => holder(s.team, team(s.team).name, s.lines ? `Read ${count(s.lines, "bank line")} and ${count(Math.max(0, s.papers - 1), "other paper")}` : `Read ${count(s.papers, "private paper")}`, [
    s.edit !== null ? (() => { const b = h("textarea", { "aria-label": "Note from " + team(s.team).name, oninput: () => (s.edit = b.value) }); b.value = s.edit; return b; })()
      : h("div", { class: "words" }, lines(s.words).map((line) => h(line.item ? "span" : "div", { class: line.item ? "item" : "" }, line.words.map(word)))),
    h("div", { class: "row foot" }, hold(s, "Do not send"), s.edit === null ? link("Edit", () => { s.edit = final({ ...s, held: false }); draw(true); }) : link("Undo", () => { s.edit = null; draw(true); }))], { cls: (s.held ? "held " : "") + (s.text.length > 700 ? "long" : "") });
  const send = (all) => act(async () => { const slips = door.slips.map((s) => (all ? final(s) : null)); if (example) return example.go(slips); await api("door", { id: c.id, slips }); door = null; await tick(); });
  return [h("div", null, h("h1", { class: "you" }, `Cross out what ${outside()} should not see`), h("p", { class: "lead" }, "Names and numbers from your papers are already crossed out. Click a word to hide it or to show it.")),
    h("div", { class: "table" }, rest.map(card), web.length > 0 && holder("research", "Research", "Wants to search for this", h("div", { class: "queries" }, web.map((s) => h("div", { class: "query" + (s.held ? " held" : "") }, h("div", { class: "words" }, s.words.map(word)), hold(s, "Do not search")))))),
    h("div", { class: "row" }, h("button", { class: "go", onclick: send(true) }, `Send to ${outside()}`), h("button", { class: "plain", onclick: send(false) }, "Send nothing"))];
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

// A meeting. Each team that was asked has one place at the front, from the first note to the last answer.
function meeting(c) {
  if (c.state === "door") return atDoor(c);
  const out = [], done = new Map(c.answers.map((a) => [a.team, a]));
  if (c.state === "stopped") out.push(h("div", { class: "stack" }, h("h1", null, "The meeting stopped"), h("p", null, c.problem), h("p", null, h("button", { class: "go", onclick: act(async () => { await api("retry", { id: c.id }); await tick(); }) }, "Try again"))));
  if (c.state === "working" && !c.page) out.push(h("h1", null, now(c)));
  if (c.page) out.push(page(c));
  const answer = (a) => holder(a.team, team(a.team).name, a.sure != null ? `${a.sure}% sure` : "From its note", [h("p", null, inline(a.stance)), a.because.length > 0 && h("details", null, h("summary", null, "Why"), h("ul", null, a.because.map((b) => h("li", null, inline(b))))), a.changed && h("p", { class: "soft" }, `${a.checked} corrected it: `, inline(a.changed))], { cls: a.private ? "kept" : "" });
  const seat = (key) => {
    if (done.has(key)) return answer(done.get(key));
    if (key === "research" && c.facts) return holder(key, "Research", "Searched the web", h("div", { class: "found", tabindex: 0 }, markdown(c.facts)));
    const busy = c.busy.includes(key), ready = c.slips.some((s) => s.team === key && s.to !== "web");
    if (c.state !== "working" || c.page) return null;
    return holder(key, team(key).name, busy ? "Working" : ready ? "Its note is ready" : "Next", writing(), { cls: busy ? "busy" : ready ? "" : "waiting" });
  };
  const seats = [...new Set([...inMeeting(c), ...done.keys()])].map(seat);
  if (c.objection) seats.push(holder("front-office", "The skeptic", "Disagrees", [h("p", null, inline(c.objection.objection)), (c.objection.missing || c.objection.cheap_test) && h("details", null, h("summary", null, "What would settle it"), c.objection.missing && h("p", null, c.objection.missing), c.objection.cheap_test && h("p", null, c.objection.cheap_test))], { who: ["skeptic"] }));
  if (seats.some(Boolean)) out.push(h("div", { class: "table" }, seats));
  else if (c.state === "working" && !c.page) out.push(office("Front office", "Working", writing(), "busy"));
  if (c.closed.length) out.push(h("p", null, `${names(c.closed)} could not open its private papers. That needs an AI on this computer.`));
  const went = c.slips.filter((s) => s.cleared), web = went.filter((s) => s.to === "web"), notes = went.filter((s) => s.to !== "web");
  if (c.private) out.push(h("p", { class: "soft" }, "You kept this question on this computer."));
  else if (went.length && c.page) out.push(h("details", null, h("summary", null, `What ${outside()} read for this`), h("div", { class: "went" }, notes.map((s) => h("div", null, h("strong", null, team(s.team).name), h("p", { style: "white-space:pre-wrap" }, inline(s.cleared)))), web.length > 0 && h("div", null, h("strong", null, "Web searches"), h("ul", null, web.map((s) => h("li", null, s.cleared))))), h("p", null, link("See every text", () => goto(example ? "example/left" : "left")))));
  return out;
}
function now(c) {
  const b = c.busy, who = b[0];
  if (!b.length || who === "front-office") return c.answers.length ? "The front office is writing your page" : "The front office is choosing whom to ask";
  if (who === "research" && b.length === 1) return "Research is searching the web";
  if (!c.slips.some((s) => s.cleared !== null) && !c.answers.length && c.slips.length < c.asked.length && !c.facts && !c.passed) return `${names(b)} ${b.length > 1 ? "are" : "is"} reading private papers on this computer`;
  return b.length > 1 ? `${names(b)} are writing their answers` : `${names(b)} is writing its answer`;
}
function page(c) {
  const d = c.page, note = h("textarea", { rows: 2, placeholder: "What should change? Your teams will remember it.", "aria-label": "Note to your teams" });
  const decide = (choice) => act(async () => {
    if (example) return example.decide(choice);
    if (choice === "back" && !note.value.trim()) { note.focus(); throw new Error("Say what should change."); }
    await api("decide", { id: c.id, choice, note: note.value }); await tick(); await refresh();
  });
  const again = !c.verdict && (c.rounds || []).at(-1), who = (key) => (key === "you" ? h("span", { class: "me" }) : h("span", { class: "head", style: look(key), html: `<svg viewBox="-46 -206 92 92" aria-hidden="true">${figure(lead(key))}</svg>` }));
  return office("Front office", c.title || "", [h("article", { class: "stack" }, again && h("p", { class: "soft" }, "Changed after your note: " + again.note), h("h1", null, d.headline), h("p", { class: "lead" }, inline(d.answer)),
    h("ul", { class: "steps" }, d.next_steps.map((s) => h("li", null, who(s.who), h("strong", null, s.who === "you" ? "You" : team(s.who).name), h("span", null, inline(s.what))))),
    (d.disagreement || d.change_my_mind) && h("details", null, h("summary", null, "Where they disagreed, and what would change this"), d.disagreement && h("p", null, inline(d.disagreement)), d.change_my_mind && h("p", null, d.change_my_mind)),
    c.state === "your call" && [note, h("div", { class: "row" }, h("button", { class: "go", onclick: decide("approve") }, "Approve"), h("button", { class: "plain", onclick: decide("back") }, "Send back"), h("button", { class: "plain", onclick: decide("drop") }, "Drop it"), c.sealed && h("small", null, "Your twin has written down what it thinks you will choose."))],
    c.verdict && h("p", null, h("strong", null, { approved: "You approved it. ", dropped: "You dropped it. " }[c.verdict] || "You sent it back. "), c.note, c.twin && ` Your twin guessed ${c.twin.right ? "right" : "wrong"}: ${{ approve: "approve", back: "send back", drop: "drop it" }[c.twin.guess]}. ${c.twin.why}`, !example && S.twin.of > 1 && ` It has been right ${S.twin.right} of ${S.twin.of} times.`),
    c.verdict === "approved" && c.busy.length > 0 && h("p", null, h("strong", null, names(c.busy)), " is writing what it promised."),
    c.work.length > 0 && h("div", { class: "work" }, h("h2", null, "Finished work"), c.work.map((w) => h("details", { class: w.private ? "kept" : "", style: look(w.team) }, h("summary", null, who(w.team), `${w.what}`), w.filled > 0 && h("p", null, h("strong", null, `${cap(outside())} wrote this with blanks. ${ai("private")} filled in ${count(w.filled, "blank")} on this computer.`)), markdown(w.text), !example && h("small", null, `Saved in your company folder: cases/${c.id}/work/${w.file}`)))))], d.private ? "kept" : "");
}

// The example is a recorded meeting, played back step by step. It waits at the door and at the decision.
async function replay() {
  const full = await api("example"), f = full.case, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  example = { ...full, full: f }; door = null; built = "";
  const c = { ...f, state: "working", busy: ["front-office"], asked: [], slips: [], facts: "", answers: [], objection: null, page: null, sealed: false, twin: null, verdict: "", note: "", work: [], title: "", rounds: [] };
  const mine = example, show = async (change, ms) => { if (example !== mine) return; Object.assign(c, change); example.now = c; draw(true); await wait(ms); };
  location.hash = "example"; scrollTo({ top: 0 });
  await show({}, 1500); await show({ title: f.title, asked: f.asked, busy: [] }, 500);
  for (const s of f.slips.filter((x) => x.to !== "web")) { await show({ busy: [s.team] }, 2200); c.slips = [...c.slips, { ...s, cleared: null }]; }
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
  const picked = key.startsWith("team/") ? key.slice(5) : key.startsWith("example/team/") ? key.slice(13) : "";
  shown = now; house(c && !picked && key !== "example/left" ? c : null, picked);
  if (typing) return; // never take a sentence away from someone who is writing it
  document.body.className = key ? "deep" : "home"; sign(picked || /left$/.test(key) ? null : c, key); reader(key);
  const view = picked ? inside(team(picked)) : key === "left" || key === "example/left" ? record() : key === "new-team" ? newTeam() : c ? meeting(c) : key ? h("p", null, "Opening.") : home();
  settle([view].flat(9).filter(Boolean)); $("below").replaceChildren(...below(key).filter(Boolean));
}
// Someone who was not at the front a moment ago walks up with their sheet. Everyone else stays put.
let seated = new Set();
function settle(view) {
  $("desk").replaceChildren(...view);
  const here = new Set();
  for (const el of $("desk").querySelectorAll(".table > .holder")) { const name = el.querySelector(".sign strong").textContent; here.add(name); if (!seated.has(name)) el.classList.add("arrives"); }
  seated = here;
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
addEventListener("resize", floors);

if (location.hash.startsWith("#example")) location.hash = "";
refresh().then(tick).catch((p) => say(p.message));
