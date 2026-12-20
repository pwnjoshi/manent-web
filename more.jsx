import React, { useState } from "react";
import { lines, decisions, actions, score, content } from "./logic";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Mail,
  Check,
  FileText,
} from "lucide-react";
export function Memory({ list, open }) {
  const [topic, set] = useState("");
  const entries = list
    .flatMap((m) => lines(m.draft).map((text) => ({ text, m })))
    .filter(
      ({ m, text }) =>
        !topic ||
        score(topic, m.title + " " + text) ||
        text.toLowerCase().includes(topic.toLowerCase()),
    )
    .sort((a, b) => b.m.date.localeCompare(a.m.date));
  return (
    <>
      <input
        placeholder="Trace a topic across published minutes"
        value={topic}
        onChange={(e) => set(e.target.value)}
      />
      {!entries.length && <p>No published records match.</p>}
      {entries.map(({ text, m }, i) => (
        <div key={i} className="card">
          <small>
            {m.date} · {m.title}
          </small>
          <p>{text}</p>
          <div className="row wrap">
            <button onClick={() => open(m, "Minutes")}>
              <FileText /> Read minutes
            </button>
            {!m.restricted && !m.expired && (
              <button onClick={() => open(m, "Transcript")}>
                Check source <ArrowRight />
              </button>
            )}
          </div>
        </div>
      ))}
    </>
  );
}
export function Preparation({ o }) {
  const todo = o.meetings.flatMap((m) => m.tasks).filter((a) => !a.done);
  const prior = o.meetings
    .filter((m) => m.stage === "Published")
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return (
    <button
      type="button"
      onClick={() => {
        const ag = document.querySelector("[name=agenda]");
        const items = [
          prior && "Review " + prior.title,
          ...todo.map((a) => "Follow up with " + a.owner + " — " + a.title),
          "New proposals",
          "Decisions and next steps",
        ].filter(Boolean);
        ag.value = [ag.value, ...items].filter(Boolean).join("\n");
      }}
    >
      Prepare agenda from open work
    </button>
  );
}
export function LiveHints({ t, o }) {
  const current = lines(t).filter((x) => /₹|rupees|INR/i.test(x)),
    money = (x) => x.match(/[\d,]{3,}/)?.[0].replaceAll(",", "");
  const previous = o.meetings
    .filter((m) => m.stage === "Published")
    .flatMap((m) => lines(m.draft).map((text) => ({ m, text })));
  const conflicts = previous.filter(({ text }) =>
    current.some(
      (x) =>
        score(text, x) > 0 &&
        money(text) &&
        money(x) &&
        money(text) !== money(x),
    ),
  );
  return (
    <>
      {conflicts.map(({ m, text }, i) => (
        <div className="card" key={i}>
          <strong>Check the previous amount</strong>
          <small>
            {m.title} · {m.date}
          </small>
          <p>{text}</p>
        </div>
      ))}
    </>
  );
}
export function Followup({ m }) {
  const [draft, set] = useState("");
  return (
    <div className="card">
      <strong>
        <Mail /> Follow-up draft
      </strong>
      <p>
        Create a message from the published record. Check the recipients in your
        email app before sending.
      </p>
      <button
        onClick={() =>
          set(
            [
              m.title + " · " + m.date,
              m.draft,
              ...m.tasks
                .filter((a) => !a.done)
                .map((a) => a.owner + " — " + a.title + " by " + a.due),
            ].join("\n\n"),
          )
        }
      >
        Draft update
      </button>
      {draft && (
        <>
          <textarea value={draft} onChange={(e) => set(e.target.value)} />
          <a
            className="btn"
            href={
              "mailto:?subject=" +
              encodeURIComponent(m.title) +
              "&body=" +
              encodeURIComponent(draft)
            }
          >
            Open email draft
          </a>
        </>
      )}
    </div>
  );
}
export function CalendarFile({ m }) {
  return (
    <button
      className="plain"
      onClick={() => {
        const body = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Manent//Campus//EN",
          "BEGIN:VEVENT",
          "UID:" + m.id + "@manent",
          "DTSTAMP:" +
            new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
            "Z",
          m.startTime &&
          /^[0-9]{2}:[0-9]{2}$/.test(m.startTime) &&
          /^[a-zA-Z0-9_/+-]+$/.test(m.timezone)
            ? "DTSTART;TZID=" +
              m.timezone +
              ":" +
              m.date.replaceAll("-", "") +
              "T" +
              m.startTime.replace(":", "") +
              "00"
            : "DTSTART;VALUE=DATE:" + m.date.replaceAll("-", ""),
          "SUMMARY:" + m.title.replace(/[\r\n,;]/g, " "),
          ...(m.startTime
            ? [
                "BEGIN:VALARM",
                "TRIGGER:-PT15M",
                "ACTION:DISPLAY",
                "DESCRIPTION:Meeting reminder",
                "END:VALARM",
              ]
            : []),
          "END:VEVENT",
          "END:VCALENDAR",
          "",
        ].join("\r\n");
        const a = document.createElement("a");
        a.download = "meeting.ics";
        a.href = URL.createObjectURL(
          new Blob([body], { type: "text/calendar" }),
        );
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      }}
    >
      <CalendarDays /> Add to calendar
    </button>
  );
}
