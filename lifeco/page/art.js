// Everyone who works here, cut from paper: light from the left, shadow from the right, no outlines.
const INK = { night: "#140f10", chestnut: "#592d20", rust: "#833f2a", plum: "#4a3336", mauve: "#7d7784", taupe: "#847a71", apricot: "#f2c381", mist: "#dcd7de" };
// The shadow side of each coat color.
const SHADE = { night: "#050303", chestnut: "#3f1e15", rust: "#652d1d", plum: "#33222a", mauve: "#5f5a66", taupe: "#665e57", apricot: "#d9a35c", mist: "#b9b2bd" };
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
  "chief-of-staff": [3, "chestnut", "bob", "night", "lapel", "mist", "plum"],
  "your-twin": [0, "rust", "part", "apricot", "roll", "mist", "rust"],
  skeptic: [4, "night", "flat", "chestnut", "tie", "mist", "apricot", 1],
  planner: [3, "taupe", "bald", "mauve", "tie", "mist", "night"],
  "bargain-hunter": [4, "night", "curls", "rust", "roll", "mist", "night"],
  numbers: [2, "night", "bun", "chestnut", "vee", "mist", "mist"],
  "career-partner": [1, "night", "part", "mist", "tie", "night", "apricot"],
  negotiator: [4, "night", "crop", "night", "lapel", "mist", "mauve"],
  editor: [0, "night", "long", "apricot", "vee", "mist", "chestnut", 1],
  outsider: [2, "chestnut", "long", "taupe", "vee", "mist", "night"],
  "travel-planner": [4, "mist", "bob", "night", "roll", "mist", "apricot"],
  builder: [2, "mist", "flat", "mist", "apron", "mist", "chestnut"],
  family: [1, "rust", "bun", "apricot", "roll", "mist", "rust"],
  coach: [2, "night", "bald", "apricot", "vee", "mist", "night"],
  cook: [3, "rust", "curls", "mist", "apron", "mist", "rust"],
  guardian: [1, "mist", "crop", "mauve", "roll", "mist", "night"],
  researcher: [1, "night", "curls", "mauve", "lapel", "mist", "night", 1],
  teacher: [0, "taupe", "bun", "apricot", "roll", "mist", "chestnut"],
  scientist: [3, "night", "crop", "mist", "lapel", "rust", "mauve"],
};
// A room: its wall, its lettering, and the tint of the paper that lies in it.
const ROOM = {
  mauve: ["#080506", "#e9e7eb"], apricot: ["night", "#fdf3e4"], rust: ["mist", "#f3e6e1"],
  taupe: ["night", "#eeebe8"], chestnut: ["mist", "#efe6e3"], plum: ["mist", "#ece7e8"],
};
// One object for each team, cut from the same shapes as the logo. Any other team gets a door.
const THINGS = {
  money: "M12 18H108V96H92V108H78V96H42V108H28V96H12Z M60 57m-24 0a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z M60 57m-9 0a9 9 0 1 1 18 0a9 9 0 1 1 -18 0Z",
  work: "M10 100H110V110H10Z M56 100V58L30 34L38 26L68 54V100Z M22 44L50 10C66 14 72 26 70 38Z",
  home: "M38 78H82L76 110H44Z M57 74C57 44 40 30 14 28C16 54 32 70 57 74Z M63 74C63 36 78 14 108 8C110 42 94 68 63 74Z",
  health: "M8 48H18V76H8Z M22 36H36V88H22Z M40 56H80V68H40Z M84 36H98V88H84Z M102 48H112V76H102Z",
  research: "M14 20H34V108H14Z M38 34H56V108H38Z M60 12H82V108H60Z M88 36L104 31L118 104L102 108Z",
  other: "M28 110V44C28 24 42 10 60 10S92 24 92 44V110H34Z M78 66m-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z",
};
const wall = (color) => INK[color] || INK.taupe;
const room = (color) => `--wall:${wall(color)};--on:${INK[(ROOM[color] || ROOM.taupe)[0]] || ROOM[color][0]};--sheet:${(ROOM[color] || ROOM.taupe)[1]};--tone:${["rust", "chestnut", "plum"].includes(color) ? "#000" : "#fff"}`;

// Someone new gets a look of their own from their name, and always the same one.
function lookOf(key) {
  let n = [...key].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7);
  const from = (list) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0; n = (n ^ (n >>> 13)) >>> 0; return list[n % list.length]; };
  return [from([0, 1, 2, 3, 4]), from(["night", "rust", "taupe", "mist", "chestnut"]), from(Object.keys(HAIR)), from(["night", "rust", "mauve", "apricot", "mist"]), from(Object.keys(WEAR)), "mist", from(["apricot", "chestnut", "night"]), from([0, 0, 1])];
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
// The fingers of someone who holds a sheet of paper, folded over its top edge.
function hands(key) {
  const [face, dark] = SKIN[(CAST[key] || lookOf(key))[0]];
  const hand = (x) => [0, 1, 2, 3].map((i) => `<rect x="${x + i * 7.4}" y="${i % 3 ? 0 : 2}" width="7" height="${i % 3 ? 19 : 16}" rx="3.5" fill="${i === 3 ? dark : face}"/>`).join("");
  return hand(-62) + hand(33);
}
if (typeof module !== "undefined") module.exports = { INK, CAST, ROOM, THINGS, wall, room, figure, hands };
