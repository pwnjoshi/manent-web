import { speech } from "./speech-api.mjs";
import { fromProvider } from "./providers.mjs";
import { configured, sweep } from "./jobs.mjs";
import http from "node:http";
import { mediaPermission, expireMedia } from "./media.js";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import { apply, view, create } from "./state.js";
mkdirSync(".data", { recursive: true });
const db = new DatabaseSync(".data/manent.db");
db.exec(
  "CREATE TABLE IF NOT EXISTS media(space TEXT,meeting TEXT,part INTEGER,payload TEXT,PRIMARY KEY(space,meeting,part))",
);
const erase = (space, id) =>
  db.prepare("DELETE FROM media WHERE space=? AND meeting=?").run(space, id);
db.exec(
  "CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT,hash BLOB);CREATE TABLE IF NOT EXISTS org(id TEXT PRIMARY KEY,body TEXT)",
);
const list = () =>
  db
    .prepare("SELECT body FROM org")
    .all()
    .map((x) => JSON.parse(x.body));
function store(o) {
  db.prepare("INSERT OR REPLACE INTO org VALUES (?,?)").run(
    o.id,
    JSON.stringify(o),
  );
}
async function expire() {
  for (const o of list()) {
    const read = (id) => list().find((x) => x.id === id);
    await sweep(o, {
      read,
      erase: (o, m) => erase(o.id, m.id),
      save: (x) => {
        if (read(x.id).rev !== x.rev) throw Error("Changed");
        x.rev++;
        store(x);
      },
    });
  }
}
const tick = () =>
  expire().catch(() => console.warn("Background work will retry"));
tick();
setInterval(tick, 60000).unref();
const sessions = new Map(),
  attempts = new Map();
http
  .createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (path != "/api") {
      try {
        const p = path === "/" ? "/index.html" : path;
        const modelFile =
          /^\/models\/(?:ready\.json|embedding\.onnx|ort-wasm-simd-threaded(?:\.jsep)?\.(?:wasm|mjs)|(?:Xenova\/whisper-base\.en|onnx-community\/pyannote-segmentation-3\.0)\/(?:[a-z_]+\.json|onnx\/[a-z_]+\.onnx))$/.test(
            p,
          );
        if (!modelFile && !/^\/(?:assets\/)?[\w.-]+\.[\w]+$/.test(p))
          throw Error();
        const buf = readFileSync("dist" + p);
        res.setHeader(
          "Content-Type",
          {
            html: "text/html",
            js: "text/javascript",
            mjs: "text/javascript",
            json: "application/json",
            css: "text/css",
            webp: "image/webp",
            svg: "image/svg+xml",
            woff2: "font/woff2",
            webmanifest: "application/manifest+json",
            wasm: "application/wasm",
            mp3: "audio/mpeg",
            zip: "application/zip",
          }[p.split(".").pop()] || "application/octet-stream",
        );
        res.setHeader("Accept-Ranges", "bytes");
        const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
        if (range) {
          const start = Number(range[1]),
            end = Math.min(buf.length - 1, Number(range[2] || buf.length - 1));
          if (start > end) return res.writeHead(416).end();
          res.writeHead(206, {
            "Content-Length": end - start + 1,
            "Content-Range": "bytes " + start + "-" + end + "/" + buf.length,
          });
          return res.end(buf.subarray(start, end + 1));
        }
        res.setHeader("Content-Length", buf.length);
        res.end(buf);
      } catch {
        res.writeHead(404).end();
      }
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    try {
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json" ||
        req.headers.origin !== "http://" + req.headers.host ||
        !/^localhost:|^127\.0\.0\.1:/.test(req.headers.host)
      )
        throw Error("Invalid origin");
      let raw = "",
        n = 0;
      req.setEncoding("utf8");
      for await (const chunk of req) {
        if ((n += chunk.length) > 16000000) throw Error("Upload exceeds 11 MB");
        raw += chunk;
      }
      const a = JSON.parse(raw),
        sid = req.headers.cookie?.match(/(?:^|; )sid=([\da-f]+)/)?.[1],
        s = sessions.get(sid);
      let who = s?.until > Date.now() ? s.who : null;
      if (a.op === "logout") {
        sessions.delete(sid);
        who = null;
      }
      if (["register", "login"].includes(a.op)) {
        const key = Math.floor(Date.now() / 60000);
        attempts.set(key, (attempts.get(key) || 0) + 1);
        if (attempts.get(key) > 20) throw Error("Try again in a minute");
        who = a.email.trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who) || a.password.length < 10)
          throw Error("Use an email and at least 10 password characters");
        const user = db.prepare("SELECT * FROM users WHERE email=?").get(who),
          salt = user?.salt || randomBytes(16).toString("hex"),
          hash = scryptSync(a.password, salt, 64);
        if (a.op === "register") {
          if (user) throw Error("Account already exists");
          db.prepare("INSERT INTO users VALUES (?,?,?)").run(who, salt, hash);
        } else if (!user || !timingSafeEqual(hash, user.hash))
          throw Error("Invalid credentials");
        const token = randomBytes(32).toString("hex");
        sessions.set(token, { who, until: Date.now() + 28800000 });
        res.setHeader(
          "Set-Cookie",
          "sid=" + token + "; HttpOnly; SameSite=Strict; Path=/",
        );
      }
      if (!who && a.op !== "me" && a.op !== "logout")
        throw Error("Sign in again");
      if (who) {
        if (["speechStart", "speechStatus"].includes(a.op)) {
          const org = list().find((x) => x.id === a.org);
          return res.end(JSON.stringify(await speech(a, who, org)));
        }
        if (["connect", "providerImport"].includes(a.op))
          return res.end(JSON.stringify(await fromProvider(a)));
        if (a.op === "newOrg" && a.data.trim()) store(create(a.data, who));
        else if (a.op === "join") {
          const o = list().find((x) =>
            x.invites.some((i) => i.code === a.data && i.expires > Date.now()),
          );
          if (!o || o.members[who])
            throw Error("Invalid invitation or already joined");
          o.members[who] = o.invites.find((i) => i.code === a.data).role;
          o.invites = o.invites.filter((i) => i.code !== a.data);
          o.rev++;
          store(o);
        } else if (a.org) {
          const o = list().find((x) => x.id === a.org && x.members[who]);
          if (["getMedia", "putMedia"].includes(a.op)) {
            mediaPermission(o, who, a);
            if (a.op === "putMedia") {
              db.prepare("INSERT INTO media VALUES (?,?,?,?)").run(
                a.org,
                a.id,
                a.part,
                a.payload,
              );
              return res.end("{}");
            }
            const row = db
              .prepare(
                "SELECT payload FROM media WHERE space=? AND meeting=? AND part=?",
              )
              .get(a.org, a.id, a.part);
            if (!row) throw Error("Recording upload incomplete");
            return res.end(JSON.stringify(row));
          }
          if (!o || o.rev !== a.rev)
            throw Error("Workspace changed. Refresh before saving.");
          if (a.op === "create" && a.data.sample)
            throw Error("Sample records are demo-only");
          store(apply(o, who, a));
          if (a.op === "purge") erase(o.id, a.id);
        }
      }
      res.end(
        JSON.stringify({
          who,
          orgs: who
            ? list()
                .filter((o) => o.members[who])
                .map((o) => ({ ...view(o, who), mailEnabled: configured() }))
            : [],
        }),
      );
    } catch (e) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: e.message }));
    }
  })
  .listen(process.env.PORT || 4173, "127.0.0.1", () =>
    console.log("http://127.0.0.1:" + (process.env.PORT || 4173)),
  );
