import React, { useState, useRef } from "react";
export default function VoiceReview({ src, t, update }) {
  const [names, setNames] = useState({}),
    [error, setError] = useState("");
  const player = useRef(null),
    until = useRef(0);
  const groups = new Map();
  for (const match of t.matchAll(/^\[([\d:]+)\]\s*(Speaker \d+): (.+)$/gm)) {
    const [, stamp, id, text] = match;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push({ stamp, text });
  }
  if (!groups.size) return null;
  function play(stamp) {
    const a = player.current;
    a.currentTime = stamp.split(":").reduce((v, s) => v * 60 + Number(s), 0);
    until.current = a.currentTime + 6;
    a.play().catch(() =>
      setError("Playback unavailable. Check the recording."),
    );
  }
  function apply() {
    const labels = [...groups.keys()].map((id) => names[id]?.trim() || id);
    if (
      new Set(labels.map((x) => x.toLowerCase())).size !== labels.length ||
      labels.some((x) => /[:\[\]\r\n]/.test(x))
    )
      return setError("Use distinct names without brackets or colons.");
    player.current.pause();
    update(
      t.replace(
        /^(\[[\d:]+\]\s*)(Speaker \d+): /gm,
        (_, stamp, id) => stamp + (names[id]?.trim() || id) + ": ",
      ),
    );
    setNames({});
    setError("");
  }
  return (
    <details
      className="voicecheck"
      onToggle={(e) => {
        if (!e.currentTarget.open) player.current?.pause();
      }}
    >
      <summary>Check speaker names</summary>
      <p>
        Compare two passages before naming a group. Edit individual mistakes in
        the transcript.
      </p>
      <audio
        controls
        ref={player}
        src={src}
        preload="none"
        onTimeUpdate={(e) => {
          if (until.current && e.target.currentTime >= until.current) {
            e.target.pause();
            until.current = 0;
          }
        }}
      />
      {[...groups].map(([id, rows]) => {
        const clips = rows
          .sort(
            (a, b) =>
              Number(a.text.includes("[Review audio]")) -
                Number(b.text.includes("[Review audio]")) ||
              b.text.length - a.text.length,
          )
          .slice(0, 2);
        return (
          <div key={id} className="row wrap">
            <label>
              {id}
              <input
                maxLength={36}
                placeholder="Optional name"
                value={names[id] || ""}
                onChange={(e) => setNames({ ...names, [id]: e.target.value })}
              />
            </label>
            {clips.map(({ stamp }, i) => (
              <button type="button" key={i} onClick={() => play(stamp)}>
                Listen {stamp}
              </button>
            ))}
          </div>
        );
      })}
      {error && <p role="alert">{error}</p>}
      <button type="button" onClick={apply}>
        Apply names to transcript
      </button>
    </details>
  );
}
