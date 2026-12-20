import { speech } from "./speech-api.mjs";
import { fromProvider } from "./providers.mjs";
import { authorized, configured, sweep } from "./jobs.mjs";
import http from "node:http";
import { mediaPermission, expireMedia } from "./media.js";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { apply, view, create } from "./state.js";
const url = process.env.AMPLIFY_BACKEND_URL,
  key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
const db = createClient(url, {
  awsCredentialsProvider: fromNodeProviderChain(),
});
async function query(q) {
  const { data, error } = await q;
  if (error) {
    console.error(error.code);
    throw Error("Storage unavailable");
  }
  return data;
}
function row(o) {
  return {
    id: o.id,
    revision: o.rev,
    body: o,
    people: Object.keys(o.members),
    codes: o.invites.map((i) => i.code),
  };
}
const table = () => db.from("manent_spaces");
const clips = () => db.from("manent_media");
const parts = (q, space, id) => q.eq("space", space).eq("meeting", id);
const erase = (o, m) => query(parts(clips().delete(), o.id, m.id));
async function save(o, rev) {
  if (Buffer.byteLength(JSON.stringify(o)) > 3900000)
    throw Error(
      "Preview workspace is full. Use text or delete old recordings.",
    );
  const rows = await query(
    table().update(row(o)).eq("id", o.id).eq("revision", rev).select("id"),
  );
  if (!rows.length) throw Error("Workspace changed. Refresh first.");
}
http
  .createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      if (
        req.method === "POST" &&
        req.headers["x-job-time"] &&
        authorized(req.headers)
      ) {
        let after = "",
          checked = 0;
        const read = async (id) =>
          (await query(table().select("body").eq("id", id)))[0].body;
        do {
          let q = table()
            .select("id")
            .order("id", { ascending: true })
            .limit(50);
          if (after) q = q.gt("id", after);
          const ids = await query(q);
          if (!ids.length) break;
          for (const { id } of ids) {
            await sweep(await read(id), {
              erase,
              read,
              save: async (o) => {
                const rev = o.rev++;
                await save(o, rev);
              },
            });
            checked++;
            after = id;
          }
        } while (true);
        return res.end(JSON.stringify({ checked }));
      }
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json" ||
        req.headers["sec-fetch-site"] !== "same-origin"
      )
        throw Error("Invalid request");
      const auth = createServerAuth({
        baseUrl: url + "/auth",
        publishableKey: key,
        headers: new Headers({ cookie: req.headers.cookie || "" }),
      });
      const { data } = await auth.getSession();
      const who = data?.user?.email || data?.session?.user?.email;
      if (!who) throw Error("Please sign in or verify your email.");
      let raw = "";
      req.setEncoding("utf8");
      for await (const c of req) {
        raw += c;
        if (raw.length > 4000000) throw Error("Import a shorter clip");
      }
      const a = JSON.parse(raw);
      if (["speechStart", "speechStatus"].includes(a.op)) {
        const [row] = await query(table().select("body").eq("id", a.org));
        const org = row?.body;
        return res.end(JSON.stringify(await speech(a, who, org)));
      }
      if (["connect", "providerImport"].includes(a.op))
        return res.end(JSON.stringify(await fromProvider(a)));
      if (["getMedia", "putMedia"].includes(a.op)) {
        const [row] = await query(table().select("body").eq("id", a.org));
        mediaPermission(row?.body, who, a);
        if (a.op === "putMedia") {
          await query(
            clips().insert({
              space: a.org,
              meeting: a.id,
              part: a.part,
              payload: a.payload,
            }),
          );
          return res.end("{}");
        }
        const [part] = await query(
          parts(clips().select("payload"), a.org, a.id).eq("part", a.part),
        );
        if (!part) throw Error("Recording upload incomplete");
        return res.end(JSON.stringify(part));
      }
      if (a.op === "newOrg" && a.data.trim())
        await query(table().insert(row(create(a.data, who))));
      if (a.op === "create" && a.data.sample)
        throw Error("Sample records are demo-only");
      if (a.op === "join") {
        if (!/^[a-f0-9-]{36}$/.test(a.data)) throw Error("Invalid code");
        const o = (
          await query(table().select("body").contains("codes", [a.data]))
        )[0]?.body;
        const invite = o?.invites.find(
          (i) => i.code === a.data && i.expires > Date.now(),
        );
        if (!invite || o.members[who]) throw Error("Invitation unavailable");
        o.members[who] = invite.role;
        o.invites = o.invites.filter((i) => i !== invite);
        o.rev++;
        await save(o, o.rev - 1);
      }
      const rows = await query(
        table().select("body").contains("people", [who]),
      );
      const orgs = [];
      for (const { body: o } of rows) {
        if (!Object.hasOwn(o.members, who)) continue;
        const rev = o.rev;
        let changed = false;
        for (const m of o.meetings)
          if (
            !m.scheduled &&
            !m.expired &&
            Date.parse(m.created) + o.days * 86400000 < Date.now()
          ) {
            if (m.media) await erase(o, m);
            expireMedia(o, m);
            changed = true;
          }
        if (o.id === a.org) {
          if (rev !== a.rev) throw Error("Refresh before saving");
          apply(o, who, a);
          if (a.op === "purge") await erase(o, { id: a.id });
          changed = true;
        }
        if (changed) {
          o.rev = rev + 1;
          await save(o, rev);
        }
        orgs.push({ ...view(o, who), mailEnabled: configured() });
      }
      res.end(JSON.stringify({ who, orgs }));
    } catch (e) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: e.message }));
    }
  })
  .listen(process.env.PORT, process.env.HOST);
