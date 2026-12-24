// Everyone who works here, cut from paper: light from the left, shadow from the right, no outlines.
const INK = { night: "#140f10", chestnut: "#592d20", rust: "#833f2a", plum: "#4a3336", mauve: "#7d7784", taupe: "#847a71", apricot: "#f2c381", mist: "#dcd7de", wine: "#7a1431" };
// The shadow side of each coat color.
const SHADE = { night: "#050303", chestnut: "#3f1e15", rust: "#652d1d", plum: "#33222a", mauve: "#5f5a66", taupe: "#665e57", apricot: "#d9a35c", mist: "#b9b2bd", wine: "#560c21" };
const SKIN = [["#f2c381", "#d39a5c"], ["#c98a5a", "#a5683e"], ["#a0603f", "#7b432a"], ["#e8b48c", "#c78a63"], ["#6f3d2a", "#4f281b"]];
// A head is centered at 0,-150. Hair is drawn around it, clothes below it.
const HAIR = {
  crop: (c) => `<path d="M-27 -152C-30 -186 -8 -192 6 -190C26 -188 31 -170 27 -148L21 -160C8 -160 -6 -164 -14 -172C-17 -164 -24 -160 -27 -152Z" fill="${c}"/>`,
  bob: (c) => `<path d="M-33 -122C-38 -170 -30 -192 1 -193C32 -192 38 -168 33 -122L20 -118C24 -140 24 -156 17 -166C4 -160 -10 -162 -20 -168C-25 -156 -24 -138 -20 -118Z" fill="${c}"/>`,
  bun: (c) => `<circle cx="6" cy="-200" r="14" fill="${c}"/><path d="M-27 -146C-32 -180 -14 -190 2 -190C22 -190 32 -174 27 -144C24 -158 14 -168 -2 -168C-16 -168 -24 -160 -27 -146Z" fill="${c}"/>`,
  curls: (c) => `<g fill="${c}"><circle cx="-22" cy="-168" r="15"/><circle cx="-8" cy="-184" r="17"/><circle cx="13" cy="-184" r="17"/><circle cx="26" cy="-167" r="15"/><circle cx="29" cy="-148" r="11"/><circle cx="-27" cy="-150" r="10"/></g>`,
  bald: (c) => `<path d="M14 -148C22 -152 26 -160 25 -168C33 -156 31 -136 22 -128Z M-24 -144C-28 -152 -28 -160 -25 -166C-31 -158 -32 -146 -26 -136Z" fill="${c}"/>`,
  long: (c) => `<path d="M-34 -84C-40 -168 -32 -193 1 -194C34 -193 41 -168 35 -84L18 -92C24 -130 24 -154 16 -168C2 -162 -8 -164 -18 -170C-25 -156 -24 -128 -18 -92Z" fill="${c}"/>`,
  flat: (c) => `<path d="M-28 -150L-27 -190C-10 -198 14 -198 27 -190L28 -150C24 -160 20 -166 18 -170C4 -166 -8 -166 -18 -170C-22 -164 -26 -158 -28 -150Z" fill="${c}"/>`,
  part: (c) => `<path d="M-29 -140C-34 -176 -20 -192 0 -191C24 -192 34 -176 29 -140C27 -156 22 -164 10 -172C-2 -160 -18 -158 -25 -160C-27 -152 -28 -148 -29 -140Z" fill="${c}"/>`,
};
const WEAR = {
  tie: (shirt, trim) => `<path d="M-13 -106L0 -58L13 -106Z" fill="${shirt}"/><path d="M-4 -100h8l5 40L0 -48L-9 -60Z" fill="${trim}"/>`,
  roll: (_, trim) => `<path d="M-16 -118C-8 -112 8 -112 16 -118L18 -98C8 -92 -8 -92 -18 -98Z" fill="${trim}"/>`,
  vee: (_, trim) => `<path d="M-15 -107L0 -76L15 -107Z" fill="${trim}"/>`,
  apron: (_, trim) => `<path d="M-30 80V-62L-20 -104h6L-10 -74H10L14 -104h6L30 -62V80Z" fill="${trim}"/>`,
  lapel: (shirt, trim) => `<path d="M-14 -107L0 -52L14 -107Z" fill="${shirt}"/><path d="M-14 -107L-26 -84L-4 -46L0 -52Z M14 -107L26 -84L4 -46L0 -52Z" fill="${trim}"/>`,
};
// Skin, hair color, hair style, coat, clothes, shirt, trim, glasses.
const CAST = {
  chief: [3, "chestnut", "bob", "night", "lapel", "mist", "plum"],
  skeptic: [4, "night", "flat", "taupe", "tie", "mist", "rust", 1],
  guardian: [1, "mist", "crop", "wine", "roll", "mist", "chestnut"],
  twin: [0, "rust", "part", "apricot", "roll", "mist", "rust"],
  numbers: [2, "night", "bun", "chestnut", "vee", "mist", "mist"],
  planner: [3, "taupe", "bald", "mauve", "tie", "mist", "wine"],
  bargain: [4, "night", "curls", "rust", "roll", "mist", "night"],
  career: [1, "night", "part", "mist", "tie", "night", "apricot"],
  negotiator: [4, "night", "crop", "plum", "lapel", "mist", "night"],
  editor: [0, "night", "long", "apricot", "vee", "mist", "chestnut", 1],
  builder: [2, "mist", "flat", "taupe", "apron", "mist", "chestnut"],
  cook: [3, "rust", "curls", "mist", "apron", "mist", "wine"],
  coach: [2, "night", "bald", "rust", "vee", "mist", "mist"],
  traveler: [4, "mist", "bob", "night", "roll", "mist", "apricot"],
  researcher: [1, "night", "curls", "mauve", "lapel", "mist", "plum", 1],
  scientist: [3, "night", "crop", "mist", "lapel", "rust", "mauve"],
  teacher: [0, "taupe", "bun", "chestnut", "roll", "mist", "apricot"],
  outsider: [2, "chestnut", "long", "taupe", "vee", "mist", "night"],
};
// Each team sits in front of its own color: wall, lettering.
const TEAMS = { "Front office": ["mauve", "night"], Money: ["apricot", "night"], Work: ["rust", "mist"], Home: ["taupe", "night"], Research: ["plum", "mist"] };
const SPARE = [["mist", "night"], ["wine", "mist"], ["chestnut", "mist"]];

function teamColors(name) {
  const order = Object.keys(TEAMS);
  const [wall, letters] = TEAMS[name] || SPARE[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % SPARE.length];
  return { wall: INK[wall], letters: INK[letters], order: order.includes(name) ? order.indexOf(name) : 99 };
}

// Someone new gets a look of their own from their name, and always the same one.
function lookOf(key) {
  let n = [...key].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7);
  const from = (list) => { const one = list[n % list.length]; n = Math.floor(n / list.length) + 13; return one; };
  return [from([0, 1, 2, 3, 4]), from(["night", "rust", "taupe", "mist", "chestnut"]), from(Object.keys(HAIR)), from(["night", "rust", "mauve", "wine", "mist"]), from(Object.keys(WEAR)), "mist", from(["apricot", "chestnut", "night"]), from([0, 0, 1])];
}

let drawn = 0;
function figure(key) {
  const [skin, hair, style, coat, wear, shirt, trim, glasses] = CAST[key] || lookOf(key), id = "f" + ++drawn;
  const [face, dark] = SKIN[skin], hue = INK[hair], body = "M-62 80V-56C-62 -88 -42 -100 -14 -107H14C42 -100 62 -88 62 -56V80Z";
  const behind = style === "long" || style === "bob" ? `<path d="M-28 -168H28L26 ${style === "long" ? -78 : -118}H-26Z" fill="${hue}"/>` : "";
  return `${behind}<clipPath id="${id}"><path d="${body}"/></clipPath><path d="${body}" fill="${INK[coat]}"/>`
    + `<g clip-path="url(#${id})"><path d="M4 -110H70V80H-30L-6 0L10 -52Z" fill="${SHADE[coat]}"/>${WEAR[wear](INK[shirt], INK[trim])}</g>`
    + `<path d="M-11 -128H11V-106C6 -100 -6 -100 -11 -106Z" fill="${dark}"/><path d="M-25 -154C-25 -178 -14 -184 0 -184C14 -184 25 -178 25 -154C25 -130 12 -117 0 -117C-12 -117 -25 -130 -25 -154Z" fill="${face}"/>`
    + `<path d="M3 -184C16 -184 25 -177 25 -154C25 -130 12 -117 0 -117C2 -122 3 -126 1 -130C-1 -132 -1 -134 1 -136C-1 -138 0 -141 1 -142L-7 -146C-5 -152 0 -158 1 -164C2 -172 2 -178 3 -184Z" fill="${dark}"/>${HAIR[style](hue)}`
    + (glasses ? `<g fill="none" stroke="${INK.night}" stroke-width="3"><circle cx="-12" cy="-153" r="8"/><circle cx="11" cy="-153" r="8"/><path d="M-4 -153h7"/></g>` : "");
}
if (typeof module !== "undefined") module.exports = { INK, CAST, TEAMS, teamColors, lookOf, figure };
