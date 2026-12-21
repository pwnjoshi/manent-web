import { uid, roles, lines, verify } from "./logic.js";

// Only the fully supported, authored training case can skip manual documentation.
export function needsVerification(m) {
  if (!m.sample || m.kept?.length || !m.t) return true;
  const checks = verify(m.t, m.draft);
  return !checks.length || checks.some((x) => x.status !== "Supported");
}
export function validVerification(note) {
  return (
    typeof note === "string" && note.trim().length >= 10 && note.length <= 500
  );
}
export function create(name, who) {
  return {
    id: uid(),
    name,
    members: { [who]: "President" },
    meetings: [],
    days: 90,
    events: [],
    invites: [],
    rev: 0,
  };
}
export function view(o, who) {
  if (!Object.hasOwn(o.members, who)) throw Error("Membership required");
  const admin = o.members[who] === "President";
  return {
    ...o,
    invites: admin ? o.invites : [],
    events: admin ? o.events : [],
    meetings: o.meetings
      .filter((m) => !m.private || m.participants.includes(who))
      .map((m) => {
        if (
          ["President", "Secretary"].includes(o.members[who]) ||
          m.participants.includes(who)
        )
          return m;
        return m.stage === "Published" || m.official
          ? {
              id: m.id,
              title: m.title,
              date: m.date,
              stage: "Published",
              draft: m.official?.draft ?? m.draft,
              agenda: "",
              tasks: m.tasks,
              t: "",
              audio: null,
              media: null,
              files: [],
              bookmarks: [],
              notes: [],
              versions: [],
              audit: [],
              restricted: true,
            }
          : null;
      })
      .filter(Boolean),
  };
}
export function apply(o, who, { op, id, data: d }) {
  const role = o.members[who],
    admin = role === "President",
    editor = admin || role === "Secretary";
  const check = (b, msg = "Permission denied") => {
    if (!b) throw Error(msg);
  };
  check(Object.hasOwn(o.members, who) && roles.includes(role));
  const date = new Date().toISOString(),
    entry = { op, by: who, date };
  if (op === "invite") {
    check(admin && roles.includes(d));
    o.invites.unshift({ code: uid(), role: d, expires: Date.now() + 86400000 });
  } else if (op === "role") {
    check(
      admin &&
        d.email !== who &&
        roles.includes(d.role) &&
        Object.hasOwn(o.members, d.email),
    );
    o.members[d.email] = d.role;
  } else if (op === "retain") {
    check(admin && Number.isInteger(d) && d >= 1 && d <= 365);
    o.days = d;
  } else if (op === "create") {
    check(
      editor &&
        d.title.trim() &&
        d.stage === "Draft" &&
        !o.meetings.some((m) => m.id === d.id),
    );
    check(
      typeof d.t === "string" &&
        typeof d.draft === "string" &&
        typeof d.agenda === "string" &&
        Array.isArray(d.participants),
    );
    check(d.participants.every((k) => Object.hasOwn(o.members, k)));
    check(
      !d.audio ||
        (typeof d.audio === "string" && /^data:(audio|video)\//.test(d.audio)),
    );
    check(
      d.sample || !(d.audio || d.t || d.draft) || d.consent === true,
      "Participant consent required",
    );
    check(/^[a-f0-9-]{36}$/.test(d.id));
    if (d.media) {
      check(
        d.consent === true &&
          !d.audio &&
          Number.isInteger(d.media.parts) &&
          d.media.parts > 0 &&
          d.media.parts <= 128 &&
          /^(audio|video)\/[a-z0-9.+-]+$/i.test(d.media.type),
        "Invalid recording",
      );
      d.media = { type: d.media.type, parts: d.media.parts };
    }
    d.participants = [...new Set([...d.participants, who])];
    check(
      !d.private || d.participants.some((k) => o.members[k] === "President"),
      "Include a president to review private minutes",
    );
    delete d.pendingErase;
    delete d.expired;
    check(
      !d.scheduled || (!d.media && !d.t && !d.audio && !d.draft),
      "Scheduled meetings cannot include recording evidence",
    );
    delete d.official;
    delete d.reviewId;
    delete d.attestation;
    delete d.undo;
    d.kept = [];
    d.notes = [];
    d.author = who;
    d.created = date;
    d.audit = [entry];
    d.versions = [];
    d.tasks = [];
    o.meetings.unshift(d);
  } else {
    let m = o.meetings.find((m) => m.id === id);
    check(
      m &&
        (!m.private ||
          m.participants.includes(who) ||
          (admin && op === "purge")),
    );
    if (op === "task") {
      let a = m.tasks.find((x) => x.id === d);
      check(a && (editor || a.owner === who));
      a.done = !a.done;
    } else {
      check(editor);
      switch (op) {
        case "begin": {
          check(
            m.scheduled &&
              m.stage === "Draft" &&
              !m.media &&
              !m.t &&
              !m.audio &&
              !m.versions.length,
            "This meeting has already started",
          );
          check(
            d.id === id &&
              !d.scheduled &&
              !d.sample &&
              d.consent === true &&
              (d.audio || d.media || d.t),
          );
          const copy = { ...o, meetings: [], events: [] };
          apply(copy, who, {
            op: "create",
            data: { ...d, participants: m.participants, private: m.private },
          });
          const audit = m.audit;
          Object.assign(m, copy.meetings[0], {
            audit,
            scheduled: false,
            expired: false,
          });
          break;
        }
        case "keep":
        case "correct":
          check(m.stage === "Draft");
          m.undo = { draft: m.draft, kept: m.kept || [] };
          if (op === "keep") {
            check(typeof d === "string" && d.trim());
            m.kept = [...new Set([...(m.kept || []), d])];
            entry.claim = d;
          } else {
            check(typeof d.draft === "string" && d.draft.trim());
            m.draft = d.draft;
            m.kept = (m.kept || []).filter((x) => x !== d.claim);
          }
          break;
        case "undo":
          check(m.stage === "Draft" && m.undo);
          m.draft = m.undo.draft;
          m.kept = m.undo.kept;
          delete m.undo;
          break;
        case "save":
          check(
            m.stage === "Draft" &&
              typeof d.draft === "string" &&
              typeof d.t === "string",
          );
          m.draft = d.draft;
          delete m.undo;
          m.kept = [];
          if (m.t !== d.t) {
            check(
              !m.expired && m.consent,
              "Transcript editing requires consent at creation",
            );
            m.t = d.t;
          }
          break;
        case "submit":
          check(
            m.stage === "Draft" && lines(m.draft).length,
            "Write minutes first",
          );
          m.stage = "Review";
          m.reviewId = uid();
          delete m.attestation;
          delete m.undo;
          m.author = who;
          break;
        case "attest": {
          check(
            role === "Secretary" && m.stage === "Review" && !m.attestation,
            "Only a secretary can verify a pending revision",
          );
          check(
            m.reviewId && d?.reviewId === m.reviewId,
            "Review changed. Verify the current revision.",
          );
          check(
            validVerification(d.verification),
            "Document what you verified before approval",
          );
          const flags = verify(m.t, m.draft).filter(
            (x) => x.status !== "Supported",
          );
          check(
            Array.isArray(d.resolved) &&
              flags.length === d.resolved.length &&
              flags.every((x, i) => d.resolved[i] === x.claim),
            "Resolve each flagged line before verification",
          );
          m.attestation = {
            reviewId: m.reviewId,
            by: who,
            date,
            verification: d.verification.trim(),
            resolved: flags.length,
          };
          break;
        }
        case "return":
          check(admin && m.stage === "Review");
          delete m.attestation;
          delete m.reviewId;
          m.stage = "Draft";
          m.kept = [];
          entry.note = d;
          break;
        case "approve":
          check(
            admin && m.stage === "Review" && m.author !== who,
            "A different president must approve this revision",
          );
          if (needsVerification(m)) {
            const v = m.attestation;
            check(
              v && v.by !== who && m.reviewId && v.reviewId === m.reviewId,
              "Secretary verification required for this revision",
            );
            m.versions.push({
              draft: m.draft,
              by: who,
              date,
              verification: v.verification,
              verifiedBy: v.by,
              verifiedAt: v.date,
              reviewId: v.reviewId,
              resolved: v.resolved,
            });
          } else m.versions.push({ draft: m.draft, by: who, date });
          delete m.attestation;
          delete m.reviewId;
          m.stage = "Approved";
          break;
        case "publish":
          check(admin && m.stage === "Approved");
          m.stage = "Published";
          m.official = { draft: m.draft, date, by: who };
          break;
        case "revise":
          check(["Approved", "Published"].includes(m.stage));
          m.stage = "Draft";
          break;
        case "assign":
          check(
            m.stage === "Published" &&
              d.title.trim() &&
              Object.hasOwn(o.members, d.owner) &&
              (!m.private || m.participants.includes(d.owner)),
          );
          const task = {
            title: d.title,
            owner: d.owner,
            due: d.due,
            id: uid(),
            done: false,
          };
          if (d.notify === "on") {
            check(
              /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(d.owner),
              "Invalid email",
            );
            task.mail = { next: Date.now(), attempts: 0 };
          }
          m.tasks.push(task);
          break;
        case "comment":
          check(d.trim());
          m.notes.push({ ...entry, text: d });
          break;
        case "purge":
          check(admin);
          m.t = "";
          delete m.audio;
          delete m.media;
          delete m.files;
          delete m.bookmarks;
          m.expired = true;
          break;
        default:
          check(false);
      }
    }
    if (id) m.audit.unshift(entry);
  }
  o.events.unshift(entry);
  o.rev++;
  return o;
}
