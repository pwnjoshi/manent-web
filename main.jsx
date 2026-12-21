import CloudSpeech from "./CloudSpeech";
import VoiceReview from "./VoiceReview";
import AudioReview from "./AudioReview";
import { pairedTranscript } from "./companion";
import { people, demoMeetings } from "./fixtures";
import { Draft, Notebook } from "./Draft";
import { Guide, Menu as Tools, Home, Stepper } from "./Guide";
import "./simple.css";
import Month from "./Calendar";
import Sound, { Difference } from "./Sound";
import { splitAudio } from "./media";
import {
  Assistant as Ask,
  Translation,
  Overview,
  Library,
  Notices,
} from "./Intel";
import Connect, { callback } from "./Connect";
import { Memory, Preparation, LiveHints, Followup, CalendarFile } from "./more";
import React, { useState as use, useRef, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  AudioLines,
  CalendarDays,
  LayoutGrid,
  Files,
  GitBranch,
  ListChecks,
  Settings,
  PanelLeft,
  ChevronRight,
  Check,
  Plus,
  X,
  Sparkles,
  ShieldCheck,
  Sun,
  Moon,
  Search,
  Mic,
  Square,
  ArrowUp,
  Menu,
  TriangleAlert,
  Clock3,
  Users,
  BookOpen,
  LogOut,
  CircleCheck,
  ChevronsUpDown,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import {
  meeting,
  sample,
  roles,
  uid,
  lines,
  today,
  verify,
  content,
  decisions,
  actions,
  minutes,
  answer,
} from "./logic";
import { create, apply, view } from "./state";
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
const $ = (id) => document.getElementById(id),
  date = (d) =>
    new Date(d + "T12:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
function Logo() {
  return (
    <span className="brand">
      <img width="36" height="36" alt="" src="/mark.svg" />
      Manent
    </span>
  );
}
import Front from "./Front";
import "./workspace.css";
import { RailIcon, VidurMark, Handover } from "./Identity";
import "./rail.css";
import { managePlayback, pauseEvidence } from "./playback";
function Landing(props) {
  return <Front {...props} Logo={Logo} />;
}
const navs = [
  ["Home", LayoutGrid],
  ["Meetings", Files],
  ["Calendar", CalendarDays],
  ["Decisions", GitBranch],
  ["Tasks", ListChecks],
  ["Vidur", Sparkles],
  ["Handover", BookOpen],
  ["Members", Users],
  ["Approvals", ShieldCheck],
  ["Library", BookOpen],
  ["Inbox", Clock3],
  ["Settings", Settings],
];
const president = "meera@example.org",
  secretary = "asha@example.org";
const seed = () => ({
  ...create("Aarohan Club", president),
  members: {
    ...Object.fromEntries(people.map((x) => [x, "Member"])),
    [president]: "President",
    [secretary]: "Secretary",
    "kabir@example.org": "Treasurer",
    "omkar@example.org": "Guest",
  },
  meetings: demoMeetings(),
});
let client;
async function api(a) {
  if (__URL__) {
    client ??= (
      await import("@aws-amplifygen3/backend-client-js")
    ).createClient(__URL__, __KEY__, { auth: { sessionStore: "cookie" } });
    if (a.op === "logout") {
      await client.auth.signOut();
      return { orgs: [] };
    }
    if (["register", "login"].includes(a.op)) {
      const { data, error } = await client.auth[
        a.op === "register" ? "signUp" : "signIn"
      ].email({
        email: a.email,
        password: a.password,
        name: a.email.split("@")[0],
      });
      if (error) throw Error(error.message);
      if (!data?.session)
        throw Error("Check your email for verification, then sign in.");
      a = { op: "me" };
    }
  }
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(a),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error(
      "Account service unavailable on this host. Explore the demo instead.",
    );
  const j = await r.json();
  if (j.error) throw Error(j.error);
  return j;
}
function download(name, data) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type: "text/plain" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function word(title, body) {
  const { Document, Packer, Paragraph } = await import("docx");
  download(
    "minutes.docx",
    await Packer.toBlob(
      new Document({
        sections: [
          {
            children: [title, ...lines(body)].map(
              (text) => new Paragraph(text),
            ),
          },
        ],
      }),
    ),
  );
}

function App() {
  const [page, P] = use("landing"),
    [user, U] = use(null),
    [orgs, O] = use([]),
    [oid, B] = use(""),
    [demo, D] = use(false),
    [mid, M] = use(""),
    [tab, T] = use("MinuteProof"),
    [citation, cite] = use(""),
    [msg, F] = use(""),
    [dark, H] = use(false),
    [side, S] = use(false),
    [query, Q] = use(""),
    [q, A] = use(""),
    [busy, L] = use(false);
  effect(() => {
    if (
      import.meta.env.VITE_GUEST_ONLY !== "true" &&
      location.hash === "#workspace"
    )
      api({ op: "me" })
        .then((r) => {
          if (r.who && location.hash === "#workspace") {
            U(r.who);
            O(r.orgs);
            go(r.orgs.length ? "Home" : "Setup");
          }
        })
        .catch(() => {});
  }, []);
  effect(managePlayback, []);
  const timer = useRef(),
    org = orgs.find((x) => x.id === oid) || orgs[0],
    o = org && (demo ? view(org, user) : org),
    role = o?.members[user],
    admin = role === "President",
    edit = admin || role === "Secretary",
    ms = o?.meetings || [],
    m = ms.find((x) => x.id === mid);
  function say(s) {
    F(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => F(""), 4200);
  }
  effect(() => {
    if (!side) return;
    const close = (e) => {
      if (e.key === "Escape") {
        S(false);
        document.querySelector('[aria-label="Open navigation"]')?.focus();
      }
    };
    document.addEventListener("keydown", close);
    document.querySelector('[aria-label="Close navigation"]')?.focus();
    return () => document.removeEventListener("keydown", close);
  }, [side]);
  function showMenu() {
    pauseEvidence();
    S(true);
  }
  effect(() => {
    if (!side) return;
    const compact = window.matchMedia("(max-width: 850px)");
    const reset = () => {
      if (!compact.matches) S(false);
    };
    compact.addEventListener("change", reset);
    return () => compact.removeEventListener("change", reset);
  }, [side]);
  function go(n) {
    pauseEvidence();
    clearTimeout(timer.current);
    F("");
    if (n === "landing") history.replaceState(null, "", location.pathname);
    P(n);
    S(false);
    Q("");
    A("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function open(x, t = "Guide", source = "") {
    cite(t === "Transcript" && !x.restricted ? source : "");
    M(x.id);
    T(x.restricted ? "Minutes" : t);
    go("Meeting");
  }
  function start(corrected = false) {
    if (
      demo &&
      !window.confirm(
        "Reset this practice workspace? Your sample edits will be discarded.",
      )
    )
      return;
    const a = seed();
    if (corrected === true) {
      const meeting = a.meetings[0];
      const item = verify(meeting.t, meeting.draft).find(
        (x) => x.status === "Contradicted",
      );
      if (item?.fix)
        apply(a, secretary, {
          op: "correct",
          id: meeting.id,
          data: {
            claim: item.claim,
            draft: meeting.draft.replace(item.claim, () => item.fix),
          },
        });
    }
    D(true);
    O([a]);
    B(a.id);
    U(secretary);
    open(a.meetings[0]);
  }
  async function run(a, done) {
    try {
      L(true);
      if (demo && a.op !== "logout") {
        const copy = structuredClone(org);
        apply(copy, user, a);
        O([copy]);
      } else {
        let chunks = [];
        if (["begin", "create"].includes(a.op) && a.data.audio) {
          const [data, parts] = splitAudio(a.data);
          chunks = parts;
          a = { ...a, data };
        }
        const r = await api({
          ...a,
          org:
            a.id || ["invite", "role", "retain", "create"].includes(a.op)
              ? org?.id
              : undefined,
          rev: org?.rev,
        });
        for (let part = 0; part < chunks.length; part++) {
          F("Saving recording · " + (part + 1) + " / " + chunks.length);
          await api({
            op: "putMedia",
            org: org.id,
            id: a.data.id,
            part,
            payload: chunks[part],
          });
        }
        if (chunks.length) F("");
        U(r.who);
        O(r.orgs);
        D(false);
        if (["join", "newOrg"].includes(a.op))
          B(
            r.orgs.find((x) => !orgs.some((y) => x.id === y.id))?.id ||
              r.orgs.at(-1)?.id,
          );
        if (["register", "login"].includes(a.op)) {
          history.replaceState(null, "", "#workspace");
          go(r.orgs.length ? "Home" : "Setup");
        }
      }
      done?.();
    } catch (e) {
      say(e.message);
    } finally {
      L(false);
    }
  }
  function change(op, data, done) {
    return run({ op, data, id: m?.id }, done);
  }
  const btn = (n, I) => (
    <button
      key={n}
      className={
        "nav " +
        (page === n || (page === "Meeting" && n === "Meetings") ? "active" : "")
      }
      aria-current={
        page === n || (page === "Meeting" && n === "Meetings")
          ? "page"
          : undefined
      }
      onClick={() => go(n)}
    >
      <RailIcon name={n} fallback={I} />
      {n}
      {n === "Meetings" && <span className="countBadge">{ms.length}</span>}
    </button>
  );
  const filtered = ms.filter((x) =>
    (x.title + " " + x.draft + " " + x.date)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const tasks = ms.flatMap((x) => x.tasks.map((a) => ({ ...a, m: x })));
  const hist = ms
    .filter((x) => x.stage === "Published" || x.official)
    .map((x) => (x.official ? { ...x, draft: x.official.draft } : x));
  const report =
    o &&
    [
      o.name + " • Leadership handover",
      ...hist.map((x) => x.date + " — " + x.title + "\n" + x.draft),
      "Pending commitments",
      ...tasks
        .filter((a) => !a.done)
        .map((a) => a.owner + " — " + a.title + " " + a.due),
    ].join("\n\n");
  const listing = (arr) =>
    arr.length ? (
      arr.map((x) => (
        <button key={x.id} className="entry" onClick={() => open(x)}>
          <span className="box">
            <AudioLines />
          </span>
          <span>
            {x.title}
            <small>
              {date(x.date)} {x.private ? " · Private" : ""}
            </small>
          </span>
          <span className="push tag">
            {x.scheduled ? "Scheduled" : x.stage}
          </span>
          <ChevronRight />
        </button>
      ))
    ) : (
      <p>No meetings here yet.</p>
    );
  const taskList = (arr) =>
    arr.length ? (
      arr.map((a) => (
        <label key={a.id} className="entry">
          <input
            type="checkbox"
            checked={a.done}
            disabled={!edit && a.owner !== user}
            onChange={() => run({ op: "task", id: a.m.id, data: a.id })}
          />
          <span>
            {a.done ? <s>{a.title}</s> : a.title}
            <small>
              {a.owner} · {a.due} · {a.priority} · {a.m.title}
            </small>
          </span>
          {!a.done && edit && (
            <a
              className="btn push"
              href={
                "mailto:" +
                encodeURIComponent(a.owner) +
                "?subject=" +
                encodeURIComponent("Follow-up · " + a.m.title) +
                "&body=" +
                encodeURIComponent(
                  "Please confirm progress on " +
                    a.title +
                    " by " +
                    a.due +
                    ".",
                )
              }
              onClick={(e) => e.stopPropagation()}
            >
              Draft reminder
            </a>
          )}
        </label>
      ))
    ) : (
      <p>No assignments yet.</p>
    );
  const login = page === "login";
  const auth = ["login", "register", "Setup"].includes(page);
  return (
    <div className={dark && page !== "landing" ? "night" : ""}>
      {msg && (
        <div className="toast" role="alert">
          {msg}
        </div>
      )}
      {page === "offline" ? (
        <Notebook close={() => go("landing")} />
      ) : page === "landing" ? (
        <Landing demo={start} auth={go} />
      ) : auth ? (
        <div className="auth">
          <div className="card">
            <Logo />
            <h2>
              {page === "Setup"
                ? "Your workspace"
                : login
                  ? "Welcome back"
                  : "Create your account"}
            </h2>
            {page === "Setup" ? (
              ["newOrg", "join"].map((op, i) => (
                <form
                  key={op}
                  onSubmit={(e) => {
                    e.preventDefault();
                    run({ op, data: e.target.text.value }, () => go("Home"));
                  }}
                >
                  <input
                    name="text"
                    required
                    placeholder={i ? "Invitation code" : "Organization name"}
                  />
                  <button className={i ? "" : "primary"}>
                    {i ? "Join with code" : "Create organization"}
                  </button>
                </form>
              ))
            ) : (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run({
                      op: page,
                      email: e.target.email.value,
                      password: e.target.pass.value,
                    });
                  }}
                >
                  <label>
                    Email
                    <input name="email" required type="email" />
                  </label>
                  <label>
                    Password
                    <input
                      name="pass"
                      type="password"
                      minLength={10}
                      placeholder="10 characters minimum"
                      required
                    />
                  </label>
                  <button disabled={busy} className="primary">
                    {login ? "Sign in" : "Create account"} <ArrowRight />
                  </button>
                </form>
                <button
                  className="plain"
                  onClick={() => go(login ? "register" : "login")}
                >
                  {login ? "Create account" : "Sign in instead"}
                </button>
              </>
            )}
            <button
              className="plain"
              onClick={() => go(o ? "Home" : "landing")}
            >
              Back
            </button>
          </div>
        </div>
      ) : (
        o && (
          <div
            className={
              "workspace clean " +
              (page === "Meeting" && tab === "Guide" ? "inGuide" : "")
            }
          >
            {side && (
              <button
                className="railScrim"
                aria-label="Dismiss menu"
                onClick={() => S(false)}
              />
            )}
            <aside
              id="workspace-menu"
              aria-label="Workspace navigation"
              className={side ? "show" : ""}
            >
              <div className="row between">
                <Logo />
                <button
                  className="mobile"
                  aria-label="Close navigation"
                  onClick={() => S(false)}
                >
                  <X />
                </button>
              </div>
              <select
                aria-label="Organization"
                value={o.id}
                onChange={(e) => {
                  if (e.target.value === "add") go("Setup");
                  else {
                    B(e.target.value);
                    go("Home");
                  }
                }}
              >
                {orgs.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
                {!demo && <option value="add">+ Create or join</option>}
              </select>
              {navs
                .filter(([n]) =>
                  [
                    "Home",
                    "Meetings",
                    "Calendar",
                    "Tasks",
                    "Handover",
                    "Vidur",
                  ].includes(n),
                )
                .map(([n, I]) => btn(n, I))}
              <details
                className="allTools"
                open={navs
                  .slice(2)
                  .some(
                    ([n]) =>
                      page === n &&
                      !["Tasks", "Handover", "Calendar", "Vidur"].includes(n),
                  )}
              >
                <summary>More tools</summary>
                {navs
                  .filter(
                    ([n]) =>
                      ![
                        "Home",
                        "Meetings",
                        "Calendar",
                        "Tasks",
                        "Handover",
                        "Vidur",
                      ].includes(n),
                  )
                  .map(([n, I]) => btn(n, I))}
              </details>
              <div style={{ flex: 1 }} />
              <small>
                {user}
                <br />
                {role}
              </small>
              <button
                className="nav"
                onClick={() => {
                  if (demo) {
                    D(false);
                    O([]);
                    U(null);
                    go("landing");
                  } else run({ op: "logout" }, () => go("landing"));
                }}
              >
                <LogOut />
                {demo ? "Exit demo" : "Sign out"}
              </button>
            </aside>
            <main inert={side}>
              <div className="bar">
                <button
                  className="mobile"
                  aria-controls="workspace-menu"
                  aria-expanded={side}
                  aria-label="Open navigation"
                  onClick={showMenu}
                >
                  <Menu />
                </button>
                <span className="wide">{o.name}</span>
                {demo ? (
                  <>
                    <b className="purple">Demo</b>
                    <select
                      aria-label="Demo role"
                      value={user}
                      onChange={(e) => U(e.target.value)}
                    >
                      {Object.entries(o.members)
                        .filter(
                          ([k]) =>
                            people.slice(0, 4).includes(k) ||
                            k === people.at(-1),
                        )
                        .map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                    </select>
                    <button onClick={start}>Reset</button>
                  </>
                ) : (
                  <button
                    onClick={() =>
                      run({ op: "me" }, () => say("Workspace refreshed"))
                    }
                  >
                    Refresh
                  </button>
                )}
                <span className="push" />
                <button aria-label="Toggle theme" onClick={() => H(!dark)}>
                  {dark ? <Sun /> : <Moon />}
                </button>
                <button className="soft wide" onClick={() => go("Vidur")}>
                  <VidurMark /> Ask Vidur
                </button>
              </div>
              <div className="inside">
                {!["Meeting", "Home", "New meeting", "Start meeting"].includes(
                  page,
                ) && (
                  <div className="row between">
                    <h2>{page === "Home" ? "Your workspace" : page}</h2>
                    {edit &&
                      ["Home", "Meetings", "Calendar"].includes(page) && (
                        <button
                          className="primary"
                          onClick={() => go("New meeting")}
                        >
                          <Plus /> New meeting
                        </button>
                      )}
                  </div>
                )}
                {page === "Home" && (
                  <Home {...{ ms, edit, admin, go, open, listing, user }} />
                )}
                {page === "Decisions" && <Memory list={hist} open={open} />}
                {page === "Calendar" && <Month ms={ms} open={open} />}
                {["Meetings", "Calendar"].includes(page) && (
                  <>
                    {page === "Calendar" && <h3>All meetings · All dates</h3>}
                    <input
                      aria-label="Search meetings or dates"
                      placeholder="Search meetings or dates"
                      value={query}
                      onChange={(e) => Q(e.target.value)}
                    />
                    {listing(
                      page === "Calendar"
                        ? [...filtered].sort((a, b) =>
                            b.date.localeCompare(a.date),
                          )
                        : filtered,
                    )}
                  </>
                )}
                {(page === "New meeting" || page === "Start meeting") && (
                  <Capture
                    {...{ say, o, user, demo, busy }}
                    existing={page === "Start meeting" ? m : null}
                    save={(x) =>
                      run(
                        page === "Start meeting"
                          ? { op: "begin", id: m.id, data: x }
                          : { op: "create", data: x },
                        () => open(x),
                      )
                    }
                  />
                )}
                {page === "Meeting" &&
                  (m ? (
                    <Review
                      key={m.id + o.rev + user}
                      citation={citation}
                      {...{
                        m,
                        o,
                        edit,
                        admin,
                        change,
                        tab,
                        T,
                        say,
                        taskList,
                        tasks,
                        demo,
                        user,
                      }}
                      go={go}
                      busy={busy}
                      switchRole={() => U(president)}
                    />
                  ) : (
                    <p>You don’t have access to this meeting.</p>
                  ))}
                {page === "Approvals" &&
                  listing(ms.filter((x) => x.stage === "Review"))}
                {page === "Inbox" && <Notices {...{ ms, user, role, open }} />}
                {page === "Library" && <Library {...{ ms, open }} />}
                {page === "Tasks" && (
                  <>
                    <div className="tabs">
                      {["List", "Board", "My tasks"].map((x) => (
                        <button
                          key={x}
                          className={(q || "List") === x ? "selected" : ""}
                          onClick={() => A(x)}
                        >
                          {x}
                        </button>
                      ))}
                    </div>
                    {q === "Board" ? (
                      <div className="grid">
                        {["Overdue", "Upcoming", "Completed"].map(
                          (label, i) => (
                            <div key={i}>
                              <h3>{label}</h3>
                              {taskList(
                                tasks.filter((a) =>
                                  i === 2
                                    ? a.done
                                    : !a.done &&
                                      (i === 0
                                        ? a.due < today()
                                        : a.due >= today()),
                                ),
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    ) : (
                      taskList(
                        tasks.filter(
                          (a) => q !== "My tasks" || a.owner === user,
                        ),
                      )
                    )}
                  </>
                )}
                {page === "Vidur" && (
                  <Ask key={o.id + user + o.rev} ms={ms} open={open} />
                )}
                {page === "Handover" && (
                  <Handover
                    hist={hist}
                    tasks={tasks}
                    open={open}
                    download={() => word(o.name, report)}
                  />
                )}
                {page === "Members" && (
                  <>
                    {Object.entries(o.members).map(([email, r]) => (
                      <div className="entry" key={email}>
                        {email}
                        <select
                          className="push"
                          disabled={!admin || email === user || demo}
                          value={r}
                          onChange={(e) =>
                            run({
                              op: "role",
                              data: { email, role: e.target.value },
                            })
                          }
                        >
                          {roles.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                    {admin && !demo && (
                      <div className="card">
                        <h3>Invite a member</h3>
                        <select id="invite" defaultValue="Member">
                          {roles.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                        <button
                          onClick={() =>
                            run({ op: "invite", data: $("invite").value })
                          }
                        >
                          Create single-use code
                        </button>
                        {o.invites.map((i) => (
                          <p key={i.code}>
                            {i.role} · {i.code}
                            <br />
                            Expires {new Date(i.expires).toLocaleString()}
                          </p>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {page === "Settings" && (
                  <>
                    <h3>Workspace preferences</h3>
                    <p>
                      Voice recognition is optional. Audio can be sent to your
                      browser’s speech service only when enabled during capture.
                      Local model downloads require an internet connection.
                    </p>
                    <h3>Evidence retention</h3>
                    <p>
                      Recordings and transcripts expire after {o.days} days.
                      Cloud deletion runs when an authorized user next accesses
                      the workspace. Minutes and assignments remain. Demo data
                      resets on reload.
                    </p>
                    {admin && !demo && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (
                            confirm(
                              "Shortening this period can delete existing evidence. Continue?",
                            )
                          )
                            run({ op: "retain", data: +$("days").value });
                        }}
                      >
                        <input
                          id="days"
                          type="number"
                          min="1"
                          max="365"
                          defaultValue={o.days}
                        />
                        <button>Save retention days</button>
                      </form>
                    )}
                    <h3>Activity</h3>
                    {o.events.map((a, i) => (
                      <p key={i}>
                        {a.date} · {a.by} · {a.op}
                      </p>
                    ))}
                  </>
                )}
              </div>
              <nav className="phoneDock" aria-label="Quick navigation">
                {navs
                  .filter(([n]) =>
                    ["Meetings", "Calendar", "Tasks", "Vidur"].includes(n),
                  )
                  .map(([n, I]) => (
                    <button
                      key={n}
                      aria-label={"Go to " + n}
                      aria-current={
                        page === n || (n === "Meetings" && page === "Meeting")
                          ? "page"
                          : undefined
                      }
                      onClick={() => go(n)}
                    >
                      <RailIcon name={n} fallback={I} />
                      {n}
                    </button>
                  ))}
                <button
                  aria-label="All workspace tools"
                  aria-current={
                    ![
                      "Meeting",
                      "Meetings",
                      "Calendar",
                      "Tasks",
                      "Vidur",
                    ].includes(page)
                      ? "page"
                      : undefined
                  }
                  aria-controls="workspace-menu"
                  aria-expanded={side}
                  onClick={showMenu}
                >
                  <Menu />
                  More
                </button>
              </nav>
            </main>
          </div>
        )
      )}
    </div>
  );
}
function Review({
  citation,
  m,
  o,
  edit,
  admin,
  change,
  tab,
  T,
  say,
  taskList,
  tasks,
  demo,
  user,
  switchRole,
  go,
  busy,
}) {
  const [d, D] = use(m.draft),
    [t, U] = use(m.t),
    [chosen, C] = use(0),
    [translated, Tr] = use(""),
    [search, Find] = use("");
  const draft = edit && m.stage === "Draft",
    dirty = d !== m.draft || t !== m.t,
    findings = React.useMemo(
      () => verify(translated || t, d),
      [t, d, translated],
    ),
    f = findings[chosen] || findings[0];
  const [stored, setStored] = use(""),
    [loadStatus, setStatus] = use("");
  const audio = usePlayback(
    m.sample && !m.expired ? "/sample.mp3" : m.audio || stored,
  );
  effect(() => {
    if (!m.media || m.expired || m.restricted) return;
    let stop = false,
      url;
    (async () => {
      const buffers = [];
      for (let part = 0; part < m.media.parts; part++) {
        if (stop) return;
        setStatus(
          "Loading private recording · " + (part + 1) + " / " + m.media.parts,
        );
        const { payload } = await api({
          op: "getMedia",
          org: o.id,
          id: m.id,
          part,
        });
        buffers.push(Uint8Array.from(atob(payload), (v) => v.charCodeAt(0)));
      }
      if (stop) return;
      url = URL.createObjectURL(new Blob(buffers, { type: m.media.type }));
      setStored(url);
      setStatus("");
    })().catch((e) => setStatus(e.message));
    return () => {
      stop = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [m.id, o.id]);
  const selectedLine = tab === "Transcript" && citation ? citation : f?.ref;
  React.useLayoutEffect(() => {
    if (tab !== "Transcript" || !citation) return;
    const target = document.querySelector(".inside .quote.hit");
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [citation, tab]);
  function play(x) {
    const time = x.match(/^\[(?:(\d+):)?(\d+):(\d+)/),
      a = $("player");
    if (!a || !time) return say("No timed recording available");
    a.currentTime =
      Number(time[1] || 0) * 3600 + Number(time[2]) * 60 + Number(time[3]);
    a.play().catch(() => say("Audio unavailable"));
  }
  const save = () =>
    change("save", { draft: d, t }, () => {
      T("Guide");
      say("Saved");
    });
  if (tab === "Guide" && !m.restricted)
    return (
      <Guide
        {...{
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
        }}
      />
    );
  const evidence = (x) => (
    <button
      className={"quote " + (selectedLine === x ? "hit" : "")}
      aria-current={selectedLine === x ? "true" : undefined}
      key={x}
      onClick={() => play(x)}
    >
      {audio && <Play />}
      {x}
    </button>
  );
  return (
    <>
      <small>
        {!m.restricted && (
          <button
            className="plain"
            onClick={() => {
              if (!dirty || confirm("Discard unsaved edits?")) T("Guide");
            }}
          >
            ← Back to guided review
          </button>
        )}
        <CalendarDays /> {date(m.date)} {m.startTime}{" "}
        {m.startTime && m.timezone}　·　{m.stage}{" "}
        {m.private ? " · Private" : ""}
      </small>
      <div className="row between wrap">
        <h2>{m.title}</h2>
        {draft && !dirty && (
          <button className="primary" onClick={() => T("Guide")}>
            Continue review <ArrowRight />
          </button>
        )}
        {draft && dirty && (
          <button className="primary" onClick={save}>
            Save draft
          </button>
        )}
        {m.stage === "Review" &&
          (admin ? (
            <div className="row">
              <button
                onClick={() => {
                  const n = prompt("Requested changes");
                  if (n) change("return", n);
                }}
              >
                Request changes
              </button>
              <button
                className="primary"
                disabled={m.author === user}
                onClick={() => {
                  pauseEvidence();
                  T("Guide");
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
              >
                Review before approval
              </button>
            </div>
          ) : demo ? (
            <button className="primary" onClick={switchRole}>
              Switch to president
            </button>
          ) : (
            <span>Awaiting president</span>
          ))}
        {admin && m.stage === "Approved" && (
          <button
            className="primary"
            onClick={() => change("publish", null, () => T("Tasks"))}
          >
            Publish minutes
          </button>
        )}
        {edit && m.stage === "Published" && (
          <button onClick={() => change("revise")}>New revision</button>
        )}
      </div>
      {m.stage === "Review" && m.author === user && admin && (
        <p>
          Another president must review this version. To use your secretary,
          request changes and have them resubmit.
        </p>
      )}
      {m.sample && (
        <small>
          Fictional meeting · Synthetic audio · Changes last until reload
        </small>
      )}
      <div className="row wrap meta">
        <CalendarFile m={m} />
        {m.participants?.length > 0 && (
          <details>
            <summary>{m.participants.length} participants</summary>
            {m.participants.join(", ")}
          </details>
        )}
        {m.files?.map((f, i) => (
          <details key={i}>
            <summary>{f.name}</summary>
            <pre>{f.text}</pre>
          </details>
        ))}
        {m.agenda && (
          <details>
            <summary>Agenda</summary>
            <pre>{m.agenda}</pre>
          </details>
        )}
      </div>
      <div
        className="tabs meetingTabs"
        role="group"
        aria-label="Meeting sections"
      >
        {(m.restricted
          ? ["Minutes", "Tasks"]
          : [
              "MinuteProof",
              "Transcript",
              "Minutes",
              "Tasks",
              "History",
              "Vidur",
            ]
        ).map((x) => (
          <button
            className={tab === x ? "selected" : ""}
            aria-pressed={tab === x}
            onClick={(event) => {
              pauseEvidence();
              if (window.matchMedia("(max-width: 850px)").matches)
                event.currentTarget.parentElement.scrollIntoView({
                  block: "start",
                  behavior: "instant",
                });
              T(x);
            }}
            key={x}
          >
            {x}
          </button>
        ))}
      </div>
      {translated && (
        <p>
          Using a translated copy. Check the original transcript before
          approving. <button onClick={() => Tr("")}>Use original</button>
        </p>
      )}
      {loadStatus && <small>{loadStatus}</small>}
      {audio && ["MinuteProof", "Transcript"].includes(tab) && (
        <Sound src={audio} />
      )}
      {audio &&
        ["MinuteProof", "Transcript"].includes(tab) &&
        m.bookmarks?.map((b, i) => (
          <button
            key={i}
            onClick={() =>
              play(
                "[" + new Date(b.sec * 1000).toISOString().slice(11, 19) + "]",
              )
            }
          >
            <Play />
            {b.note}
          </button>
        ))}
      {m.expired && (
        <p>Evidence expired or deleted. Approved text is still available.</p>
      )}
      {tab === "MinuteProof" && !m.restricted && (
        <>
          <div className="row between wrap">
            <h3>Claim review</h3>
            <small>
              {["Published", "Approved"].includes(m.stage)
                ? m.stage
                : "Human review required"}{" "}
              · {findings.filter((x) => x.status === "Supported").length} of{" "}
              {findings.length} claims supported
            </small>
          </div>
          <div className="grid">
            <div>
              {!findings.length && (
                <button onClick={() => T("Minutes")}>Write minutes</button>
              )}
              {findings.map((r, i) => (
                <button
                  className={"card finding " + (f === r ? "selected" : "")}
                  onClick={() => C(i)}
                  key={i}
                >
                  <span className={r.status === "Supported" ? "good" : "warn"}>
                    {r.status === "Supported" ? (
                      <CircleCheck />
                    ) : (
                      <TriangleAlert />
                    )}
                    {r.status}
                  </span>
                  <p>{r.claim}</p>
                  <Difference finding={r} />
                </button>
              ))}
            </div>
            {f && (
              <div className="card proof">
                <strong>
                  <AudioLines /> Source evidence
                </strong>
                {f.evidence.map(evidence)}
                {!f.evidence.length && (
                  <p>No matching evidence. Check the transcript.</p>
                )}
                {draft && f.fix && (
                  <>
                    <small>Proposed revision</small>
                    <p>{f.fix}</p>
                    <button
                      className="primary"
                      onClick={() => {
                        const updated =
                          f.status === "Missing from draft"
                            ? d + "\n" + f.fix
                            : d.replace(f.claim, f.fix);
                        change("save", { draft: updated, t }, () =>
                          say("Correction saved"),
                        );
                      }}
                    >
                      <Check /> Apply correction
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}
      {tab === "Transcript" && (
        <>
          <input
            placeholder="Search the transcript"
            value={search}
            onChange={(e) => Find(e.target.value)}
          />
          {draft && (
            <div className="row wrap">
              {[
                ...new Set(
                  lines(t)
                    .map(
                      (x) => x.match(/^(?:\[[\d:]+\]\s*)?([^:]{1,36}): /)?.[1],
                    )
                    .filter(Boolean),
                ),
              ].map((name) => (
                <button
                  key={name}
                  onClick={() => {
                    const n = prompt("Rename speaker", name);
                    if (n) U(t.replaceAll(name + ": ", n + ": "));
                  }}
                >
                  Rename {name}
                </button>
              ))}
            </div>
          )}
          {lines(t)
            .filter((x) => x.toLowerCase().includes(search.toLowerCase()))
            .map(evidence)}
          <Translation
            text={t}
            language={m.lang}
            apply={(v) => {
              Tr(v);
              T("MinuteProof");
            }}
          />
          {draft && !m.expired && (
            <label>
              Edit transcript
              <textarea value={t} onChange={(e) => U(e.target.value)} />
            </label>
          )}
          {admin && !m.expired && (
            <button
              onClick={() =>
                confirm(
                  "Permanently remove the recording, transcript, attachments and bookmarks? Pending verification will reset. Approved minutes will remain.",
                ) && change("purge")
              }
            >
              Delete evidence
            </button>
          )}
        </>
      )}
      {tab === "Minutes" && (
        <>
          <div className="row wrap">
            {draft && (
              <>
                <button
                  onClick={() => {
                    const gen = minutes(translated || t);
                    if (!gen)
                      return say("No explicit English outcomes detected");
                    if (!d || confirm("Replace current draft?")) D(gen);
                  }}
                >
                  <Sparkles /> AutoMOM
                </button>
                <input
                  aria-label="Import text minutes"
                  type="file"
                  accept=".txt,.md"
                  onChange={async (e) => {
                    if (e.target.files[0]) D(await e.target.files[0].text());
                  }}
                />
              </>
            )}
            <button onClick={() => word(m.title, d)}>DOCX</button>
            <button onClick={() => window.print()}>Print / PDF</button>
          </div>
          {draft ? (
            <textarea
              value={d}
              onChange={(e) => D(e.target.value)}
              placeholder="One claim per line"
            />
          ) : (
            <pre>{d}</pre>
          )}
          <Translation text={d} />
          <pre className="print">{d}</pre>
          {draft && <Draft value={d} onChange={D} notify={say} />}{" "}
          {draft && (
            <button onClick={() => download("minutes-draft.txt", d)}>
              Download editable draft
            </button>
          )}
          {m.versions.length > 0 && m.versions.at(-1).draft !== d && (
            <details>
              <summary>Changes since approval</summary>
              {lines(m.versions.at(-1).draft)
                .filter((s) => !lines(d).includes(s))
                .map((s, i) => (
                  <p key={i}>
                    <s>− {s}</s>
                  </p>
                ))}
              {lines(d)
                .filter((s) => !lines(m.versions.at(-1).draft).includes(s))
                .map((s, i) => (
                  <p key={i}>+ {s}</p>
                ))}
            </details>
          )}
          {m.notes.map((n, i) => (
            <p key={i}>
              {n.by} · {n.text}
            </p>
          ))}
          {edit && (
            <button
              disabled={dirty}
              onClick={() => {
                const n = prompt("Add a review comment");
                if (n) change("comment", n);
              }}
            >
              Comment
            </button>
          )}
        </>
      )}
      {tab === "History" && (
        <>
          {m.official && (
            <div className="card">
              <strong>Last published version</strong>
              <pre>{m.official.draft}</pre>
            </div>
          )}
          {m.versions.map((v, i) => (
            <div key={i} className="card">
              Approved by {v.by} ·{" "}
              <time dateTime={v.date}>
                {new Date(v.date).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
              {v.verification && (
                <p>
                  <strong>Verified by {v.verifiedBy || v.by}</strong> ·{" "}
                  {v.verification}
                </p>
              )}
              <pre>{v.draft}</pre>
            </div>
          ))}
          {m.audit.map((a, i) => (
            <p key={i}>
              <time dateTime={a.date}>
                {new Date(a.date).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>{" "}
              · {a.by} · {a.op} {a.note}
            </p>
          ))}
        </>
      )}
      {tab === "Tasks" && (
        <>
          {edit && m.stage === "Published" && <Followup m={m} />}
          {taskList(tasks.filter((a) => a.m.id === m.id))}
          {edit &&
            (m.stage === "Published" ? (
              <form
                className="card"
                onSubmit={(e) => {
                  e.preventDefault();
                  change("assign", {
                    title: $("job").value,
                    owner: $("owner").value,
                    due: $("due").value,
                    priority: $("priority").value,
                  });
                }}
              >
                <h3>Confirm assignment</h3>
                <input
                  id="job"
                  required
                  defaultValue={actions(d)[0]}
                  placeholder="Task"
                />
                <select
                  id="owner"
                  defaultValue={Object.keys(o.members).find(
                    (x) =>
                      x.split("@")[0] ===
                      actions(d)[0]?.split(" ")[0]?.toLowerCase(),
                  )}
                >
                  {Object.keys(o.members)
                    .filter((x) => !m.private || m.participants.includes(x))
                    .map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                </select>
                <select id="priority">
                  <option>Normal</option>
                  <option>High</option>
                  <option>Low</option>
                </select>
                <input type="date" id="due" required />
                <button className="primary">Assign task</button>
              </form>
            ) : (
              <p>Publish approved minutes to assign tasks.</p>
            ))}
        </>
      )}
      {tab === "Vidur" && <Ask ms={[{ ...m, t }]} />}
    </>
  );
}
function usePlayback(source) {
  const [url, setUrl] = use("");
  effect(() => {
    if (!source?.startsWith("data:")) return;
    let active = true,
      href;
    fetch(source)
      .then((r) => r.blob())
      .then((blob) => {
        if (active) {
          href = URL.createObjectURL(blob);
          setUrl(href);
        }
      })
      .catch(() => setUrl(""));
    return () => {
      active = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [source]);
  return source?.startsWith("data:") ? url : source;
}
function repeated(t) {
  const seen = new Map();
  for (const line of t.split("\n")) {
    const words = line
      .replace(/^\[.*?\]\s*(Speaker \d+:)?/, "")
      .trim()
      .toLowerCase();
    if (words.length < 16) continue;
    seen.set(words, (seen.get(words) || 0) + 1);
    if (seen.get(words) >= 3) return true;
  }
  return false;
}
function Capture({ o, user, say, save, demo, busy, existing }) {
  const [labelVoices, setLabel] = use(false);
  const [fast, setFast] = use(false);
  const [precise, quality] = use(false),
    [speakerCount, setSpeakerCount] = use(4),
    [stage, setStage] = use(""),
    [engineInfo, setEngineInfo] = use("");

  const [source, choose] = use(existing ? "Record now" : ""),
    [detail, setDetail] = use(false);
  const sources = [
    ["Record now", "Use your microphone", Mic],
    ["Upload a recording", "Audio or video", AudioLines],
    ["Use a transcript", "Paste text or import a file", Files],
    ["Schedule for later", "Pick a date and prepare invitations", CalendarDays],
  ];
  const [t, U] = use(""),
    [audio, R] = use(""),
    [rec, G] = use(false),
    [consent, C] = use(false),
    [priv, V] = use(false),
    [paused, H] = use(false),
    [lang, L] = use("en-IN"),
    [reading, J] = use(false),
    [files, setFiles] = use([]),
    [bookmarks, mark] = use([]),
    [elapsed, tick] = use(0);
  effect(() => {
    if (!rec || paused) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [rec, paused]);
  const localEnglish =
    import.meta.env.VITE_LOCAL_SPEECH === "true" && lang.startsWith("en");
  const enhanced = precise && lang.startsWith("en") && !localEnglish;
  const [agenda, agendaUpdate] = use("");
  const pauseStarted = useRef();
  const recorder = useRef(),
    speech = useRef(),
    start = useRef();
  effect(
    () => () => {
      speech.current?.abort();
      recorder.current?.stream.getTracks().forEach((x) => x.stop());
    },
    [],
  );
  const playback = usePlayback(audio),
    [percent, setPercent] = use(null),
    stopSpeech = useRef(null);
  effect(() => () => stopSpeech.current?.abort(), []);
  const [partial, preview] = use("");
  const latestTranscript = useRef(t),
    currentAudio = useRef(audio);
  latestTranscript.current = t;
  currentAudio.current = audio;
  async function processLocal(enhanced) {
    if (!consent || rec || reading) return;
    preview("");
    J(true);
    stopSpeech.current = new AbortController();
    setPercent(0);
    try {
      setEngineInfo("");
      setStage("Preparing audio");
      const result = await (
        await import("./transcribe")
      ).transcribe(
        audio,
        lang,
        false,
        localEnglish && !enhanced && labelVoices
          ? Number(speakerCount)
          : labelVoices,
        (percent, label) => {
          setPercent(percent);
          setStage(label || "Transcribing");
        },
        stopSpeech.current.signal,
        enhanced
          ? {
              fast,
              count: labelVoices ? Number(speakerCount) : 0,
            }
          : null,
        (chunk) =>
          preview((previous) => [previous, chunk].filter(Boolean).join("\n")),
      );
      preview("");
      if (latestTranscript.current !== t || currentAudio.current !== audio) {
        say("Your recording or transcript changed. The current work was kept.");
        return;
      }
      U(enhanced ? result.text : result);
      setEngineInfo(
        enhanced
          ? result.note ||
              "Both English passes completed. Review the marked passages."
          : "",
      );
    } catch (e) {
      say(
        e.name === "AbortError"
          ? "Transcription stopped."
          : "Transcription unavailable. Import text instead.",
      );
    } finally {
      J(false);
      setPercent(null);
    }
  }
  function load(file, fromMic = false) {
    if (!file) return;
    if (
      !fromMic &&
      (audio || t) &&
      !confirm("Replace the current recording and clear its transcript?")
    )
      return;
    if (file.size > 48 * 1024 * 1024) {
      download("meeting-recording", file);
      return say(
        "48 MB limit. A local copy was downloaded. Import a shorter clip.",
      );
    }
    const r = new FileReader();
    J(true);
    r.onload = () => {
      setEngineInfo("");
      preview("");
      if (!fromMic) U("");
      R(r.result);
      J(false);
    };
    r.onerror = () => J(false);
    r.readAsDataURL(file);
  }
  async function record() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }),
        r = (recorder.current = new MediaRecorder(stream, {
          audioBitsPerSecond: 48000,
        })),
        chunks = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((x) => x.stop());
        load(new Blob(chunks, { type: r.mimeType }), true);
        speech.current?.stop();
        G(false);
        H(false);
      };
      tick(0);
      mark([]);
      start.current = Date.now();
      r.start(1000);
      G(true);
      agendaUpdate(document.querySelector("[name=agenda]").value);
      const ST = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (ST && $("stt").checked) {
        const st = (speech.current = new ST());
        st.lang = lang;
        st.continuous = true;
        st.onresult = (e) => {
          if (r.state !== "recording") return;
          for (let i = e.resultIndex; i < e.results.length; i++)
            if (e.results[i].isFinal) {
              let text = e.results[i][0].transcript,
                sec = Math.floor((Date.now() - start.current) / 1000);
              U(
                (prev) =>
                  prev +
                  "\n[" +
                  new Date(sec * 1000).toISOString().slice(11, 19) +
                  "] " +
                  text,
              );
            }
        };
        st.onerror = () =>
          say("Speech recognition unavailable. Add the transcript manually.");
        st.start();
      }
    } catch (e) {
      say(e.message);
    }
  }
  return (
    <form
      className="captureFlow"
      onSubmit={(e) => {
        e.preventDefault();
        const a = new FormData(e.target),
          x = meeting(
            a.get("name").trim() || "Meeting · " + a.get("date"),
            t,
            a.get("draft").trim() || minutes(t),
            a.get("date"),
          );
        if (!source || (!detail && audio && !t)) return;
        if (source !== "Schedule for later" && !t.trim() && !audio)
          return say("Add audio or a transcript first.");
        if (!detail) {
          setDetail(true);
          window.scrollTo(0, 0);
          return;
        }
        if (reading || rec || busy) return;
        if (
          (t ||
            audio ||
            files.length ||
            (source !== "Schedule for later" && x.draft)) &&
          !consent
        )
          return say("Confirm consent before import");
        save({
          ...x,
          ...(source === "Schedule for later" ? { draft: "", t: "" } : {}),
          id: existing?.id || x.id,
          scheduled: source === "Schedule for later",
          agenda: a.get("agenda"),
          files: [...(existing?.files || []), ...files],
          bookmarks,
          startTime: a.get("startTime"),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          audio,
          private: priv,
          participants: a.getAll("member"),
          consent,
          lang,
        });
      }}
    >
      <Stepper
        labels={["Source", "Capture", "Details"]}
        index={!source ? 0 : detail ? 2 : 1}
      />
      {!source && (
        <div className="paper">
          <h2>How would you like to start?</h2>
          {sources
            .filter(([name]) => !existing || name !== "Schedule for later")
            .map(([name, desc, I]) => (
              <button
                type="button"
                aria-label={name}
                key={name}
                className="choice"
                onClick={() => {
                  choose(name);
                  setDetail(name === "Schedule for later");
                }}
              >
                <I />
                <span>
                  {name}
                  <small>{desc}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
        </div>
      )}
      <div className="flowBody" hidden={!source}>
        <button
          type="button"
          disabled={rec || busy || reading}
          className="plain"
          onClick={(e) => {
            if (detail && source !== "Schedule for later") setDetail(false);
            else {
              if (
                (audio ||
                  t ||
                  files.length ||
                  agenda ||
                  e.currentTarget.form.elements.draft.value) &&
                !confirm(
                  "Discard these meeting details and choose another method?",
                )
              )
                return;
              U("");
              R("");
              C(false);
              setFiles([]);
              mark([]);
              tick(0);
              agendaUpdate("");
              choose("");
              setDetail(false);
            }
          }}
        >
          ← Back
        </button>
        <div className="paper" hidden={!detail}>
          <h2>
            {source === "Schedule for later"
              ? "Schedule a meeting"
              : "Name your meeting"}
          </h2>
          <input
            name="name"
            placeholder="Meeting title"
            defaultValue={existing?.title || "Meeting · " + today()}
          />
          <details open={source === "Schedule for later"}>
            <summary>Time, agenda and documents</summary>
            <input
              name="date"
              type="date"
              defaultValue={existing?.date || today()}
              required
            />
            <label>
              Start time (optional)
              <input
                type="time"
                name="startTime"
                defaultValue={existing?.startTime}
              />
            </label>
            <textarea
              name="agenda"
              defaultValue={existing?.agenda}
              placeholder="Agenda and discussion topics"
              onChange={(e) => agendaUpdate(e.target.value)}
            />
            {rec &&
              lines(agenda).map((item, i) => (
                <label key={i}>
                  <input type="checkbox" />
                  {item}
                </label>
              ))}
            <Preparation o={o} />
            {source === "Schedule for later" && files.length > 0 && (
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => C(e.target.checked)}
                  required
                />{" "}
                I have permission to share these documents with meeting
                participants.
              </label>
            )}
            <label>
              Supporting documents · text or Markdown
              <input
                aria-label="Supporting documents"
                type="file"
                accept=".txt,.md"
                multiple
                onChange={async (e) => {
                  const list = Array.from(e.target.files);
                  if (list.reduce((n, f) => n + f.size, 0) > 150000)
                    return say("Documents must total under 150 KB");
                  setFiles(
                    await Promise.all(
                      list.map(async (f) => ({
                        name: f.name,
                        text: await f.text(),
                      })),
                    ),
                  );
                }}
              />
            </label>
          </details>
          <div hidden={!!existing}>
            <label>
              <input
                type="checkbox"
                checked={priv}
                onChange={(e) => V(e.target.checked)}
              />{" "}
              Private meeting
            </label>
            <details open={priv}>
              <summary>
                Participants · {Object.keys(o.members).length} members
              </summary>
              {Object.keys(o.members).map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    name="member"
                    value={k}
                    defaultChecked={k === user}
                  />
                  {k}
                </label>
              ))}
            </details>
          </div>
          <details hidden={source === "Schedule for later"}>
            <summary>Use my own draft minutes</summary>
            <textarea name="draft" placeholder="One decision per line" />
          </details>
        </div>
        <div hidden={detail} className="paper">
          <h2>{source}</h2>
          {source === "Use a transcript" && (
            <p>
              Paste the discussion below. If you have draft minutes, add them on
              the next step.
            </p>
          )}
          <label>
            <input
              type="checkbox"
              id="consent"
              checked={consent}
              disabled={rec}
              onChange={(e) => C(e.target.checked)}
            />{" "}
            I confirm everyone consented to capture and processing.
          </label>
          <div hidden={source === "Use a transcript"}>
            <select
              aria-label="Spoken language"
              value={lang}
              onChange={(e) => L(e.target.value)}
            >
              {["en", "hi", "mr", "ta", "te", "kn", "bn", "gu", "ml", "pa"].map(
                (x) => (
                  <option value={x + "-IN"} key={x}>
                    {new Intl.DisplayNames(["en"], { type: "language" }).of(x)}{" "}
                    · {x}-IN
                  </option>
                ),
              )}
            </select>
          </div>
          <div hidden={source !== "Record now"}>
            <label>
              <input type="checkbox" id="stt" disabled={rec} /> Enable browser
              speech recognition. Audio may go to your browser provider.
            </label>
            {rec && (
              <div className="row wrap">
                <strong>
                  {paused ? "Paused" : "● Recording"} ·{" "}
                  {new Date(elapsed * 1000).toISOString().slice(11, 19)}
                </strong>
                <button
                  type="button"
                  onClick={() => {
                    const note = prompt("Bookmark this moment");
                    if (note) mark((b) => [...b, { note, sec: elapsed }]);
                  }}
                >
                  Bookmark
                </button>
              </div>
            )}
            {rec ? (
              <div className="row">
                <button
                  type="button"
                  onClick={() => {
                    recorder.current.stop();
                    G(false);
                    J(true);
                  }}
                >
                  <Square /> Stop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (paused) {
                      recorder.current.resume();
                      start.current += Date.now() - pauseStarted.current;
                      speech.current?.start();
                    } else {
                      pauseStarted.current = Date.now();
                      recorder.current.pause();
                      speech.current?.stop();
                    }
                    H(!paused);
                  }}
                >
                  {paused ? "Resume" : "Pause"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={audio ? "" : "primary"}
                disabled={!consent}
                onClick={record}
              >
                <Mic /> Record meeting
              </button>
            )}
          </div>
          <label hidden={source !== "Upload a recording"}>
            Audio or video · 48 MB max
            <input
              type="file"
              accept="audio/*,video/*"
              disabled={!consent || rec}
              onChange={(e) => load(e.target.files[0])}
            />
          </label>
          {audio && (
            <>
              <audio
                id="capture-recording"
                controls
                src={playback || undefined}
              />
              {!demo && audio && lang.startsWith("en") && (
                <CloudSpeech
                  actor={user}
                  localStart={() => processLocal(false)}
                  key={audio.length + audio.slice(-64)}
                  transcript={t}
                  audio={audio}
                  api={api}
                  org={o.id}
                  disabled={rec || reading || !consent}
                  busy={J}
                  done={(text) => {
                    U(text);
                    setEngineInfo("");
                  }}
                />
              )}
              {localEnglish && (
                <small>
                  English speech runs on this device using local model files.
                  Verify names and amounts before sharing.
                </small>
              )}
              {lang.startsWith("en") && !localEnglish && (
                <div className="hear">
                  <label>
                    <input
                      id="precision"
                      type="checkbox"
                      checked={precise}
                      disabled={reading}
                      onChange={(e) => quality(e.target.checked)}
                    />{" "}
                    Enhanced English transcription
                  </label>
                  {enhanced && (
                    <>
                      <label>
                        Processing mode
                        <select
                          id="speechMode"
                          disabled={reading}
                          value={fast ? "fast" : "dual"}
                          onChange={(e) => setFast(e.target.value === "fast")}
                        >
                          <option value="fast">
                            Fast · one pass, may miss more words
                          </option>
                          <option value="dual">Compare two passes</option>
                        </select>
                      </label>
                      <small>
                        {fast
                          ? "One model runs alongside speaker grouping. Allow about 700 MB for the first download."
                          : "Two models check for disagreements. Allow about 1.3 GB for the first download."}{" "}
                        Keep this tab open. Check speaker labels against the
                        recording.
                      </small>
                    </>
                  )}
                </div>
              )}
              <label>
                <input
                  type="checkbox"
                  id="speakers"
                  disabled={reading}
                  checked={labelVoices}
                  onChange={(e) => setLabel(e.target.checked)}
                />{" "}
                Suggest speaker labels on this device
              </label>
              {(enhanced || localEnglish) && labelVoices && (
                <label>
                  How many people spoke? (1–12)
                  <input
                    id="voiceCount"
                    type="number"
                    min="1"
                    max="12"
                    value={speakerCount}
                    onChange={(e) => setSpeakerCount(e.target.value)}
                    disabled={reading}
                  />
                </label>
              )}
              {labelVoices && localEnglish && !enhanced && (
                <small>
                  Enter the number of speakers. Labels are estimates. Check
                  overlapping voices and confirm names.
                </small>
              )}
              {labelVoices && !enhanced && !localEnglish && (
                <small>
                  Check names before sharing. Labels restart each minute and may
                  combine overlapping voices.
                </small>
              )}
              {lang !== "en-IN" && (
                <button
                  type="button"
                  disabled={reading || !consent}
                  onClick={async () => {
                    if (
                      !confirm(
                        "Translate speech into an English review copy using Whisper? Check the result against the recording.",
                      )
                    )
                      return;
                    J(true);
                    try {
                      const v = await (
                        await import("./transcribe")
                      ).transcribe(audio, lang, true, labelVoices);
                      if (t) {
                        setFiles((old) => [
                          ...old,
                          { name: "Original transcript", text: t },
                        ]);
                      }
                      U(v);
                      say(
                        "Review the English transcript against the original audio.",
                      );
                    } catch (e) {
                      say(e.message);
                    } finally {
                      J(false);
                    }
                  }}
                >
                  Translate speech to English
                </button>
              )}
              <button
                className={!t ? "primary" : ""}
                type="button"
                disabled={
                  rec ||
                  reading ||
                  !consent ||
                  ((enhanced || localEnglish) &&
                    labelVoices &&
                    (!Number.isInteger(+speakerCount) ||
                      +speakerCount < 1 ||
                      +speakerCount > 12))
                }
                onClick={async () => {
                  if (
                    !confirm(
                      enhanced
                        ? "Download two English speech models (about 1.3 GB on first use) and replace the transcript? Audio stays on this device during transcription."
                        : import.meta.env.VITE_LOCAL_SPEECH === "true" &&
                            lang.startsWith("en")
                          ? "Use this site's English model on this device? This replaces the transcript."
                          : "Download the speech model and transcribe on this device? This replaces the transcript.",
                    )
                  )
                    return;
                  await processLocal(enhanced);
                }}
              >
                {reading ? "Processing locally…" : "Transcribe on device"}
              </button>
              {engineInfo && <p role="status">{engineInfo}</p>}
              {partial && (
                <section className="fallback" aria-label="Draft preview">
                  <strong>
                    {reading ? "Draft in progress" : "Partial transcript"}
                  </strong>
                  <small>
                    Unverified · Speaker labels are added at the end when
                    selected.
                  </small>
                  <pre
                    style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                  >
                    {partial.split("\n").slice(-4).join("\n")}
                  </pre>
                  {!reading && !t.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        U(partial);
                        preview("");
                        setEngineInfo(
                          "Partial draft. Review the missing portion before submitting.",
                        );
                      }}
                    >
                      Keep partial draft
                    </button>
                  )}
                </section>
              )}
              {reading && percent !== null && (
                <div role="status">
                  <small>{stage}</small>
                  <progress max="100" value={percent} /> {percent}%{" "}
                  <button
                    type="button"
                    onClick={() => stopSpeech.current?.abort()}
                  >
                    Stop transcription
                  </button>
                </div>
              )}
            </>
          )}
          <div hidden={source !== "Use a transcript" && !audio}>
            {!demo && (
              <Connect
                api={api}
                disabled={!consent || rec || reading}
                onImport={(text) => {
                  setEngineInfo("");
                  U(text);
                }}
              />
            )}
            <label>
              Meet, Zoom, text or Manent transcript
              <input
                type="file"
                accept=".txt,.vtt,.srt,.md,.manent"
                disabled={!consent || reading}
                onChange={async (e) => {
                  const file = e.target.files[0];
                  e.target.value = "";
                  if (file) setEngineInfo("");
                  if (file?.name.endsWith(".manent")) {
                    J(true);
                    try {
                      const text = await pairedTranscript(file, audio);
                      U(text);
                      say("Transcript matched to this recording");
                    } catch (err) {
                      say(err.message);
                    } finally {
                      J(false);
                    }
                    return;
                  }
                  if (file)
                    U(
                      (await file.text())
                        .replace(/(\d\d:\d\d:\d\d).*?-->.*\r?\n/g, "[$1] ")
                        .replace(/^WEBVTT.*$|^\d+\s*$/gm, ""),
                    );
                }}
              />
            </label>
          </div>
          <div hidden={source !== "Use a transcript" && !audio && !rec && !t}>
            {playback && t && !reading && (
              <VoiceReview src={playback} t={t} update={U} />
            )}
            {t.includes("[Review audio]") && (
              <AudioReview src={playback} t={t} update={U} />
            )}
            {t && (
              <small>
                {t.split("\n").filter(Boolean).length} lines ·{" "}
                {new Set(t.match(/Speaker \d+(?=:)/g) || []).size || "No"}{" "}
                automatic speaker labels. Check names before sharing.
              </small>
            )}
            {repeated(t) && (
              <p role="alert">
                Several lines repeat. Speech recognition may have missed the
                conversation. Replay the recording and correct the transcript
                before continuing.
              </p>
            )}
            <textarea
              placeholder="[00:00] Speaker: Meeting transcript"
              value={t}
              onChange={(e) => U(e.target.value)}
            />
            {t && (
              <>
                <details>
                  <summary>View suggested outcomes</summary>
                  <LiveHints t={t} o={o} />
                  <strong>Possible outcomes</strong>
                  <pre>{minutes(t) || "No explicit outcomes yet"}</pre>
                  <pre>
                    {lines(t)
                      .filter((x) => x.includes("?"))
                      .join("\n")}
                  </pre>
                  <Ask
                    compact
                    ms={[
                      ...o.meetings,
                      { title: "Current", date: today(), t, stage: "Live" },
                    ]}
                  />
                </details>
              </>
            )}
          </div>
        </div>
      </div>
      {source && (!audio || t || detail) && (
        <button
          disabled={
            busy ||
            rec ||
            reading ||
            (!detail && (!consent || (!t.trim() && !audio)))
          }
          className="primary advance"
        >
          {busy
            ? "Saving…"
            : detail
              ? source === "Schedule for later"
                ? "Schedule meeting"
                : "Review minutes"
              : "Continue"}{" "}
          <ArrowRight />
        </button>
      )}
    </form>
  );
}
if (!callback) createRoot($("root")).render(<App />);
