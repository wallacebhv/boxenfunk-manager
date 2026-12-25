// Boxenfunk Manager · 3D-Rennansicht. Rechnet nichts am Rennen, zeigt nur, was das Spiel berechnet.
// Einheit: 1 = eine Streckenbreite (TW im Spiel). Spiel-x -> x, Spiel-y -> z, Höhe -> y.
import * as T from "three";
const POSES = ["gun", "carry", "jack", "hold", "fuel", "board", "stand", "runA", "runB"];
import {carModel, wheelGeo, wheelRing, helmetGeo, visorGeo, treeGeo, leafCanvas, personGeo, crewGeo, balloonGeo, paint, merge, box, cyl, bar, col} from "./models.mjs";

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, fr = x => x - Math.floor(x), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const rng = s => { s = (s % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return h; };
const TYRE = {S: "#ff3b30", M: "#ffd21f", H: "#eef2f5", W: "#2f8bff"};
const CROWD = ["#e1251b", "#ffd21f", "#2f7bff", "#f4f6f8", "#ff7a00", "#1f9d55", "#5ccbf5", "#1b2430", "#f4a3c0", "#d8dde2"];
const ADS = [["WALLACE SIMULATIONS", "#111113", "#ffd34d"], ["BOXENFUNK", "#e1251b", "#ffffff"], ["BERGQUELL WASSER", "#e9f7ff", "#0a5fa8"], ["TURBO-SNACKS", "#ff7a00", "#1a0d00"], ["NORDWIND ENERGIE", "#0b7a55", "#ffffff"], ["KRANICH UHREN", "#14161a", "#e8d9a8"], ["BLITZLACK", "#ffd21f", "#14161a"], ["SONNWERK SOLAR", "#1656b8", "#ffffff"]];

const SKY = {
  vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `varying vec2 v;uniform float dark,dusk,wet,hill;uniform vec3 sun,hcol;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
  float ridge(float a,float f,float s){vec2 c=vec2(cos(a),sin(a))*f;return fb(c+s);}
  void main(){float az=(v.x-.5)*6.28318,el=(v.y-.5)*3.14159;vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
  float y=max(0.,d.y);vec3 zen=mix(vec3(.10,.30,.68),vec3(.13,.16,.40),dusk),hor=mix(vec3(.62,.80,.95),vec3(1.,.56,.30),dusk);
  zen=mix(zen,vec3(.006,.012,.045),dark);hor=mix(hor,vec3(.045,.085,.19),dark);
  vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,y),.62));float sd=max(0.,dot(d,normalize(sun)));
  c+=(1.-dark)*(1.-wet)*(vec3(1.,.9,.7)*pow(sd,900.)*6.+mix(vec3(1.,.95,.8),vec3(1.,.5,.2),dusk)*pow(sd,7.)*.22);
  if(d.y>.01){vec2 q=d.xz/(d.y+.22)*1.25;float cl=fb(q*1.6+3.);float li=fb(q*1.6+3.+sun.xz*.12);float m=smoothstep(mix(.52,.30,wet),mix(.78,.6,wet),cl)*smoothstep(.01,.16,d.y);
   vec3 cc=mix(vec3(1.),vec3(.70,.77,.86),clamp((li-.42)*2.6,0.,1.));cc=mix(cc,mix(vec3(1.,.62,.42),vec3(.55,.36,.46),clamp((li-.42)*2.6,0.,1.)),dusk);cc=mix(cc,vec3(.42,.46,.52),wet*.8);cc=mix(cc,vec3(.03,.045,.09),dark);c=mix(c,cc,m*.9);
   float st=step(.9975,h(floor(vec2(az*190.,el*190.))));c+=dark*(1.-m)*st*vec3(.8,.9,1.)*h(floor(vec2(az*190.,el*190.))+3.)*.9;}
  float r1=(ridge(az,1.7,4.)-.3)*.26*hill,r2=(ridge(az,3.4,11.)-.28)*.15*hill;
  vec3 far=mix(hcol*.55+hor*.5,hor,.35)*mix(1.,.55,dark),nea=mix(hcol,hor,.28)*mix(1.,.3,dark);
  c=mix(c,far,smoothstep(.0,.004,r1-d.y));c=mix(c,nea,smoothstep(.0,.004,r2-d.y));
  if(dark>.3){float w=step(.985,h(floor(vec2(az*260.,el*230.))))*step(d.y,r2*.75)*step(0.,d.y);c+=dark*w*vec3(1.,.75,.4)*.8;}
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.86,.93,1.)*mix(.86,1.,dark),wet*.7);
  gl_FragColor=vec4(c,1.);}`
};

/* Gemalter Horizont (img/szenerie/): Ring um die Kamera vor dem berechneten Himmel, oben weich ausgeblendet */
const HOR = {
  vertexShader: "varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}",
  fragmentShader: `varying vec3 d;uniform sampler2D day,ngt;uniform float dark,dusk,wet,tint;uniform vec3 sun,hcol;
  void main(){vec3 n=normalize(d);float el=asin(clamp(n.y,-1.,1.)),a=atan(n.z,n.x)/6.2831853+.5;
  vec3 c=vec3(0.);
  if(dark<.99){c=texture2D(day,vec2(a*4.,clamp(.178+el*1.14,0.,1.))).rgb;float land=smoothstep(.05,.02,el),l=dot(c,vec3(.3,.6,.1));
   c=mix(c,hcol*(.35+l*1.1),land*tint);c=mix(c,vec3(l)*vec3(1.45,.74,.40)+vec3(.14,.015,.0),dusk*.85);c=mix(c,vec3(l)*vec3(.72,.77,.84),wet*.85);
   float sd=max(0.,dot(n,normalize(sun)));c+=(1.-wet)*(1.-land)*(vec3(1.,.9,.7)*pow(sd,900.)*6.+mix(vec3(1.,.95,.8),vec3(1.,.5,.2),dusk)*pow(sd,7.)*.22);}
  if(dark>.01){vec3 g=texture2D(ngt,vec2(a*2.+.5,clamp(.1+el*.78,0.,1.))).rgb*1.5;g=mix(g,vec3(dot(g,vec3(.33)))*vec3(.8,.95,1.2),wet*.4);c=mix(c,g,dark);}
  gl_FragColor=vec4(c,mix(smoothstep(.66,.36,el),smoothstep(.95,.45,el),dark)*smoothstep(-.14,-.08,el));
  #include <colorspace_fragment>
  }`
};

/* Neue Optik (opt.look): "tag" = saubere Flächen und Filmfarben, "flut" = dazu Flutlicht-Abend, die Strecke hell, die Umgebung dunkel */
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", `vec3 CustomToneMapping(vec3 c){c*=toneMappingExposure;
  c=max(c-.0015,0.);vec3 f=(c*(2.35*c+.10))/(c*(2.20*c+.62)+.12);float l=dot(f,vec3(.2126,.7152,.0722));return clamp(mix(vec3(l),f,1.06),0.,1.);}`);

export function create(cv, opt = {}) {
  const look = opt.look || "", neu = !!look, flut = look === "flut";
  const R = new T.WebGLRenderer({canvas: cv, antialias: opt.level !== "low", powerPreference: "high-performance"});
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = neu ? T.CustomToneMapping : T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .06, 420), hemi = new T.HemisphereLight("#cfe6ff", "#6a7a55", 1), sunL = new T.DirectionalLight("#fff2d8", 3), fill = new T.DirectionalLight("#9fc8ff", 0);
  scene.add(hemi, sunL, sunL.target, fill, fill.target); sunL.castShadow = true; scene.fog = new T.Fog("#bcd8ec", 40, 190);
  const hi = opt.level === "high"; sunL.shadow.mapSize.set(hi ? 2048 : 1536, hi ? 2048 : 1536); sunL.shadow.bias = -.0006; sunL.shadow.normalBias = .02;
  const uni = {time: {value: 0}, night: {value: 0}, wet: {value: 0}, cheer: {value: .3}};
  let qual = 1, dprW = 1, W = 1, H = 1, trk = null, world = null, cars = null, carKey = "", hgt = () => 0;

  /* ---------- Himmel ---------- */
  const skyRT = new T.WebGLRenderTarget(hi ? 2048 : 1024, hi ? 1024 : 512, {type: T.HalfFloatType, wrapS: T.RepeatWrapping}); skyRT.texture.mapping = T.EquirectangularReflectionMapping;
  const skyMat = new T.ShaderMaterial({...SKY, depthTest: false, depthWrite: false, toneMapped: false, uniforms: {dark: {value: 0}, dusk: {value: 0}, wet: {value: 0}, hill: {value: 1}, sun: {value: new T.Vector3(1, 1, 1)}, hcol: {value: new T.Color()}}});
  const skyScene = new T.Scene(), skyCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sq = new T.Mesh(new T.PlaneGeometry(2, 2), skyMat); sq.frustumCulled = false; skyScene.add(sq);
  const pm = new T.PMREMGenerator(R); let env = null, skyKey = "";
  const sunDir = new T.Vector3();
  // Bilder aus img/szenerie/: fehlt eines, bleibt alles wie berechnet
  const pic = {}, picLoad = (n, f) => { if (!opt.img) return; new T.TextureLoader().load(opt.img + n, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(hi ? 8 : 4, R.capabilities.getMaxAnisotropy()); f(t); t.needsUpdate = true; }, undefined, () => {}); };
  const horMat = new T.ShaderMaterial({...HOR, side: T.BackSide, transparent: true, depthWrite: false, uniforms: {day: {value: null}, ngt: {value: null}, dark: {value: 0}, dusk: {value: 0}, wet: {value: 0}, tint: {value: 0}, sun: {value: sunDir}, hcol: {value: new T.Color()}}});
  const horM = new T.Mesh(new T.SphereGeometry(1, 48, 24), horMat); horM.frustumCulled = false; horM.renderOrder = -100; horM.visible = false; scene.add(horM);
  for (const [n, k] of [["horizont-tag.jpg", "day"], ["horizont-nacht.jpg", "ngt"]]) picLoad(n, t => { t.wrapS = T.MirroredRepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; horMat.uniforms[k].value = t; horM.visible = !!(horMat.uniforms.day.value && horMat.uniforms.ngt.value); });
  const crowdM = new T.MeshLambertMaterial({side: T.DoubleSide, color: "#a9aeb4"}); crowdM.visible = false;
  let wait = 6, late = false; const done = () => { if (!--wait && trk) late = true; }; // Fotos für Boden, Bäume, Publikum; kommen sie nach dem Aufbau, wird die Strecke einmal neu gebaut
  const photo = (n, k, rep) => { if (!opt.img) return; new T.TextureLoader().load(opt.img + n, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(hi ? 16 : 8, R.capabilities.getMaxAnisotropy()); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; pic[k] = t; done(); }, undefined, done); };
  photo("baeume.webp", "trees"); photo("boden-rasen.jpg", "gras", 1); photo("boden-asphalt.jpg", "asph", 1); photo("boden-kies.jpg", "kies", 1); photo("boden-sand.jpg", "sand", 1); photo("publikum.jpg", "crowd", 1);
  // Foto als Struktur über die Grundfarbe legen (geteilt durch seine mittlere Helligkeit), zwei Maßstäbe gegen sichtbares Kacheln
  const AVG = {gras: "vec3(.106,.152,.033)", asph: "vec3(.108,.107,.104)", kies: "vec3(.484,.388,.281)", sand: "vec3(.777,.626,.44)"};
  const detail = (m, k, uv, far, amt = 1) => { if (!pic[k]) return m; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (old) old(s, r); s.uniforms.dtl = {value: pic[k]}; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vDt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDt=position.xz;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D dtl;varying vec2 vDt;").replace("#include <color_fragment>", `#include <color_fragment>\n{vec3 av=${AVG[k]};vec3 d1=texture2D(dtl,vDt*${uv}).rgb/av,d2=texture2D(dtl,vDt.yx*${far}).rgb/av;diffuseColor.rgb*=mix(vec3(1.),1.18*d1*mix(vec3(1.),d2,.55),${amt.toFixed(2)});}`); }; m.customProgramCacheKey = () => k + uv + far + amt + (m.userData.k || ""); return m; };
  /* Foto-Bäume: eine Fläche je Baum, die sich zur Kamera dreht (von weit oben kippt sie mit) */
  const BB = "vec3 ip=instanceMatrix[3].xyz;float bx=length(instanceMatrix[0].xyz),by=length(instanceMatrix[1].xyz);vec3 cr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);cu=normalize(mix(vec3(0.,1.,0.),cu,smoothstep(.35,.85,abs(viewMatrix[1][2]))));vec4 wp=vec4(ip+cr*position.x*bx+cu*position.y*by,1.);vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;";
  const treeCard = i => { const g = new T.PlaneGeometry(1, 1).translate(0, .5, 0), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 4 + .004 + u.getX(k) * .992) / 4, (i < 4 ? .5 : 0) + (.004 + u.getY(k) * .992) / 2); return g; };
  const treeMat = () => { const m = lam({map: pic.trees, alphaTest: .4, side: T.DoubleSide}); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <defaultnormal_vertex>", "vec3 transformedNormal=normalize(mat3(viewMatrix)*vec3(0.,.9,0.)+vec3(position.x*1.3,0.,.45));").replace("#include <project_vertex>", BB).replace("#include <worldpos_vertex>", "vec4 worldPosition=wp;"); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;"); }; m.customProgramCacheKey = () => "baum"; return m; };
  const treeDepth = () => { const m = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map: pic.trees, alphaTest: .4, side: T.DoubleSide}); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", BB); }; m.customProgramCacheKey = () => "baumtiefe"; return m; };
  function sky(dark, dusk, wet) {
    const k = [dark, dusk, wet].map(v => Math.round(v * 14)).join() + (trk && trk.key); if (k === skyKey) return; skyKey = k;
    const u = skyMat.uniforms; u.dark.value = dark; u.dusk.value = dusk; u.wet.value = wet; sunDir.set(-.55, lerp(.8, .22, Math.max(dusk, 0)), .5).normalize(); u.sun.value.copy(sunDir);
    const city = trk.sc === "city"; u.hill.value = {forest: 1.5, desert: .55, dunes: .4, city: .8, kart: .7}[trk.sc] || 1; u.hcol.value.set(city ? "#6d7f92" : trk.g[1]);
    const h = horMat.uniforms; h.dark.value = dark; h.dusk.value = dusk; h.wet.value = wet; h.hcol.value.copy(u.hcol.value); h.tint.value = {forest: .15, desert: .85, dunes: .8, city: .55, kart: .1}[trk.sc] ?? .25;
    R.setRenderTarget(skyRT); const tm = R.toneMapping; R.toneMapping = T.NoToneMapping; R.render(skyScene, skyCam); R.toneMapping = tm; R.setRenderTarget(null);
    scene.background = skyRT.texture; const e = pm.fromEquirectangular(skyRT.texture); if (env) env.dispose(); env = e; scene.environment = env.texture; scene.environmentIntensity = lerp(.55, .75, dark);
    const f = col("#b4c5cf").lerp(col("#e8a77f"), dusk).lerp(col("#8e9aa6"), wet * .8).lerp(col("#0a1730"), dark); scene.fog.color.copy(f); scene.fog.near = lerp(45, 16, wet); scene.fog.far = lerp(210, 95, wet);
    sunL.color.set("#fff1d6").lerp(col("#ffa35c"), dusk).lerp(col("#cfe2ff"), dark); sunL.intensity = lerp(lerp(3.7, 1.3, wet), 1.9, dark) * lerp(1, .8, dusk * (1 - dark));
    hemi.color.set("#cfe4ff").lerp(col("#ffc9a8"), dusk * .6).lerp(col("#3b5a94"), dark); hemi.groundColor.set(trk.g[1]).lerp(col("#8a9099"), .55).lerp(col("#2a3550"), dark * .8); hemi.intensity = lerp(.95, .55, dark);
    fill.intensity = dark * .55;
    if (neu) { scene.environmentIntensity = flut ? .7 : .6; if (flut) { sunL.color.set("#f4f7ff"); sunL.intensity = lerp(5.2, 3.6, wet); hemi.color.set("#7f93c4"); hemi.groundColor.set("#20242c"); hemi.intensity = .35; fill.intensity = .7; scene.fog.color.set("#0a0d16"); } else { sunL.color.lerp(col("#ffdca8"), .5 * (1 - dark)); sunL.intensity *= 1.18; hemi.intensity *= .72; } } if (dark > .5) sunDir.set(-.4, .85, .45).normalize(); R.toneMappingExposure = lerp(1.02 + .26 * dusk, 1.5, dark); if (neu) R.toneMappingExposure = flut ? 1.05 : lerp(.95, 1.3, dark); uni.night.value = dark; uni.wet.value = wet;
    if (world) world.setTime(dark, wet);
  }

  /* ---------- Material-Helfer ---------- */
  const lam = o => new T.MeshLambertMaterial(o), std = o => new T.MeshStandardMaterial(o);
  const tex = (c, rx, ry, srgb = true) => { const t = new T.CanvasTexture(c); t.wrapS = rx ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.wrapT = ry ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = Math.min(hi ? 16 : 8, R.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const noiseTex = (() => { const c = canvas(256, 256), g = c.getContext("2d"), r = rng(5); g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = r() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${.03 + r() * .1})`; const s = 1 + r() * 3; g.fillRect(r() * 256, r() * 256, s, s * (1 + r() * 2)); } return tex(c, 1, 1, false); })();

  const leafT = {}, leafM = k => { const t = leafT[k] || (leafT[k] = tex(leafCanvas(k), 0, 0)), m = lam({map: t, vertexColors: true, alphaTest: .42, side: T.DoubleSide}); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;"); }; return m; };
  const mute = (c, k = .3) => { const q = col(c), h = {}; q.getHSL(h); return q.setHSL(h.h, h.s * (1 - k), h.l * (1 - k * .25)); };
  function build(d) { // komplette Strecke
    const G = new T.Group(), {N, TW, side} = d, r = rng(hash(d.key) + 11), TL = d.TL / TW, X = d.PX.map(v => v / TW), Z = d.PY.map(v => v / TW), A = d.PA, st = TL / N, gone = [];
    const amp = {city: .22, desert: .55, dunes: .9, kart: .3, forest: 1.5}[d.sc] || .8, s1 = r() * 6, s2 = r() * 6;
    const h0 = (x, z) => amp * (Math.sin(x * .105 + s1) * Math.cos(z * .12 + s2) + .45 * Math.sin(x * .06 - z * .075 + s2)), hC = h0(X[0], Z[0]), fl = Math.min(9, TL * .055);
    hgt = (x, z) => { const q = Math.hypot(x - X[0], z - Z[0]); return q > fl + 14 ? h0(x, z) : lerp(hC, h0(x, z), sm(fl, fl + 14, q)); }; // Start/Ziel und Boxen liegen eben
    const own = x => (gone.push(x), x), mesh = (g, m, o = {}) => { const q = new T.Mesh(own(g), own(m)); q.receiveShadow = o.rs !== false; q.castShadow = !!o.cs; if (o.ro) q.renderOrder = o.ro; (o.to || G).add(q); return q; };
    // Krümmung (wie im 2D-Code) begrenzt innere Bahnen
    let K = A.map((_, i) => { let q = A[(i + 4) % N] - A[(i - 4 + N) % N]; while (q > PI) q -= 2 * PI; while (q < -PI) q += 2 * PI; return q / (8 * st); });
    for (let it = 0; it < 2; it++) K = K.map((c, i) => { const a = K[(i - 6 + N) % N], b = K[(i + 6) % N]; return Math.abs(a) > Math.abs(c) && Math.sign(a) === Math.sign(c) ? a : Math.abs(b) > Math.abs(c) && Math.sign(b) === Math.sign(c) ? b : c; });
    const cl = (i, l) => { if (Math.abs(l) < .6) return l; const k = K[i]; return l * k > 0 ? Math.sign(l) * Math.min(Math.abs(l), .8 / Math.abs(k)) : l; };
    const P = (i, l) => { i = ((i % N) + N) % N; l = cl(i, l); return [X[i] - Math.sin(A[i]) * l, Z[i] + Math.cos(A[i]) * l]; };
    const F = (f, l) => { const q = d.at(f, l * TW); return {x: q.x / TW, z: q.y / TW, a: q.a}; };
    const near = (x, z, i0, dist) => { for (let j = 0; j < N; j += 3) { if (i0 != null) { const q = Math.abs(j - i0); if (Math.min(q, N - q) < Math.max(40, 3 / st)) continue; } const a = X[j] - x, b = Z[j] - z; if (a * a + b * b < dist * dist) return true; } return false; };
    const raw = (i, l) => [X[i] - Math.sin(A[i]) * l, Z[i] + Math.cos(A[i]) * l];
    const minD = (x, z) => { let m = 1e9; for (let j = 0; j < N; j += 2) { const a = X[j] - x, b = Z[j] - z, q = a * a + b * b; if (q < m) m = q; } return Math.sqrt(m); };
    const clear = (i, l, q = .88) => minD(...raw(i, l)) >= Math.abs(l) * q; // steht die Stelle frei, ohne ein anderes Streckenstück zu treffen?
    // Band entlang der Strecke. prof = [[lat, höhe, u], ...] von links nach rechts
    const ribbon = (prof, a, len, vs, skip) => {
      const p = [], uv = [], ix = [], m = prof.length, stp = 1; let row = 0, prev = false;
      for (let q = 0; q <= len; q += stp) { const i = (a + q) % N, pr = typeof prof === "function" ? prof(i, q) : prof, ok = !(skip && skip(i, q)), n = pr.length;
        for (const [l, y, u] of pr) { const [x, z] = P(i, l); p.push(x, hgt(x, z) + y, z); uv.push(u, q * st / vs); }
        if (prev && ok) for (let k = 0; k < n - 1; k++) { const b = row * n + k, c = b - n; ix.push(c, c + 1, b, b, c + 1, b + 1); } prev = ok; row++; }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
    };
    const lay = (m, k) => { m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -k * 2; return m; };
    const bx = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)], cx = (bx[0] + bx[1]) / 2, cz = (bx[2] + bx[3]) / 2, ext = Math.max(bx[1] - bx[0], bx[3] - bx[2]) / 2 + 12;
    const city = d.sc === "city", desert = d.sc === "desert", grass = !city && !desert;

    /* Gelände */
    { const n = hi ? 190 : 110, p = [], uv = [], c = [], ix = [], sp = u => (u < 0 ? -1 : 1) * (Math.abs(u) < .7 ? Math.abs(u) / .7 * ext : ext + ((Math.abs(u) - .7) / .3) ** 2 * 210), g1 = mute(d.g[0], .35).lerp(col(city ? "#7f868a" : "#7d8450"), grass ? .55 : city ? .5 : 0), g2 = mute(d.g[1], .35).lerp(col(city ? "#6b7378" : "#5d6a3c"), grass ? .5 : city ? .5 : 0), k = new T.Color();
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = cx + sp(i / n * 2 - 1), z = cz + sp(j / n * 2 - 1); p.push(x, hgt(x, z), z); uv.push(x / 3.2, z / 3.2); let md = 1e9; for (let q = 0; q < N; q += 6) { const a = X[q] - x, b = Z[q] - z; md = Math.min(md, a * a + b * b); } md = Math.sqrt(md); const w = .5 + .5 * Math.sin(x * .31 + Math.sin(z * .23) * 2) * Math.cos(z * .27); k.copy(g1).lerp(g2, clamp(w * .55 + sm(2, 14, md) * .45, 0, 1)); const lit = 1 - .8 * sm(2.5, 13, md); c.push(k.r, k.g, k.b, lit); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new T.Float32BufferAttribute(c.filter((_, i) => i % 4 < 3), 3)); g.setAttribute("lit", new T.Float32BufferAttribute(c.filter((_, i) => i % 4 === 3), 1)); g.setIndex(ix); g.computeVertexNormals();
      const m = lam({vertexColors: true, map: noiseTex}); m.onBeforeCompile = s => { s.uniforms.night = uni.night; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float lit;varying float vL;varying vec2 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL=lit;vW=position.xz;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float night;varying float vL;varying vec2 vW;").replace("#include <map_fragment>", `vec3 nz=texture2D(map,vMapUv).rgb;vec3 n2=texture2D(map,vMapUv*.13).rgb;${neu ? "diffuseColor.rgb*=(.82+nz.r*.36)*(.7+n2.r*.6);" : "diffuseColor.rgb*=(.3+nz.r*1.4)*(.55+n2.r*.9)*(.45+texture2D(map,vMapUv*7.3).g*1.1);"}${grass ? "float mw=smoothstep(-.12,.12,sin((vW.x*.8+vW.y*.6)*2.6));diffuseColor.rgb*=mix(1.," + (neu ? ".86+mw*.24" : ".95+mw*.1") + ",smoothstep(.55,.95,vL));" : ""}diffuseColor.rgb*=${flut ? "mix(.035," + (desert || d.sc === "dunes" ? ".12" : city ? ".14" : ".27") + ",vL*vL*vL);diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.7)*vec3(.92,1.,1.12);" : neu ? "mix(1.,vL,.3);" : "mix(1.,vL,night*.85);"}`); };
      m.userData.k = d.sc + look; detail(m, desert || d.sc === "dunes" ? "sand" : "gras", city ? 0.01 : "1.35", city ? 0.01 : ".17", city ? 0 : neu ? .38 : .85); mesh(g, m); }

    /* Asphalt, Linien, Auslaufzonen */
    const kerbR = 2 / 3, roomL = [1, -1].map(sg => { const m = Math.max(2, Math.round(.5 / st)); let L = A.map((_, i) => { let l = .66; for (let q = .76; q <= 1.82; q += .105) { if (!clear(i, sg * q, .92)) break; l = q; } return l; }); L = L.map((_, i) => { let v = 9; for (let q = -m; q <= m; q++) v = Math.min(v, L[(i + q + N) % N]); return v; }); return L.map((_, i) => { let v = 0; for (let q = -m; q <= m; q++) v += L[(i + q + N) % N]; return v / (2 * m + 1); }); });
    const roomy = (i, s) => clamp((roomL[s > 0 ? 0 : 1][i] - .66) / 1.1, 0, 1), sideL = (i, s) => Math.min(.86, roomL[s > 0 ? 0 : 1][i] + .02);
    const runC = canvas(64, 64); { const g = runC.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 64); }
    mesh(ribbon(i => [[-sideL(i, -1), .014, 0], [-.45, .02, .5], [.45, .02, .5], [sideL(i, 1), .014, 1]], 0, N, 3), lay(detail(lam({color: neu ? mute(d.g[0], .3).lerp(col(city ? "#8b9196" : desert ? d.g[0] : "#6f8a48"), .55).multiplyScalar(flut ? .36 : 1) : mute(d.run, .35).lerp(col("#6f7560"), .4), map: neu ? null : noiseTex}), desert ? "sand" : city ? "asph" : "gras", "1.6", ".2", neu ? .35 : .7), 1), {ro: 1});
    const gravelTex = (() => { const c = canvas(256, 256), g = c.getContext("2d"), q = rng(9); g.fillStyle = "#d3c08f"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 6000; i++) { const v = q(); g.fillStyle = v < .4 ? "rgba(110,85,50,.35)" : v < .7 ? "rgba(255,246,220,.5)" : "rgba(170,140,95,.5)"; g.fillRect(q() * 256, q() * 256, 2 + q() * 2, 2 + q() * 2); } return own(tex(c, 1, 1)); })();
    const stripe = (a, b, w = 64, h = 64) => { const c = canvas(w, h), g = c.getContext("2d"); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, h / 2, w, h / 2); return own(tex(c, 1, 1)); };
    const kerbT = neu ? stripe("#f2f3f2", "#c4161d") : stripe("#d9dbda", "#a3262b"), tyreT = stripe("#2a2d31", "#8d2529", 8, 64);
    const solid = a => { a = a.slice(); for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; if (a[i] && (j - i) * st < 2.5) a.fill(false, i, j); i = j; } return a; }; // kurze Bruchstücke weglassen
    for (const v of d.gravel) {
      const a0 = (v.a - 8 + N) % N, ln = v.len + 16, s = -v.sg;
      if (v.big > .45) { const paved = v.big > 1.1 && !city && d.sc !== "forest", w = (i, q) => { const e = roomy(i, s) * sm(0, 14, Math.min(q, ln - q)); return [[s * .62, .024, 0], [s * (.66 + 1.15 * e), .02, 1.2]]; };
        const prof = (i, q) => { const o = w(i, q); return s > 0 ? o : o.reverse(); };
        const g = ribbon(prof, a0, ln, 1); mesh(g, lay(paved ? detail(lam({color: "#59616b"}), "asph", "1.9", ".31", .9) : (pic.kies ? detail(lam({color: "#bfb096"}), "kies", "1.7", ".37", 1) : lam({map: gravelTex, color: d.gr === "#ecd7a6" ? "#fff" : "#f2e6cc"})), 2), {ro: 2});
        if (paved) for (const o of [.95, 1.25, 1.55]) mesh(ribbon(((o) => (i, q) => { const e = roomy(i, s) * sm(0, 14, Math.min(q, ln - q)), l = s * lerp(.64, o, e); return [[l - .03, .03, 0], [l + .03, .03, 1]]; })(o), a0, ln, 1), lay(lam({color: o === 1.25 ? "#33597f" : "#aab2b8"}), 3), {ro: 3});
        const wall = (l, y0, y1, w2) => (i) => [[l - w2, y0, 0], [l - w2, y1, 0], [l + w2, y1, 1], [l + w2, y0, 1]];
        const wq = Array.from({length: v.len + 5}, (_, q) => (v.a - 2 + q + N) % N), wok = solid(wq.map(i => roomy(i, s) > .97 && clear(i, s * 1.93, .9)));
        if (wok.some(Boolean)) mesh(ribbon(wall(s * 1.93, -.05, .17, .075), (v.a - 2 + N) % N, v.len + 4, .5, (_, q) => !wok[q]), lam({map: tyreT, side: T.DoubleSide}), {cs: 1}); }
      // Randsteine beidseitig
      for (const q of [1, -1]) { const pr = [[.485, .03, 0], [.51, .05, .3], [.6, .058, .7], [.645, .016, 1]].map(([l, y, u]) => [l * q, y, u]); if (q < 0) pr.reverse(); mesh(ribbon(pr, v.a, v.len, kerbR * .55), lay(std({map: kerbT, roughness: .55}), 4), {ro: 4}); }
    }
    const roadT = (() => { const c = canvas(512, 1024), g = c.getContext("2d"), q = rng(3); g.fillStyle = neu ? "#4a4d52" : "#43464a"; g.fillRect(0, 0, 512, 1024); for (let i = 0; i < (neu ? 9000 : 26000); i++) { const v = q() < .55 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${.03 + q() * .08})`; const s = 1 + q() * 2; g.fillRect(q() * 512, q() * 1024, s, s * 2); }
      for (let i = 0; i < (neu ? 10 : 40); i++) { const x = 60 + q() * 390; g.fillStyle = `rgba(10,12,15,${.03 + q() * .05})`; g.fillRect(x, 0, 6 + q() * 30, 1024); } g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(254, 0, 3, 1024); g.fillStyle = "#eef2f4"; g.fillRect(10, 0, 13, 1024); g.fillRect(489, 0, 13, 1024); return own(tex(c, 0, 1)); })();
    const road = detail(std({map: roadT, roughness: .88, metalness: 0}), "asph", "2.3", ".29", neu ? .3 : .8); mesh(ribbon([[-.51, .034, 0], [0, .04, .5], [.51, .034, 1]], 0, N, 2.2), lay(road, 5), {ro: 5});
    // Gummispur auf der Ideallinie
    { const K2 = A.map((_, i) => { let q = A[(i + 18) % N] - A[(i - 18 + N) % N]; while (q > PI) q -= 2 * PI; while (q < -PI) q += 2 * PI; return q; }); let lt = K2.map(k => Math.tanh(k * 2) * .3); for (let it = 0; it < 3; it++) lt = lt.map((_, i) => { let s = 0; for (let q = -10; q <= 10; q++) s += lt[(i + q + N) % N]; return s / 21; });
      const c = canvas(128, 8), g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, "rgba(8,9,11,0)"); gr.addColorStop(.3, "rgba(8,9,11,.5)"); gr.addColorStop(.5, "rgba(8,9,11,.3)"); gr.addColorStop(.7, "rgba(8,9,11,.5)"); gr.addColorStop(1, "rgba(8,9,11,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 8);
      mesh(ribbon(i => [[lt[i] - .17, .043, 0], [lt[i] + .17, .043, 1]], 0, N, 1), lay(lam({map: own(tex(c, 0, 1)), transparent: true, depthWrite: false}), 6), {ro: 6}); }
    const flat = (f, l, w, h, y, ro, m, ry = 0) => { const q = F(f, l), g = new T.PlaneGeometry(w, h).rotateX(-PI / 2).rotateY(-q.a + ry); g.translate(q.x, 0, q.z); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i)) + y); return mesh(g, lay(m, ro), {ro}); };
    { const c = canvas(64, 256), g = c.getContext("2d"); for (let y = 0; y < 12; y++) for (let x = 0; x < 3; x++) { g.fillStyle = (x + y) % 2 ? "#111418" : "#fff"; g.fillRect(x * 21.4, y * 21.4, 22, 22); } flat(0, 0, .3, .98, .046, 8, lam({map: own(tex(c))})); }
    { const l = []; for (let i = 0; i < Math.min(d.field, 24); i++) { const q = F(-(TW * .5 + i * TW * .75) / d.TL, (i % 2 ? -1 : 1) * .22), g = merge([box(.03, .002, .36, .36, 0, 0), box(.2, .002, .025, .27, 0, .17), box(.2, .002, .025, .27, 0, -.17)]); g.rotateY(-q.a).translate(q.x, hgt(q.x, q.z) + .048, q.z); l.push(g); } mesh(merge(l), lay(lam({color: "#f4f6f8"}), 8), {ro: 8}); }

    /* Banden mit Werbung, Zäune */
    const adC = canvas(2048, 128); { const g = adC.getContext("2d"); g.textAlign = "center"; g.textBaseline = "middle"; ADS.forEach(([t, b, f], i) => { const x = i % 4 * 512, y = (i >> 2) * 64; g.fillStyle = b; g.fillRect(x, y, 512, 64); g.fillStyle = f; g.fillRect(x, y + 58, 512, 6); let s = 40; do g.font = `900 ${s}px "Russo One","Arial Black",sans-serif`; while (g.measureText(t).width > 460 && --s > 12); g.fillText(t, x + 256, y + 30); }); }
    const adT = own(tex(adC, 1, 0)), lanes = city ? [-.78, .78] : d.sc === "kart" ? [-1.25, 1.25] : [-2.08, 2.08], pitOn = f => d.pits && (f > .945 || f < .04), mainOn = f => f > .955 || f < .045;
    const railM = lam({color: city ? "#d5dade" : "#b9c1c9", side: T.DoubleSide}), adM = [0, 1].map(k => std({map: adT, roughness: .5, side: T.FrontSide})), backM = lam({color: "#59626c"});
    for (const l0 of lanes) { const sg = Math.sign(l0), lat = f => sg !== side && mainOn(f) ? sg * Math.min(Math.abs(l0), 1.3) : l0;
      const good = solid(A.map((_, i) => !(sg === side && pitOn(i / N)) && clear(i, lat(i / N)))), bad = good.map(v => !v), skip = i => bad[i];
      mesh(ribbon(i => { const l = lat(i / N), o = [[l, -.05, 0], [l, .15, 1]]; return o; }, 0, N, 1, skip), railM, {cs: 1});
      const len = 1.5; for (const row of [0, 1]) { const g = ribbon(i => { const l = lat(i / N) - sg * .012, o = [[l, .03, row ? 0 : .5], [l, .145, row ? .5 : 1]]; return sg > 0 ? o : o.reverse(); }, 0, N, 1, i => bad[i] || (Math.floor(i * st / (len * 4)) % 2) !== row || Math.floor((i * st) / len) % 5 === 4 && !city);
        const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (sg > 0 ? -1 : 1) * u.getY(i) / (len * 4), u.getX(i)); mesh(g, adM[row]); }
      const fence = canvas(64, 64); { const g = fence.getContext("2d"); g.strokeStyle = "rgba(220,230,240,.75)"; g.lineWidth = 2; for (let k = -64; k < 128; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); } }
      mesh(ribbon(i => { const l = lat(i / N) + sg * .03; return [[l, .14, 0], [l, .42, 2]]; }, 0, N, .14, i => bad[i] || !(city || sg !== side && mainOn(i / N))), lam({map: own(tex(fence, 1, 1)), transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false}), {ro: 20, rs: false}); }

    /* Instanzen in Kacheln (Sichtbereich) */
    const M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), Sc = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    const tiles = (geo, mat, list, o = {}) => { own(geo); own(mat); const S = 14, m = new Map(); for (const e of list) { const k = Math.floor(e.x / S) + "," + Math.floor(e.z / S); m.has(k) ? m.get(k).push(e) : m.set(k, [e]); } for (const l of m.values()) { const q = new T.InstancedMesh(geo, mat, l.length); l.forEach((e, i) => { M4.compose(V.set(e.x, e.y ?? hgt(e.x, e.z), e.z), Q.setFromAxisAngle(UP, e.r || 0), typeof e.s === "number" ? Sc.set(e.s, e.s, e.s) : Sc.set(...e.s)); q.setMatrixAt(i, M4); if (e.c) q.setColorAt(i, e.c.isColor ? e.c : col(e.c)); }); q.castShadow = o.cs !== false; if (o.depth) q.customDepthMaterial = o.depth; q.receiveShadow = !!o.rs; q.computeBoundingSphere(); q.boundingSphere.radius += 1.5; G.add(q); gone.push(q); } };
    const distT = (x, z) => { let m = 1e9; for (let j = 0; j < N; j += 4) { const a = X[j] - x, b = Z[j] - z; m = Math.min(m, a * a + b * b); } return Math.sqrt(m); };
    const pt = (f, l) => { const q = F(f, l); return [q.x, q.z]; };
    const nogo = []; // Flächen für Gebäude freihalten
    for (let f = -.05; f <= .05; f += 1 / TL) { nogo.push([...pt(f, side * 3.4), 2.2]); nogo.push([...pt(f, -side * 2.9), 2]); }

    /* Tribünen */
    const person = [], frames = [], roofs = [], SM = [];
    const crowdG = [], block = []; const stand = (f, l, len, main) => { const q = F(f, l), out = Math.sign(l), rows = main ? 9 : 7, dep = .17, rise = .105, i0 = Math.round(fr(f) * N); for (const [u, w] of [[-len / 2, 0], [len / 2, 0], [0, 0], [-len / 2, rows * dep], [len / 2, rows * dep], [0, rows * dep]]) { const c = Math.cos(q.a), s = Math.sin(q.a), x = q.x + c * u - s * w * out, z = q.z + s * u + c * w * out; if (near(x, z, null, 1.12)) return false; }
      const y = hgt(q.x, q.z), g = [], rf = neu ? [] : g, a = -q.a, back = rows * dep; for (let u = -len / 2 + .3; u < len / 2; u += .7) block.push({x: q.x + Math.cos(q.a) * u - Math.sin(q.a) * .85 * out, z: q.z + Math.sin(q.a) * u + Math.cos(q.a) * .85 * out});
      for (let k = 0; k < rows; k++) g.push(paint(box(len, .3 + k * rise, dep, 0, (.3 + k * rise) / 2 - .15, (k + .5) * dep * out), k % 2 ? "#75818d" : "#8996a3"));
      const top = .3 + rows * rise; g.push(paint(box(len, .06, .05, 0, .24, -.03 * out), main ? "#2f6288" : "#c4cbd1"));
      for (let u = -len / 2 + .1; u <= len / 2; u += (len - .2) / Math.max(1, Math.round(len / 1.4))) { g.push(paint(bar([u, -.2, back * out], [u, top + .55, back * out], .03, 5), "#dfe6ec")); rf.push(paint(bar([u, top + .55, back * out], [u, top + .43, back * .12 * out], .022, 4), "#dfe6ec")); }
      const roof = box(len + .2, .035, back * 1.12, 0, 0, 0); roof.rotateX(.14 * out).translate(0, top + .52, back * .55 * out); rf.push(paint(roof, main ? "#f4f7fa" : "#d6dde4")); rf.push(paint(box(len + .2, .1, .03, 0, top + .43, back * .02 * out), main ? "#111113" : "#8f2622")); g.push(paint(box(len, top + .2, .03, 0, (top + .2) / 2 - .15, (back + .02) * out), "#4a5563"));
      frames.push(merge(g).rotateY(a).translate(q.x, y, q.z)); if (neu) roofs.push(merge(rf).rotateY(a).translate(q.x, y, q.z));
      { const u0 = r(), n = len / 4.2, vt = rows / 17, e = .02, h0 = .36, h1 = h0 + rows * rise, pg = new T.BufferGeometry(), L = len / 2 - .04; pg.setAttribute("position", new T.Float32BufferAttribute([-L, h0, e * out, L, h0, e * out, L, h1, back * out, -L, h1, back * out], 3)); pg.setAttribute("uv", new T.Float32BufferAttribute([u0, .1, u0 + n, .1, u0 + n, .1 + vt, u0, .1 + vt], 2)); pg.setAttribute("normal", new T.Float32BufferAttribute([0, .6, -.8 * out, 0, .6, -.8 * out, 0, .6, -.8 * out, 0, .6, -.8 * out], 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); crowdG.push(pg.rotateY(a).translate(q.x, y, q.z)); }
      const c = Math.cos(q.a), s = Math.sin(q.a); for (let k = 0; k < rows; k++) for (let u = -len / 2 + .07; u < len / 2 - .05; u += .098) if (r() < (pic.crowd ? .05 : hi ? .9 : .62)) { const w = (k + .45) * dep * out, uu = u + (r() - .5) * .03; person.push({x: q.x + c * uu - s * w, y: y + .15 + k * rise - .0, z: q.z + s * uu + c * w, r: a + r() * .6, s: .115 + r() * .02, c: mute(CROWD[Math.floor(r() * CROWD.length)], .4)}); }
      nogo.push([q.x - s * back * .5 * out, q.z + c * back * .5 * out, len * .6 + .6]); SM.push({x: q.x, z: q.z, y: y + top + .6, a: q.a, len, out, back}); return true; };
    if (d.sc !== "kart") { for (let f = -.0225; f <= .0226; f += .009) { const len = .0088 * TL; stand(f, -side * 1.62, Math.min(len, 3), true); } } else for (const f of [-.012, .012]) stand(f, -side * 1.6, 2.2, true);
    { const big = [...d.corners].sort((a, b) => b.turn - a.turn).slice(0, d.sc === "kart" ? 2 : hi ? 9 : 6); for (const c of big) if (!mainOn(c.i / N)) stand(c.i / N, -c.sg * (city ? 1.15 : 2.32), 2.8, false) || stand(c.i / N, c.sg * (city ? 1.15 : 2.32), 2, false); }
    if (pic.crowd) { crowdM.map = pic.crowd; crowdM.visible = true; crowdM.needsUpdate = true; } if (crowdG.length) { const m = new T.Mesh(own(merge(crowdG)), crowdM); m.receiveShadow = true; G.add(m); }
    if (frames.length) mesh(merge(frames), lam({vertexColors: true}), {cs: 1}); const roofM = roofs.length ? mesh(merge(roofs), lam({vertexColors: true}), {cs: 1}) : null;
    { const m = lam({vertexColors: true}); m.onBeforeCompile = s => { s.uniforms.time = uni.time; s.uniforms.cheer = uni.cheer; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float time,cheer;").replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat ph=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5);transformed.y+=max(0.,sin(time*(5.+ph*4.)+ph*40.))*cheer*step(.35,ph)*.55;"); }; if (person.length) tiles(personGeo(), m, person, {cs: false}); }

    /* Boxengebäude */
    let garLamp = null; const pitSpots = [];
    if (d.pits) {
      const n = d.NT, gw = d.PL * .6 / n / TW, l = [], signs = [], lampG = [];
      const pr = s => { const u = d.pitF(s), k = d.pitTaper(s); return [u, k]; };
      const pp = [], pu = [], pi = []; const M = 90; for (let q = 0; q <= M; q++) { const s = d.PL * q / M, [f, k] = pr(s), w = side * (1.45 * k), a1 = F(f, w - side * .42 * Math.max(.6, k)), a2 = F(f, w + side * (.42 + .28 * k)); for (const [e, u] of [[a1, 0], [a2, 1]]) { pp.push(e.x, hgt(e.x, e.z) + .031, e.z); pu.push(u * .9, q * .5); } if (q) { const b = q * 2, o = [b - 2, b, b - 1, b, b + 1, b - 1]; if (side < 0) o.reverse(); pi.push(...o); } }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(pu, 2)); g.setIndex(pi); g.computeVertexNormals(); mesh(g, lay(std({color: "#5f6771", map: noiseTex, roughness: .8, side: T.DoubleSide}), 4), {ro: 4});
      const seg = (s, lat, geo, y = 0, into = l) => { const q = F(d.pitF(s), side * lat); into.push(geo.rotateY(-q.a + (side > 0 ? 0 : PI)).translate(q.x, hgt(q.x, q.z) + y, q.z)); return q; }; // lokale +z zeigt von der Strecke weg
      for (let t = 0; t < n; t++) { const s = d.garageS(t), c = d.teams[t] ? d.teams[t].c : "#888", w = gw * 1.004; pitSpots.push(s);
        const q = [paint(box(w, .04, 1.3, 0, .02, .55), "#8b949e"), paint(box(w, .66, .05, 0, .33, .82), "#2c343d"), paint(box(.04, .66, .82, w / 2 - .02, .33, .42), "#c9d1d9"), paint(box(.04, .66, .82, -w / 2 + .02, .33, .42), "#c9d1d9"), paint(box(w, .04, 1.0, 0, .67, .45), "#e8edf2"), paint(box(w, .42, .85, 0, .9, .5), "#16324a", "#2c5f86"), paint(box(w, .05, 1.35, 0, 1.13, .35), "#f4f7fa"), paint(box(w, .03, .2, 0, .715, -.08), "#dfe5ea"), paint(box(w * .92, .07, .02, 0, .8, .06), "#6fc7ee"), paint(box(.1, .13, .16, -w * .3, .1, .7), "#e1251b"), paint(box(.12, .1, .12, w * .28, .09, .72), "#15181c"), paint(box(w * .8, .02, .02, 0, .5, .79), c)];
        q.push(paint(box(w * .98, .16, .03, 0, .6, -.01), c)); seg(s, 2.28, merge(q));
        lampG.length < 99 && seg(s, 2.28, paint(box(w * .7, .012, .1, 0, .635, .35), "#ffffff"), 0, lampG);
        const cc = canvas(256, 64), x = cc.getContext("2d"), lum = col(c).getHSL({}).l; x.fillStyle = c; x.fillRect(0, 0, 256, 64); x.fillStyle = lum > .62 ? "#0c1420" : "#fff"; x.font = '900 40px "Russo One","Arial Black",sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText((d.teams[t] && d.teams[t].k) || "BOX", 128, 35); const ge = new T.PlaneGeometry(w * .9, .15).rotateY(PI).translate(0, .6, -.03), arr = []; seg(s, 2.28, ge, 0, arr); mesh(ge, std({map: own(tex(cc)), roughness: .5}));
        const bx2 = F(d.pitF(s), side * 1.75), bg = merge([box(gw * .86, .002, .02, 0, 0, .26), box(gw * .86, .002, .02, 0, 0, -.26), box(.02, .002, .54, gw * .43, 0, 0), box(.02, .002, .54, -gw * .43, 0, 0)]).rotateY(-bx2.a).translate(bx2.x, hgt(bx2.x, bx2.z) + .04, bx2.z); mesh(bg, lay(lam({color: t === d.me ? "#ffd34d" : "#e9eef2"}), 7), {ro: 7}); }
      // Boxenmauer und Turm
      for (let s = d.PL * .16; s < d.PL * .84; s += TW * .5) { const w = .53; seg(s, .86, paint(box(w, .13, .05, 0, .065, 0), "#eef2f5")); if (Math.round(s / TW / .5) % 4 === 0) seg(s, .9, merge([paint(box(.3, .03, .12, 0, .3, 0), "#111113"), paint(bar([-.13, .1, 0], [-.13, .3, 0], .012, 4), "#8a929a"), paint(bar([.13, .1, 0], [.13, .3, 0], .012, 4), "#8a929a"), paint(box(.24, .07, .02, 0, .2, .0), "#5ccbf5")])); }
      seg(d.PL * .9, 2.75, merge([paint(box(.8, 1.9, .8, 0, .95, 0), "#dfe6ec"), paint(box(1.05, .42, 1.05, 0, 2.05, 0), "#17364f", "#3b79a5"), paint(box(1.15, .06, 1.15, 0, 2.29, 0), "#f4f7fa"), paint(bar([0, 2.3, 0], [0, 3, 0], .02, 5), "#e1251b"), paint(box(.82, .12, .82, 0, 1.5, 0), "#5ccbf5")]));
      for (let t = 0; t < n; t++) { const c = d.teams[t] ? d.teams[t].c : "#888", s = d.garageS(t); const q = F(d.pitF(s), side * 3.9); if (near(q.x, q.z, null, 1.3)) continue; seg(s, 3.9, merge([paint(box(.26, .34, .95, 0, .27, 0), c), paint(box(.262, .06, .952, 0, .3, 0), "#f4f7fa"), paint(box(.24, .26, .2, 0, .21, -.62), "#e9eef2"), paint(box(.22, .1, .02, 0, .27, -.725), "#10202e"), ...[-.35, .3, -.6].map(z => paint(cyl(.055, .055, .27, 10).rotateZ(PI / 2).translate(0, .055, z), "#15181c"))])); }
      mesh(merge(l), std({vertexColors: true, roughness: .55, metalness: .05, side: T.DoubleSide}), {cs: 1}); garLamp = new T.MeshBasicMaterial({color: "#fff3d0"}); mesh(merge(lampG), garLamp);
    }

    /* Startbrücke und Werbebögen */
    const archG = new T.Group(); G.add(archG); const lampM = []; const arch = (f, text, bg, fg, lights) => { const q = F(f, 0), y = hgt(q.x, q.z), g = [], wd = city ? .74 : .82; for (const s of [1, -1]) { for (const [u, v] of [[-.07, -.05], [.07, -.05], [-.07, .05], [.07, .05]]) g.push(paint(bar([u, -.1, s * wd + v], [u, 1.42, s * wd + v], .014, 5), "#dfe6ec")); for (let k = 0; k < 6; k++) g.push(paint(bar([-.07, .1 + k * .22, s * wd - .05], [.07, .3 + k * .22, s * wd + .05], .009, 4), "#aab4be")); }
      g.push(paint(box(.16, .3, wd * 2 + .16, 0, 1.27, 0), bg)); const m = mesh(merge(g).rotateY(-q.a).translate(q.x, y, q.z), lam({vertexColors: true}), {cs: 1, to: archG}); void m;
      const c = canvas(1024, 160), x = c.getContext("2d"); x.fillStyle = bg; x.fillRect(0, 0, 1024, 160); if (lights) for (let k = 0; k < 40; k++) for (let j = 0; j < 2; j++) { x.fillStyle = (k + j) % 2 ? "#fff" : "#111"; for (const o of [0, 136]) x.fillRect(k * 25.6, o + j * 12, 26, 12); } x.fillStyle = fg; let s = 84; do x.font = `900 ${s}px "Russo One","Arial Black",sans-serif`; while (x.measureText(text).width > 940 && --s > 20); x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, 512, 84); const t = own(tex(c));
      for (const s of [1, -1]) mesh(new T.PlaneGeometry(wd * 2 + .14, .3).rotateY(s * -PI / 2).translate(-s * .083, 1.27, 0).rotateY(-q.a).translate(q.x, y, q.z), std({map: t, roughness: .5}), {to: archG});
      if (lights) for (let k = 0; k < 5; k++) for (const s of [1, -1]) { const mt = new T.MeshBasicMaterial({color: "#2a0d0b"}); if (s > 0) lampM.push([mt]); else lampM[k].push(mt); mesh(new T.SphereGeometry(.05, 12, 8).translate(-s * .1, 1.04, (k - 2) * .17).rotateY(-q.a).translate(q.x, y, q.z), mt, {rs: false, to: archG}); }
      if (lights) mesh(box(.14, .14, .92, 0, 1.04, 0).rotateY(-q.a).translate(q.x, y, q.z), lam({color: "#101418"}), {cs: 1, to: archG}); };
    arch(0, "START / ZIEL", "#111113", "#ffffff", true); arch(1 / 3, "WALLACE SIMULATIONS", "#111113", "#ffd34d"); arch(2 / 3, "BOXENFUNK", "#e1251b", "#ffffff");

    /* Flutlicht */
    const poles = [], heads = []; { const stp = Math.max(6, Math.round(5 / st)); for (let i = 0; i < N; i += stp) { const sd = (i / stp) % 2 ? 1 : -1, f = i / N; if (sd === side && pitOn(f) || sd !== side && mainOn(f) || !clear(i, sd * (city ? 1 : 2.45))) continue; const [x, z] = P(i, sd * (city ? 1 : 2.45)); if (neu && z > Z[i] + .3) continue; /* Masten vor der Kamera würden Autos verdecken */ const a = -A[i] + (sd > 0 ? 0 : PI); poles.push({x, z, r: a, s: 1}); heads.push({x, z, r: a, s: 1}); } }
    const headM = new T.MeshBasicMaterial({color: "#dfe7ee"}); if (poles.length) { tiles(merge([paint(cyl(.016, .032, 2.6, 6, 0, 1.3, 0), "#8d98a3"), paint(box(.5, .2, .05, 0, 2.6, 0), "#59636e")]), lam({vertexColors: true}), poles); tiles(merge([-.18, -.06, .06, .18].map(x => box(.085, .13, .02, x, 2.6, -.035))), headM, heads, {cs: false}); }
    const glowT = (() => { const c = canvas(128, 128), g = c.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(.15, "rgba(230,242,255,.55)"); q.addColorStop(1, "rgba(190,220,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return own(tex(c)); })();
    const glowM = own(new T.PointsMaterial({map: glowT, size: 2.3, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false})); { const g = own(new T.BufferGeometry()); g.setAttribute("position", new T.Float32BufferAttribute(heads.flatMap(h => [h.x, hgt(h.x, h.z) + 2.6, h.z]), 3)); if (heads.length) G.add(new T.Points(g, glowM)); }

    /* Bäume, Häuser, Zelte */
    // Was zwischen Kamera (schaut von +z schräg nach unten) und Strecke steht, darf nur so hoch sein, dass die Autos sichtbar bleiben
    const roomH = (x, z, w) => { let m = 9; if (neu) for (let j = 0; j < N; j += 2) { const dz = z - Z[j]; if (dz > 0 && dz < 6 && Math.abs(X[j] - x) < w + .5) m = Math.min(m, (dz - w - .35) * .95); } return m; };
    const shade = t => !neu ? 1 : flut ? lerp(.5, .07, sm(2, 7, distT(t.x, t.z))) : lerp(1, .78, sm(4, 16, distT(t.x, t.z)));
    const free = (x, z, m) => { for (const [a, b, q] of nogo) if ((a - x) ** 2 + (b - z) ** 2 < (q + m) ** 2) return false; return true; };
    const trees = d.trees.map(([x, y, s]) => ({x: x / TW, z: y / TW, k: s / TW})).filter(t => free(t.x, t.z, .4)); { const want = Math.round((hi ? 620 : 300) * ({forest: 1.7, desert: .35, city: .8, dunes: .55, dry: .7, kart: .6}[d.sc] || 1)); for (let i = 0; i < want * 3 && trees.length < d.trees.length + want; i++) { const a = r() * 6.283, q = ext * (.3 + r() * 1.5), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (distT(x, z) > (d.sc === "forest" ? 2.9 : 3.8) && free(x, z, .5)) trees.push({x, z, k: .4 + r() * .6}); } }
    if (city) { const win = (() => { const c = canvas(128, 128), e = canvas(128, 128), g = c.getContext("2d"), h = e.getContext("2d"), q = rng(8); g.fillStyle = "#e8ecef"; g.fillRect(0, 0, 128, 128); h.fillStyle = "#000"; h.fillRect(0, 0, 128, 128); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = q() < .5 ? "#50718c" : "#3b566e"; g.fillRect(x * 32 + 6, y * 32 + 7, 20, 18); if (q() < .5) { h.fillStyle = q() < .7 ? "#ffcf86" : "#a9dcff"; h.fillRect(x * 32 + 6, y * 32 + 7, 20, 18); } } return [own(tex(c, 1, 1)), own(tex(e, 1, 1))]; })();
      const mat = lam({map: win[0], emissiveMap: win[1], emissive: "#fff", emissiveIntensity: 0}); G.userData.win = mat; for (const h of [1.3, 2.4, 4.2]) { const g = new T.BoxGeometry(1, h, 1).translate(0, h / 2 - .2, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), u.getY(i) * h * 1.2); for (let i = 8; i < 16; i++) u.setXY(i, .02, .02); const L = trees.filter((_, i) => i % 3 === [1.3, 2.4, 4.2].indexOf(h)).map(t => ({x: t.x, z: t.z, r: Math.round(r()) * PI / 2 + .2, s: [1 + r() * .7, .8 + r() * .5, 1 + r() * .7], c: ["#dfe3e6", "#d9c8ad", "#b8c6d2", "#e6d3c3", "#aeb8c2", "#cfd9c9"][Math.floor(r() * 6)]})); if (neu) L.forEach(e => { e.s[1] = clamp(roomH(e.x, e.z, .8) / h, .12, e.s[1]); }); if (flut) L.forEach(e => { e.c = col(e.c).multiplyScalar(lerp(.45, .14, sm(1.5, 7, distT(e.x, e.z)))); }); if (L.length) tiles(g, mat, L, {rs: 1}); }
    } else if (pic.trees) { const set = d.k === "palm" ? [6, 7, 7, 6, 7] : d.sc === "forest" ? [4, 4, 5, 4, 2, 4, 1, 5] : d.sc === "dry" || d.sc === "dunes" ? [5, 0, 5, 2, 3] : [0, 1, 2, 1, 0, 3, 2, 1], H = [2.1, 2, 2, 2.5, 2.5, 2.4, 2.1, 2.2], by = {};
      trees.forEach((t, i) => { const k = set[Math.floor(r() * set.length)], s = H[k] * (.55 + t.k * .7) * (.85 + r() * .3), l = .82 + r() * .3; if (neu && roomH(t.x, t.z, s * .3) < s * .85) return; (by[k] = by[k] || []).push({x: t.x, z: t.z, y: hgt(t.x, t.z) - .05, s: [r() < .5 ? s : s * .93, s, s], c: new T.Color(l * 1.02, l, l * .94).multiplyScalar(shade(t))}); });
      const tm = treeMat(), td = own(treeDepth()); for (const k in by) tiles(treeCard(+k), tm, by[k], {depth: td});
    } else { const kind = d.k === "palm" ? "palm" : d.sc === "forest" ? "pine" : "tree", H0 = kind === "palm" ? 1.9 : kind === "pine" ? 2.2 : 1.9; for (const v of [0, 1]) { const L = trees.filter((_, i) => i % 2 === v).map(t => { const s = H0 * (.55 + t.k * .75) * (.85 + r() * .3); return {x: t.x, z: t.z, y: hgt(t.x, t.z) - .06, r: r() * 6.28, s: [s, s * (.9 + r() * .25), s], c: ["#ffffff", "#e9ecd8", "#d3dccb", "#f0e4c4"][Math.floor(r() * 4)]}; }), f = kind === "pine" ? L.filter((_, i) => i % 4) : L; if (f.length) tiles(treeGeo(kind, v, hi), leafM(kind), f); if (kind === "pine") tiles(treeGeo("tree", v, hi), leafM("tree"), L.filter((_, i) => i % 4 === 0)); }
      const tents = []; for (let i = 0; i < 400 && tents.length < 46; i++) { const a = r() * 6.283, q = ext * r(), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (distT(x, z) > 3.4 && distT(x, z) < 8 && free(x, z, .6)) tents.push({x, z, r: r() * 6.28, s: .5 + r() * .25, c: ["#e4e7e9", "#cdd3d8", "#39444f", "#e4e7e9", "#7a2f2b"][Math.floor(r() * 5)]}); } if (tents.length) tiles(merge([paint(new T.ConeGeometry(.62, .5, 4).rotateY(PI / 4).translate(0, .45, 0), "#ffffff"), paint(box(.8, .22, .8, 0, .1, 0), "#e6ebf0")]), lam({vertexColors: true}), tents); }
    // Fahnen auf den Tribünen
    { const L = []; for (const s of SM) for (const u of [-.42, 0, .42]) { const c = Math.cos(s.a), q = Math.sin(s.a), w = s.back * s.out; L.push({x: s.x + c * u * s.len - q * w, z: s.z + q * u * s.len + c * w, y: s.y, r: r(), s: 1, c: ["#5ccbf5", "#ffd34d", "#e1251b", "#ffffff"][L.length % 4]}); } if (L.length) { const g = new T.PlaneGeometry(.42, .25, 6, 1).translate(.21, .42, 0), m = lam({side: T.DoubleSide}); m.onBeforeCompile = s => { s.uniforms.time = uni.time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float time;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.z+=sin(position.x*11.-time*7.+instanceMatrix[3].x)*position.x*.18;"); }; tiles(g, m, L, {cs: false}); tiles(cyl(.01, .01, .6, 5, 0, .25, 0), lam({color: "#e9eef2"}), L.map(e => ({...e, c: null})), {cs: false}); } }
    const balloons = []; if (d.sc !== "city") for (let i = 0; i < 0; i++) { const m = mesh(balloonGeo(), lam({vertexColors: true, color: ["#ff6a4d", "#ffd34d", "#5ccbf5"][i]}), {rs: false}); const a = r() * 6.28; m.position.set(cx + Math.cos(a) * ext * .9, 9 + r() * 8, cz + Math.sin(a) * ext * .9); m.scale.setScalar(1.7); balloons.push(m); }

    /* Kamerastandorte */
    const tri = []; const add = (i, l, h) => { if (!clear(i, l, .75)) return; const [x, z] = P(i, l); tri.push({i, f: i / N, p: new T.Vector3(x, hgt(x, z) + h, z)}); };
    for (const c of d.corners) add(c.i, -c.sg * (city ? .7 : 1.75), city ? .5 : .75); { const s = Math.round(7 / st); for (let i = 0; i < N; i += s) if (!d.corners.some(c => { const q = Math.abs(c.i - i); return Math.min(q, N - q) * st < 4; })) add(i, ((i / s) % 2 ? 1 : -1) * (pitOn(i / N) ? -side * ((i / s) % 2 ? 1 : -1) : 1) * (city ? .7 : 1.2), .5 + (i / s % 3) * .35); }

    scene.add(G);
    const boxes = d.pits ? d.teams.slice(0, d.NT).map((t, i) => ({...F(d.pitF(d.garageS(i)), side * 1.75), f: d.pitF(d.garageS(i)), c: t.c})) : null, bld = d.pits ? d.teams.slice(0, d.NT).map((t, i) => F(d.pitF(d.garageS(i)), side * 2.75)).concat(F(d.pitF(d.PL * .9), side * 2.75)) : []; bld.push(...block);
    return {G, tri, F, P, boxes, bld, X, Z, A, N, TL, side, cx, cz, bx, lampM, pitSpots, balloons, road, roofM, archG,
      setTime(dark, wet) { headM.color.set(dark > .15 ? "#ffffff" : "#cfd8e0"); glowM.opacity = dark * .85; if (garLamp) garLamp.color.set(dark > .2 ? "#fff6dd" : "#d9d2bd"); if (G.userData.win) G.userData.win.emissiveIntensity = dark * 1.1; road.roughness = lerp(.88, .2, wet); road.color.setScalar(lerp(1, .6, wet)); road.envMapIntensity = 1 + wet * .8; },
      dispose() { scene.remove(G); for (const o of gone) o.dispose && o.dispose(); }};
  }

  /* ---------- Autos ---------- */
  const inst = (g, m, n, sh = true) => { const q = new T.InstancedMesh(g, m, n); q.frustumCulled = false; q.castShadow = sh; q.receiveShadow = true; q.count = 0; q.instanceMatrix.setUsage(T.DynamicDrawUsage); return q; };
  const ZERO = new T.Matrix4().makeScale(0, 0, 0);
  function buildCars(d) {
    if (cars) { scene.remove(cars.G); for (const o of cars.gone) o.dispose(); } const G = new T.Group(), M = carModel(d.cls), n = d.list.length + 1, gone = [M.body, M.dark]; scene.add(G);
    const body = {}; const paintM = (key, c) => { if (body[key]) return body[key]; const q = canvas(1024, 512), g = q.getContext("2d"); g.scale(2, 2); g.fillStyle = "#" + mute(c.col, .05).getHexString(); g.fillRect(0, 0, 512, 256);
      { // Lackdetails: dunkle Flanken und Heck, Blechfugen, kleine Schriftzüge
        const lum = col(c.col).getHSL({}).l, dk = lum < .16 ? "255,255,255" : "8,12,18", e = g.createLinearGradient(0, 0, 0, 256); e.addColorStop(0, `rgba(${dk},.62)`); e.addColorStop(d.cls === "gt" ? .16 : .2, `rgba(${dk},0)`); e.addColorStop(d.cls === "gt" ? .84 : .8, `rgba(${dk},0)`); e.addColorStop(1, `rgba(${dk},.62)`); g.fillStyle = e; g.fillRect(0, 0, 512, 256);
        const h = g.createLinearGradient(0, 0, 150, 0); h.addColorStop(0, `rgba(${dk},.7)`); h.addColorStop(1, `rgba(${dk},0)`); g.fillStyle = h; g.fillRect(0, 0, 150, 256);
        g.strokeStyle = `rgba(${dk},.42)`; g.lineWidth = 1.3; for (const x of d.cls === "gt" ? [92, 196, 292, 352, 440] : [150, 236, 330, 420]) { g.beginPath(); g.moveTo(x, 44); g.quadraticCurveTo(x + 7, 128, x, 212); g.stroke(); }
        g.beginPath(); for (const z of [84, 172]) { g.moveTo(300, z); g.lineTo(450, z + (z < 128 ? 12 : -12)); } g.stroke();
        g.fillStyle = lum > .62 ? "rgba(10,16,26,.85)" : "rgba(255,255,255,.88)"; g.font = '700 13px "Russo One","Arial Black",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; if (!c.sc) for (const [x, z, t] of [[215, 66, "BOXENFUNK"], [215, 190, "BOXENFUNK"], [395, 128, "WALLACE"]]) { g.save(); g.translate(x, z); if (z > 128) g.rotate(PI); if (x > 390) g.rotate(-PI / 2); g.fillText(t, 0, 0); g.restore(); } } g.save(); g.translate(256, 128); const L = 512 / 1.3; g.scale(1, 1); if (c.liv && d.livP) d.livP(g, L, L * .48, c.liv); g.restore();
      if (c.num != null) { const at = {gt: [[-.1, 0]], proto: [[-.33, .19], [.36, 0]], kart: [[.3, 0]], koenig: [[.3, 0], [-.27, 0]], fn: [[.3, 0], [-.27, 0]]}[d.cls] || [[.3, 0]], R0 = d.cls === "gt" ? 34 : d.cls === "proto" ? 20 : 17; for (const [x, z] of at) { g.save(); g.translate(256 + x * L, 128 + z * 256 / .65); g.rotate(PI / 2); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, R0, 0, 7); g.fill(); g.fillStyle = "#0c1420"; g.font = `900 ${R0 * 1.15}px "Russo One","Arial Black",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(c.num, 0, R0 * .08); g.restore(); } }
      const t = tex(q); t.flipY = false; const m = new T.MeshPhysicalMaterial({map: t, roughness: .38, metalness: .25, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .7}); if (!hi) m.roughness = .26; if (neu) { m.roughness = .3; m.metalness = .12; m.clearcoatRoughness = .04; m.envMapIntensity = flut ? 1.5 : 1.15; } gone.push(t, m); return body[key] = m; };
    const bodies = d.list.map(c => { const m = new T.Mesh(M.body, paintM([c.col, c.num, c.liv && c.liv.p + c.liv.c2].join("|"), c)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; G.add(m); return m; });
    const scM = paintM("sc", {col: "#ffd21f", sc: 1}), sc = new T.Mesh(M.body, scM); sc.castShadow = true; sc.matrixAutoUpdate = false; sc.visible = false; G.add(sc);
    const I = {dark: inst(M.dark, std({vertexColors: true, roughness: .42, metalness: .25}), n), wheel: inst(wheelGeo(!hi), std({vertexColors: true, roughness: .6, metalness: .1}), n * 4 + 64, hi), ring: inst(wheelRing(), std({roughness: .5}), n * 4 + 64, false), head: inst(helmetGeo(), std({vertexColors: true, roughness: .25, metalness: .1}), n), tail: inst(new T.SphereGeometry(.028, 8, 6), new T.MeshBasicMaterial({color: "#ff2a1a"}), n * 2, false)};
    const bc = (() => { const c = canvas(128, 64), g = c.getContext("2d"), q = g.createLinearGradient(0, 0, 128, 0); q.addColorStop(0, "rgba(255,244,214,.75)"); q.addColorStop(1, "rgba(255,244,214,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(0, 24); g.quadraticCurveTo(70, 0, 128, 0); g.lineTo(128, 64); g.quadraticCurveTo(70, 64, 0, 40); g.fill(); return tex(c); })(); gone.push(bc);
    I.beam = inst(new T.PlaneGeometry(1.9, .9).rotateX(-PI / 2).translate(1.45, .06, 0), new T.MeshBasicMaterial({map: bc, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0}), n, false); I.beam.receiveShadow = false; I.beam.renderOrder = 15;
    if (neu) { const c = canvas(64, 64), g = c.getContext("2d"), q = g.createRadialGradient(32, 32, 6, 32, 32, 32); q.addColorStop(0, "rgba(0,0,0,.85)"); q.addColorStop(.55, "rgba(0,0,0,.5)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = tex(c); gone.push(t); I.shad = inst(new T.PlaneGeometry(1.34, .74).rotateX(-PI / 2).translate(0, .012, 0), new T.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -20}), n, false); I.shad.receiveShadow = false; I.shad.renderOrder = 12; }
    I.mark = inst(new T.RingGeometry(.55, .578, 56).rotateX(-PI / 2), new T.MeshBasicMaterial({color: "#ffe2a0", transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -24}), 2, false); I.mark.renderOrder = 14;
    if (d.cls !== "kart") { const cm = lam({vertexColors: true}); for (const k of POSES) I["c_" + k] = inst(crewGeo(k, !hi), cm, k === "gun" || k === "carry" || k.startsWith("run") ? 72 : 24, hi); I.lolly = inst(new T.CylinderGeometry(.085, .085, .012, 24).rotateZ(PI / 2).translate(.2, 1.16, .1), lam({}), 12, false); }
    for (const q of Object.values(I)) { G.add(q); gone.push(q, q.geometry, q.material); for (let i = 0; i < q.instanceMatrix.count; i++) { q.setMatrixAt(i, ZERO); } }
    d.list.forEach((c, i) => { I.head.setColorAt(i, col(c.helm || "#ffd21f")); }); I.head.setColorAt(n - 1, col("#ffffff"));
    cars = {G, M, bodies, sc, I, n, gone, spin: new Float32Array(n), prev: [], st: new Float32Array(n), L: d.cls === "kart" ? .52 : d.cls === "gt" ? .62 : .66};
  }

  /* ---------- Boxencrew ---------- */
  let nw = 0; const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, T_OFF = .27, T_ON = .52, cn = {};
  function crews(s, I, big) {
    for (const k of POSES) cn[k] = 0; nw = 0; let nl = 0; const w = world, d = trk, C = cars, L0 = C.L, H = .24, endu = s.cls === "gt" || s.cls === "proto";
    if (big === 1 && w.boxes) w.boxes.forEach((b, ti) => {
      // Welcher Wagen kommt, steht oder fährt gerade weg?
      let t = -1, out = 0, tyre = "M", nx = "M"; for (const c of s.cars) { if (!c.pit || c.hide || !(c.own ? ti === d.me : ti !== d.me && c.col === b.c)) continue; const dx = c.wx - b.x, dz = c.wz - b.z, D = Math.hypot(dx, dz), ah = dx * Math.cos(b.a) + dz * Math.sin(b.a), o = c.crew ? 1 : ah < 0 ? 1 - clamp((D - 1.6) / 3.4, 0, 1) : 1 - clamp((D - .9) / 3, 0, 1); if (c.crew) { t = c.crew.t; tyre = c.tire; nx = c.crew.nx || tyre; } if (o > out) out = o; b.go = !c.crew && ah >= 0 && D > .15; }
      const ca = Math.cos(b.a), sa = Math.sin(b.a), sd = w.side, tint = col(b.c).lerp(col("#8a9098"), .12);
      const put = (pose, X, Z, yaw, id, still) => { // Lokal: X = Fahrtrichtung, Z = Richtung Garage
        let px = X, pz = Z, a = yaw, p = pose, mv = 0; if (out < 1 && !still) { const e = ease(out, id % 5 * .05, .75 + id % 4 * .08); mv = e > .01 && e < .99; const hx = clamp(X * .6 + (id % 5 - 2) * .05, -.38, .38), hz = .74 + (id % 3) * .07; px = hx + (X - hx) * e; pz = hz + (Z - hz) * e; if (mv) { a = Math.atan2((Z - hz) * (b.go ? -1 : 1), (X - hx) * (b.go ? -1 : 1)); p = Math.floor(s.now / 130 + id) % 2 ? "runA" : "runB"; } else if (e < .5) { p = "stand"; a = -PI / 2 + (id % 7 - 3) * .15; } }
        const q = I["c_" + p]; if (cn[p] >= q.instanceMatrix.count) return; const Zs = pz * sd, x = b.x + ca * px - sa * Zs, z = b.z + sa * px + ca * Zs; q1.setFromAxisAngle(up, -(b.a + a * sd)); m2.compose(v1.set(x, hgt(x, z) + .036 + (mv ? Math.abs(Math.sin(s.now / 83 + id)) * .008 : 0), z), q1, s1.setScalar(H * (.96 + id % 4 * .02))); q.setMatrixAt(cn[p], m2); q.setColorAt(cn[p]++, tint); return m2; };
      const wheel = (X, Z, y, yaw, r, bw, c) => { const k = C.n * 4 + nw; if (nw >= 64) return; const Zs = Z * sd, x = b.x + ca * X - sa * Zs, z = b.z + sa * X + ca * Zs; q1.setFromAxisAngle(up, -(b.a + yaw * sd)); m2.compose(v1.set(x, hgt(x, z) + .036 + y, z), q1, s1.set(r * L0, r * L0, bw * L0)); I.wheel.setMatrixAt(k, m2); I.ring.setMatrixAt(k, m2); I.ring.setColorAt(k, tyreCol(c)); nw++; };
      if (out <= 0) { if (ti === d.me || ti % 2) for (let i = 0; i < 2; i++) put("stand", -.16 + i * .3, .72 + i * .06, -PI / 2 + (i ? -.5 : .4), i, 1); return; }
      const on = t >= 0, T0 = on ? t : b.go ? 1 : 0, rdy = on ? 0 : 1;
      C.M.wheels.forEach(([wx, wz, r, bw], k) => { const e = k * .012, X = wx * L0, sg = Math.sign(wz), hz = (Math.abs(wz) + bw * .5) * L0, face = -sg * PI / 2, fr = wx > 0 ? 1 : -1, tt = T0 - e;
        const back = ease(tt, .2, T_OFF) * (1 - ease(tt, T_ON, .6)) + ease(tt, .8, .87) + rdy * .6; put("gun", X, sg * (hz + H * .4 + back * .075), face, k);
        const hold = H * .27, reach = (X0, Z0) => Math.atan2(sg * hz * .96 - Z0, X - X0), carry = (id, dir, inn, has, col_) => { const X0 = X + dir * (.16 - .02 * inn), Z0 = sg * (hz + .2 - .13 * inn), a = reach(X0, Z0); put("carry", X0, Z0, a, id); if (has == null) return; const hx = X0 + Math.cos(a) * hold, hzz = Z0 + Math.sin(a) * hold; let da = a - face; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; wheel(X + (hx - X) * has, sg * Math.abs(wz) * L0 + (hzz - sg * Math.abs(wz) * L0) * has, r * L0 + (H * .3 - r * L0) * has, (da) * has, r, bw, col_); };
        const o1 = ease(tt, T_OFF, T_OFF + .1), i2 = ease(tt, T_ON - .1, T_ON); // altes Rad ab, neues Rad dran
        carry(4 + k, -fr, ease(tt, .14, .24) * (1 - ease(tt, T_OFF + .06, T_OFF + .2)), out < 1 ? null : tt > T_OFF ? o1 : null, tyre); carry(8 + k, fr, ease(tt, T_ON - .14, T_ON) * (1 - ease(tt, T_ON + .02, T_ON + .14)), out < 1 || tt >= T_ON ? null : 1 - i2, nx); });
      if (!endu) { const u = ease(T0, .03, .08) * (1 - ease(T0, .86, .93)), n5 = .5 * L0; put("jack", n5 + H * .72, (1 - u) * .3, PI, 12); put("jack", -n5 - H * .7 - (1 - u) * .05, (1 - u) * .22, 0, 13); for (const g of [1, -1]) put("hold", -.03 * L0, g * (.2 * L0 + H * .3 + (1 - u) * .07), -g * PI / 2, 14 + g); }
      else { const u = ease(T0, .05, .1) * (1 - ease(T0, .82, .88)); put("fuel", -.12 * L0, .2 * L0 + H * .5 + (1 - u) * .1, -PI / 2, 13); }
      const go = T0 > .93, Xb = .5 * L0 + (endu ? .14 : .3), Zb = .24, m = put("board", Xb, Zb, PI + .1, 16); if (m && out >= 1 && nl < 12) { I.lolly.setMatrixAt(nl, m); I.lolly.setColorAt(nl++, col(go ? "#22c55e" : "#e0261c")); }
    });
    for (const k of POSES) I["c_" + k].count = cn[k]; I.lolly.count = nl;
  }

  /* ---------- Partikel ---------- */
  const PN = hi ? 700 : 360, pa = {p: new Float32Array(PN * 3), c: new Float32Array(PN * 4), s: new Float32Array(PN), v: new Float32Array(PN * 3), l: new Float32Array(PN), m: new Float32Array(PN), k: new Uint8Array(PN)}; let pi = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.BufferAttribute(pa.p, 3)); pg.setAttribute("col", new T.BufferAttribute(pa.c, 4)); pg.setAttribute("size", new T.BufferAttribute(pa.s, 1));
  const pMat = new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {h: {value: 500}}, vertexShader: "attribute vec4 col;attribute float size;varying vec4 c;uniform float h;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=size*h/max(.1,-m.z);gl_Position=projectionMatrix*m;}", fragmentShader: "varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(c.rgb,c.a*(1.-d*d));}"});
  const pts = new T.Points(pg, pMat); pts.frustumCulled = false; pts.renderOrder = 30; scene.add(pts);
  const emit = (x, y, z, vx, vy, vz, life, size, r, g, b, a, kind = 0) => { const i = pi = (pi + 1) % PN; pa.p.set([x, y, z], i * 3); pa.v.set([vx, vy, vz], i * 3); pa.l[i] = pa.m[i] = life; pa.s[i] = size; pa.c.set([r, g, b, a], i * 4); pa.k[i] = kind; };
  function partStep(dt) { for (let i = 0; i < PN; i++) { if (pa.l[i] <= 0) { pa.s[i] = 0; continue; } pa.l[i] -= dt; const q = i * 3; pa.p[q] += pa.v[q] * dt; pa.p[q + 1] += pa.v[q + 1] * dt; pa.p[q + 2] += pa.v[q + 2] * dt; const f = Math.exp(-dt * 2.2); pa.v[q] *= f; pa.v[q + 2] *= f; if (pa.k[i] === 0) { pa.s[i] += dt * .55; pa.c[i * 4 + 3] *= Math.exp(-dt * 2.4); } else { pa.v[q + 1] -= dt * (pa.k[i] === 1 ? 5 : 1.1); } if (pa.l[i] <= 0) pa.s[i] = 0; } for (const k of ["position", "col", "size"]) pg.attributes[k].needsUpdate = true; }

  if (neu) { const m = new T.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: `varying vec2 v;void main(){vec2 q=(v-.5)*vec2(1.,.92);gl_FragColor=vec4(.0,.0,.01,smoothstep(.36,.78,length(q))*${flut ? ".75" : ".45"});}`}), q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = 1000; scene.add(q); }

  /* ---------- Kamera ---------- */
  const cp = new T.Vector3(0, 10, 10), ct = new T.Vector3(), dp = new T.Vector3(), dt_ = new T.Vector3(); let fov = 45, dfov = 45, cut = true, tcam = null, yaw = 0, mode = "", near2 = .06;
  const v1 = new T.Vector3(), v2 = new T.Vector3(), m1 = new T.Matrix4(), m2 = new T.Matrix4(), q1 = new T.Quaternion(), s1 = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  function fitAll(asp) { // schräge Gesamtansicht wie eine Arena
    const w = world, el = asp < 1.05 ? 1.02 : .86, tanV = Math.tan(21 * PI / 180), tanH = tanV * asp, dir = v1.set(0, Math.sin(el), Math.cos(el)).clone(), rt = new T.Vector3(1, 0, 0), u = new T.Vector3().crossVectors(dir, rt).normalize(); let D = 5; const c = new T.Vector3(w.cx, 0, w.cz);
    for (let i = 0; i < w.N; i += 10) { v2.set(w.X[i], 0, w.Z[i]).sub(c); const x = Math.abs(v2.dot(rt)) + 1.6, y = Math.abs(v2.dot(u)) + 2, z = v2.dot(dir); D = Math.max(D, x / tanH + z, y / tanV + z); } return [c, dir, D];
  }
  let tailed = false; const la = new T.Vector3(1, 0, 0);
  function camera(s, dt, focusCar, scale) {
    const w = world, asp = W / H, port = clamp((1.5 - asp) / 1, 0, 1); let m = s.cam, k = 7, near_ = .06, rigid = false; { const v = !(neu && (m === "me" || m === "lead") && s.intro == null); if (w.roofM) w.roofM.visible = v; w.archG.visible = v; } const gH = (x, z) => hgt(x, z);
    const chase = (c, D, h, ahead, f) => { const a = c.ya + s.orbit; v1.set(Math.cos(a), 0, Math.sin(a)); dp.set(c.wx - v1.x * D, c.wy + h, c.wz - v1.z * D); dp.y = Math.max(dp.y, gH(dp.x, dp.z) + .25); dt_.set(c.wx + v1.x * ahead, c.wy + .12, c.wz + v1.z * ahead); dfov = f; };
    if (s.intro != null) { const t = s.intro; if (t < 2.2) { const a = -.6 + t * .22, q = w.F(0, 0); dp.set(q.x + Math.cos(a + q.a) * (13 - t * 2), 7 - t * 1.2, q.z + Math.sin(a + q.a) * (13 - t * 2)); dp.y += gH(q.x, q.z); dt_.set(q.x, gH(q.x, q.z), q.z); dfov = 48; k = 3; m = "i0"; } else if (t < 5.6) { const u = clamp((t - 2.2) / 3.2, 0, 1), f = -(.4 + (1 - u) * s.field * .75) / w.TL, q = w.F(f + 1.1 / w.TL, -w.side * .78), g = w.F(f - .5 / w.TL, 0); dp.set(q.x, gH(q.x, q.z) + .42, q.z); dt_.set(g.x, gH(g.x, g.z) + .1, g.z); dfov = 52; k = 9; m = "i1"; } else if (focusCar) { const u = (t - 5.6) * .35; chase(focusCar, -1.35 + u * .2, .42, 0, 48); m = "i2"; } }
    else if (m === "all") { const [c, d, D] = fitAll(asp), z = D / s.zoom, a = s.orbit * .8; v1.copy(d).applyAxisAngle(up, a); dp.copy(c).addScaledVector(v1, z); dt_.copy(c); if (s.zoom > 1.05) { dt_.x += s.panX; dt_.z += s.panY; dp.x += s.panX; dp.z += s.panY; } dfov = 42; k = 5; near_ = 1; }
    else if (m === "onboard" && focusCar) { const c = focusCar, e = cars.M.eye, L = cars.L, back = e[0] * L - .02; v1.set(Math.cos(c.ya), 0, Math.sin(c.ya)); dp.set(c.wx + v1.x * back, c.wy + e[1] * L * 1.06 + .012, c.wz + v1.z * back); dt_.set(c.wx + v1.x * 3, c.wy + .1 + c.slope * 3, c.wz + v1.z * 3); dfov = 66; k = 60; near_ = .02; }
    else if (m === "pit" && s.pits) { const c = Math.floor(s.now / 9000) % 2, u = .5 + .26 * Math.sin(s.now / 7000), q = w.F(s.pitF(u - .07), w.side * (.35 + c * .2)), g = w.F(s.pitF(u + .02), w.side * 2.1); if (s.pitCar) { const a = w.F(s.pitCar.f - .55 / w.TL, w.side * .75), b = w.F(s.pitCar.f, w.side * 1.8); dp.set(a.x, gH(a.x, a.z) + .75, a.z); dt_.set(b.x, gH(b.x, b.z) + .12, b.z); dfov = 45; } else { dp.set(q.x, gH(q.x, q.z) + 1.15, q.z); dt_.set(g.x, gH(g.x, g.z) + .3, g.z); dfov = 58; } k = 2.5; }
    else if (m === "heli" && s.tgt) { const a = s.now / 14000 + s.orbit; dp.set(s.tgt.x + Math.cos(a) * 4.4, gH(s.tgt.x, s.tgt.z) + 4.6, s.tgt.z + Math.sin(a) * 4.4); dt_.set(s.tgt.x, gH(s.tgt.x, s.tgt.z), s.tgt.z); dfov = 46; k = 2.2; }
    else if (m === "tv" && s.tgt && s.fast) { dp.set(s.tgt.x + Math.sin(s.orbit) * 5, gH(s.tgt.x, s.tgt.z) + 5.4, s.tgt.z + Math.cos(s.orbit) * 5); dt_.set(s.tgt.x, gH(s.tgt.x, s.tgt.z), s.tgt.z); dfov = 44; k = 4; }
    else if (m === "tv" && s.tgt) { const g = s.tgt; v2.set(g.x, gH(g.x, g.z) + .12, g.z); const D = t => t.p.distanceTo(v2);
      // Kommt der eigene Wagen zum Stopp oder fährt er wieder los, bleibt die Kamera an der Box
      let pc = s.pitCar, near = null; if (!pc && w.boxes) { const c = s.cars.find(c => c.player && c.pit && !c.hide), b = w.boxes[trk.me]; if (c && b) { const dx = c.x / trk.TW - b.x, dz = c.y / trk.TW - b.z; if (Math.hypot(dx, dz) < (dx * Math.cos(b.a) + dz * Math.sin(b.a) < 0 ? 3.4 : 2.2)) { pc = b; near = [dx * .4, dz * .4]; } } }
      if (!!pc !== !!w.atBox) { w.atBox = !!pc; cut = true; tcam = null; }
      if (pc) { const a = w.F(pc.f - .55 / w.TL, w.side * .75); dp.set(a.x, gH(a.x, a.z) + .75, a.z); if (near) { const b = w.boxes[trk.me]; dt_.set(b.x + near[0], gH(b.x, b.z) + .12, b.z + near[1]); } else { const b = w.F(pc.f, w.side * 1.75); dt_.set(b.x, gH(b.x, b.z) + .12, b.z); } dfov = near ? 52 : 45; k = 6; } else { if (cut || !tcam || D(tcam) > 9.5) { const hid = t => { for (let j = 0; j < 10; j++) { const e = j / 9, x = lerp(g.x, t.p.x, e), z = lerp(g.z, t.p.z, e); for (const o of w.bld) if (Math.hypot(o.x - x, o.z - z) < .62) return true; } return false; }; let b = null, bs = 1e9; for (const t of w.tri) { const q = D(t); if (q > 9) continue; const ah = fr(t.f - g.f + .5) - .5, sc = Math.abs(q - 3.6) + (ah < 0 ? 5 : 0); if (sc < bs && !hid(t)) { bs = sc; b = t; } } if (b !== tcam) cut = true; tcam = b; } if (tcam) { dp.copy(tcam.p); dt_.copy(v2); dfov = clamp(2 * Math.atan(1.35 / Math.max(.6, D(tcam))) * 57.3 * (1 + port * .35), 13, 62); k = 14; } else { dp.set(g.x + 3, gH(g.x, g.z) + 2.6, g.z + 3); dt_.copy(v2); dfov = 46; } } }
    else if (focusCar && neu) { const c = focusCar, tH = Math.tan(14 * PI / 180) * asp, D = lerp(4.1, 2.5, port) / tH / Math.sqrt(s.zoom), el = .8, a = s.orbit * .8; if (cut) { la.set(Math.cos(c.ya), 0, Math.sin(c.ya)); } else la.lerp(v1.set(Math.cos(c.ya), 0, Math.sin(c.ya)), 1 - Math.exp(-dt * 1.2));
      dt_.set(c.wx + la.x * .9, c.wy, c.wz + la.z * .6); dp.set(dt_.x + Math.sin(a) * Math.cos(el) * D, dt_.y + Math.sin(el) * D, dt_.z + Math.cos(a) * Math.cos(el) * D); dfov = 28; k = 6; rigid = true; }
    else if (focusCar) { const c = focusCar, ca = Math.cos(c.ya), sa = Math.sin(c.ya), tail = s.cars.some(o => { if (o === c || o.hide || o.wx == null) return false; const x = o.wx - c.wx, z = o.wz - c.wz, l = -(x * ca + z * sa); return l > .5 && l < 1.9 && Math.abs(-x * sa + z * ca) < .4; }), z = Math.sqrt(s.zoom); chase(c, (tail ? 1.2 : 1.45) / z, (tail ? .96 : .72) / z, 1.25, 52 + port * 8); k = 5; if (tail === tailed) k = 7; tailed = tail; }
    if (m !== "all" && m !== "onboard" && s.intro == null) dfov = clamp(dfov / (m === "me" || m === "lead" ? 1 : Math.sqrt(s.zoom)), 8, 75);
    if (m !== mode) { cut = true; mode = m; }
    const e = cut ? 1 : 1 - Math.exp(-dt * k), et = cut ? 1 : 1 - Math.exp(-dt * k * 1.4); cp.lerp(dp, m === "tv" && !s.fast ? 1 : e); ct.lerp(dt_, et); if (rigid) cp.copy(ct).add(dp).sub(dt_); /* fester Blickwinkel, Kamera schwenkt nie */ fov += (dfov - fov) * (cut ? 1 : 1 - Math.exp(-dt * 5)); cut = false;
    if (near_ !== near2 || cam.fov !== fov || cam.aspect !== asp) { near2 = near_; cam.near = near_; cam.fov = fov; cam.aspect = asp; cam.far = m === "all" ? 700 : 420; cam.updateProjectionMatrix(); }
    cam.position.copy(cp); if (s.shake && m !== "all") cam.position.y += Math.sin(s.now / 23) * .002 * s.shake; cam.lookAt(ct); cam.updateMatrixWorld();
    const S = m === "all" ? Math.max(18, cp.distanceTo(ct) * .55) : clamp(cp.distanceTo(ct) * 1.1 + 3, 5, 16); v2.copy(ct); if (m !== "all") { cam.getWorldDirection(v1); v2.addScaledVector(v1, S * .25); } const sc = sunL.shadow.camera; if (Math.abs(sc.right - S) > S * .08) { sc.left = sc.bottom = -S; sc.right = sc.top = S; sc.near = 1; sc.far = 90; sc.updateProjectionMatrix(); }
    const tx = S * 2 / sunL.shadow.mapSize.x * 4; v2.x = Math.round(v2.x / tx) * tx; v2.z = Math.round(v2.z / tx) * tx; sunL.target.position.copy(v2); sunL.position.copy(v2).addScaledVector(sunDir, 45); fill.target.position.copy(v2); fill.position.copy(v2).add(v1.set(20, 14, -18)); fill.target.updateMatrixWorld(); sunL.target.updateMatrixWorld();
    scene.fog.near = m === "all" ? 200 : lerp(45, 16, uni.wet.value); scene.fog.far = m === "all" ? 600 : lerp(210, 95, uni.wet.value);
  }

  return {
    renderer: R, cam, scene,
    track(d) { if (trk && trk.key === d.key) return; if (world) world.dispose(); trk = d; world = build(d); skyKey = ""; cut = true; tcam = null; pa.l.fill(0); },
    cut() { cut = true; },
    quality(k) { qual = k; this.size(W, H, dprW); },
    // Schärfe: volle Auflösung des Bildschirms (mindestens 1,5-fach gerechnet), begrenzt durch die Pixelzahl
    size(w, h, dpr) { W = w; H = h; dprW = dpr; R.setPixelRatio(Math.max(.75, Math.min(Math.max(dpr, 1.5), 3, Math.sqrt((hi ? 3.4e6 : 1.9e6) / Math.max(1, w * h))) * qual)); R.setSize(w, h, false); pMat.uniforms.h.value = h * R.getPixelRatio(); },
    // s: {now, dt, cars:[{x,y,a,...}], cam, zoom, orbit, dark, dusk, wet, lights, go, sc, tgt, intro ...}
    frame(s) {
      if (!world) return; if (flut) s = {...s, dark: Math.max(s.dark, .82), dusk: .55}; const dt = clamp(s.dt, 0, .1), w = world, TW = trk.TW; uni.time.value = s.now / 1000 % 1000; uni.cheer.value += ((s.cheer || .25) - uni.cheer.value) * .05;
      if (s.carKey !== carKey) { carKey = s.carKey; buildCars({cls: s.cls, list: s.cars, livP: s.livP}); }
      if (late) { late = false; world.dispose(); world = build(trk); skyKey = ""; }
      sky(s.dark, s.dusk, s.wet); const C = cars, I = C.I, big = s.cam === "all" && s.intro == null ? clamp(cp.distanceTo(ct) / 26, 1, 2.3) : 1, L0 = C.L; let focus = null;
      const place = (c, i, mesh) => { const x = c.x / TW, z = c.y / TW, ca = Math.cos(c.a), sa = Math.sin(c.a), y0 = hgt(x, z), e = .25, sl = (hgt(x + ca * e, z + sa * e) - hgt(x - ca * e, z - sa * e)) / (2 * e), rl = (hgt(x - sa * e, z + ca * e) - hgt(x + sa * e, z - ca * e)) / (2 * e), L = L0 * big, ct_ = c.crew ? c.crew.t : -1, gy = y0 + .042 + (ct_ >= 0 ? .017 * ease(ct_, .06, .13) * (1 - ease(ct_, .84, .9)) : 0);
        const P0 = C.prev[i], sp = P0 ? Math.hypot(x - P0[0], z - P0[1]) : 0; let ya = c.a; if (P0) { let q = c.a - P0[2]; while (q > PI) q -= 2 * PI; while (q < -PI) q += 2 * PI; const e2 = sp > 3 || c.free ? 1 : 1 - Math.exp(-dt * 16); ya = P0[2] + q * e2; const turn = dt > 0 ? clamp(q * e2 / dt * .13, -.42, .42) : 0; C.st[i] += (turn - C.st[i]) * .2; } if (sp < 2) C.spin[i] -= sp / (.1 * L); const v = dt > 0 ? sp / dt : 0; C.prev[i] = [x, z, ya, v];
        c.wx = x; c.wz = z; c.wy = gy; c.ya = ya; c.slope = sl; c.v = v;
        const roll = C.st[i] * .1, cy = Math.cos(ya), sy = Math.sin(ya); v1.set(cy, sl, sy).normalize(); v2.set(-sy, rl + roll, cy).normalize(); const ux = s1.crossVectors(v2, v1).normalize(); m1.makeBasis(v1, ux, v2.crossVectors(v1, ux)); m1.scale(new T.Vector3(L, L, L)); m1.setPosition(x, gy, z);
        mesh.matrix.copy(m1); mesh.matrixWorldNeedsUpdate = true; mesh.visible = true; I.dark.setMatrixAt(i, m1); if (I.shad) I.shad.setMatrixAt(i, m1); if (C.M.head) { const h = C.M.head; m2.makeScale(h[2], h[2], h[2]).setPosition(h[0], h[1], 0).premultiply(m1); I.head.setMatrixAt(i, m2); }
        C.M.wheels.forEach(([wx, wz, r, b], k) => { q1.setFromAxisAngle(up, k < 2 ? -C.st[i] : 0); m2.compose(v1.set(wx, r, wz), q1, s1.set(r, r, b)); if (ct_ > T_OFF + k * .012 && ct_ < T_ON + k * .012) { I.wheel.setMatrixAt(i * 4 + k, ZERO); I.ring.setMatrixAt(i * 4 + k, ZERO); return; } const sp2 = new T.Matrix4().makeRotationZ(C.spin[i]); m2.multiply(sp2).premultiply(m1); I.wheel.setMatrixAt(i * 4 + k, m2); I.ring.setMatrixAt(i * 4 + k, m2); });
        C.M.tails.forEach((t, k) => { m2.makeScale(1 + (c.brake ? .5 : 0), 1, 1).setPosition(t[0], t[1], t[2]).premultiply(m1); I.tail.setMatrixAt(i * 2 + k, s.dark > .1 || s.wet > .15 || c.brake ? m2 : ZERO); }); I.beam.setMatrixAt(i, s.dark > .05 && !c.dnf ? m1 : ZERO);
        if (big === 1 && !c.pit) { if (s.wet > .15 && v > 2 && Math.random() < s.wet * .8) for (const o of [.18, -.18]) emit(x - cy * .34 - sy * o, gy + .05, z - sy * .34 + cy * o, cy * v * .5 + (Math.random() - .5) * .3, .5 + Math.random() * .5, sy * v * .5 + (Math.random() - .5) * .3, .7, .22, .8, .86, .92, .2 * s.wet); if (c.stall && Math.random() < .7) emit(x, gy + .05, z, (Math.random() - .5) * .8, .35, (Math.random() - .5) * .8, 1.1, .25, .92, .93, .95, .4); if (c.boost && Math.random() < .8) emit(x - cy * .33, gy + .03, z - sy * .33, cy * v * .4 + (Math.random() - .5), .4 + Math.random() * .8, sy * v * .4 + (Math.random() - .5), .35, .03, 1, .75, .3, 1, 1); } };
      C.I.beam.material.opacity = s.dark * .42; let mk = 0;
      s.cars.forEach((c, i) => { if (c.hide) { C.bodies[i].visible = false; for (const [q, m] of [[I.dark, 1], [I.head, 1], [I.wheel, 4], [I.ring, 4], [I.tail, 2], [I.beam, 1], ...(I.shad ? [[I.shad, 1]] : [])]) for (let k = 0; k < m; k++) q.setMatrixAt(i * m + k, ZERO); C.prev[i] = null; return; }
        place(c, i, C.bodies[i]); for (let k = 0; k < 4; k++) I.ring.setColorAt(i * 4 + k, tyreCol(c.crew && c.crew.t > .5 && c.crew.nx || c.tire)); if (c.player) { focus = focus || c; if (s.cam !== "onboard" && !c.crew) { const p = (1 + .06 * Math.sin(s.now / 220)) * big; m2.makeScale(p * L0 * 1.25, 1, p * L0 * 1.25).setPosition(c.wx, c.wy + .008, c.wz); I.mark.setMatrixAt(mk++, m2); } }
      });
      if (I.c_gun) crews(s, I, big);
      const F = s.focus != null ? s.cars[s.focus] : focus, i = C.n - 1; if (s.sc) place({...s.sc, col: "#ffd21f"}, i, C.sc); else { C.sc.visible = false; for (const [q, m] of [[I.dark, 1], [I.head, 1], [I.wheel, 4], [I.ring, 4], [I.tail, 2], [I.beam, 1], ...(I.shad ? [[I.shad, 1]] : [])]) for (let k = 0; k < m; k++) q.setMatrixAt(i * m + k, ZERO); }
      if (I.shad) I.shad.count = C.n; I.dark.count = I.head.count = I.beam.count = C.n; I.wheel.count = I.ring.count = C.n * 4 + (I.c_gun ? nw : 0); I.tail.count = C.n * 2; I.mark.count = mk; if (!C.M.head) I.head.count = 0; for (const q of Object.values(I)) { q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
      w.lampM.forEach((l, k) => l.forEach(m => m.color.set(s.go ? "#35f07a" : k < s.lights ? "#ff2a1a" : "#2a0d0b"))); w.balloons.forEach((b, k) => { b.position.y += Math.sin(s.now / 2600 + k * 2) * .0025; b.visible = s.dark < .6; });
      if (s.confetti && Math.random() < .9) { const q = w.F(-.3 / w.TL, 0); for (let k = 0; k < 3; k++) { const c = col(CROWD[Math.floor(Math.random() * 7)]); emit(q.x + (Math.random() - .5) * 3, hgt(q.x, q.z) + 1.6 + Math.random(), q.z + (Math.random() - .5) * 3, (Math.random() - .5), .4, (Math.random() - .5), 2.6, .045, c.r, c.g, c.b, 1, 2); } }
      partStep(dt); s.shake = F ? clamp(F.v / 10, 0, 1.4) : 0; camera(s, dt, F, big); R.render(scene, cam);
    },
    project(x, y, h = 0) { const X = x / trk.TW, Z = y / trk.TW; v1.set(X, hgt(X, Z) + h, Z).project(cam); return [(v1.x + 1) / 2 * W, (1 - v1.y) / 2 * H, v1.z < 1 && v1.z > -1, cam.position.distanceTo(v2.set(X, hgt(X, Z) + h, Z))]; },
    dispose() { if (world) world.dispose(); R.dispose(); }
  };
}
const TC = {}; const tyreCol = t => TC[t] || (TC[t] = col(TYRE[t] || "#ffd21f"));
