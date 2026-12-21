import { needsVerification, validVerification } from "./state";
import { Replay } from "./Investigation";
import { CalendarFile } from "./more";
import React, { useState, useEffect, useRef } from "react";
import {
  Check,
  ArrowRight,
  ArrowLeft,
  MoreHorizontal,
  Play,
  Pause,
  Mic,
  Upload,
  FileText,
  CalendarDays,
  ChevronRight,
  AudioLines,
  Undo2,
  Send,
  Clock,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { lines, minutes, actions, content, today } from "./logic";
export function Menu({ label, children }) {
  const ref = useRef();
  useEffect(() => {
    const hide = (e) => {
      if (e.key === "Escape" || !ref.current?.contains(e.target))
        ref.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", hide);
    return () => {
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", hide);
    };
  }, []);
  return (
    <details className="toolMenu" ref={ref}>
      <summary>{label}</summary>
      <div
        onClick={(e) => {
          if (e.target.closest("button")) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
const stamp = (x) => x?.match(/^\[([\d:]+)\]/)?.[1];
export function Listen({ src, line, end, context = false }) {
  const ref = useRef(),
    [on, S] = useState(false),
    [time, T] = useState(0),
    [err, E] = useState("");
  React.useLayoutEffect(() => {
    const clip = ref.current;
    return () => clip?.pause();
  }, [src, line, end, context]);
  const stampStart =
    stamp(line)
      ?.split(":")
      .reduce((a, b) => a * 60 + Number(b), 0) ?? 0;
  const start = context ? Math.max(0, stampStart - 8) : stampStart;
  const limit = context ? stampStart + 14 : end > start ? end : start + 12;
  if (!src || !stamp(line)) return null;
  return (
    <div className="clip">
      <audio
        ref={ref}
        preload="metadata"
        src={src}
        onPlay={() => S(true)}
        onPause={() => S(false)}
        onTimeUpdate={(e) => {
          const a = e.target;
          T(a.currentTime);
          if (a.currentTime >= limit) a.pause();
        }}
      />
      <button
        type="button"
        aria-label={on ? "Pause evidence" : "Play evidence"}
        className="hit"
        onClick={() => {
          const a = ref.current;
          if (on) a.pause();
          else {
            a.currentTime = start;
            a.play().catch(() => E("Open the transcript for the source text."));
          }
        }}
      >
        {on ? <Pause /> : <Play />}
      </button>
      <div className="voice">
        {Array.from({ length: 94 }, (_, i) => (
          <i
            key={i}
            style={{
              height: 4 + Math.abs(Math.sin(i * 4) * Math.cos(i * 0.16)) * 25,
              opacity: (time - start) / (limit - start) > i / 94 ? 1 : 0.38,
            }}
          />
        ))}
      </div>
      <span>{stamp(line)}</span>
      {err && <small>{err}</small>}
    </div>
  );
}
export function Home({ ms, edit, admin, go, open, listing, user }) {
  const need =
    ms.find((m) => admin && m.stage === "Review" && m.author !== user) ||
    ms.find((m) => edit && m.stage === "Draft") ||
    ms.find((m) => m.tasks.some((a) => a.owner === user && !a.done));
  return (
    <div className="simpleHome">
      <div className="row between">
        <h2>Home</h2>
        {edit && (
          <button className="primary" onClick={() => go("New meeting")}>
            <Plus /> New meeting
          </button>
        )}
      </div>
      {need && (
        <div className="resume">
          <small>
            {need.scheduled
              ? "Scheduled meeting"
              : need.stage === "Review"
                ? "Awaiting your approval"
                : need.stage === "Draft"
                  ? "Continue your draft"
                  : "Your next task"}
          </small>
          <h3>{need.title}</h3>
          <button
            onClick={() =>
              open(need, need.stage === "Published" ? "Tasks" : "Guide")
            }
          >
            {need.scheduled
              ? "Open meeting"
              : need.stage === "Draft"
                ? "Resume review"
                : need.stage === "Review"
                  ? "Review minutes"
                  : "View tasks"}{" "}
            <ArrowRight />
          </button>
        </div>
      )}
      {ms.length ? (
        <>
          <div className="row between">
            <h3>Recent meetings</h3>
            <button className="plain" onClick={() => go("Meetings")}>
              View all <ChevronRight />
            </button>
          </div>
          {listing(ms.slice(0, 4))}
        </>
      ) : (
        <div className="empty">
          <Mic />
          <h3>Make your first meeting count.</h3>
          <p>
            Start a recording or bring a transcript. Manent will help you check
            each decision.
          </p>
          <button onClick={() => go("Members")}>Invite your committee</button>
        </div>
      )}
    </div>
  );
}
export function Stepper({ index, labels }) {
  return (
    <ol className="progressSteps">
      {labels.map((label, i) => (
        <li
          key={label}
          aria-current={i === index ? "step" : undefined}
          className={i < index ? "finished" : ""}
        >
          <b>{i < index ? <Check /> : i + 1}</b>
          {label}
        </li>
      ))}
    </ol>
  );
}
export function Guide({
  m,
  findings,
  d,
  t,
  edit,
  admin,
  change,
  user,
  demo,
  switchRole,
  T,
  audio,
  go,
  busy,
  loadStatus,
  o,
  say,
}) {
  const [note, N] = useState(""),
    [mode, M] = useState(""),
    [custom, V] = useState(""),
    [requested, R] = useState(false);
  const stage = m.stage,
    draft = stage === "Draft",
    review = stage === "Review",
    published = stage === "Published";
  const available = edit && !m.restricted;
  const pending = findings.filter(
    (x) => x.status !== "Supported" && (review || !m.kept?.includes(x.claim)),
  );
  const item = draft && available && d.trim() && pending[0],
    ref = item?.ref || item?.evidence?.[0];
  const canApprove = admin && m.author !== user;
  const [verification, setVerification] = useState("");
  const [resolved, resolve] = useState([]);
  const requiresNote = review && needsVerification(m) && !m.attestation;
  const secretary = o.members[user] === "Secretary";
  const unresolved =
    review &&
    canApprove &&
    pending.length > 0 &&
    !requested &&
    mode !== "checked";
  const [approvedChecks, ack] = useState(0);
  const suggested = actions(d).find((x) => !m.tasks.some((a) => a.title === x));
  const nextTask = published && edit && (mode === "assign" || suggested);
  const index = draft
    ? item || !d.trim()
      ? 0
      : 1
    : review
      ? 2
      : published
        ? 4
        : 3;
  let title = item
    ? item.status === "Missing from draft"
      ? "Add this missing decision?"
      : item.fix
        ? "Check this change"
        : "Can you confirm this line?"
    : draft
      ? d.trim()
        ? "Ready for review?"
        : "Start your minutes"
      : review
        ? canApprove
          ? "Approve these minutes?"
          : "Waiting for approval"
        : published
          ? nextTask
            ? "Who owns this task?"
            : "Minutes published"
          : "Share the approved minutes?";
  function save(text) {
    change("save", { draft: text, t }, () => say("Draft saved"));
  }
  function correct(text) {
    const next =
      item.status === "Missing from draft"
        ? [d, text].join("\n")
        : d.replace(item.claim, () => text);
    change("correct", { draft: next, claim: item.claim }, () =>
      say(demo ? "Practice draft updated" : "Change saved"),
    );
  }
  const list = lines(d);
  if (m.scheduled)
    return (
      <div className="guided">
        <button className="plain" onClick={() => go("Calendar")}>
          <ArrowLeft /> Calendar
        </button>
        <section className="paper">
          <small>
            Scheduled · {m.date} {m.startTime} {m.timezone}
          </small>
          <h2>{m.title}</h2>
          <pre>{m.agenda}</pre>
          <div className="nextRow">
            <CalendarFile m={m} />
            {edit && m.participants.length > 1 && (
              <a
                className="btn"
                href={
                  "mailto:?bcc=" +
                  encodeURIComponent(
                    m.participants.filter((x) => x !== user).join(","),
                  ) +
                  "&subject=" +
                  encodeURIComponent(m.title) +
                  "&body=" +
                  encodeURIComponent(
                    [m.date, m.startTime, m.timezone, m.agenda].join(" "),
                  )
                }
              >
                Draft invitation
              </a>
            )}
            {edit && (
              <button className="primary" onClick={() => go("Start meeting")}>
                <Mic /> Start meeting
              </button>
            )}
          </div>
        </section>
      </div>
    );
  const [oldAmount, newAmount] = [item?.claim, item?.fix].map(
    (s) => s?.match(/₹[\d,]+/)?.[0],
  );
  const nextLine = lines(t)[lines(t).indexOf(ref) + 1];
  const end = stamp(nextLine)
    ?.split(":")
    .reduce((a, b) => a * 60 + Number(b), 0);
  return (
    <div className="guided">
      <div className="row between trail">
        <button className="plain" onClick={() => go("Meetings")}>
          <ArrowLeft /> Meetings
        </button>
        <span>{m.title}</span>
        {demo && m.sample && !m.expired && <Replay />}
        <Menu
          label={
            <>
              <MoreHorizontal /> Tools
            </>
          }
        >
          {(m.restricted
            ? ["Minutes", "Tasks"]
            : [
                "Minutes",
                "Transcript",
                "MinuteProof",
                "Tasks",
                "History",
                "Vidur",
              ]
          ).map((n) => (
            <button key={n} onClick={() => T(n)}>
              {n === "MinuteProof" ? "All evidence" : n}
            </button>
          ))}
        </Menu>
      </div>
      <Stepper
        labels={["Check", "Submit", "Approve", "Publish", "Tasks"]}
        index={index}
      />
      <section className="paper" key={stage + (item?.claim || "")}>
        {m.expired && (
          <p role="status" className="brief">
            The recording and transcript have been removed.{" "}
            {review
              ? "Verify against independent records or request changes before approval."
              : "Any approved minutes remain available."}
          </p>
        )}
        <small className="label">
          {item ? pending.length + " to check" : m.title + " · " + m.date}
        </small>
        <h2>{unresolved ? "Review the flagged line" : title}</h2>
        {loadStatus && <small>{loadStatus}</small>}
        {m.audit[0]?.op === "return" && (
          <p>Requested changes · {m.audit[0].note}</p>
        )}
        {unresolved ? (
          <>
            <div className="draftLine">
              <small>
                {pending[approvedChecks].status} · {approvedChecks + 1} of{" "}
                {pending.length}
              </small>
              {pending[approvedChecks].claim}
            </div>
            <div className="sourceLine">
              {pending[approvedChecks].ref ||
                "Insufficient evidence. Ask the secretary to verify."}
              <Listen
                key={approvedChecks}
                src={audio}
                line={pending[approvedChecks].ref}
                context={pending[approvedChecks].status === "Check context"}
              />
              {pending[approvedChecks].status === "Check context" && (
                <div className="surround">
                  <small>
                    Listen from eight seconds before the flagged line.
                  </small>
                  {pending[approvedChecks].nearby.map((row, i) => (
                    <p key={i}>{row}</p>
                  ))}
                </div>
              )}
            </div>
            <div className="nextRow">
              <button onClick={() => R(true)} className="plain">
                Request changes
              </button>
              <button
                className="primary"
                onClick={() =>
                  approvedChecks + 1 < pending.length
                    ? ack(approvedChecks + 1)
                    : M("checked")
                }
              >
                Continue review <ArrowRight />
              </button>
            </div>
          </>
        ) : item ? (
          <>
            <p className="brief">
              {item.status === "Check context"
                ? "A nearby speaker questioned the decision. Listen to the surrounding turns before keeping it."
                : item.status === "Confirm speaker"
                  ? "The task owner is an automatic speaker label. Check who made the commitment."
                  : item.status === "Check audio"
                    ? "The transcript is uncertain here. Replay the recording before deciding."
                    : item.status === "Check currency"
                      ? "The currency differs. Check the original recording before accepting this amount."
                      : item.status === "Missing from draft"
                        ? "The discussion includes a decision missing from the draft."
                        : oldAmount && newAmount
                          ? "The draft and the recorded decision show different amounts."
                          : "Compare the draft with the source before continuing."}
            </p>
            <div className="draftLine">
              <small>In the draft</small>
              {item.status === "Missing from draft"
                ? "No corresponding decision"
                : item.claim}
            </div>
            {ref && (
              <div className="sourceLine">
                <small>
                  <AudioLines />{" "}
                  {stamp(ref) ? "From the meeting" : "Source transcript"}
                </small>
                <p>“{content(ref)}”</p>
                <Listen src={audio} line={ref} end={end} />
                {item.nearby?.length > 1 && (
                  <details
                    className="surround"
                    open={item.status === "Check context"}
                  >
                    <summary>What was said around this?</summary>
                    {item.nearby.map((row, i) => (
                      <p key={i}>
                        {row === ref ? <strong>{row}</strong> : row}
                      </p>
                    ))}
                    {audio && (
                      <button
                        type="button"
                        className="plain"
                        onClick={(e) => {
                          const player = e.currentTarget
                            .closest(".sourceLine")
                            .querySelector("audio");
                          if (player) {
                            player.currentTime = Math.max(
                              0,
                              (stamp(ref) || "0")
                                .split(":")
                                .reduce((n, s) => 60 * n + Number(s), 0) - 8,
                            );
                            player
                              .play()
                              .catch(() => say("Unable to play source"));
                          }
                        }}
                      >
                        Play from 8 seconds earlier
                      </button>
                    )}
                  </details>
                )}
              </div>
            )}
            {mode === "edit" ? (
              <>
                <textarea
                  aria-label="Edit line"
                  value={custom}
                  onChange={(e) => V(e.target.value)}
                />
                <button
                  className="primary"
                  disabled={!custom.trim() || busy}
                  onClick={() => correct(custom)}
                >
                  Save change
                </button>
              </>
            ) : (
              <div className="nextRow">
                <button
                  className="plain"
                  disabled={busy}
                  onClick={() => change("keep", item.claim)}
                >
                  Keep draft
                </button>
                {item.fix ? (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => correct(item.fix)}
                  >
                    <Check />{" "}
                    {newAmount && oldAmount !== newAmount
                      ? "Use " + newAmount
                      : "Apply correction"}
                  </button>
                ) : (
                  <button
                    className="primary"
                    onClick={() => {
                      V(item.claim);
                      M("edit");
                    }}
                  >
                    Edit line <ArrowRight />
                  </button>
                )}
              </div>
            )}
          </>
        ) : draft && !d.trim() ? (
          <>
            <p>
              {minutes(t)
                ? "We found possible decisions and next steps in the transcript. Check the draft before sending it."
                : "Write one decision or task per line to start your review."}
            </p>
            {minutes(t) ? (
              <button className="primary" onClick={() => save(minutes(t))}>
                Prepare draft <ArrowRight />
              </button>
            ) : (
              <>
                <textarea
                  value={custom}
                  onChange={(e) => V(e.target.value)}
                  placeholder="What did the group decide?"
                />
                <button
                  disabled={!custom.trim()}
                  className="primary"
                  onClick={() => save(custom)}
                >
                  Review draft
                </button>
              </>
            )}
          </>
        ) : nextTask ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.target));
              change("assign", data, () => M(""));
            }}
          >
            <label>
              Task
              <input
                name="title"
                id="job"
                required
                defaultValue={suggested || ""}
              />
            </label>
            <div className="pair">
              <label>
                Assigned to
                <select
                  name="owner"
                  required
                  id="owner"
                  defaultValue={
                    /^Speaker \d+ /i.test(suggested) ? "" : Object.keys(o.members).find(
                      (k) =>
                        k.split("@")[0] ===
                        suggested?.split(" ")[0].toLowerCase(),
                    ) || ""
                  }
                >
                  <option disabled value="">
                    Choose a member
                  </option>
                  {Object.keys(o.members)
                    .filter((x) => !m.private || m.participants.includes(x))
                    .map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                </select>
              </label>
              <label>
                Due date
                <input
                  name="due"
                  type="date"
                  id="due"
                  defaultValue={
                    demo &&
                    m.sample &&
                    m.date === "2026-12-10" &&
                    suggested?.includes("Friday")
                      ? "2026-12-11"
                      : ""
                  }
                  required
                />
              </label>
            </div>
            {!demo &&
              (o.mailEnabled ? (
                <label>
                  <input type="checkbox" name="notify" /> Email the assignee
                  when I assign this task
                </label>
              ) : (
                <small>
                  In-app notification only. Email is not configured.
                </small>
              ))}
            <div className="nextRow">
              <button
                type="button"
                className="plain"
                onClick={() => go("Home")}
              >
                Later
              </button>
              <button disabled={busy} className="primary">
                Assign task <ArrowRight />
              </button>
            </div>
          </form>
        ) : (
          <>
            {review && !canApprove && !(requiresNote && secretary) && (
              <p>
                {demo
                  ? "Try the president’s side of this demo."
                  : "A different president must approve this revision."}
              </p>
            )}
            {(draft || review) && m.kept?.length > 0 && (
              <p>
                {m.kept.length} flagged line(s) retained by the author. Check
                the evidence before approval.
              </p>
            )}
            {list.length > 0 &&
              list.every((x) => x.startsWith("Question raised ")) && (
                <p className="brief">
                  No clear decision or commitment was detected. These questions
                  are included for discussion. Check for missed decisions before
                  sharing.
                </p>
              )}
            {(draft || review) && (
              <Coverage
                text={t}
                findings={findings}
                audio={audio}
                draft={d}
                add={draft && edit ? save : null}
                busy={busy}
              />
            )}
            <div className="letter">
              {list.map((line, i) => (
                <div key={i}>
                  <span>{i + 1}</span>
                  <div className="traceText">
                    {line}
                    {audio &&
                      findings[i]?.claim === line &&
                      stamp(findings[i]?.ref) && (
                        <details className="trace">
                          <summary>
                            {findings[i].status === "Supported"
                              ? "Hear source"
                              : "Check source"}{" "}
                            · {stamp(findings[i].ref)}
                          </summary>
                          <p>{findings[i].ref}</p>
                          <Listen src={audio} line={findings[i].ref} />
                        </details>
                      )}
                  </div>
                </div>
              ))}
            </div>
            {published &&
              m.tasks.map((a) => (
                <small key={a.id}>
                  {a.title} · {a.owner} · {a.due}{" "}
                  {a.mailed
                    ? " · Email sent"
                    : a.mailFailed
                      ? " · Email failed"
                      : a.mail
                        ? " · Email queued"
                        : ""}
                </small>
              ))}
            {review && m.attestation && (
              <div className="verificationNote">
                <strong>Verified by {m.attestation.by}</strong>
                <span>{m.attestation.verification}</span>
              </div>
            )}
            {requiresNote &&
              !requested &&
              (secretary && m.reviewId ? (
                <div className="verificationNote">
                  <strong>Verify this revision</strong>
                  <small>
                    Check the amounts, owners and dates against your evidence.
                    If a line is wrong, ask the chair to return the draft.
                  </small>
                  {pending.map((line, i) => (
                    <label key={i} className="confirmedLine">
                      <input
                        type="checkbox"
                        checked={!!resolved[i]}
                        onChange={(e) => {
                          const next = [...resolved];
                          next[i] = e.target.checked;
                          resolve(next);
                        }}
                      />
                      <span>
                        I verified “{line.claim}”
                        <small>
                          {line.status} ·{" "}
                          {line.ref || "Check the original source"}
                        </small>
                      </span>
                    </label>
                  ))}
                  <label>
                    Verification note
                    <textarea
                      value={verification}
                      minLength={10}
                      maxLength={500}
                      aria-label="Verification note"
                      placeholder="What did you check? Include timestamps or explain how flags were resolved."
                      onChange={(e) => setVerification(e.target.value)}
                    />
                  </label>
                  <small>
                    10–500 characters · Saved with this revision. Omit private
                    details.
                  </small>
                  <button
                    className="primary"
                    disabled={
                      busy ||
                      !validVerification(verification) ||
                      pending.some((_, i) => !resolved[i])
                    }
                    onClick={() =>
                      change("attest", {
                        reviewId: m.reviewId,
                        verification,
                        resolved: pending.map((x) => x.claim),
                      })
                    }
                  >
                    Confirm verification
                  </button>
                </div>
              ) : (
                <p>
                  {m.reviewId
                    ? "The secretary must verify this revision before approval."
                    : "Return this older draft for a new verification."}
                </p>
              ))}
            {requested && (
              <textarea
                placeholder="What should change?"
                value={note}
                onChange={(e) => N(e.target.value)}
              />
            )}
            <div className="nextRow">
              {draft && edit && (
                <>
                  <button className="plain" onClick={() => T("Minutes")}>
                    Edit minutes
                  </button>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => change("submit")}
                  >
                    Submit for approval <Send />
                  </button>
                </>
              )}
              {review &&
                canApprove &&
                (requested ? (
                  <>
                    <button className="plain" onClick={() => R(false)}>
                      Cancel
                    </button>
                    <button
                      className="primary"
                      disabled={!note.trim() || busy}
                      onClick={() => change("return", note)}
                    >
                      Send request
                    </button>
                  </>
                ) : (
                  <>
                    <button className="plain" onClick={() => R(true)}>
                      Request changes
                    </button>
                    <button
                      className="primary"
                      disabled={busy || requiresNote}
                      onClick={() => change("approve")}
                    >
                      Approve revision <Check />
                    </button>
                  </>
                ))}
              {review && !canApprove && !demo && admin && (
                <button className="primary" onClick={() => go("Members")}>
                  Manage approvers
                </button>
              )}
              {review &&
                !canApprove &&
                demo &&
                m.author !== "meera@example.org" && (
                  <button className="primary" onClick={switchRole}>
                    Switch to president <ArrowRight />
                  </button>
                )}
              {stage === "Approved" && admin && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => change("publish")}
                >
                  Publish minutes <ArrowRight />
                </button>
              )}
              {published && (
                <>
                  <button className="plain" onClick={() => T("Minutes")}>
                    View minutes
                  </button>
                  {edit && (
                    <button className="plain" onClick={() => M("assign")}>
                      Add a task
                    </button>
                  )}
                  <button
                    className="primary"
                    onClick={() => go(demo ? "Handover" : "Home")}
                  >
                    {demo ? "View handover" : "Done"} <ArrowRight />
                  </button>
                </>
              )}
            </div>
          </>
        )}
        {draft && m.undo && (
          <button
            className="undo plain"
            disabled={busy}
            onClick={() => change("undo")}
          >
            <Undo2 /> Undo last review
          </button>
        )}
      </section>
      {demo && (
        <small className="fine">
          Demo workspace · Fictional records and synthetic audio
        </small>
      )}
    </div>
  );
}
import { coverage } from "./coverage.js";
function Coverage({ text, findings, audio, draft, add, busy }) {
  const chapters = React.useMemo(
    () => coverage(text, findings),
    [text, findings],
  );
  const [selected, choose] = useState(null),
    [index, setIndex] = useState(null);
  const missed = chapters.filter((x) => !x.references);
  if (chapters.length < 2) return null;
  const current =
    chapters.find((x) => x.k === selected) || missed[0] || chapters[0];
  const pos = index ?? current.best;
  const row = current.rows[pos] || current.rows[current.best];
  const quote = "Discussion " + row.match(/^\[.*?\]/)[0] + " " + content(row);
  return (
    <details className="hear coverage">
      <summary>
        {missed.length
          ? missed.length +
            " of " +
            chapters.length +
            " sections have no draft reference"
          : "Check all " + chapters.length + " sections"}
      </summary>
      <p>
        Each section spans ten minutes. A reference links a draft line to a
        passage. Other decisions may still be missing.
      </p>
      <div className="timeline">
        {chapters.map((c) => (
          <button
            key={c.k}
            type="button"
            aria-pressed={c.k === current.k}
            aria-label={
              "Minute " +
              c.k * 10 +
              (c.references ? ", linked" : ", no draft reference")
            }
            onClick={() => {
              choose(c.k);
              setIndex(null);
            }}
          >
            {c.k * 10}m {c.references ? "✓" : "·"}
          </button>
        ))}
      </div>
      <small>
        {current.references
          ? current.references + " draft references"
          : "No draft reference"}{" "}
        · Turn {pos + 1} of {current.rows.length}
      </small>
      <p>{row}</p>
      <Listen key={current.k + "-" + pos} src={audio} line={row} />
      <div className="nextRow">
        <button
          type="button"
          disabled={!pos}
          className="plain"
          onClick={() => setIndex(pos - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="plain"
          disabled={pos >= current.rows.length - 1}
          onClick={() => setIndex(pos + 1)}
        >
          Next turn
        </button>
      </div>
      {add && (
        <button
          type="button"
          disabled={busy || draft.includes(quote) || !content(row)}
          onClick={() => add(draft + "\n" + quote)}
        >
          {draft.includes(quote)
            ? "Already included"
            : "Add as discussion note"}
        </button>
      )}
    </details>
  );
}
