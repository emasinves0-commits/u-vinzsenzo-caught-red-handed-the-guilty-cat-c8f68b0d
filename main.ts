// I Have an Alibi — a guilty cat, a tipped mug, and evidence that disagrees.
// Pure node/bun builtins. Draws a 1024x1024 PNG with signed-distance shapes.
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024, H = 1024;
const px = new Float32Array(W * H * 3);

type RGB = [number, number, number];
const C = {
  wall: [250, 238, 214] as RGB, wallLow: [243, 222, 188] as RGB,
  table: [166, 106, 62] as RGB, tableDark: [133, 80, 44] as RGB,
  ink: [43, 32, 28] as RGB, cream: [255, 248, 235] as RGB,
  fur: [244, 141, 52] as RGB, furDark: [214, 104, 32] as RGB,
  furLight: [255, 205, 150] as RGB, pink: [244, 150, 150] as RGB,
  nose: [214, 84, 96] as RGB, coffee: [92, 52, 30] as RGB,
  coffeeLight: [140, 88, 50] as RGB, mug: [38, 122, 140] as RGB,
  mugDark: [26, 90, 106] as RGB, red: [198, 52, 44] as RGB,
  yellow: [250, 199, 62] as RGB, white: [255, 255, 255] as RGB,
  grey: [120, 112, 104] as RGB, blue: [90, 170, 220] as RGB,
};

function blend(x: number, y: number, col: RGB, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 3, k = Math.min(1, a);
  px[i] += (col[0] - px[i]) * k;
  px[i + 1] += (col[1] - px[i + 1]) * k;
  px[i + 2] += (col[2] - px[i + 2]) * k;
}
// Fill where sdf(x,y) <= 0, anti-aliased over ~1.5px.
function fill(x0: number, y0: number, x1: number, y1: number, col: RGB,
              sdf: (x: number, y: number) => number, alpha = 1) {
  const xa = Math.max(0, Math.floor(x0)), xb = Math.min(W - 1, Math.ceil(x1));
  const ya = Math.max(0, Math.floor(y0)), yb = Math.min(H - 1, Math.ceil(y1));
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const d = sdf(x + 0.5, y + 0.5);
    if (d < 1.5) blend(x, y, col, alpha * Math.max(0, Math.min(1, 0.5 - d / 1.5)));
  }
}
const ell = (cx: number, cy: number, rx: number, ry: number, rot = 0) =>
  (x: number, y: number) => {
    const dx = x - cx, dy = y - cy, c = Math.cos(rot), s = Math.sin(rot);
    const u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry;
    return (Math.sqrt(u * u + v * v) - 1) * Math.min(rx, ry);
  };
const circ = (cx: number, cy: number, r: number) => ell(cx, cy, r, r);
function segD(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1;
  let t = ((x - ax) * vx + (y - ay) * vy) / L; t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (ax + vx * t), y - (ay + vy * t));
}
function line(ax: number, ay: number, bx: number, by: number, w: number, col: RGB, alpha = 1) {
  const m = w / 2 + 2;
  fill(Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m,
       col, (x, y) => segD(x, y, ax, ay, bx, by) - w / 2, alpha);
}
function poly(pts: number[][], col: RGB, alpha = 1) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  fill(x0 - 2, y0 - 2, x1 + 2, y1 + 2, col, (x, y) => {
    let inside = false, d = 1e9;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[j];
      d = Math.min(d, segD(x, y, ax, ay, bx, by));
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -d : d;
  }, alpha);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, col: RGB, rot = 0, alpha = 1) {
  const r = Math.max(rx, ry) + 2;
  fill(cx - r, cy - r, cx + r, cy + r, col, ell(cx, cy, rx, ry, rot), alpha);
}
function ring(cx: number, cy: number, rx: number, ry: number, w: number, col: RGB, rot = 0, alpha = 1) {
  const r = Math.max(rx, ry) + w;
  fill(cx - r, cy - r, cx + r, cy + r, col,
       (x, y) => Math.abs(ell(cx, cy, rx, ry, rot)(x, y)) - w / 2, alpha);
}
function rect(x: number, y: number, w: number, h: number, col: RGB, alpha = 1) {
  fill(x, y, x + w, y + h, col, (pxx, pyy) =>
    Math.max(x - pxx, pxx - (x + w), y - pyy, pyy - (y + h)), alpha);
}
function rrect(x: number, y: number, w: number, h: number, r: number, col: RGB, alpha = 1) {
  fill(x - 2, y - 2, x + w + 2, y + h + 2, col, (pxx, pyy) => {
    const qx = Math.abs(pxx - (x + w / 2)) - (w / 2 - r);
    const qy = Math.abs(pyy - (y + h / 2)) - (h / 2 - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  }, alpha);
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, col: RGB) {
  fill(cx - r - w, cy - r - w, cx + r + w, cy + r + w, col, (x, y) => {
    let a = Math.atan2(y - cy, x - cx);
    const norm = (v: number) => ((v % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const rel = norm(a - a0), span = norm(a1 - a0);
    if (rel > span) {
      const d0 = Math.hypot(x - (cx + r * Math.cos(a0)), y - (cy + r * Math.sin(a0)));
      const d1 = Math.hypot(x - (cx + r * Math.cos(a1)), y - (cy + r * Math.sin(a1)));
      return Math.min(d0, d1) - w / 2;
    }
    return Math.abs(Math.hypot(x - cx, y - cy) - r) - w / 2;
  });
}

// 5x7 bitmap font (rows top->bottom, bits left->right)
const FONT: Record<string, string[]> = {
  A:["01110","10001","10001","11111","10001","10001","10001"],
  B:["11110","10001","10001","11110","10001","10001","11110"],
  C:["01110","10001","10000","10000","10000","10001","01110"],
  D:["11100","10010","10001","10001","10001","10010","11100"],
  E:["11111","10000","10000","11110","10000","10000","11111"],
  F:["11111","10000","10000","11110","10000","10000","10000"],
  G:["01110","10001","10000","10111","10001","10001","01111"],
  H:["10001","10001","10001","11111","10001","10001","10001"],
  I:["01110","00100","00100","00100","00100","00100","01110"],
  L:["10000","10000","10000","10000","10000","10000","11111"],
  M:["10001","11011","10101","10101","10001","10001","10001"],
  N:["10001","11001","10101","10011","10001","10001","10001"],
  O:["01110","10001","10001","10001","10001","10001","01110"],
  P:["11110","10001","10001","11110","10000","10000","10000"],
  R:["11110","10001","10001","11110","10100","10010","10001"],
  S:["01111","10000","10000","01110","00001","00001","11110"],
  T:["11111","00100","00100","00100","00100","00100","00100"],
  U:["10001","10001","10001","10001","10001","10001","01110"],
  V:["10001","10001","10001","10001","10001","01010","00100"],
  W:["10001","10001","10001","10101","10101","11011","10001"],
  Y:["10001","10001","01010","00100","00100","00100","00100"],
  "1":["00100","01100","00100","00100","00100","00100","01110"],
  "2":["01110","10001","00001","00110","01000","10000","11111"],
  ".":["00000","00000","00000","00000","00000","01100","01100"],
  "!":["00100","00100","00100","00100","00100","00000","00100"],
  "'":["00100","00100","01000","00000","00000","00000","00000"],
  "-":["00000","00000","00000","01110","00000","00000","00000"],
  " ":["00000","00000","00000","00000","00000","00000","00000"],
};
function text(str: string, cx: number, y: number, scale: number, col: RGB) {
  const w = str.length * 6 * scale - scale;
  let x = cx - w / 2;
  for (const ch of str.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++)
      if (g[r][c] === "1") rrect(x + c * scale - scale * 0.08, y + r * scale - scale * 0.08, scale * 1.16, scale * 1.16, scale * 0.34, col);
    x += 6 * scale;
  }
  return w;
}
function pawPrint(cx: number, cy: number, s: number, rot: number, col: RGB, alpha = 1) {
  const pt = (u: number, v: number): [number, number] =>
    [cx + (u * Math.cos(rot) - v * Math.sin(rot)) * s, cy + (u * Math.sin(rot) + v * Math.cos(rot)) * s];
  let p = pt(0, 8); ellipse(p[0], p[1], 13 * s, 10 * s, col, rot, alpha);
  for (const [u, v] of [[-15, -4], [-5, -10], [6, -10], [15, -4]] as const) {
    p = pt(u, v); ellipse(p[0], p[1], 5.2 * s, 7 * s, col, rot, alpha);
  }
}

// ---------- scene ----------
rect(0, 0, W, H, C.wall);
rect(0, 640, W, 384, C.wallLow);
// wall picture: a fish portrait the cat is pointedly not looking at
rrect(64, 70, 210, 160, 10, C.ink); rrect(78, 84, 182, 132, 6, [214, 234, 240]);
ellipse(158, 150, 62, 30, C.blue); poly([[212, 150], [252, 118], [252, 182]], C.blue);
ellipse(128, 140, 7, 7, C.ink); arc(112, 158, 16, 2.6, 3.7, 5, C.ink);
// clock: 7:04, the moment of the crime
ellipse(880, 150, 78, 78, C.ink); ellipse(880, 150, 66, 66, C.cream);
for (let i = 0; i < 12; i++) {
  const a = i * Math.PI / 6;
  line(880 + 52 * Math.sin(a), 150 - 52 * Math.cos(a), 880 + 60 * Math.sin(a), 150 - 60 * Math.cos(a), 5, C.ink);
}
line(880, 150, 880, 104, 8, C.ink); line(880, 150, 906, 160, 8, C.red);
ellipse(880, 150, 8, 8, C.ink);

// table
rect(0, 700, W, 324, C.table);
rect(0, 700, W, 16, C.tableDark);
for (const y of [770, 845, 925]) line(0, y, W, y, 4, C.tableDark, 0.45);

// chalk crime-scene outline around where the mug fell (right side)
for (let i = 0; i < 44; i++) {
  const a0 = i / 44 * 2 * Math.PI, a1 = (i + 0.55) / 44 * 2 * Math.PI;
  line(745 + 235 * Math.cos(a0), 812 + 92 * Math.sin(a0),
       745 + 235 * Math.cos(a1), 812 + 92 * Math.sin(a1), 6, C.white, 0.85);
}

// coffee puddle spilling from the mug mouth toward the cat
ellipse(715, 845, 215, 58, C.coffee);
ellipse(575, 868, 135, 40, C.coffee);
ellipse(660, 828, 125, 32, C.coffeeLight, 0, 0.55);
for (const [x, y, r] of [[452, 845, 14], [925, 875, 16], [955, 828, 11], [640, 900, 12], [790, 898, 9]] as const)
  ellipse(x, y, r, r * 0.55, C.coffee);

// evidence marker tent
poly([[880, 912], [940, 912], [910, 838]], C.yellow);
poly([[880, 912], [910, 838], [910, 912]], [232, 176, 44]);
text("1", 910, 866, 5, C.ink);

// ---------- the cat (sitting, left of centre, huge) ----------
// tail curling around, tip twitching up
arc(300, 800, 215, 2.75, 5.9, 58, C.furDark);
arc(300, 800, 215, 2.75, 5.9, 44, C.fur);
for (const a of [3.4, 4.1, 4.8]) {
  const x = 300 + 215 * Math.cos(a), y = 800 + 215 * Math.sin(a);
  line(x - 14 * Math.cos(a + 1.57), y - 14 * Math.sin(a + 1.57),
       x + 14 * Math.cos(a + 1.57), y + 14 * Math.sin(a + 1.57), 13, C.furDark);
}
ellipse(118, 690, 34, 52, C.fur, -0.5); ellipse(118, 690, 20, 38, C.furLight, -0.5);
// body
ellipse(360, 660, 215, 235, C.fur);
ellipse(360, 700, 140, 175, C.furLight);
// haunches + front legs
ellipse(205, 835, 105, 78, C.fur); ellipse(515, 835, 105, 78, C.fur);
rrect(268, 640, 62, 235, 30, C.fur); rrect(392, 640, 62, 235, 30, C.fur);
// innocent front paw, neatly placed, toes lined up
ellipse(299, 884, 52, 30, C.furLight);
for (const dx of [-26, 0, 26]) line(299 + dx, 866, 299 + dx, 890, 5, C.furDark);
// the OTHER leg reaches out toward the mug (paw itself drawn over the mug later)
line(455, 700, 620, 745, 66, C.fur);
// body stripes
for (const [x, y, r] of [[215, 560, 0.7], [205, 640, 0.5], [508, 560, -0.7], [518, 640, -0.5]] as const)
  line(x - 34 * Math.cos(r), y - 34 * Math.sin(r), x + 34 * Math.cos(r), y + 34 * Math.sin(r), 17, C.furDark, 0.8);

// head: big, round, ears flattened sideways in guilt
poly([[238, 300], [150, 205], [330, 218]], C.fur);       // left ear, flattened out
poly([[242, 288], [188, 232], [300, 236]], C.pink);
poly([[482, 300], [575, 200], [392, 218]], C.fur);       // right ear, flattened out
poly([[480, 288], [538, 228], [424, 236]], C.pink);
ellipse(360, 395, 215, 185, C.fur);
ellipse(360, 470, 150, 105, C.furLight);                 // muzzle patch
// forehead stripes
for (const dx of [-62, 0, 62]) line(360 + dx, 228, 360 + dx * 1.15, 282, 16, C.furDark, 0.85);
for (const s of [-1, 1]) {
  line(360 + s * 168, 420, 360 + s * 205, 405, 13, C.furDark, 0.7);
  line(360 + s * 170, 462, 360 + s * 208, 466, 13, C.furDark, 0.7);
}
// eyes: wide, pupils slid hard away from the mug (to the left), guilty side-eye
for (const s of [-1, 1]) {
  ellipse(360 + s * 82, 385, 54, 60, C.white);
  ellipse(360 + s * 82 - 30, 382, 15, 24, C.ink);
  ellipse(360 + s * 82 - 35, 370, 5, 8, C.white);
  // worried brows: inner ends up, outer ends down
  line(360 + s * 30, 302, 360 + s * 128, 330, 13, C.furDark);
}
// nose + flat wobbly guilty mouth, pulled to one side
poly([[338, 462], [382, 462], [360, 486]], C.nose);
for (let i = 0; i < 6; i++)
  line(318 + i * 15, 508 + (i % 2 ? -7 : 7), 333 + i * 15, 508 + (i % 2 ? 7 : -7), 7, C.ink);
// whiskers, drooping
for (const s of [-1, 1]) for (const [dy, droop] of [[-6, 16], [16, 30], [38, 44]] as const)
  line(360 + s * 70, 468 + dy, 360 + s * 215, 458 + dy + droop, 5, C.grey, 0.8);
// one enormous sweat drop of innocence
poly([[585, 300], [552, 368], [618, 368]], C.blue);
ellipse(585, 372, 34, 30, C.blue);
ellipse(572, 362, 9, 13, C.white, 0, 0.85);

// ---------- the mug: big, on its side, mouth toward the cat ----------
rrect(628, 652, 238, 232, 40, C.mug);                    // body lying down
ellipse(866, 768, 30, 112, C.mugDark);                   // base
arc(912, 768, 62, -1.25, 1.25, 30, C.mugDark);           // handle, up in the air
arc(912, 768, 62, -1.25, 1.25, 18, C.mug);
ellipse(630, 768, 48, 116, C.coffee);                    // open mouth, coffee inside
ellipse(630, 768, 33, 94, C.coffeeLight);
ellipse(622, 730, 16, 40, C.coffee, 0, 0.7);
// label on the mug
rrect(688, 706, 132, 112, 14, C.cream);
text("NOT", 754, 724, 5.6, C.red);
text("MINE", 754, 770, 5.6, C.red);
// splash droplets still flying from the rim
for (const [x, y, r] of [[565, 628, 12], [605, 592, 9], [640, 580, 7]] as const)
  ellipse(x, y, r, r * 1.35, C.coffee);
// foreground spill, in front of the mug so the story reads at a glance
ellipse(730, 892, 205, 40, C.coffee);
ellipse(665, 880, 120, 26, C.coffeeLight, 0, 0.5);
ellipse(520, 900, 78, 24, C.coffee);
// THE paw: still resting on top of the mug it "never touched", coffee-wet
ellipse(648, 672, 62, 40, C.fur, 0.35);
ellipse(668, 690, 46, 26, C.coffee, 0.35, 0.8);
for (const dx of [-28, 0, 28]) line(648 + dx, 646, 654 + dx, 674, 6, C.furDark);
// wet paw-print trail across the foreground: spill -> suspect
pawPrint(560, 868, 1.25, -0.4, C.coffee, 0.95);
pawPrint(472, 884, 1.25, -0.25, C.coffee, 0.95);
pawPrint(392, 896, 1.2, -0.1, C.coffee, 0.9);
// evidence marker redrawn in front of the spill
poly([[888, 910], [952, 910], [920, 830]], C.yellow);
poly([[888, 910], [920, 830], [920, 910]], [232, 176, 44]);
text("1", 920, 862, 5.4, C.ink);

// ---------- caption ----------
rrect(112, 918, 800, 84, 20, C.ink);
text("I HAVE AN ALIBI.", 512, 938, 6.4, C.cream);

// ---------- PNG encode ----------
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, o = y * (1 + W * 3) + 1 + x * 3;
    raw[o] = Math.max(0, Math.min(255, Math.round(px[i])));
    raw[o + 1] = Math.max(0, Math.min(255, Math.round(px[i + 1])));
    raw[o + 2] = Math.max(0, Math.min(255, Math.round(px[i + 2])));
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const out = process.argv[2] || "/output/entry.png";
try { mkdirSync(out.replace(/\/[^/]*$/, ""), { recursive: true }); } catch {}
writeFileSync(out, png);
console.log(`wrote ${out} ${png.length} bytes ${W}x${H}`);
