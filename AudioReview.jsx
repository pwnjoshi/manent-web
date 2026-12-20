import React, { useState } from "react";
import { Listen } from "./Guide";
export default function AudioReview({ t, update, src }) {
  const [cursor, seek] = useState(0),
    [draft, edit] = useState(null);
  const rows = t.split("\n");
  const [all, showAll] = useState(false);
  const uncertain = rows
    .map((text, i) => ({ text, i }))
    .filter((x) => x.text.includes("[Review audio]"));
  if (!uncertain.length) return null;
  const important = uncertain.filter((x) =>
    /₹|\$|\d|\b(deadline|due|budget|rupees|money|dollars|approved|rejected|cancelled|vote|agreed|decided|resolved|assigned|will|shall|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(
      x.text.split("[Review audio]").pop(),
    ),
  );
  const flagged = all || !important.length ? uncertain : important;
  const index = Math.min(cursor, flagged.length - 1);
  const { text, i } = flagged[index];
  const prefix = text.match(/^\[[\d:]+\]\s*/)?.[0] ?? "";
  const value =
    draft ?? text.slice(prefix.length).replace("[Review audio] ", "");
  const go = (n) => {
    edit(null);
    seek(n);
  };
  return (
    <details className="hear">
      <summary>{flagged.length} passages to check · Listen & correct</summary>
      {important.length > 0 && important.length < uncertain.length && (
        <label>
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => {
              go(0);
              showAll(e.target.checked);
            }}
          />{" "}
          Show all {uncertain.length} uncertain passages
        </label>
      )}
      <small>
        {important.length && !all ? "Amounts, dates and decisions first. " : ""}
        Passage {index + 1} of {flagged.length} · {prefix} Check both the
        speaker and the wording.
      </small>
      <Listen key={text + i} src={src} line={text} />
      <textarea
        aria-label="Correct this passage"
        value={value}
        onChange={(e) => edit(e.target.value.replace(/[\r\n]/g, " "))}
      />
      <div className="nextRow">
        <button
          type="button"
          className="plain"
          disabled={flagged.length < 2}
          onClick={() => go((index + 1) % flagged.length)}
        >
          Skip for now
        </button>
        <button
          type="button"
          className="primary"
          disabled={!value.trim() || value.includes("[Review audio]")}
          onClick={() => {
            rows[i] = prefix + value.trim();
            update(rows.join("\n"));
            go(index);
          }}
        >
          Confirm passage
        </button>
      </div>
    </details>
  );
}
