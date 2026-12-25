// Boxenfunk Manager · 3D-Modelle (Autos, Bäume, Gebäude), alles per Code gebaut
import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const col = c => new T.Color(c);
export function paint(g, c, c2) { // Vertexfarben, optional Verlauf unten -> oben
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), A = col(c), B = c2 ? col(c2) : A, k = new T.Color();
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0 || 1;
  for (let i = 0; i < n; i++) { k.copy(A).lerp(B, (p.getY(i) - y0) / h); a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
  g.setAttribute("color", new T.BufferAttribute(a, 3));
  if (!g.attributes.uv) g.setAttribute("uv", new T.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
export const merge = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g), false);
export const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0, rz = 0) => { const g = new T.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
export const cyl = (r1, r2, h, s, x = 0, y = 0, z = 0) => new T.CylinderGeometry(r1, r2, h, s).translate(x, y, z);
export function bar(a, b, r, s = 6) { // Stange von a nach b
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r, r, d.length(), s);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
// Karosserie aus Querschnitten: [x, Mitte y, halbe Breite, halbe Höhe, Rundung (2 = Ellipse, 4+ = kantig), z]
export function loft(sec, seg = 20) {
  const pos = [], idx = [], n = sec.length;
  for (const [x, y, hw, hh, p = 2.6, z = 0] of sec) for (let i = 0; i < seg; i++) {
    const t = i / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / p;
    pos.push(x, y + hh * Math.sign(s) * Math.abs(s) ** e, z + hw * Math.sign(c) * Math.abs(c) ** e);
  }
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  for (const k of [0, n - 1]) { const c = pos.length / 3; pos.push(sec[k][0], sec[k][1], sec[k][5] || 0); for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + (i + 1) % seg; k ? idx.push(c, a, b) : idx.push(c, b, a); } }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const flipIfNeeded = g => { // Normalen nach außen
  const p = g.attributes.position, nn = g.attributes.normal; let s = 0; g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3());
  for (let i = 0; i < p.count; i += 3) s += (p.getX(i) - c.x) * nn.getX(i) + (p.getY(i) - c.y) * nn.getY(i) + (p.getZ(i) - c.z) * nn.getZ(i);
  if (s < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); } return g;
};
const L = (s, seg) => flipIfNeeded(loft(s, seg));
const mir = s => s.map(a => { const b = a.slice(); b[5] = -(a[5] || 0); return b; });
function topUV(g) { // Lackierung wird von oben projiziert
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / 1.3 + .5; u[i * 2 + 1] = .5 - p.getZ(i) / .65; }
  g.setAttribute("uv", new T.BufferAttribute(u, 2)); return g;
}
const D = "#16191d", CARB = "#22262b", GLASS = "#0c1c2c", SIL = "#aeb6be";

/* Jede Klasse: body (Teamlack), dark (feste Farben), wheels [x,z,r,b], head (Helm), eye (Cockpitkamera). Länge 1, Blick nach +x */
export function carModel(k) {
  const body = [], dark = [], add = (g, c, c2) => dark.push(paint(g, c, c2)); let wheels, head = null, eye = [-.1, .34], lamps = [], tails = [];
  const susp = (x, z, y, bx, bz) => { for (const s of [1, -1]) { add(bar([x - .05, y, z * s], [bx - .05, y + .02, bz * s], .006, 4), D); add(bar([x + .05, y, z * s], [bx + .05, y + .03, bz * s], .006, 4), D); } };
  const driver = (x, y, suit) => { add(L([[x - .06, y - .05, .05, .06, 2.4], [x, y - .03, .075, .07, 2.6], [x + .07, y - .07, .05, .05, 2.4]], 12), suit); };
  if (k === "kart") {
    add(box(.86, .02, .3, 0, .055, 0), CARB);
    for (const s of [1, -1]) { add(bar([-.42, .07, .15 * s], [.4, .07, .12 * s], .012), SIL); body.push(L([[-.24, .1, .035, .04, 4, .235 * s], [-.1, .105, .05, .05, 4, .245 * s], [.12, .1, .05, .045, 4, .235 * s], [.2, .09, .03, .03, 4, .22 * s]], 12)); }
    body.push(L([[.3, .13, .09, .015, 3], [.36, .12, .2, .035, 3.4], [.45, .1, .27, .05, 3.4], [.52, .085, .25, .04, 3], [.55, .08, .2, .025, 2.6]]));
    body.push(L([[.1, .27, .05, .012, 3], [.18, .25, .075, .025, 3], [.3, .17, .085, .03, 3], [.38, .13, .07, .02, 3]], 12));
    add(L([[-.26, .2, .1, .14, 4], [-.2, .15, .11, .09, 4], [-.05, .1, .1, .04, 4]], 12), D);
    add(box(.13, .12, .11, -.28, .14, .2), "#50565e", "#8a929a"); add(cyl(.03, .03, .16, 8).rotateZ(Math.PI / 2).translate(-.42, .13, .16), SIL);
    add(bar([-.46, .1, -.24], [-.46, .1, .24], .018), D); add(new T.TorusGeometry(.055, .011, 6, 14).rotateY(Math.PI / 2).rotateZ(.5).translate(.08, .27, 0), D);
    add(L([[-.22, .22, .06, .1, 2.6], [-.13, .24, .1, .11, 2.8], [-.06, .24, .09, .09, 2.6], [-.02, .2, .06, .06, 2.4]], 14), "#e9edf2", "#ffffff");
    for (const s of [1, -1]) { add(bar([-.1, .29, .1 * s], [.05, .27, .06 * s], .022), "#e9edf2"); add(bar([-.05, .13, .06 * s], [.16, .17, .08 * s], .032), "#26303c"); add(bar([.16, .17, .08 * s], [.3, .1, .07 * s], .026), "#26303c"); }
    head = [-.12, .405, .082]; eye = [-.16, .47];
    wheels = [[.3, .25, .078, .08], [.3, -.25, .078, .08], [-.31, .27, .088, .12], [-.31, -.27, .088, .12]];
  } else if (k === "gt") {
    body.push(L([[-.5, .15, .19, .07, 5], [-.47, .165, .225, .095, 5], [-.34, .165, .238, .1, 5], [-.1, .15, .228, .088, 5], [.15, .15, .23, .086, 5], [.32, .15, .238, .083, 5], [.44, .135, .225, .066, 4.4], [.5, .115, .19, .045, 3.6], [.52, .105, .15, .03, 3]], 28));
    for (const s of [1, -1]) for (const [x, r] of [[.31, .125], [-.31, .135]]) body.push(L([[x - r, .15, .03, .03, 3, .215 * s], [x - r * .7, .17, .045, .065, 3, .218 * s], [x, .18, .05, .085, 3, .22 * s], [x + r * .7, .165, .045, .06, 3, .218 * s], [x + r, .14, .03, .025, 3, .215 * s]], 14));
    add(L([[-.36, .235, .15, .02, 4], [-.27, .27, .172, .055, 4], [-.12, .29, .176, .075, 4], [.03, .285, .17, .066, 4], [.14, .25, .165, .035, 4], [.21, .225, .15, .012, 4]], 24), GLASS, "#25435c");
    body.push(L([[-.3, .322, .13, .008, 5], [-.22, .345, .142, .02, 5], [-.1, .357, .142, .02, 5], [.0, .345, .138, .014, 5], [.05, .328, .13, .006, 5]], 20));
    for (const s of [1, -1]) { body.push(box(.022, .1, .02, -.17, .29, .168 * s, 0, .1)); add(box(.03, .1, .02, -.4, .29, .14 * s), D); add(box(.05, .03, .04, .1, .27, .2 * s), D); lamps.push([.485, .155, .165 * s]); tails.push([-.505, .18, .15 * s]); add(L([[.43, .165, .035, .02, 3, .165 * s], [.475, .155, .04, .025, 3, .168 * s], [.497, .145, .03, .015, 3, .16 * s]], 10), "#dff3ff"); add(box(.012, .035, .11, -.498, .185, .14 * s), "#c3141c"); }
    add(box(.1, .014, .46, -.44, .35, 0, 0, -.12), D); for (const s of [1, -1]) body.push(box(.12, .07, .012, -.44, .345, .232 * s));
    add(box(.1, .015, .46, .48, .065, 0), D); add(box(.02, .05, .26, .512, .1, 0), D); add(box(.9, .03, .42, 0, .06, 0), D); add(box(.03, .05, .34, -.505, .09, 0), D);
    for (const z of [-.07, .07]) add(box(.09, .006, .05, .3, .235, z, 0, -.12), D);
    eye = [.0, .3]; wheels = [[.31, .205, .098, .075], [.31, -.205, .098, .075], [-.31, .205, .104, .09], [-.31, -.205, .104, .09]];
  } else if (k === "proto") {
    body.push(L([[-.54, .12, .19, .035, 5], [-.4, .13, .21, .05, 5], [-.1, .115, .215, .045, 5], [.2, .11, .2, .045, 5], [.42, .1, .19, .035, 4], [.53, .08, .14, .02, 3]], 26));
    for (const s of [1, -1]) {
      body.push(L([[.14, .13, .03, .03, 3, .19 * s], [.24, .17, .055, .065, 3, .192 * s], [.33, .175, .06, .072, 3, .192 * s], [.44, .145, .055, .055, 3, .188 * s], [.53, .1, .035, .025, 3, .175 * s]], 16));
      body.push(L([[-.52, .15, .04, .045, 3, .19 * s], [-.4, .185, .06, .075, 3, .19 * s], [-.29, .185, .06, .075, 3, .19 * s], [-.14, .15, .045, .045, 3, .19 * s], [.0, .12, .02, .02, 3, .18 * s]], 16));
      lamps.push([.5, .15, .18 * s]); tails.push([-.53, .17, .19 * s]); add(L([[.44, .165, .022, .03, 3, .19 * s], [.49, .145, .024, .03, 3, .188 * s], [.515, .125, .016, .015, 3, .18 * s]], 10), "#dff3ff"); add(box(.012, .05, .05, -.525, .165, .19 * s), "#c3141c");
      body.push(box(.14, .12, .012, -.54, .27, .225 * s)); add(box(.03, .13, .014, -.52, .23, .09 * s), D);
    }
    add(L([[-.22, .19, .07, .05, 3], [-.1, .225, .115, .08, 3], [.04, .225, .12, .08, 3], [.16, .19, .105, .05, 3], [.24, .155, .08, .012, 3]], 22), GLASS, "#2a4a66");
    body.push(L([[-.5, .18, .025, .03, 3], [-.32, .22, .05, .06, 3], [-.14, .275, .085, .038, 3], [-.02, .294, .092, .02, 3], [.05, .288, .085, .01, 3]], 18)); add(L([[-.12, .33, .025, .022, 3], [-.03, .325, .03, .022, 3]], 10), D);
    body.push(box(.3, .1, .01, -.38, .29, 0)); add(box(.12, .014, .46, -.55, .31, 0, 0, -.12), D); add(box(1.0, .025, .42, 0, .06, 0), D); add(box(.08, .015, .42, .52, .06, 0), D);
    eye = [.04, .26]; wheels = [[.32, .195, .096, .08], [.32, -.195, .096, .08], [-.33, .195, .102, .095], [-.33, -.195, .102, .095]];
  } else { // Formel-Nachwuchs und Königsklasse
    const K = k === "koenig", W = K ? .24 : .22;
    body.push(L([[-.44, .16, .03, .04, 2.6], [-.3, .185, .055, .085, 2.8], [-.16, .2, .075, .115, 2.8], [-.09, .17, .095, .075, 3], [.06, .15, .09, .065, 3], [.18, .145, .07, .05, 3], [.36, .125, .045, .034, 3], [.52, .098, .03, .02, 3], [.565, .088, .02, .012, 2.4]], 22));
    if (K) for (const s of [1, -1]) body.push(L([[-.4, .1, .02, .03, 3, .07 * s], [-.24, .125, .065, .055, 3.4, .12 * s], [-.06, .145, .09, .06, 4, .14 * s], [.05, .15, .082, .055, 4, .145 * s], [.085, .15, .06, .035, 4, .145 * s]], 16));
    else for (const s of [1, -1]) body.push(L([[-.34, .09, .02, .03, 3, .09 * s], [-.2, .11, .055, .05, 3.4, .12 * s], [.02, .115, .06, .052, 4, .125 * s], [.07, .11, .045, .04, 4, .125 * s]], 14));
    for (const s of [1, -1]) { add(box(.012, .06, .08, K ? .088 : .07, K ? .15 : .11, (K ? .145 : .125) * s), D); add(box(.03, .025, .035, .1, .23, .115 * s), D); }
    add(L([[-.5, .055, .15, .008, 5], [-.2, .055, .215, .008, 5], [.1, .055, .2, .008, 5], [.2, .06, .1, .008, 4]], 12), D);
    add(L([[-.085, .235, .045, .012, 3], [-.02, .22, .064, .012, 3], [.05, .208, .05, .01, 3]], 14), "#0b0d10");
    add(L([[-.12, .305, .025, .022, 3], [-.095, .305, .028, .026, 3]], 10), "#0b0d10");
    // Frontflügel
    const fw = K ? .27 : .24; add(box(.075, .01, fw * 2, .535, .055, 0), D); body.push(box(.05, .01, fw * 1.9, .505, .078, 0, 0, .25)); if (K) add(box(.04, .008, fw * 1.8, .475, .098, 0, 0, .4), D);
    for (const s of [1, -1]) { body.push(box(.13, .07, .01, .51, .08, fw * s)); add(bar([.52, .06, .035 * s], [.52, .1, .02 * s], .008, 4), D); }
    // Heckflügel
    const ry = K ? .31 : .27; add(box(.075, .012, W * 1.7, -.5, ry, 0, 0, -.2), D); body.push(box(.05, .012, W * 1.7, -.535, ry + .035, 0, 0, -.55)); add(box(.05, .01, W * 1.5, -.5, .15, 0), D);
    for (const s of [1, -1]) body.push(box(.14, K ? .19 : .15, .01, -.51, ry - .045, W * .86 * s)); add(bar([-.42, .17, 0], [-.5, ry, 0], .012, 5), D);
    susp(.33, W, .095, .3, .04); susp(-.34, W, .1, -.36, .04); add(box(.012, .035, .03, -.455, .165, 0), "#ff2a20"); tails.push([-.47, .165, 0]);
    if (K) { const h = new T.TorusGeometry(.072, .0095, 6, 18, Math.PI * 1.16).rotateX(Math.PI / 2).rotateY(-Math.PI * .58 + Math.PI / 2 + Math.PI / 2 - Math.PI / 2); add(h.translate(-.02, .285, 0), D); add(bar([.05, .285, 0], [.095, .215, 0], .008, 5), D); for (const s of [1, -1]) add(bar([-.05, .285, .066 * s], [-.09, .24, .07 * s], .009, 5), D); }
    head = [-.045, .262, .05]; eye = [-.075, .335]; const fr = K ? .098 : .09;
    wheels = [[.33, W, fr, .085], [.33, -W, fr, .085], [-.34, W * .98, fr + .008, .115], [-.34, -W * .98, fr + .008, .115]];
  }
  return {body: merge(body.map(topUV).map(g => { for (const a of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(a)) g.deleteAttribute(a); return g; })), dark: merge(dark), wheels, head, eye, lamps, tails};
}
export function wheelGeo(lo) { // Radius 1, Breite 1, Achse z
  const pr = [[.62, -.5], [.9, -.5], [.99, -.4], [1, -.2], [1, .2], [.99, .4], [.9, .5], [.62, .5]].map(a => new T.Vector2(...a));
  const tyre = paint(new T.LatheGeometry(lo ? pr.filter((_, i) => i !== 2 && i !== 5) : pr, lo ? 14 : 22), "#15171a"), rim = [];
  for (const s of [1, -1]) { rim.push(paint(cyl(.62, .56, .05, lo ? 10 : 18, 0, .43 * s, 0), "#7d868f")); for (let i = 0; i < 5; i++) rim.push(paint(box(.5, .05, .13, .3, .47 * s, 0).rotateY(i * Math.PI * .4), "#d5dbe1")); rim.push(paint(cyl(.13, .13, .06, 8, 0, .48 * s, 0), "#30363d")); }
  return merge([tyre, ...rim]).rotateX(Math.PI / 2);
}
export const wheelRing = () => merge([1, -1].map(s => new T.RingGeometry(.7, .82, 24).rotateY(s < 0 ? Math.PI : 0).translate(0, 0, .505 * s)));
export function helmetGeo() { return merge([paint(new T.SphereGeometry(1, 28, 20).scale(1.08, 1, .95), "#ffffff"), paint(new T.SphereGeometry(1.02, 22, 8, -.95 + Math.PI, 1.9, 1.15, .62).scale(1.09, 1, .97), "#0b1420")]); }
export const visorGeo = () => new T.SphereGeometry(1.03, 22, 8, Math.PI - .95, 1.9, 1.12, .62).scale(1.09, 1, .97);

function rnd(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function blob(r, d, seed, sq = .9) { const g = new T.IcosahedronGeometry(r, d), p = g.attributes.position, m = new Map(), R = rnd(seed); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!m.has(k)) m.set(k, .88 + R() * .24); const f = m.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sq, p.getZ(i) * f); } const q = g.attributes.normal; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1; q.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); } return g; }
/* Bäume aus Blattkarten: durchsichtige Zweigbilder auf wenigen Flächen, Licht wie auf einer runden Krone. Textur: Ecke unten links ist deckend (Stamm). */
const rgen = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export function leafCanvas(kind) {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"), r = rgen(kind === "pine" ? 77 : kind === "palm" ? 31 : 19), v = a => `rgb(${a},${a},${a})`;
  if (kind === "tree") for (let i = 0; i < 1500; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 232 * (.78 + .22 * Math.sin(a * 5 + 1) * Math.cos(a * 3)), x = 256 + Math.cos(a) * q, y = 256 + Math.sin(a) * q, t = i / 1500; g.save(); g.translate(x, y); g.rotate(r() * 6.283); g.fillStyle = v(Math.round(70 + t * 120 + r() * 60 - (y - 256) * .1)); g.beginPath(); g.ellipse(0, 0, 13 + r() * 8, 5.5 + r() * 4, 0, 0, 7); g.fill(); g.restore(); }
  else if (kind === "pine") { g.lineCap = "round"; for (let k = 0; k < 2; k++) for (let i = 0; i < 1300; i++) { const u = r(), side = r() < .5 ? -1 : 1, x = 14 + u * 484, w = 215 * Math.pow(1 - u, .75) + 14, l = w * (.35 + r() * .65), y0 = 256 + side * r() * w * .55; g.strokeStyle = v(Math.round(60 + k * 45 + r() * 110)); g.lineWidth = 3 + r() * 3.5; g.beginPath(); g.moveTo(x, y0); g.lineTo(Math.min(506, x + l * .34), Math.max(4, Math.min(508, y0 + side * l * .42))); g.stroke(); } }
  else { g.lineCap = "round"; g.strokeStyle = v(190); g.lineWidth = 9; g.beginPath(); g.moveTo(0, 256); g.lineTo(500, 256); g.stroke(); for (let i = 0; i < 150; i++) { const u = i / 150, s2 = i % 2 ? 1 : -1, w = 235 * Math.sin(Math.min(1, u * 1.5 + .16) * 1.57) * Math.pow(1 - u, .35); g.strokeStyle = v(Math.round(110 + r() * 120)); g.lineWidth = 6; g.beginPath(); g.moveTo(u * 480, 256); g.quadraticCurveTo(u * 480 + 40, 256 + s2 * w * .5, Math.min(508, u * 480 + 70), 256 + s2 * w); g.stroke(); } }
  g.clearRect(0, 496, 16, 16); g.fillStyle = "#fff"; g.fillRect(0, 496, 16, 16); return c;
}
function solidUV(g) { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = .012; u[i * 2 + 1] = .012; } g.setAttribute("uv", new T.BufferAttribute(u, 2)); return g; }
function roundN(g, cx, cy, cz, mix = 1) { const p = g.attributes.position, n = g.attributes.normal, a = new T.Vector3(), b = new T.Vector3(); for (let i = 0; i < p.count; i++) { a.set(p.getX(i) - cx, p.getY(i) - cy, p.getZ(i) - cz).normalize(); b.set(n.getX(i), n.getY(i), n.getZ(i)); if (b.dot(a) < 0) b.negate(); b.lerp(a, mix).normalize(); n.setXYZ(i, b.x, b.y, b.z); } return g; }
function shade(g, lo, hi2, y0, y1) { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, a = new Float32Array(p.count * 3), A = col(lo), B = col(hi2), k = new T.Color(); for (let i = 0; i < p.count; i++) { k.copy(A).lerp(B, Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0)))); a.set([k.r, k.g, k.b], i * 3); } g.setAttribute("color", new T.BufferAttribute(a, 3)); return g; }
export function treeGeo(kind, v, fine = true) { // Höhe ca. 1
  const r = rgen(401 + v * 97), l = [];
  if (kind === "palm") {
    for (let i = 0; i < 5; i++) l.push(solidUV(paint(cyl(.02 - i * .0015, .024 - i * .0015, .2, 7, i * i * .008, .1 + i * .185, 0), "#5e4c38", "#86735a")));
    for (let i = 0; i < (fine ? 15 : 11); i++) { const up = i % 3, g = new T.PlaneGeometry(.56, .24, 6, 2).rotateX(-Math.PI / 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j) + .28, z = p.getZ(j); p.setXYZ(j, x * (1 - up * .08), (.16 + up * .1) * Math.sin(x * 4) - x * x * (1.5 - up * .35) - Math.abs(z) * .4, z); } g.computeVertexNormals(); l.push(shade(roundN(g.rotateY(i * 2.4 + v).translate(.128, .93, 0), .128, .75, 0, .6), "#4d6231", "#a3b265", .6, 1.05)); }
    return merge(l);
  }
  if (kind === "pine") {
    l.push(solidUV(paint(cyl(.008, .03, .95, 6, 0, .47, 0), "#3d3228", "#5a4a3a"))); const T0 = fine ? 9 : 7;
    for (let k = 0; k < T0; k++) { const u = k / (T0 - 1), y = .2 + u * .72, R0 = (.3 - u * .24) * (v ? .86 : 1), n = k > T0 - 3 ? 4 : 6; for (let i = 0; i < n; i++) { const g = new T.PlaneGeometry(R0 * 1.12, R0 * 1.15, 1, 2).rotateX(-Math.PI / 2).translate(R0 * .56, 0, 0), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setY(j, -Math.abs(p.getZ(j)) * .42); g.rotateZ(-.42 + u * .3 + r() * .12).rotateY(i / n * 6.283 + k * .9 + r() * .3).translate(0, y + .05, 0); g.computeVertexNormals(); l.push(shade(roundN(g, 0, y - .16, 0, .75), k % 2 ? "#2c4029" : "#33492e", k % 2 ? "#6a8250" : "#5f784b", y - .13, y + .07)); } }
    l.push(shade(roundN(new T.PlaneGeometry(.2, .09).rotateZ(Math.PI / 2).translate(0, .97, 0), 0, .8, 0), "#2c3f28", "#566b40", .85, 1.05)); return merge(l);
  }
  l.push(solidUV(paint(cyl(.022, .042, .46, 7, 0, .2, 0), "#4a3d30", "#6d5c49"))); for (const [x, z] of [[.13, .06], [-.12, .08], [.02, -.14]]) l.push(solidUV(paint(bar([0, .34, 0], [x, .56, z], .013, 5), "#5b4c3c")));
  const C = v ? [[0, .68, 0, .25], [.17, .56, .07, .18], [-.16, .57, -.08, .19], [.02, .5, -.16, .16]] : [[0, .7, 0, .26], [.15, .54, -.12, .2], [-.15, .53, .11, .2], [.04, .86, .03, .15]];
  C.forEach(([x, y, z, R0], q) => { const n = fine ? 9 : 6; for (let i = 0; i < n; i++) { const a = i * 2.4 + q, e = -.5 + i / (n - 1) * 1.7, d = R0 * .42, px = x + Math.cos(a) * Math.cos(e) * d, py = y + Math.sin(e) * d, pz = z + Math.sin(a) * Math.cos(e) * d, g = new T.PlaneGeometry(R0 * 1.75, R0 * 1.55).rotateZ(r() * 6.28).rotateX((r() - .5) * 1.5).rotateY(r() * 6.28).translate(px, py, pz); l.push(shade(roundN(g, x * .4, y * .5 + .28, z * .4), v ? "#3b4b28" : "#34482a", v ? "#9aa85c" : "#88a058", .36, .96)); } });
  return merge(l);
}
export function personGeo() { return merge([paint(box(.5, .62, .3, 0, .31, 0), "#ffffff"), paint(new T.IcosahedronGeometry(.2, 0).translate(0, .8, 0), "#ffffff")]); }
/* Boxencrew: Mechaniker aus Gelenkpunkten, Höhe 1, Blick nach +x. Helle Farben nehmen die Teamfarbe an, dunkle bleiben dunkel. */
export function crewGeo(pose, lo) {
  const out = [], sg = lo ? 7 : 12, V = a => new T.Vector3(...a), Y = new T.Vector3(0, 1, 0), PANTS = "#24282e", SUIT = "#b9bcc0", SUIT2 = "#d2d4d6", STRIPE = "#ffffff", BLK = "#0d0f12", GREY = "#33383e";
  const seg = (a, b, r1, r2, c, wide = 1, c2) => { const A = V(a), d = V(b).sub(A), g = new T.CylinderGeometry(r2, r1, d.length(), sg).scale(1, 1, wide); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, d.clone().normalize())); g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2); out.push(paint(g, c, c2)); };
  const ball = (a, r, c, sx = 1, sy = 1, sz = 1) => out.push(paint(new T.SphereGeometry(r, sg, lo ? 5 : 8).scale(sx, sy, sz).translate(...a), c));
  const joint = (a, b, l, pole) => { const A = V(a), B = V(b), d = B.clone().sub(A), D = Math.min(d.length(), l * 1.98), h = Math.sqrt(Math.max(0, l * l - D * D / 4)), n = V(pole); d.normalize(); n.addScaledVector(d, -n.dot(d)).normalize(); return A.clone().addScaledVector(d, D / 2).addScaledVector(n, h).toArray(); };
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const P = {
    gun: {hip: [-.06, .25, 0], neck: [.07, .575, 0], h: [[.24, .27, .035], [.17, .25, -.05]], f: [[.13, .035, .1], [-.33, .05, -.08]], kn: [[1, .6, .2], [.8, -1, 0]]},
    carry: {hip: [-.13, .4, 0], neck: [.09, .68, 0], h: [[.27, .3, .27], [.27, .3, -.27]], f: [[-.02, .035, .12], [-.16, .035, -.12]]},
    jack: {hip: [-.16, .46, 0], neck: [.07, .73, 0], h: [[.22, .42, .05], [.22, .42, -.05]], f: [[.05, .035, .08], [-.25, .035, -.09]]},
    hold: {hip: [-.1, .47, 0], neck: [.05, .78, 0], h: [[.27, .6, .12], [.27, .6, -.12]], f: [[.02, .035, .09], [-.2, .035, -.09]]},
    fuel: {hip: [-.08, .48, 0], neck: [.03, .8, 0], h: [[.27, .5, .07], [.2, .52, -.08]], f: [[.07, .035, .09], [-.2, .035, -.09]]},
    board: {hip: [0, .5, 0], neck: [.01, .83, 0], h: [[.2, .58, .1], [.17, .46, .02]], f: [[.02, .035, .09], [-.03, .035, -.09]]},
    stand: {hip: [0, .5, 0], neck: [0, .83, 0], h: [[.05, .47, .17], [.05, .47, -.17]], f: [[.03, .035, .08], [-.02, .035, -.09]]},
    runA: {hip: [0, .47, 0], neck: [.07, .79, 0], h: [[.24, .62, .1], [-.12, .5, -.17]], f: [[-.27, .12, .07], [.2, .05, -.07]]},
    runB: {hip: [0, .47, 0], neck: [.07, .79, 0], h: [[-.12, .5, .17], [.24, .62, -.1]], f: [[.2, .05, .07], [-.27, .12, -.07]]}
  }[pose];
  const {hip, neck} = P, up = V(neck).sub(V(hip)).normalize(), at = (t, z = 0) => { const m = mix(hip, neck, t); m[2] += z; return m; };
  // Rumpf: Hüfte, Taille, Brustkorb, Schultern
  ball(hip, .083, PANTS, 1, .85, 1.25); seg(at(-.04), at(.2), .078, .074, PANTS, 1.35); seg(at(.2), at(.42), .074, .07, SUIT, 1.35); seg(at(.38), at(.86), .072, .09, SUIT2, 1.5); ball(at(.86), .09, SUIT2, 1, .62, 1.5); seg(at(.1), at(.17), .0815, .0805, BLK, 1.36); seg(at(.6), at(.66), .0862, .0878, STRIPE, 1.5); seg(at(.95), at(1.08), .042, .04, BLK);
  // Helm mit Visier und Funkgerät
  const hd = [neck[0] + up.x * .11 + .012, neck[1] + up.y * .1, 0]; ball(hd, .079, STRIPE, 1.1, 1.1, .94); out.push(paint(new T.SphereGeometry(.081, sg, 5, Math.PI - .95, 1.9, 1.2, .55).scale(1.12, 1.08, .97).translate(...hd), BLK)); for (const z of [.074, -.074]) ball([hd[0] - .012, hd[1] - .012, z], .025, GREY, 1, 1.1, .5);
  for (const k of [0, 1]) { const s = k ? -1 : 1, hp = [hip[0], hip[1] - .02, .062 * s], ft = P.f[k], an = [ft[0] - .02, ft[1] + .045, ft[2]], kn = joint(hp, an, .235, P.kn ? P.kn[k] : [1, 0, .15 * s]);
    seg(hp, kn, .062, .046, PANTS); ball(kn, .049, GREY, 1.05, 1.1, 1); seg(kn, an, .044, .031, PANTS); const toe = pose === "gun" && k ? [ft[0] - .04, .02, ft[2]] : ft; out.push(paint(box(.14, .05, .062, toe[0] + .03, Math.max(.025, ft[1] - .008), ft[2]), BLK)); seg(an, [an[0], an[1] + .05, an[2]], .036, .037, BLK);
    const sh = at(.84, .135 * s), ha = P.h[k], el = joint(sh, ha, .165, [-.6, -.7, .8 * s]); ball(sh, .05, SUIT2); seg(sh, el, .043, .035, SUIT2); ball(el, .036, PANTS); seg(el, ha, .034, .026, PANTS); const w = mix(el, ha, .82); seg(w, ha, .031, .031, BLK); ball(ha, .036, BLK, 1.1, .95, .85); }
  if (pose === "gun") { seg([.12, .3, 0], [.33, .3, 0], .032, .036, GREY); seg([.33, .3, 0], [.42, .3, 0], .02, .024, "#8b939b"); seg([.2, .3, 0], [.19, .2, 0], .018, .02, BLK); let a = [.19, .2, 0]; for (const b of [[.1, .06, -.1], [-.1, .02, -.2], [-.4, .015, -.16], [-.75, .015, -.24]]) { seg(a, b, .011, .011, BLK); a = b; } }
  if (pose === "jack") { seg([.22, .42, -.09], [.22, .42, .09], .013, .013, BLK); seg([.22, .42, 0], [.52, .1, 0], .016, .02, "#8b939b"); out.push(paint(box(.34, .05, .13, .66, .06, 0), GREY)); out.push(paint(box(.07, .1, .16, .8, .1, 0), "#6d757d")); for (const z of [.1, -.1]) out.push(paint(cyl(.045, .045, .03, 10).rotateX(Math.PI / 2).translate(.52, .045, z), BLK)); }
  if (pose === "fuel") { seg([.12, .53, 0], [.4, .47, 0], .04, .045, GREY); seg([.4, .47, 0], [.47, .455, 0], .03, .03, "#c9ced3"); let a = [.12, .53, 0]; for (const b of [[-.02, .6, -.14], [-.18, .5, -.2], [-.32, .2, -.2], [-.5, .03, -.16], [-1.1, .025, -.1]]) { seg(a, b, .03, .03, BLK); a = b; } }
  if (pose === "board") { seg([.18, .05, .06], [.2, 1.12, .1], .011, .011, "#c9ced3"); }
  return merge(out);
}
export function balloonGeo() { const g = new T.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const f = 1 - y * y * .55; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); p.setY(i, y * 1.35); } } g.computeVertexNormals(); const n = g.toNonIndexed(), q = n.attributes.position, c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i += 3) { const a = Math.atan2(q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2), q.getX(i) + q.getX(i + 1) + q.getX(i + 2)), w = Math.floor((a + Math.PI) / (Math.PI / 5)) % 2; for (let j = 0; j < 3; j++) c.set(w ? [1, 1, 1] : [.75, .75, .75], (i + j) * 3); } n.setAttribute("color", new T.BufferAttribute(c, 3)); return merge([n, paint(box(.28, .22, .28, 0, -1.75, 0), "#6b4a2a")]); }
