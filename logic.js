export const roles = ["President", "Secretary", "Treasurer", "Member", "Guest"];
export const example =
  "The committee approved ₹25,000 for festival marketing.\nAsha will contact the print vendor by Friday.";
export const script =
  "[00:00] Kabir: I propose ₹25,000 for festival marketing.\n[00:06] Asha: Can we reduce the marketing budget to ₹18,000? We already have printed banners.\n[00:14] Meera: Agreed. The committee approved ₹18,000 for festival marketing.\n[00:21] Asha: I will contact the print vendor by Friday.";
export const uid = () => crypto.randomUUID();
export const today = () => new Date().toLocaleDateString("sv-SE");
export function meeting(title, t = "", draft = "", date = today()) {
  return {
    id: uid(),
    title,
    t,
    draft,
    date,
    stage: "Draft",
    agenda: "",
    notes: [],
    private: false,
    participants: [],
    versions: [],
    tasks: [],
    audit: [],
  };
}
export function sample() {
  const m = meeting("Annual festival planning", script, example, "2026-12-10");
  m.sample = true;
  m.consent = true;
  m.agenda = "Marketing budget\nPrint vendor";
  return [
    m,
    ...[
      [
        "Venue & logistics",
        "The committee approved the main auditorium for the festival.",
        "2026-11-21",
      ],
      [
        "Sponsorship review",
        "The committee approved ₹50,000 for stage lighting.",
        "2026-10-18",
      ],
      [
        "Cultural calendar",
        "We decided to hold the annual festival in February.",
        "2026-09-12",
      ],
      [
        "Volunteer onboarding",
        "The committee approved a volunteer training day.",
        "2026-08-02",
      ],
    ].map(([title, d, date]) => ({
      ...meeting(title, "[00:00] Meera: " + d, d, date),
      stage: "Published",
      versions: [{ draft: d, date, by: "Meera" }],
    })),
  ];
}
export const lines = (t) =>
  t
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
const final =
  /\b(approved|adopted|resolved|decided|rejected|cancelled|agreed|passed|vote passes)\b|मंजूर|स्वीकृत|स्वीकार किया|अनुमोदित|அங்கீகரிக்கப்பட்டது|ఆమోదించారు|ಮಂಜೂರು|അംഗീകരിച്ചു|મંજૂર|অনুমোদিত|ਮਨਜ਼ੂਰ/i;
const money = (s) =>
  s.match(
    /(?:₹|\$|rs\.?|inr)\s*[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*rupees\b/i,
  )?.[0];
function vote(s) {
  const n = "zero one two three four five six seven eight nine ten".split(" ");
  const value = (x) => (n.includes(x) ? n.indexOf(x) : Number(x));
  const match = s
    .toLowerCase()
    .match(
      /\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:to|[-–])\s*(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/,
    );
  return match && /vote|consent/i.test(s)
    ? [value(match[1]), value(match[2])].join("-")
    : null;
}
const deadline = (s) =>
  s
    .match(
      /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2})\b/i,
    )?.[0]
    .toLowerCase();
const num = (s) => Number(money(s)?.replace(/[^\d.]/g, ""));
const words = (s) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[₹\d,.:?!]/g, " ")
      .split(/\s+/)
      .filter(
        (x) =>
          x.length > 2 &&
          !/^(committee|approved|the|and|for|was|will|from|that|this|our|budget|agreed|with|are|have|they|decided|rejected|cancelled)$/.test(
            x,
          ),
      ),
  );
export const content = (s) =>
  s
    .replace(/^\s*\[[\d:.]+\]\s*/, "")
    .replace(/^[^:]{1,40}:\s*/, "")
    .replace(/^\[Review audio\]\s*/, "")
    .trim();
export const score = (a, b) =>
  [...words(a)].filter((w) => words(b).has(w)).length;
export const decisions = (t) =>
  lines(t).filter(
    (x) =>
      final.test(content(x)) &&
      !/^(agreed|approved)[.!]?$/i.test(content(x)) &&
      !/\b(supposedly|possibly|perhaps|previously|probably|last year|used to)\b/i.test(
        content(x),
      ) &&
      !/\b(decided|agreed|resolved)[.!]?$/i.test(content(x)) &&
      (content(x).match(/\b(?:agreed|resolved|decided)\b/gi) || []).length <
        2 &&
      !/\b(not|if|could|might|unless|proposed|suggested|recommend|would|should)\b|\?/i.test(
        x,
      ),
  );
export const actions = (t) =>
  lines(t)
    .filter((x) => {
      const phrase = content(x);
      if (
        /^(?:Question raised |Discussion \[)/i.test(x) ||
        /\?|\b(if|perhaps|probably|might|would|should|unless|won't|not)\b/i.test(
          phrase,
        )
      )
        return false;
      return (
        /\b(assigned to|to follow up)\b/i.test(phrase) ||
        /^(?:(?:I|we|Speaker \d+|[A-Z][\p{L}.'-]+(?: [A-Z][\p{L}.'-]+)?) (?:will|shall)|(?:I|[Ww]e)['’]ll) (?!be\b|have\b|just be\b)\S+\s+\S+/u.test(
          phrase,
        )
      );
    })
    .map((x) =>
      /^I will/i.test(content(x)) &&
      /^[^:]+: I will/i.test(x.replace(/^\[[\d:]+\]\s*/, ""))
        ? x
            .split(": ")
            .shift()
            .replace(/^\[.*?\]\s*/, "") + content(x).slice(1)
        : content(x),
    );
export function minutes(t) {
  const notes = [...new Set([...decisions(t).map(content), ...actions(t)])];
  if (!notes.length) {
    const rows = lines(t);
    const terms = (x) =>
      [
        ...new Set(
          content(x)
            .toLowerCase()
            .match(/\p{L}{5,}/gu) || [],
        ),
      ].filter(
        (w) =>
          !/^(about|where|there|actually|having|again|doing|going|thing|things|these|those|would|could|should|think|other|something|because|another|don't|right|which|looking|anything|really|anyway|never|question|example|whole|their|we're|different|exactly|after|being|still|always|people|supposed|maybe|little|before|first|doesn|saying|though|probably|doing|understand|guess|mean|you've)$/.test(
            w,
          ),
      );
    const frequency = new Map();
    for (const row of rows)
      for (const word of terms(row))
        frequency.set(word, (frequency.get(word) || 0) + 1);
    const candidates = rows
      .map((x, i) => ({ x, i, keys: terms(x) }))
      .filter(
        ({ x, keys }) =>
          keys.length &&
          /^\[[\d:]+\]/.test(x) &&
          !x.includes("[Review audio]") &&
          /^(?:(?:How|What|Why|When|Where|Can|Could|Should|Did|Do|Would|Which|Who|If|Is|Does|Are)\b|.{0,50}\bquestion is\b).{20,160}\?$/i.test(
            content(x),
          ),
      );
    const rank = ({ keys }) =>
      keys.reduce((a, k) => a + Math.log(1 + frequency.get(k)), 0);
    const selected = [];
    for (const c of candidates.sort((a, b) => rank(b) - rank(a))) {
      if (selected.some((prev) => c.keys.some((k) => prev.keys.includes(k))))
        continue;
      selected.push(c);
      if (selected.length === 3) break;
    }
    const chosen = selected.sort((a, b) => a.i - b.i).map((c) => c.x);
    return chosen
      .map(
        (x) =>
          "Question raised " + x.match(/^\[[\d:]+\]/)[0] + " " + content(x),
      )
      .join("\n");
  }
  return notes.join("\n");
}
const owner = (x) =>
  actions(x)[0]
    ?.match(/^([\p{L}\p{M}.'-]+) will /iu)?.[1]
    .toLowerCase();
export function verify(t, draft) {
  const all = lines(t),
    ds = decisions(t),
    used = new Set();
  const result = lines(draft).map((claim) => {
    if (claim.startsWith("Discussion [")) {
      const ref = all.find(
        (x) =>
          x.startsWith("[") &&
          "Discussion " + x.split("]")[0] + "] " + content(x) === claim,
      );
      return {
        claim,
        status: ref
          ? ref.includes("[Review audio]")
            ? "Check audio"
            : "Supported"
          : "Insufficient evidence",
        ref,
        evidence: ref ? [ref] : [],
        fix: "",
      };
    }
    if (claim.startsWith("Question raised ")) {
      const ref = all.find(
        (x) =>
          x.startsWith("[") &&
          "Question raised " + x.split("]")[0] + "] " + content(x) === claim &&
          content(x).endsWith("?"),
      );
      return {
        claim,
        status: ref
          ? ref.includes("[Review audio]")
            ? "Check audio"
            : "Supported"
          : "Insufficient evidence",
        ref,
        evidence: ref ? [ref] : [],
        fix: "",
      };
    }
    let relevant = all.filter((x) => score(claim, content(x)) > 0);
    let ranked = relevant
      .filter((x) => !final.test(claim) || ds.includes(x))
      .sort((a, b) => score(claim, content(b)) - score(claim, content(a)));
    let ref = ranked[0],
      fix = "",
      status = "Insufficient evidence";
    if (ref) {
      const tied = ranked.filter(
        (x) => score(claim, content(x)) === score(claim, content(ref)),
      );
      tied.forEach((x) => used.add(x));
      const latest = tied.at(-1);
      if (
        tied.length > 1 &&
        /\b(supersedes|replaces|revised|amended)\b/i.test(latest) &&
        money(latest) &&
        money(claim) &&
        num(latest) !== num(claim) &&
        tied.some((x) => num(x) === num(claim))
      ) {
        status = "Superseded";
        fix = content(latest);
        ref = latest;
      } else if (tied.length > 1 && new Set(tied.map(content)).size > 1)
        status = "Ambiguous";
      else if (
        vote(ref) &&
        vote(claim) &&
        /\b(adopted|adoption)\b/i.test(claim) &&
        /consent/i.test(ref) &&
        !/adopt/i.test(ref)
      )
        status = "Insufficient evidence";
      else if (
        owner(ref) &&
        owner(claim) &&
        owner(ref) !== owner(claim) &&
        score(ref, claim) >= 2
      ) {
        status = owner(ref) === "i" ? "Ambiguous" : "Contradicted";
        if (status === "Contradicted") fix = actions(ref)[0];
      } else if (vote(ref) && vote(claim) && vote(ref) !== vote(claim)) {
        status = "Contradicted";
        fix = content(ref);
      } else if (
        deadline(ref) &&
        deadline(claim) &&
        deadline(ref) !== deadline(claim)
      ) {
        status = "Contradicted";
        fix = actions(ref)[0] || content(ref);
      } else if (
        money(claim) &&
        money(ref) &&
        money(claim).startsWith("$") !== money(ref).startsWith("$")
      ) {
        status = "Check currency";
      } else if (
        content(ref).toLowerCase() === claim.toLowerCase() ||
        actions(ref).includes(claim)
      )
        status = "Supported";
      else if (
        /\b(rejected|cancelled|not)\b/i.test(ref) !==
        /\b(rejected|cancelled|not)\b/i.test(claim)
      ) {
        status = "Contradicted";
        fix = content(ref);
      } else if (money(claim) && money(ref) && num(claim) !== num(ref)) {
        status = "Contradicted";
        fix = content(ref);
      } else status = "Ambiguous";
    }
    if (
      ref &&
      money(ref) &&
      all
        .slice(Math.max(0, all.indexOf(ref) - 5), all.indexOf(ref) + 6)
        .some(
          (line) =>
            money(line) &&
            num(line) === num(ref) &&
            money(line).startsWith("$") !== money(ref).startsWith("$"),
        )
    ) {
      status = "Check currency";
      fix = "";
    }
    if (ref?.includes("[Review audio]")) {
      status = "Check audio";
      fix = "";
    }
    const index = all.indexOf(ref);
    const nearby =
      index < 0 ? [] : all.slice(Math.max(0, index - 2), index + 4);
    if (status === "Supported" && ref && /Speaker \d+:/.test(ref)) {
      if (/^Speaker \d+ will /i.test(claim)) {
        status = "Confirm speaker";
      } else if (
        final.test(claim) &&
        nearby.some(
          (line) =>
            line !== ref &&
            (/\b(?:disagree|wait|unclear|objection|not sure|not yet|hold on|reconsider)\b/i.test(
              content(line),
            ) ||
              /\b(?:approved|agreed|decided)\b.*\?/i.test(content(line))),
        )
      ) {
        status = "Check context";
      }
    }
    return { claim, status, fix, ref, evidence: relevant, nearby };
  });
  for (const x of ds)
    if (!used.has(x))
      result.push({
        status: "Missing from draft",
        claim: content(x),
        fix: content(x),
        ref: x,
        evidence: [x],
      });
  return result;
}
export function answer(ms, q) {
  return ms
    .flatMap((m) =>
      lines(m.t).map((x) => ({
        m,
        x,
        n:
          score(q, m.title + " " + x) +
          (money(x) && /amount|budget|cost|spend/i.test(q) ? 1 : 0),
      })),
    )
    .filter((a) => a.n)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
}
