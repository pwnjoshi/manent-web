export function mediaPermission(o, who, a) {
  const m = o?.meetings.find((x) => x.id === a.id);
  const editor = ["Secretary", "President"].includes(o?.members[who]);
  if (
    !m?.media ||
    !o.members[who] ||
    (!m.participants.includes(who) && (m.private || !editor)) ||
    m.expired ||
    Date.parse(m.created) + o.days * 86400000 <= Date.now() ||
    !Number.isInteger(a.part) ||
    a.part < 0 ||
    a.part >= m.media.parts
  )
    throw Error("Recording unavailable");
  if (
    a.op === "putMedia" &&
    (m.author !== who ||
      !editor ||
      m.stage !== "Draft" ||
      typeof a.payload !== "string" ||
      a.payload.length > 524288 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(a.payload))
  )
    throw Error("Cannot upload this recording");
}
export function expireMedia(o, m) {
  if (m.expired) return;
  // A pending check belongs to the evidence that was actually reviewed.
  // Do not copy deleted source material into a new review.
  if (m.stage === "Review") {
    delete m.attestation;
    m.reviewId = crypto.randomUUID();
  }
  delete m.undo;
  m.kept = [];
  m.t = "";
  m.expired = true;
  delete m.audio;
  delete m.media;
  delete m.files;
  delete m.bookmarks;
}
export function splitAudio(x) {
  const [prefix, payload] = x.audio.split(",");
  const parts = Math.ceil(payload.length / 524288);
  const type = prefix.slice(5).split(";")[0];
  return [
    { ...x, audio: "", media: { parts, type } },
    Array.from({ length: parts }, (_, i) =>
      payload.slice(i * 524288, (i + 1) * 524288),
    ),
  ];
}
