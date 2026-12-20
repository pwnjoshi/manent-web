import { createHash } from "node:crypto";
const google = "https://meet.googleapis.com/v2/";
export function parseVtt(vtt) {
  return vtt
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((block) => {
      const [cue, ...text] = block.slice(block.search(/^\d\d:/m)).split("\n");
      if (!cue.includes("-->")) return "";
      return (
        "[" +
        cue.split(/[., ]/)[0] +
        "] " +
        text
          .join(" ")
          .replace(/<v ([^>]+)>/g, "$1: ")
          .replace(/<[^>]+>/g, "")
          .trim()
      );
    })
    .filter(Boolean)
    .join("\n");
}
export async function fromProvider(a, fetcher = fetch, env = process.env) {
  const isGoogle = a.provider === "Google",
    prefix = isGoogle ? "GOOGLE" : "ZOOM",
    client_id = env[prefix + "_CLIENT_ID"],
    secret = env[prefix + "_CLIENT_SECRET"],
    redirect_uri = env.MANENT_ORIGIN?.replace(/\/$/, "") + "/";
  if (!client_id || !secret || !env.MANENT_ORIGIN)
    throw Error(
      "Provider registration required. Import an exported transcript below.",
    );
  if (a.op === "connect") {
    const params = new URLSearchParams({
      client_id,
      redirect_uri,
      response_type: "code",
      state: a.state,
    });
    if (isGoogle) {
      params.set(
        "scope",
        "https://www.googleapis.com/auth/meetings.space.readonly",
      );
      params.set(
        "code_challenge",
        createHash("sha256").update(a.verifier).digest("base64url"),
      );
      params.set("code_challenge_method", "S256");
    }
    return {
      url:
        (isGoogle
          ? "https://accounts.google.com/o/oauth2/v2/auth"
          : "https://zoom.us/oauth/authorize") +
        "?" +
        params,
    };
  }
  const body = new URLSearchParams({
    redirect_uri,
    code: a.code,
    grant_type: "authorization_code",
  });
  const headers = {};
  if (isGoogle) {
    body.set("client_id", client_id);
    body.set("client_secret", secret);
    body.set("code_verifier", a.verifier);
  } else
    headers.Authorization =
      "Basic " + Buffer.from(client_id + ":" + secret).toString("base64");
  const token = await fetcher(
    isGoogle
      ? "https://oauth2.googleapis.com/token"
      : "https://zoom.us/oauth/token",
    { method: "POST", headers, body },
  );
  if (!token.ok) throw Error("Connection declined. Reconnect to try again.");
  const { access_token } = await token.json();
  async function get(url, text = false) {
    const r = await fetcher(url, {
      headers: { Authorization: "Bearer " + access_token },
      signal: AbortSignal.timeout(18000),
    });
    if (!r.ok)
      throw Error(
        "Provider denied access. Check your meeting ID, permissions and transcript availability.",
      );
    return text ? await r.text() : await r.json();
  }
  const id = a.meeting.trim();
  let t = "";
  if (isGoogle) {
    if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(id))
      throw Error("Use a Meet code such as abc-defg-hij");
    const rec = (
      await get(
        google +
          "conferenceRecords?" +
          new URLSearchParams({
            filter: 'space.meeting_code = "' + id + '"',
            pageSize: "1",
          }),
      )
    ).conferenceRecords?.[0];
    if (!rec) throw Error("No recent conference found");
    const docs =
      (await get(google + rec.name + "/transcripts")).transcripts || [];
    const entries = [];
    for (const doc of docs) {
      let page = "";
      do {
        const r = await get(
          google +
            doc.name +
            "/entries?" +
            new URLSearchParams({ pageSize: "100", pageToken: page }),
        );
        entries.push(...(r.transcriptEntries || []));
        page = r.nextPageToken;
      } while (page && entries.length < 5000);
    }
    const speakers = new Map();
    t = entries
      .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
      .map((e) => {
        if (!speakers.has(e.participant))
          speakers.set(e.participant, speakers.size + 1);
        return (
          "[" +
          new Date(
            Math.max(0, Date.parse(e.startTime) - Date.parse(rec.startTime)),
          )
            .toISOString()
            .slice(11, 19) +
          "] Speaker " +
          speakers.get(e.participant) +
          ": " +
          e.text
        );
      })
      .join("\n");
  } else {
    if (!/^\d{9,11}$/.test(id))
      throw Error("Enter the numeric Zoom meeting ID");
    const r = await get(
      "https://api.zoom.us/v2/meetings/" + id + "/recordings",
    );
    const file = r.recording_files?.find(
      (x) => x.file_type === "TRANSCRIPT" && x.download_url,
    );
    if (file) {
      const u = new URL(file.download_url);
      if (
        u.protocol !== "https:" ||
        !(u.hostname === "zoom.us" || u.hostname.endsWith(".zoom.us"))
      )
        throw Error("Unsupported recording host");
      t = parseVtt(await get(u, true));
    }
  }
  if (!t) throw Error("No transcript is available for this meeting yet.");
  return { transcript: t };
}
