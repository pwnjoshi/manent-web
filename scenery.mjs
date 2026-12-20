import { spawnSync } from "node:child_process";
const w = 2700,
  h = 1500,
  buf = Buffer.alloc(w * h * 3);
let seed = 47;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const a = Array.from({ length: 65536 }, rand);
function noise(x, y = 0) {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    k = i + 257 * j;
  return (
    (a[k & 65535] * (1 - f) + a[(k + 1) & 65535] * f) * (1 - g) +
    (a[(k + 257) & 65535] * (1 - f) + a[(k + 258) & 65535] * f) * g -
    0.5
  );
}
function fract(x, y, n = 7) {
  let t = 0,
    b = 1;
  for (let l = 0; l < n; l++) {
    t += noise(x, y) * b;
    x = x * 2.1 + 37;
    y = y * 2.02 + 31;
    b *= 0.56;
  }
  return t;
}
const mix = (a, b, f) =>
  a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, f)));
function put(x, y, c, t = 0) {
  let i = (y * w + x) * 3;
  for (let k = 0; k < 3; k++) buf[i + k] = Math.max(0, Math.min(255, c[k] + t));
}
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const u = x / w,
      v = y / h,
      b = fract(u * 6, v * 42),
      sun = Math.hypot(((u - 0.813) * w) / h, v - 0.49);
    let c = mix(
      [247, 246, 239],
      [255, 207, 163],
      Math.pow(v * 1.46, 1.9) + b * v * 0.2,
    );
    c = mix(c, [254, 252, 246], Math.exp(-((u - 0.49) ** 2) * 18) * 0.69);
    c = mix(c, [255, 241, 185], Math.exp(-sun * 7) * 0.82);
    if (sun < 0.083) c = mix([255, 248, 200], [255, 177, 103], (v - 0.409) * 7);
    put(x, y, c, b * 6);
  }
const layers = [
  [0.68, 0.26, [223, 176, 146], [253, 210, 166]],
  [0.707, 0.18, [188, 142, 129], [255, 203, 151]],
  [0.756, 0.286, [151, 119, 127], [246, 183, 143]],
  [0.775, 0.14, [114, 101, 126], [244, 178, 145]],
  [0.836, 0.245, [82, 82, 109], [215, 154, 130]],
  [0.856, 0.19, [59, 67, 96], [182, 132, 120]],
  [0.903, 0.202, [39, 50, 73], [131, 106, 107]],
  [0.97, 0.155, [22, 35, 54], [65, 68, 82]],
  [1.04, 0.173, [13, 23, 38], [20, 34, 50]],
];
for (let [i, [base, slope, dark, light]] of layers.entries()) {
  let prev = 0;
  for (let x = 0; x < w; x++) {
    const u = x / w,
      m = Math.abs((u - 0.5) * 2),
      d = fract(u * 6 + 9, i * 21 + 18);
    const ridge = Math.floor(
      h *
        (base -
          slope * m +
          0.09 * d * (0.4 + m) +
          0.043 * Math.sin(u * 10 + i * 3) +
          0.025 * Math.cos(24 * u + i * 8)),
    );
    const col = mix(
      dark,
      [255, 202, 156],
      Math.exp(-Math.abs(u - 0.81) * 7) * Math.max(0, (6 - i) / 10),
    );
    for (let y = ridge; y < h; y++) {
      const dy = (y - ridge) / h,
        texture = fract((x + y * 0.45) / 47, y / 126, 4);
      put(x, y, mix(col, light, dy * 4.1 + texture * 0.068), texture * 7);
    }
    if (i >= 4 && rand() < 0.42) {
      const size = Math.round(
        (1 + Math.pow(i - 3, 2) * 2.6) * (0.24 + rand() ** 2) * (1 + m),
      );
      for (let z = 0; z < size; z++) {
        let r = Math.floor((z / size) * size * 0.19 * (0.22 + rand() * 0.78));
        for (let p = -r; p <= r; p++)
          if (x + p >= 0 && x + p < w && ridge - size + z < h)
            put(x + p, ridge - size + z, col, -rand() * 6);
      }
    }
  }
}
for (let i = 0; i < buf.length; i += 3) {
  let v = (rand() + rand() - 1) * 13;
  for (let k = 0; k < 3; k++)
    buf[i + k] = Math.max(0, Math.min(255, buf[i + k] + v));
}
const out = spawnSync(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "rawvideo",
    "-pixel_format",
    "rgb24",
    "-video_size",
    w + "x" + h,
    "-i",
    "-",
    "-quality",
    "91",
    "public/ridges.webp",
  ],
  { input: buf },
);
if (out.status) throw Error(out.stderr);
