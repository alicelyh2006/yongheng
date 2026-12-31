/* The page is a set of stops. Each stop is ordinary HTML; behind it, one picture of a room is drawn
   on a canvas and the view zooms from place to place as the page scrolls.
   All positions are fractions (0 to 1) of the whole room picture: [left, top, width, height]. */

const ROOMS = {
  wide: {
    ratio: 2560 / 1528,
    // close-up pictures and the part of the room they cover
    details: { shelf: [0.62, 0.24, 0.38, 0.44], wall: [0.15, 0.02, 0.41, 0.54], table: [0.58, 0.64, 0.22, 0.18], crumbs: [0.49, 0.13, 0.095, 0.2] },
    // focus: what must be seen. at: where on the screen it goes
    views: {
      home: { focus: [0, 0, 0.64, 1], at: [0, 0, 1, 1] },
      shelf: { focus: [0.655, 0.3, 0.125, 0.26], at: [0.03, 0.06, 0.44, 0.9] },
      nightjar: { focus: [0.3565, 0.1605, 0.1355, 0.1165], at: [0.51, 0.2, 0.46, 0.6] },
      city: { focus: [0.3555, 0.293, 0.168, 0.112], at: [0.505, 0.2, 0.47, 0.6] },
      crumbs: { focus: [0.503, 0.157, 0.068, 0.15], at: [0.55, 0.15, 0.4, 0.7] },
      night: { focus: [0, 0, 0.64, 1], at: [0, 0, 1, 1] },
    },
    screens: {
      nightjar: [0.36452, 0.17406, 0.12004, 0.0905],
      city: [0.36302, 0.30982, 0.10504, 0.08045],
      crumbs: [0.51007, 0.16903, 0.05402, 0.1257],
      soon: [0.48982, 0.33056, 0.02551, 0.05908],
    },
    books: {
      about: [0.68327, 0.37078, 0.01398, 0.0758],
      work: [0.69764, 0.37344, 0.01398, 0.07314],
      education: [0.71201, 0.36945, 0.01398, 0.07713],
      skills: [0.72638, 0.37477, 0.01398, 0.07181],
      languages: [0.68375, 0.46123, 0.03033, 0.07582],
    },
    candle: [0.7425, 0.709],
    // the paper seen from above, at the end of the camera move (MOVE, in room-move.js)
    paper: { focus: [0.115, 0.16, 0.34, 0.68], at: [0.05, 0.1, 0.4, 0.8] },
  },
  tall: {
    ratio: 2480 / 2682,
    details: { shelf: [0.66, 0.36, 0.26, 0.34], wall: [0.08, 0.28, 0.34, 0.26], table: [0.58, 0.66, 0.24, 0.14], crumbs: [0.3, 0.3, 0.12, 0.15] },
    views: {
      home: { focus: [0.045, 0.28, 0.435, 0.58], at: [0.045, 0.3, 0.91, 0.6] },
      shelf: { focus: [0.7, 0.45, 0.19, 0.155], at: [0.05, 0.05, 0.9, 0.4] },
      nightjar: { focus: [0.1165, 0.3245, 0.183, 0.0855], at: [0.05, 0.05, 0.9, 0.26] },
      city: { focus: [0.1205, 0.422, 0.168, 0.08], at: [0.05, 0.05, 0.9, 0.26] },
      crumbs: { focus: [0.3139, 0.322, 0.0914, 0.1092], at: [0.05, 0.035, 0.9, 0.3] },
      night: { focus: [0.045, 0.28, 0.435, 0.58], at: [0.045, 0.262, 0.91, 0.6] },
    },
    screens: {
      nightjar: [0.12607, 0.33341, 0.16382, 0.06817],
      city: [0.13016, 0.43111, 0.14744, 0.06211],
      crumbs: [0.32469, 0.33246, 0.06962, 0.08899],
      soon: [0.32367, 0.45223, 0.03072, 0.03882],
    },
    books: {
      about: [0.73486, 0.47541, 0.01899, 0.05686],
      work: [0.75439, 0.4774, 0.01899, 0.05486],
      education: [0.77392, 0.47441, 0.01899, 0.05786],
      skills: [0.79345, 0.4784, 0.01899, 0.05387],
      languages: [0.73551, 0.54325, 0.04122, 0.05687],
    },
    candle: [0.7775, 0.7164],
    paper: { focus: [0.24, 0.07, 0.52, 0.43], at: [0.1, 0.04, 0.8, 0.44] },
  },
};

const canvas = document.querySelector("#room");
const stage = document.querySelector(".stage");
const candle = document.querySelector(".candle");
const stops = [...document.querySelectorAll(".stop")];
const books = [...document.querySelectorAll(".books button")];
const menuLinks = [...document.querySelectorAll(".menu a")];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// how far back things stand in the room, seen from the paper on the table (metres)
const WALL = 1.734, CANDLE = 0.13;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const glide = (t) => t * t * t * (t * (6 * t - 15) + 10);
// gets going gently, keeps one steady speed, and slows down gently; a: the share spent on each end
function steady(t, a) {
  const up = (x) => a * x * x * x * (1 - x / 2) / (1 - a);
  return t <= 0 ? 0 : t >= 1 ? 1 : t < a ? up(t / a) : t > 1 - a ? 1 - up((1 - t) / a) : (t - a / 2) / (1 - a);
}
// joins the parts of a move into one: each speeds up exactly while the one before it slows down, so the whole
// keeps the same speed. lengths: how much the picture moves in each part, soft: how long the joins take
function joined(lengths, t, soft) {
  const k = (1 - soft) / lengths.reduce((a, b) => a + b, 1e-9);
  let from = 0;
  return lengths.map((n) => { const start = from, time = n * k + soft; from += n * k; return steady((t - start) / time, Math.min(0.5, soft / time)); });
}
const TURN = 1.6; // the film zooms and turns, so it moves the picture this much more than a plain zoom

let room, roomName, W = 0, H = 0, screenH = 0, marks = [];
let shown = null; // the scroll position being drawn; it follows the real one smoothly
let last = 0, running = false;

/* ---------- painter: puts pictures on the canvas, with the graphics card when there is one ---------- */
function glPainter() {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return null;
  let place, tint, textures, program, film, print, at;
  const setUp = () => {
    textures = new Map();
    const build = (vertex, fragment) => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, code]) => {
        const sh = gl.createShader(type); gl.shaderSource(sh, code); gl.compileShader(sh); gl.attachShader(p, sh);
      });
      gl.linkProgram(p);
      return p;
    };
    program = build(`#version 300 es
      uniform vec4 box; out vec2 uv;
      void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 p = box.xy + uv * box.zw; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`, `#version 300 es
      precision mediump float; uniform sampler2D img; uniform float alpha; in vec2 uv; out vec4 c;
      void main() { c = texture(img, uv) * alpha; }`);
    // the camera move: for every dot on screen, find where the same spot of the room sits in the two filmed
    // pictures nearest to this moment, using how far away things are (the map under each picture)
    film = build(`#version 300 es
      uniform vec4 view; out vec2 uv;
      void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); uv = view.xy + p * view.zw; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`, `#version 300 es
      precision highp float; uniform sampler2D a, b; uniform mat3 turnA, turnB; uniform vec3 moveA, moveB; uniform vec2 px; uniform float part, alpha; in vec2 uv; out vec4 c;
      vec4 look(sampler2D t, mat3 turn, vec3 move) {
        vec2 q = uv, off;
        for (int i = 0; i < 7; i++) {
          vec2 d = clamp(q, px * 2., 1. - px * 2.);
          vec3 h = turn * vec3(q, 1) + move * textureLod(t, vec2(d.x * .5, (2. + d.y) / 3.), 0.).r;
          off = uv - h.xy / h.z; q += off;
        }
        vec2 o = max(max(-q, q - 1.), 0.);
        q = clamp(q, px, 1. - px);
        // spots that were hidden or outside that picture count less
        return vec4(textureLod(t, vec2(q.x, q.y * 2. / 3.), 0.).rgb, 1. / (1. + 4e5 * dot(off, off) + 4e4 * dot(o, o)));
      }
      void main() {
        vec4 p = look(a, turnA, moveA), q = look(b, turnB, moveB);
        float u = p.a * (1. - part) + 1e-5, v = q.a * part;
        vec2 o = max(-uv, uv - 1.); // past the edge of the film, the room picture shows
        c = vec4((p.rgb * u + q.rgb * v) / (u + v), 1) * alpha * (1. - smoothstep(0., .03, max(o.x, o.y)));
      }`);
    // a picture hanging in the filmed room, given where its four corners are
    print = build(`#version 300 es
      uniform vec4 view; uniform vec3 corners[4]; out vec2 uv;
      void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 p = corners[gl_VertexID]; vec2 s = (p.xy - view.xy * p.z) / view.zw; gl_Position = vec4(s.x * 2. - p.z, p.z - s.y * 2., 0, p.z); }`, `#version 300 es
      precision mediump float; uniform sampler2D img; uniform float alpha; in vec2 uv; out vec4 c;
      void main() { c = texture(img, uv) * alpha; }`);
    at = {};
    ["view", "corners", "alpha"].forEach((n) => { at["print " + n] = gl.getUniformLocation(print, n); });
    ["view", "a", "b", "turnA", "turnB", "moveA", "moveB", "px", "part", "alpha"].forEach((n) => { at[n] = gl.getUniformLocation(film, n); });
    gl.useProgram(program);
    place = gl.getUniformLocation(program, "box"); tint = gl.getUniformLocation(program, "alpha");
    gl.enable(gl.BLEND); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  };
  setUp();
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { setUp(); wake(true); });
  const upload = (src, plain) => {
    const t = gl.createTexture(); textures.set(src, t);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (!plain) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, plain ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  return {
    prepare: upload,
    forget(src) { gl.deleteTexture(textures.get(src)); textures.delete(src); },
    clear() { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.894, 0.816, 0.706, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
    draw(src, x, y, w, h, alpha, multiply) {
      if (!textures.has(src)) upload(src); else gl.bindTexture(gl.TEXTURE_2D, textures.get(src));
      gl.blendFunc(multiply ? gl.DST_COLOR : gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(place, x / W, y / H, w / W, h / H); gl.uniform1f(tint, alpha);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    // a, b: { src, turn, move } for the pictures on either side of this moment, part: how far from a to b
    film(a, b, part, v, alpha) {
      gl.useProgram(film);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textures.get(b.src));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textures.get(a.src));
      gl.uniform1i(at.a, 0); gl.uniform1i(at.b, 1);
      gl.uniform4f(at.view, v.x, v.y, v.w, v.h); gl.uniform2f(at.px, 1 / a.src.width, 1.5 / a.src.height);
      gl.uniformMatrix3fv(at.turnA, true, a.turn); gl.uniformMatrix3fv(at.turnB, true, b.turn);
      gl.uniform3fv(at.moveA, a.move); gl.uniform3fv(at.moveB, b.move);
      gl.uniform1f(at.part, part); gl.uniform1f(at.alpha, alpha);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(program);
    },
    print(src, corners, v, alpha) {
      if (!textures.has(src)) upload(src); else gl.bindTexture(gl.TEXTURE_2D, textures.get(src));
      gl.useProgram(print);
      gl.uniform4f(at["print view"], v.x, v.y, v.w, v.h); gl.uniform3fv(at["print corners"], corners.flat()); gl.uniform1f(at["print alpha"], alpha);
      gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(program);
    },
  };
}
function plainPainter() {
  const ctx = canvas.getContext("2d", { alpha: false });
  return {
    prepare() {}, forget() {},
    clear() { ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); ctx.imageSmoothingQuality = "high"; ctx.fillStyle = "#e4d0b4"; ctx.fillRect(0, 0, W, H); },
    draw(src, x, y, w, h, alpha, multiply) {
      ctx.globalAlpha = alpha; ctx.globalCompositeOperation = multiply ? "multiply" : "source-over";
      ctx.drawImage(src, x, y, w, h);
    },
    film(a, b, part, v, alpha) { // without the graphics card: just the nearest picture
      const { src } = part < 0.5 ? a : b, h = src.height * 2 / 3;
      ctx.globalAlpha = alpha; ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(src, v.x * src.width, v.y * h, v.w * src.width, v.h * h, 0, 0, W, H);
    },
    print(src, corners, v, alpha) {
      if (corners.some((c) => c[2] <= 0)) return;
      const [a, b, c] = corners.map(([x, y, z]) => [(x / z - v.x) / v.w * W, (y / z - v.y) / v.h * H]);
      ctx.save(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = "multiply";
      ctx.transform((b[0] - a[0]) / src.width, (b[1] - a[1]) / src.width, (c[0] - a[0]) / src.height, (c[1] - a[1]) / src.height, a[0], a[1]);
      ctx.drawImage(src, 0, 0); ctx.restore();
    },
  };
}
const painter = glPainter() || plainPainter();

/* ---------- pictures ---------- */
const pictures = {};
function picture(path) {
  if (!pictures[path]) {
    const p = pictures[path] = { img: null, ready: false };
    // unpacked away from the page itself, which also works in a background tab; a plain image is the fallback
    p.loaded = fetch(path).then((r) => { if (!r.ok) throw r; return r.blob(); }).then((b) => createImageBitmap(b))
      .catch(() => { const img = new Image(); img.src = path; return img.decode().then(() => img); })
      .then((src) => { p.img = src; p.ready = true; painter.prepare(src); wake(true); })
      .catch(() => {}); // a missing picture leaves the one underneath showing
  }
  return pictures[path];
}
const roomPicture = (name) => picture(`images/room/${name}.webp`);
function loadRest() {
  const n = roomName;
  [`${n}-shelf`, `${n}-wall`, `${n}-crumbs`, `${n}-table`, `${n}-paper`, `${n}-night`].forEach(roomPicture);
  Promise.all([`${n}-shelf`, `${n}-night`].map((f) => roomPicture(f).loaded)).then(() => loadFilm(n));
}

/* ---------- the camera move over the table ----------
   A short run of pictures, filmed on a path from the front of the room to above the table. Each has a map of
   how far away everything is, so the view at any moment in between is worked out rather than blended. */
const films = {};
function loadFilm(name) {
  if (films[name]) return;
  films[name] = MOVE[name].cams.map((_, i) => {
    const f = { file: null, bitmap: null, busy: false };
    fetch(`images/room/move-${name}/${String(i).padStart(2, "0")}.webp`, { priority: "low" })
      .then((r) => r.ok ? r.blob() : null).then((b) => { f.file = b; wake(true); }).catch(() => {});
    return f;
  });
}
// keep only the pictures around the current moment unpacked, to stay light on memory, nearest ones first
let unpacking = 0;
function unpackFilm(s) {
  const film = films[roomName];
  if (!film) return;
  film.forEach((f, i) => { if (Math.abs(i - s) > 11 && f.bitmap) { painter.forget(f.bitmap); f.bitmap.close(); f.bitmap = null; } });
  film.map((f, i) => [Math.abs(i - s), f]).filter(([far, f]) => far < 9 && f.file && !f.bitmap && !f.busy).sort((a, b) => a[0] - b[0])
    .slice(0, Math.max(0, 3 - unpacking)).forEach(([, f]) => {
      f.busy = true; unpacking++;
      createImageBitmap(f.file).then((b) => { f.bitmap = b; painter.prepare(b, true); }).catch(() => { f.file = null; })
        .finally(() => { f.busy = false; unpacking--; wake(true); });
    });
}
const times = (a, b) => a.map((_, n) => { const q = n - (n % 3), c = n % 3; return a[q] * b[c] + a[q + 1] * b[c + 3] + a[q + 2] * b[c + 6]; });
function undo([a, b, c, d, e, f, g, h, i]) {
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x / D);
}
// where the camera is at moment s: a smooth curve through the filmed positions
function cameraAt(cams, s) {
  const i = Math.min(Math.floor(s), cams.length - 2), f = s - i, b = cams[i], c = cams[i + 1];
  return b.map((q, n) => {
    const r = c[n], p = i ? cams[i - 1][n] : 2 * q - r, o = i + 2 < cams.length ? cams[i + 2][n] : 2 * r - q;
    return q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - o + f * (3 * (q - r) + o - p)));
  });
}
const turnOf = (c) => [c[0], c[1], c[2], c[4], c[5], c[6], c[8], c[9], c[10]], moveOf = (c) => [c[3], c[7], c[11]];
// the camera barely moves while the film fades in over the room picture, and while it fades out into the final
// picture of the paper, so the two never show side by side
function moment(film) {
  const hold = (f) => 1.02 * f * f / (f + 0.01);
  return film < 0.5 ? hold(film) : 1 - hold(1 - film);
}
function drawFilm(m, v, alpha) {
  const film = films[roomName], { cams, near } = MOVE[roomName], end = cams.length - 1;
  let s = m * end;
  if (!film) return false;
  let lo = Math.min(Math.floor(s), end - 1), hi = lo + 1;
  while (lo >= 0 && !film[lo].bitmap) lo--;
  while (hi <= end && !film[hi].bitmap) hi++;
  if (lo < 0) lo = hi; if (hi > end) hi = lo;
  if (!film[lo]?.bitmap) return false;
  // a picture can only be turned a little: if the right ones are not ready yet, stay close to the nearest one
  if (hi - lo > 3 || lo === hi) { const n = s - lo < hi - s ? lo : hi; s = clamp(s, n - 1, n + 1); lo = hi = n; }
  const now = cameraAt(cams, clamp(s, 0, end));
  const from = (i) => { // from picture i to this moment
    const turn = times(turnOf(now), undo(turnOf(cams[i]))), o = moveOf(cams[i]), n = moveOf(now);
    return { src: film[i].bitmap, turn, move: n.map((x, q) => (x - turn[q * 3] * o[0] - turn[q * 3 + 1] * o[1] - turn[q * 3 + 2] * o[2]) * near[i]) };
  };
  painter.film(from(lo), from(hi), hi > lo ? clamp((s - lo) / (hi - lo)) : 0, v, alpha);
  return true;
}
// where the move begins: the film's first picture is a part of the room picture (start)
function startView() {
  const f = frame(room.paper, MOVE[roomName].ratio), [x, y, w, h] = MOVE[roomName].start;
  return { x: x + f.x * w, y: y + f.y * h, w: f.w * w, h: f.h * h };
}
// the part of the film that covers the same place as a part of the room picture
function filmView(v) {
  const [x, y, w, h] = MOVE[roomName].start;
  return { x: (v.x - x) / w, y: (v.y - y) / h, w: v.w / w, h: v.h / h };
}
// follows places in the room picture through the film: where they are at moment m, as [x * z, y * z, z]
function inFilm(points, back, m) {
  const { cams, start } = MOVE[roomName], first = undo(turnOf(cams[0])), now = cameraAt(cams, m * (cams.length - 1));
  const put = (t, v) => [0, 3, 6].map((q) => t[q] * v[0] + t[q + 1] * v[1] + t[q + 2] * v[2]);
  const eye = put(first, moveOf(cams[0])), turn = turnOf(now), move = moveOf(now);
  return points.map(([x, y]) => {
    const ray = put(first, [(x - start[0]) / start[2], (y - start[1]) / start[3], 1]), far = (back + eye[1]) / ray[1];
    return put(turn, ray.map((r, n) => r * far - eye[n])).map((q, n) => q + move[n]);
  });
}
const viewOf = (name) => name === "paper" ? startView() : name === "intro" ? intro.view : frame(room.views[name], room.ratio);
// from any view of the room down to the paper (t = 0 to 1). The film rises, turns and zooms all at once, and it is
// already under way while the view is still coming out of the last stop, so nothing stops in between
function approach(from, t) {
  const to = startView(), far = Math.abs(Math.log(from.w / to.w)) + Math.hypot(from.x + from.w / 2 - to.x - to.w / 2, from.y + from.h / 2 - to.y - to.h / 2) / Math.max(from.w, to.w);
  const [out, down] = joined([far, MOVE[roomName].zoom * TURN], t, 0.36);
  return { v: zoom(from, to, out), film: down };
}

/* ---------- views ---------- */
// the part of a picture to show so that `focus` sits at `at` on the screen, never past the picture's edge
function frame({ focus: f, at: s }, ratio) {
  const k = ratio / (W / H); // view height = view width * k
  const w = Math.min(Math.max(f[2] / s[2], f[3] / (s[3] * k)), 1, 1 / k);
  return hold({ cx: f[0] + f[2] / 2 - w * (s[0] + s[2] / 2 - 0.5), cy: f[1] + f[3] / 2 - w * k * (s[1] + s[3] / 2 - 0.5), w }, k);
}
function hold(v, k) {
  const w = Math.min(v.w, 1, 1 / k), h = w * k;
  return { w, h, x: clamp(v.cx - w / 2, 0, 1 - w), y: clamp(v.cy - h / 2, 0, 1 - h), cx: v.cx, cy: v.cy };
}
// one straight, steady zoom: a fixed point of the room stays still on screen the whole way
function zoom(a, b, e) {
  const w = Math.exp(mix(Math.log(a.w), Math.log(b.w), e));
  const s = Math.abs(b.w - a.w) > 1e-3 ? (w - a.w) / (b.w - a.w) : e;
  return { x: mix(a.x, b.x, s), y: mix(a.y, b.y, s), w, h: mix(a.h, b.h, s) };
}
// between stops the view slides across and opens up only as much as the distance needs: pulling far back and
// closing in again at every stop makes people dizzy
function travel(here, there, t) {
  const a = viewOf(here), b = viewOf(there), e = steady(t, 0.35);
  return here === "home" || here === "intro" ? zoom(a, b, e) : soften(arc(a, b)).at(e);
}

function place(img, r, v, alpha = 1, multiply = false) {
  if (alpha > 0) painter.draw(img, ((r[0] - v.x) / v.w) * W, ((r[1] - v.y) / v.h) * H, (r[2] / v.w) * W, (r[3] / v.h) * H, alpha, multiply);
}
// the words in the small empty frame
const soon = document.createElement("canvas");
soon.width = 512; soon.height = 720;
function writeSoon() {
  const c = soon.getContext("2d");
  c.clearRect(0, 0, 512, 720);
  c.fillStyle = "#43292b"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = '700 88px "Bricolage Grotesque", Arial, sans-serif';
  ["More", "projects", "coming", "soon"].forEach((line, j) => c.fillText(line, 256, 360 + (j - 1.5) * 106));
  painter.prepare(soon);
}
// what hangs in the project frames: a little drawing and the name, side by side in the wide frames
function poster(src, lines, colour, wide) {
  const sheet = document.createElement("canvas"), c = sheet.getContext("2d"), art = new Image();
  [sheet.width, sheet.height] = wide ? [1600, 724] : [1040, 1444];
  const print = () => {
    c.clearRect(0, 0, sheet.width, sheet.height);
    c.fillStyle = colour; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = `700 ${wide ? 172 : 168}px "Bricolage Grotesque", Arial, sans-serif`;
    if (!wide) {
      if (art.naturalWidth) c.drawImage(art, 170, 250, 700, 700);
      lines.forEach((line, j) => c.fillText(line, 520, 1130 + j * 170));
    } else { // the drawing and the words are centred together
      const words = Math.max(...lines.map((line) => c.measureText(line).width)), size = 540, left = (1600 - size - 70 - words) / 2;
      if (art.naturalWidth) c.drawImage(art, left, (724 - size) / 2, size, size);
      c.textAlign = "left";
      lines.forEach((line, j) => c.fillText(line, left + size + 70, 420 + (j - (lines.length - 1) / 2) * 170));
    }
    painter.prepare(sheet);
  };
  art.onload = () => { print(); wake(true); };
  art.src = src;
  return { sheet, print };
}
const posters = {
  nightjar: poster("images/projects/bird.svg", ["NightJar"], "#454b7a", true),
  city: poster("images/projects/cone.svg", ["AI City", "Guardian"], "#8a4312", true),
  crumbs: poster("images/crumbs/cookie.svg", ["Crumbs"], "#5c381e", false),
};
const printPosters = () => Object.values(posters).forEach((p) => p.print());
const WHOLE = [0, 0, 1, 1];

function measure() {
  W = stage.clientWidth; H = stage.clientHeight; screenH = innerHeight;
  const name = W / H < 1.05 ? "tall" : "wide";
  if (name !== roomName) {
    roomName = name; room = ROOMS[name];
    roomPicture(name).loaded.then(loadRest);
  }
  const dpr = Math.min(devicePixelRatio || 1, 2, 2800 / Math.max(W, H));
  const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  stops.forEach((s) => {
    const pin = s.querySelector(".pin");
    pin.style.setProperty("--top", Math.min(0, screenH - pin.offsetHeight) + "px");
  });
  // the view holds from the moment a card starts to come in until it has completely left
  marks = stops.map((s) => {
    const top = s.getBoundingClientRect().top + scrollY, rest = Math.max(top, top + s.offsetHeight - screenH);
    const card = s.querySelector(".notes") || s.querySelector(".card"), pin = s.querySelector(".pin");
    const m = { el: s, pin, view: s.dataset.view, top, rest, from: top, to: rest };
    if (card) {
      m.from = top - screenH + card.offsetTop - 10;
      m.to = top + s.offsetHeight - pin.offsetHeight + card.offsetTop + card.offsetHeight + 30;
    }
    return m;
  }).flatMap((m) => m.view === "shelf" ? introFirst(m) : m);
  wake(true);
}

/* ---------- the introduction ----------
   About me starts close to its card, then the view pulls back until the books can be pressed. The card moves
   with the room, from the middle of the screen to its place beside the shelf, and the slip under it goes along. */
const notes = document.querySelector(".notes"), aboutCard = notes.querySelector(".card");
let intro = null; // where the card rests beside the shelf, and the close view of it
function introFirst(shelf) {
  const { el, pin, top } = shelf, w = aboutCard.offsetWidth, h = aboutCard.offsetHeight, rise = Math.min(0, screenH - pin.offsetHeight);
  const cx = notes.offsetLeft + w / 2, cy = notes.offsetTop + rise + h / 2;
  notes.style.transformOrigin = `${w / 2}px ${h / 2}px`;
  const grow = clamp(Math.min((roomName === "wide" ? 0.68 * W : W - 24) / w, (H - 170) / h), 1, 1.25), closer = Math.max(grow, 1.2); // only a little closer: this zoom comes straight after the opening one
  const k = room.ratio / (W / H), far = frame(room.views.shelf, room.ratio), x = far.x + cx / W * far.w, y = far.y + cy / H * far.h;
  intro = { cx, cy, x, y, far, grow, closer, view: hold({ cx: x, cy: y, w: far.w / closer }, k) };
  // near the edge of the picture the view cannot centre the card by itself: this is what is missing
  const edge = cardAt(intro.view);
  intro.shift = [W / 2 - cx - edge.dx, H / 2 - cy - edge.dy];
  const near = cardAt(intro.view);
  return [
    { el, pin, view: "intro", top, rest: top + 0.3 * screenH, from: top - screenH + (cy + near.dy - h * near.size / 2 - rise) - 10, to: Math.max(top + 0.4 * screenH, top - rise + 0.2 * screenH) },
    { ...shelf, top: top + 1.4 * screenH, from: top + 1.35 * screenH },
  ];
}
function cardAt(v) {
  const { cx, cy, x, y, far, grow, closer, shift = [0, 0] } = intro, near = Math.log(far.w / v.w) / Math.log(closer);
  return { dx: (x - v.x) / v.w * W - cx + shift[0] * near, dy: (y - v.y) / v.h * H - cy + shift[1] * near, size: grow ** near };
}
function placeCard(at) {
  const j = marks.findIndex((m) => m.view === "intro"), shelfNext = at.here === "intro" && at.t > 0;
  const { dx, dy, size } = cardAt(at.i <= j && !shelfNext ? intro.view : shelfNext ? at.v : intro.far);
  notes.style.transform = Math.abs(size - 1) + Math.abs(dx) + Math.abs(dy) < 1e-3 ? "" : `translate(${dx}px, ${dy}px) scale(${size})`;
  notes.parentNode.classList.toggle("books-ready", at.i > j || (shelfNext && at.t > 0.88));
}

// which stop we are at, or which two we are between and how far along (t)
function locate(y) {
  let i = 0;
  while (i < marks.length - 1 && y >= marks[i + 1].from) i++;
  const m = marks[i], n = marks[i + 1];
  return { i, t: y <= m.to || !n ? 0 : clamp((y - m.to) / (n.from - m.to)) };
}

// what the camera sees at a scroll position. film: how far along the camera move over the table (0 = in the
// room, 1 = above the paper), night: how dark the room is
function sceneAt(y) {
  let { i, t } = locate(y);
  if (calm.matches) { if (t > 0.5) i++; t = 0; }
  const here = marks[i].view, there = marks[i + 1]?.view;
  let v = viewOf(here);

  let film = here === "paper" ? 1 : 0, night = here === "night" ? 1 : 0;
  if (t > 0) {
    if (there === "paper") ({ v, film } = approach(v, t));
    else if (here === "paper") { // back up to the whole room, then the lights go down
      ({ v, film } = approach(viewOf(there), 1 - clamp(t / 0.74))); night = ramp(t, 0.68, 0.98);
    } else v = travel(here, there, t);
  }
  return { i, t, here, there, v, film, night };
}

/* ---------- flying straight to a place ----------
   Links skip what is in between: the camera flies there in one arc, while the page itself moves out of sight. */
// the arc between two views that feels even all the way (after van Wijk and Nuij): it opens up a little, then closes in
const LIFT = 1.15; // more = opens up wider on the way
function arc(a, b) {
  const x = b.x + b.w / 2 - a.x - a.w / 2, y = b.y + b.h / 2 - a.y - a.h / 2, d = Math.hypot(x, y / room.ratio), p = LIFT;
  const at = (u, w, end) => {
    if (end !== undefined) return end ? b : a;
    const h = w * room.ratio / (W / H);
    return hold({ cx: a.x + a.w / 2 + x * u, cy: a.y + a.h / 2 + y * u, w }, h / w);
  };
  if (d < 1e-4) return { length: Math.abs(Math.log(b.w / a.w)) / p, at: (e) => zoom(a, b, e) };
  const turn = (w, sign) => { const q = (b.w ** 2 - a.w ** 2 + sign * p ** 4 * d * d) / (2 * w * p * p * d); return Math.log(Math.sqrt(q * q + 1) - q); };
  const r0 = turn(a.w, 1), length = (turn(b.w, -1) - r0) / p;
  return { length, at: (e) => {
    if (e <= 0 || e >= 1) return at(0, 0, e >= 1);
    const q = p * e * length + r0;
    return at(a.w / (p * p * d) * (Math.cosh(r0) * Math.tanh(q) - Math.sinh(r0)), a.w * Math.cosh(r0) / Math.cosh(q));
  } };
}
// takes the corners off a path, so that meeting the edge of the picture is soft as well
function soften(path) {
  if (path.length < 1e-4) return path;
  return { length: path.length, at: (e) => {
    const some = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((n) => path.at(clamp(e + n * 0.6 * e * (1 - e))));
    return Object.fromEntries(["x", "y", "w", "h"].map((q) => [q, some.reduce((sum, v) => sum + v[q], 0) / some.length]));
  } };
}
let flight = null, scene = null; // scene: what was drawn last
const page = document.querySelector("main");
function fly(y, scrolled) {
  arrived(); // someone is already on the move
  if (!scene || calm.matches) { scrollTo({ top: y, behavior: "instant" }); return; }
  flight = { from: scene, y, scrolled, start: 0, landed: false };
  page.classList.add("flying");
  wake();
}
function flying(now) {
  const f = flight;
  f.start ||= now;
  if (!f.scrolled && now - f.start > 200) { // the words have faded out: move the page underneath
    f.scrolled = true;
    scrollTo({ top: f.y, behavior: "instant" });
  }
  if (f.scrolled) { shown = scrollY; speed = 0; lastY = scrollY; }
  const a = f.from, b = sceneAt(f.scrolled ? shown : f.y), reel = MOVE[roomName].zoom * TURN / LIFT;
  // back out of the paper, across the room, and down to the paper, whichever of these are needed
  const path = soften(arc(a.v, b.v)), near = a.film > 0 && b.film > 0, out = near ? 0 : a.film * reel, down = near ? 0 : b.film * reel;
  const over = Math.max(path.length, a.night !== b.night && out + down > 0 ? 0.6 : 0), all = out + over + down + (near ? Math.abs(a.film - b.film) * reel : 0);
  f.time ??= clamp(900 + 640 * all, a.night === b.night ? 900 : 1600, 3600);
  const p = clamp((now - f.start) / f.time), ease = glide(p) * 0.5 + ramp(p, 0, 1) * 0.5;
  const [rise, cross, fall] = joined([out, over, down], p, 0.34), across = out + down > 0 ? cross : ease;
  const film = near ? mix(a.film, b.film, ease) : out ? a.film * (1 - rise) : down ? b.film * fall : 0;
  if (p > 0.74 && !f.landed) { f.landed = true; page.classList.remove("flying"); }
  if (p === 1) flight = null;
  return p === 1 ? b : { ...b, v: path.at(across), film: clamp(film), night: mix(a.night, b.night, ramp(across, 0.1, 0.9)), flying: true };
}

function draw(now = performance.now()) {
  scene = flight ? flying(now) : sceneAt(shown);
  const { t, here, there, v, film, night } = scene, words = locate(shown), k = room.ratio / (W / H);

  // the pictures on the wall are printed on to blank frames, so they can be changed without a new render
  const prints = [...Object.entries(posters).map(([name, p]) => [name, p.sheet]), ["soon", soon]];

  const hang = () => prints.forEach(([name, img]) => place(img, room.screens[name], v, 1, true));

  painter.clear();
  if (film < 1) {
    const base = roomPicture(roomName);
    if (base.ready) place(base.img, WHOLE, v);
    const sharp = 1 - ramp(v.w / Math.min(1, 1 / k), 0.55, 0.85);
    if (sharp > 0) for (const [name, r] of Object.entries(room.details)) {
      const d = roomPicture(`${roomName}-${name}`);
      if (d.ready && r[0] < v.x + v.w && r[0] + r[2] > v.x && r[1] < v.y + v.h && r[1] + r[3] > v.y) place(d.img, r, v, sharp);
    }
    if (night > 0) {
      const n = roomPicture(`${roomName}-night`);
      if (n.ready) place(n.img, WHOLE, v, night);
    }
    if (base.ready && !film) hang();
  }
  if (here === "paper" || there === "paper" || film > 0) unpackFilm(film * (MOVE[roomName].cams.length - 1)); // ready before it is needed
  if (film > 0) {
    const f = filmView(v), end = roomPicture(`${roomName}-paper`), alpha = ramp(film, 0, 0.003), m = moment(film);
    // the pictures go on once, at full strength, after the film has faded in: printing them on both layers turns them grey
    const filmed = (film < 1 || !end.ready) && drawFilm(m, f, alpha);
    if (filmed && film < 0.8) prints.forEach(([name, img]) => {
      const [x, y, w, h] = room.screens[name];
      painter.print(img, inFilm([[x, y], [x + w, y], [x, y + h], [x + w, y + h]], WALL, m), f, 1);
    });
    else if (!filmed && film < 1 && roomPicture(roomName).ready) hang(); // the film is not here yet: the room itself shows
    if (end.ready) place(end.img, WHOLE, f, ramp(film, 0.994, 0.9995));
  }

  // the candle's glow stays on the candle while the camera moves
  const [cx, cy, size] = (([p, q]) => {
    const f = filmView(v), [x, y] = [p[0] / p[2], p[1] / p[2]];
    return [(x - f.x) / f.w * W, (y - f.y) / f.h * H, (q[0] / q[2] - x) / f.w * 100];
  })(inFilm([room.candle, [room.candle[0] + 0.01, room.candle[1]]], CANDLE, moment(film)));
  candle.style.transform = `translate(${cx}px, ${cy}px) scale(${(roomName === "tall" ? 0.75 : 0.6) * (W / 1300) * size})`;
  candle.style.opacity = (0.5 + 0.5 * night) * (1 - ramp(film, 0.05, 0.3));
  candle.style.visibility = cx > -300 && cx < W + 300 && cy > -300 && cy < H + 300 && film < 0.3 ? "" : "hidden";

  // cards simply scroll past; only the first and last texts, which sit on the room itself, fade
  marks.forEach((m, j) => {
    const { i, t } = words, a = j === i ? 1 - ramp(t, 0.02, 0.24) : j === i + 1 ? ramp(t, 0.72, 0.98) : 0;
    if (m.view === "shelf") placeBooks(v, !scene.flying && ((j === i && t < 0.12) || (j === i + 1 && t > 0.75))); // ready to press a little before the view settles
    if (m.view === "night") stage.style.setProperty("--shade", scene.flying ? ramp(night, 0.5, 1) : a);
    if (m.a === a || (m.view !== "home" && m.view !== "night")) return;
    m.a = a;
    [...m.pin.children].forEach((c) => { c.style.opacity = a; });
    m.el.classList.toggle("away", a < 0.5);
  });
  placeCard(scene.flying ? sceneAt(shown) : scene);
  placeFrameLinks(v, here, scene.flying ? 1 : t);

  const at = t > 0.5 ? there : here;
  const id = { intro: "about", shelf: "about", nightjar: "projects", city: "projects", crumbs: "projects", paper: "research", night: "hello" }[at];
  menuLinks.forEach((l) => l.hash === "#" + id ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current"));
}

const onScreen = (r, v) => [((r[0] - v.x) / v.w) * W, ((r[1] - v.y) / v.h) * H, (r[2] / v.w) * W, (r[3] / v.h) * H];
function put(el, [x, y, w, h]) {
  el.style.transform = `translate(${x}px, ${y}px)`; el.style.width = w + "px"; el.style.height = h + "px";
}

/* ---------- books ---------- */
books.forEach((b) => b.append(document.createElement("i")));
function placeBooks(v, live) {
  const crop = room.details.shelf;
  books.forEach((b) => {
    if (!live) { put(b, [-999, 0, 1, 1]); return; }
    const r = room.books[b.dataset.book], s = onScreen(r, v), face = b.lastChild, c = onScreen(crop, v);
    put(b, s);
    // the lifted book is the same piece of the close-up picture
    face.style.backgroundImage = `url(images/room/${roomName}-shelf.webp)`;
    face.style.backgroundSize = `${c[2]}px ${c[3]}px`;
    face.style.backgroundPosition = `${c[0] - s[0]}px ${c[1] - s[1]}px`;
  });
}

// the framed pictures open the projects too (the same links are in the text beside them)
const frameLinks = ["nightjar", "city", "crumbs"].map((name) => {
  const a = document.createElement("a");
  a.className = "frame-link"; a.tabIndex = -1; a.setAttribute("aria-hidden", "true");
  const main = document.querySelector(`[data-view="${name}"] .pill.main`);
  a.href = main.href; a.target = main.target; a.rel = main.rel;
  document.querySelector(`[data-view="${name}"] .pin`).prepend(a);
  return { name, a };
});
function placeFrameLinks(v, here, t) {
  frameLinks.forEach(({ name, a }) => put(a, name === here && t === 0 ? onScreen(room.screens[name], v) : [-999, 0, 1, 1]));
}

/* ---------- opening the page at a section ----------
   Coming from another page (or Back), the view starts right there instead of rushing through the room. */
let arriving = true;
const restored = ["back_forward", "reload"].includes(performance.getEntriesByType("navigation")[0]?.type); // the browser puts the page back by itself
function settle() { // the view is where the page is, at once
  shown = lastY = scrollY; speed = 0;
  wake(true);
}
function arrive() {
  if (!arriving) return;
  const goal = !restored && location.hash && document.getElementById(location.hash.slice(1));
  if (goal) scrollTo({ top: goal.getBoundingClientRect().top + scrollY, behavior: "instant" });
  settle();
}
function arrived() { arriving = false; document.documentElement.classList.remove("arriving"); }
function startArriving() {
  arrive();
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) => addEventListener(type, arrived, { once: true, passive: true }));
  // show the room once the pictures for this place are here
  const close = { "#about": "shelf", "#projects": "wall", "#crumbs": "crumbs", "#research": "paper", "#hello": "night" }[location.hash];
  const pictures = [roomName, close && `${roomName}-${close}`].filter(Boolean).map((name) => roomPicture(name).loaded);
  const load = new Promise((done) => document.readyState === "complete" ? done() : addEventListener("load", done, { once: true }));
  Promise.all([...pictures, document.fonts?.ready]).then(() => { arrive(); document.documentElement.classList.remove("arriving"); return load; })
    .then(() => { arrive(); setTimeout(arrived, 300); });
}

/* ---------- following the scroll ---------- */
function wake(redraw) {
  if (redraw) last = 0;
  if (running || !marks.length) return;
  running = true;
  requestAnimationFrame(tick);
}
// the view follows the scroll like a heavy camera: it eases into motion and settles without overshooting
let speed = 0, lastY = scrollY;
function tick(now) {
  const target = scrollY, firm = 4.6;
  if (shown === null || calm.matches) { shown = target; speed = 0; }
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
  last = now;
  const gap = shown - target, push = (speed + firm * gap) * dt, fade = Math.exp(-firm * dt);
  shown = target + (gap + push) * fade;
  speed = (speed - firm * push) * fade;
  const done = Math.abs(target - shown) < 0.3 && Math.abs(speed) < 4;
  if (done) { shown = target; speed = 0; }
  draw(now);
  if (done && !flight) { running = false; last = 0; } else requestAnimationFrame(tick);
}
addEventListener("scroll", () => {
  if (arriving) { settle(); return; }
  // the page was put somewhere else at once (Back button, scroll bar): fly there too
  if (!flight && shown !== null && Math.abs(scrollY - lastY) > 2.5 * screenH) fly(scrollY, true);
  lastY = scrollY;
  wake();
}, { passive: true });
document.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const goal = document.querySelector(link.hash);
  if (!goal) return;
  e.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, "", link.hash);
  fly(Math.min(goal.getBoundingClientRect().top + scrollY, document.documentElement.scrollHeight - innerHeight));
  goal.tabIndex = -1; goal.focus({ preventScroll: true }); // the keyboard continues from there
});
addEventListener("resize", measure);
new ResizeObserver(() => { measure(); arrive(); }).observe(document.querySelector("main"));
writeSoon(); printPosters();
document.fonts?.load('700 88px "Bricolage Grotesque"').then(() => { writeSoon(); printPosters(); wake(true); });

// tabbing to something in another part of the room takes the view there
document.querySelector("main").addEventListener("focusin", (e) => {
  const m = marks.findLast((k) => k.el.contains(e.target) && (k.view !== "shelf" || e.target.closest(".books")));
  if (m && !flight && e.target.matches(":focus-visible") && (scrollY < m.top - 2 || scrollY > m.rest + 2)) scrollTo({ top: m.top, behavior: calm.matches ? "instant" : "smooth" });
});

// links to sections of the older version of this page
const moved = { "#portfolio": "#projects", "#experience": "#about", "#contact": "#hello" }[location.hash];
if (moved) location.replace(moved);

/* ---------- the book ---------- */
const reader = document.querySelector(".reader");
const volume = reader.querySelector(".volume");
const [leftSide, rightSide] = reader.querySelectorAll(".side");
const leaf = reader.querySelector(".turn"), lid = reader.querySelector(".lid"), leftBoard = reader.querySelector(".board.left");
const backButton = reader.querySelector("[data-back]"), nextButton = reader.querySelector("[data-next]");
const pages = [...document.querySelectorAll(".library .page")];
const chapterOf = (n) => pages[n].parentElement.dataset.title;
const single = matchMedia("(max-width: 860px), (max-height: 600px)"); // one page at a time
const STRIPS = 12; // the turning page is cut into strips so that it can curl
let at = 0, turning = null; // at: the page showing (the left one of two)

const copy = (n) => pages[n] ? pages[n].cloneNode(true) : Object.assign(document.createElement("div"), { className: "page" });
const step = () => single.matches ? 1 : 2;
function show(n) {
  at = single.matches ? n : n - (n % 2);
  leftSide.replaceChildren(copy(at)); rightSide.replaceChildren(copy(single.matches ? at : at + 1));
  label();
}
function label() {
  const names = [...new Set([chapterOf(at), chapterOf(Math.min(at + step() - 1, pages.length - 1))])].join(" and ");
  reader.querySelector(".chapter").textContent = names;
  reader.setAttribute("aria-label", names);
  backButton.setAttribute("aria-disabled", at === 0);
  nextButton.setAttribute("aria-disabled", at + step() >= pages.length);
}

// lifts the next (way 1) or previous (way -1) page. pose(p) places it: 0 = flat on the right, 1 = flat on the left
function lift(way) {
  turning?.finish();
  const from = at, to = at + way * step();
  if (to < 0 || to >= pages.length) return null;
  const one = single.matches, low = Math.min(from, to), high = Math.max(from, to);
  const front = one ? low : low + 1, back = one ? -1 : high;
  const pw = rightSide.clientWidth, sw = pw / STRIPS, strips = [];
  let parent = leaf, id, p = way > 0 ? 0 : 1;
  leaf.replaceChildren();
  for (let j = 0; j < STRIPS; j++) {
    const strip = document.createElement("div");
    strip.className = "strip"; strip.style.width = sw + 0.6 + "px"; strip.style.left = (j ? sw : 0) + "px";
    [[front, -j * sw], [back, -(pw - (j + 1) * sw)]].forEach(([n, x], b) => {
      const face = document.createElement("div"), page = copy(n);
      face.className = b ? "face back" : "face";
      page.style.cssText = `width:${pw}px;left:${x}px;right:auto`;
      page.classList.add(b ? "on-left" : "on-right");
      face.append(page, document.createElement("i"));
      strip.append(face);
    });
    parent.append(strip); parent = strip; strips.push(strip);
  }
  leaf.style.display = "block";
  if (one) rightSide.replaceChildren(copy(high));
  else { leftSide.replaceChildren(copy(low)); rightSide.replaceChildren(copy(high + 1)); }

  const pose = (q) => {
    p = q;
    const base = -180 * p, bend = -58 * Math.sin(2 * Math.PI * p) / STRIPS;
    const dim = (j) => 0.3 * Math.abs(Math.sin(((base + bend * j) * Math.PI) / 180)) ** 1.5;
    strips.forEach((s, j) => {
      s.style.transform = `rotateY(${j ? bend : base}deg)`;
      s.style.setProperty("--near", dim(j - 0.5)); s.style.setProperty("--far", dim(j + 0.5));
    });
    volume.style.setProperty("--cast", Math.sin(Math.PI * p));
    leaf.style.opacity = one ? 1 - ramp(p, 0.5, 0.85) : 1;
  };
  const page = turning = {
    way, goal: p,
    // follow the hand, a touch behind it, like paper
    follow(goal) {
      page.goal = goal;
      if (id) return;
      const run = () => {
        const gap = page.goal - p;
        pose(p + gap * 0.28);
        id = Math.abs(gap) > 0.001 ? requestAnimationFrame(run) : 0;
      };
      id = requestAnimationFrame(run);
    },
    // fall to one side or the other from wherever it is
    fall(done) {
      cancelAnimationFrame(id);
      page.kept = done;
      at = done ? to : from; label();
      const start = p, goal = (way > 0) === done ? 1 : 0, far = Math.abs(goal - start), length = (one ? 750 : 1050) * Math.max(0.4, Math.sqrt(far));
      let begin;
      const run = (now) => {
        begin ??= now;
        const q = clamp((now - begin) / length);
        if (q === 1) { page.finish(); return; }
        const e = far > 0.9 ? (q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2) : 1 - (1 - q) ** 3;
        pose(mix(start, goal, e));
        id = requestAnimationFrame(run);
      };
      id = requestAnimationFrame(run);
    },
    finish() {
      cancelAnimationFrame(id); turning = null;
      leaf.style.display = "none"; leaf.replaceChildren();
      volume.style.setProperty("--cast", 0);
      show(page.kept === false ? from : page.kept ? to : from);
    },
  };
  pose(p);
  return page;
}
function turn(way) {
  turning?.finish();
  const to = at + way * step();
  if (to < 0 || to >= pages.length) return;
  if (calm.matches) show(to); else lift(way).fall(true);
}

function openBook(name, from) {
  const book = document.querySelector("#book-" + name);
  reader.style.setProperty("--board", book.dataset.colour);
  reader.querySelectorAll(".cover span, .lid span").forEach((s) => { s.textContent = book.dataset.title; });
  show(pages.indexOf(book.querySelector(".page")));
  reader.classList.remove("closing"); volume.classList.toggle("lying", calm.matches);
  reader.showModal(); volume.focus({ preventScroll: true });

  [volume, lid, leftBoard].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
  if (calm.matches) return;
  // the closed book comes off the shelf, then its cover opens
  const one = single.matches, box = volume.getBoundingClientRect(), s = from?.getBoundingClientRect();
  const dx = s ? s.left + s.width / 2 - (box.left + box.width / 2) : 0, dy = s ? s.top + s.height / 2 - (box.top + box.height / 2) : 40;
  const size = s ? Math.max(0.12, s.height / box.height) : 0.9, half = one ? "0%" : "-25%";
  volume.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${size}) translateX(${half})`, opacity: 0 },
    { opacity: 1, offset: 0.12 },
    { transform: `translate(0, 0) scale(1) translateX(${half})`, opacity: 1, offset: 0.45, easing: "cubic-bezier(.65,0,.2,1)" },
    { transform: "none", opacity: 1 },
  ], { duration: 1500, easing: "cubic-bezier(.3,.1,.2,1)" });
  if (one) lid.animate([
    { visibility: "visible", transform: "perspective(1800px) rotateY(0)", opacity: 1 },
    { visibility: "visible", transform: "perspective(1800px) rotateY(0)", opacity: 1, offset: 0.4 },
    { visibility: "visible", transform: "perspective(1800px) rotateY(-110deg)", opacity: 0 },
  ], { duration: 1350, easing: "ease-in-out" });
  else leftBoard.animate([
    { transform: "rotateY(180deg)" },
    { transform: "rotateY(180deg)", offset: 0.42, easing: "cubic-bezier(.65,0,.2,1)" },
    { transform: "rotateY(0)" },
  ], { duration: 1500 }).onfinish = () => volume.classList.add("lying");
}
function closeBook() {
  if (!reader.open || reader.classList.contains("closing")) return;
  turning?.finish();
  if (calm.matches) { reader.close(); return; }
  reader.classList.add("closing"); // the book and the dimmed room fade together
  setTimeout(() => reader.close(), 380);
}
books.forEach((b) => b.addEventListener("click", () => openBook(b.dataset.book, b)));
reader.querySelector("[data-close]").addEventListener("click", closeBook);
backButton.addEventListener("click", () => turn(-1));
nextButton.addEventListener("click", () => turn(1));
reader.addEventListener("cancel", (e) => { e.preventDefault(); closeBook(); });
reader.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); turn(1); }
  if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); turn(-1); }
});
// a page turns with one click, or by holding it and moving it across; letting go early drops it back
let hold0 = null, dragged = 0;
volume.addEventListener("pointerdown", (e) => {
  if (e.button || !e.isPrimary || calm.matches) return;
  hold0 = { id: e.pointerId, x: e.clientX, y: e.clientY, page: null, last: e.clientX, speed: 0, time: e.timeStamp };
});
addEventListener("pointermove", (e) => {
  if (!hold0 || e.pointerId !== hold0.id) return;
  const box = volume.getBoundingClientRect(), one = single.matches, dx = e.clientX - hold0.x;
  if (!hold0.page) {
    if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - hold0.y)) return;
    const way = dx < 0 ? 1 : -1, onRight = hold0.x > box.left + box.width / 2;
    hold0.page = one || onRight === (way > 0) ? lift(way) : null;
    if (!hold0.page) { hold0 = null; return; }
    volume.setPointerCapture?.(e.pointerId);
    volume.classList.add("held");
  }
  const passed = e.timeStamp - hold0.time;
  if (passed > 0) { hold0.speed = mix(hold0.speed, (e.clientX - hold0.last) / passed, 0.5); hold0.last = e.clientX; hold0.time = e.timeStamp; }
  let p;
  if (one) { const across = clamp(Math.abs(dx) / (box.width * 0.9)); p = (hold0.page.way > 0) === (dx < 0) ? (hold0.page.way > 0 ? across : 1 - across) : (hold0.page.way > 0 ? 0 : 1); }
  else { // the held spot of the page stays under the pointer
    const spine = box.left + box.width / 2, reach = Math.max(Math.abs(hold0.x - spine), box.width * 0.16);
    p = Math.acos(clamp((e.clientX - spine) / reach, -1, 1)) / Math.PI;
  }
  hold0.page.follow(p);
});
const letGo = (e) => {
  if (!hold0 || e.pointerId !== hold0.id) return;
  const { page, speed } = hold0, way = page?.way;
  hold0 = null; volume.classList.remove("held");
  if (!page || turning !== page) return;
  dragged = performance.now();
  const done = way > 0 ? page.goal : 1 - page.goal;
  page.fall(e.type !== "pointercancel" && (speed * way < -0.4 || (done > 0.35 && speed * way < 0.3)));
};
addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo);
volume.addEventListener("dragstart", (e) => e.preventDefault());
// clicks: on a page turns it, anywhere outside the book closes it
reader.addEventListener("click", (e) => {
  if (e.target.closest("button")) return;
  if (performance.now() - dragged < 350) return;
  if (!e.target.closest(".volume")) { closeBook(); return; }
  const box = volume.getBoundingClientRect();
  turn(e.clientX < box.left + box.width * (single.matches ? 0.3 : 0.5) ? -1 : 1);
});
single.addEventListener("change", () => { if (reader.open) { turning?.finish(); show(at); } });
// the room stays still while the book is open
const inBook = (e) => { const p = e.target.closest?.(".side .page"); return p && p.scrollHeight > p.clientHeight + 1; };
["wheel", "touchmove"].forEach((type) => reader.addEventListener(type, (e) => { if (!inBook(e)) e.preventDefault(); }, { passive: false }));

measure();
startArriving();
