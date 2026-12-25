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
export function treeGeo(kind, v) { // Höhe ca. 1
  if (kind === "palm") {
    const l = []; for (let i = 0; i < 4; i++) l.push(paint(cyl(.028 - i * .003, .034 - i * .003, .24, 6, i * i * .012, .12 + i * .22, 0), "#7a5a36", "#a8845a"));
    for (let i = 0; i < 9; i++) { const g = new T.PlaneGeometry(.52, .15, 5, 2).rotateX(-Math.PI / 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j) + .26, z = p.getZ(j); p.setXYZ(j, x, .07 * Math.sin(x * 5) - x * x * .85 - Math.abs(z) * .5, z * (1 - (x / .56) ** 2 * .8)); } g.computeVertexNormals(); l.push(paint(g.rotateY(i * .698 + v).translate(.11, .92, 0), "#1f7a3a", "#5fb84a")); }
    return merge(l);
  }
  if (kind === "pine") { const l = [paint(cyl(.035, .05, .25, 6, 0, .1, 0), "#4d3823")]; [[.3, .42, .36], [.24, .38, .58], [.16, .34, .82]].forEach(([r, h, y], i) => { const g = new T.ConeGeometry(r * (v ? .85 : 1), h, 9); g.rotateY(i); l.push(paint(g.translate(0, y, 0), ["#174a2c", "#1b5533", "#226540"][i], ["#2c7446", "#328050", "#48995f"][i])); }); return merge(l); }
  const l = [paint(cyl(.035, .055, .4, 6, 0, .18, 0), "#5b4128", "#7a5a3a")], B = v ? [[0, .62, 0, .3], [.17, .5, .08, .2], [-.15, .52, -.1, .21]] : [[0, .66, 0, .27], [.14, .5, -.12, .22], [-.13, .47, .12, .23]];
  B.forEach(([x, y, z, r], i) => l.push(paint(blob(r, 1, 77 + i * 31 + v * 7).translate(x, y, z), v ? "#2c6136" : "#33693a", v ? "#74a854" : "#86b85e"))); return merge(l);
}
export function personGeo() { return merge([paint(box(.5, .62, .3, 0, .31, 0), "#ffffff"), paint(new T.IcosahedronGeometry(.2, 0).translate(0, .8, 0), "#ffffff")]); }
export function crewGeo() { return merge([paint(box(.34, .5, .24, 0, .62, 0), "#ffffff"), paint(box(.12, .4, .14, .1, .2, 0), "#1b222b"), paint(box(.12, .4, .14, -.1, .2, 0), "#1b222b"), paint(new T.SphereGeometry(.17, 10, 8).translate(0, 1.02, 0), "#ffffff"), paint(box(.1, .08, .26, .14, 1.02, 0), "#0b1420")]); }
export function balloonGeo() { const g = new T.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const f = 1 - y * y * .55; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); p.setY(i, y * 1.35); } } g.computeVertexNormals(); const n = g.toNonIndexed(), q = n.attributes.position, c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i += 3) { const a = Math.atan2(q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2), q.getX(i) + q.getX(i + 1) + q.getX(i + 2)), w = Math.floor((a + Math.PI) / (Math.PI / 5)) % 2; for (let j = 0; j < 3; j++) c.set(w ? [1, 1, 1] : [.75, .75, .75], (i + j) * 3); } n.setAttribute("color", new T.BufferAttribute(c, 3)); return merge([n, paint(box(.28, .22, .28, 0, -1.75, 0), "#6b4a2a")]); }
