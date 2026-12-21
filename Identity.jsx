import { verify } from "./logic";
import { Listen } from "./Guide";
import React, { useState } from "react";
import { ArrowUpRight, FileText, CheckCircle2, Clock3 } from "lucide-react";
export function VidurMark() {
  return (
    <svg
      className="vidurMark"
      viewBox="0 0 32 32"
      aria-hidden="true"
      fill="none"
      stroke="none"
    >
      <path
        d="M16 1C22 1 30 9 30 15S21 31 16 31 2 21 2 15 10 1 16 1"
        fill="#5942ce"
      />
      <path
        d="M6 12Q12 12 16 21Q20 12 26 12L17.6 25Q16 27 14.4 25Z"
        fill="white"
      />
      <path d="M16 5L20 10 16 15 12 10Z" fill="#a4f5eb" />
    </svg>
  );
}
const paths = {
  Home: "M3 11 12 3l9 8v8a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2Z",
  Meetings:
    "M6 4h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-5 3v-3a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8 10v3m4-5v7m4-5v3",
  Tasks:
    "M20 12v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h8M8 11l4 4 9-11",
  Handover: "M3 5h7l2 2h9v12H3ZM7 13h10m-3-3 3 3-3 3",
  Decisions: "M5 3h14v18l-7-4-7 4ZM9 10l2 2 4-5",
  Calendar: "M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4M8 14h3m2 3h3",
};
export function RailIcon({ name, fallback: Icon }) {
  if (name === "Vidur") return <VidurMark />;
  if (!paths[name]) return <Icon aria-hidden="true" />;
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} fill="currentColor" fillOpacity=".10" />
    </svg>
  );
}
function RecordSources({ record, open }) {
  const [expanded, setExpanded] = useState(false);
  const sources = React.useMemo(() => {
    if (!expanded || !record.t || record.expired || record.restricted)
      return [];
    const results = verify(record.t, record.draft);
    return [
      ...new Map(
        results
          .filter((x) => x.status === "Supported" && x.ref)
          .map((x) => [x.ref, x]),
      ).values(),
    ];
  }, [expanded, record.t, record.draft, record.expired, record.restricted]);
  if (
    record.restricted ||
    record.expired ||
    !record.t?.trim() ||
    record.stage !== "Published"
  )
    return null;
  if (record.sample) return <SampleSource record={record} />;
  return (
    <details
      className="trace handoffTrace"
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      <summary>Check source lines</summary>
      {expanded &&
        (sources.length ? (
          sources.map(({ claim, ref }) => {
            const stamp = ref.match(/^\[([\d:]+)\]/)?.[1];
            return (
              <div className="linkedClaim" key={ref}>
                <strong>{claim}</strong>
                <p>{ref}</p>
                <button
                  className="soft"
                  onClick={() => open(record, "Transcript", ref)}
                >
                  Open source{stamp && " · " + stamp}
                  <ArrowUpRight />
                </button>
              </div>
            );
          })
        ) : (
          <p>No matching source lines found. Review the transcript manually.</p>
        ))}
    </details>
  );
}
function SampleSource({ record }) {
  if (!record.sample || record.restricted || record.expired || !record.t)
    return null;
  const supported = verify(record.t, record.draft).find(
    (x) => x.status === "Supported" && x.ref?.startsWith("[00:14]"),
  );
  if (!supported) return null;
  return (
    <details className="trace handoffTrace">
      <summary>Hear the decision · 00:14</summary>
      <p>{supported.ref}</p>
      <Listen src="/sample.mp3" line={supported.ref} end={21} />
    </details>
  );
}
export function Handover({ hist, tasks, open, download }) {
  const [filter, set] = useState("");
  const todo = tasks.filter((a) => !a.done);
  const match = (s) => s.toLowerCase().includes(filter.trim().toLowerCase());
  const records = hist
    .filter((x) => match(x.title + " " + x.draft))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="transfer">
      <div className="handoffHead">
        <div>
          <b>{hist.length} published meetings</b> ·{" "}
          <button
            className="caseLink"
            onClick={() =>
              document
                .getElementById("handover-tasks")
                ?.scrollIntoView({ block: "start" })
            }
          >
            {todo.length} open tasks
          </button>
        </div>
        <button className="soft" onClick={download}>
          Export DOCX
        </button>
      </div>
      <div className="handoffGrid">
        <section>
          <h3>Published minutes</h3>
          <input
            type="search"
            aria-label="Search published minutes"
            placeholder="Search published minutes"
            value={filter}
            onChange={(e) => set(e.target.value)}
          />
          {records.map((x) => (
            <article className="card" key={x.id}>
              <small>
                <CheckCircle2 size={16} /> Published · {x.date}
              </small>
              <h3>{x.title}</h3>
              {x.draft
                .split("\n")
                .filter(Boolean)
                .map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              <RecordSources record={x} open={open} />
              <div className="handoffLinks">
                <button
                  className="plain"
                  onClick={() =>
                    open(x, x.stage === "Published" ? "Minutes" : "History")
                  }
                >
                  <FileText />{" "}
                  {x.stage === "Published"
                    ? "Open minutes"
                    : "Last published version"}
                </button>
                {x.stage === "Published" &&
                !x.restricted &&
                !x.expired &&
                x.t?.trim() ? (
                  <button
                    className="soft"
                    onClick={() => open(x, "Transcript")}
                  >
                    View transcript <ArrowUpRight />
                  </button>
                ) : (
                  <small>
                    {x.restricted
                      ? "Minutes only"
                      : x.stage !== "Published"
                        ? "New revision in progress"
                        : x.expired
                          ? "Evidence expired"
                          : "No transcript"}
                  </small>
                )}
              </div>
            </article>
          ))}
          {!records.length && (
            <p>
              {filter
                ? "No matching minutes."
                : "Approved minutes appear here after publication."}
            </p>
          )}
        </section>
        <section id="handover-tasks">
          <h3>Still to do</h3>
          {!todo.length && <p>No open tasks.</p>}
          {todo.map((a) => (
            <article className="card" key={a.m.id + a.id}>
              <small>
                <Clock3 size={15} /> Due {a.due || "date pending"}
              </small>
              <h4>{a.title}</h4>
              <p>{a.owner}</p>
              <button
                className="plain"
                onClick={() => open(a.m, a.m.restricted ? "Minutes" : "Tasks")}
              >
                {a.m.title} <ArrowUpRight />
              </button>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
