import React, { useState, useRef } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  SkipBack,
  AudioLines,
} from "lucide-react";
const clock = (n) =>
  new Date((n || 0) * 1000).toISOString().slice(n >= 3600 ? 11 : 14, 19);
export default function Sound({ src }) {
  const player = useRef(),
    [now, N] = useState(0),
    [duration, D] = useState(0),
    [paused, P] = useState(true),
    [muted, M] = useState(false),
    [rate, R] = useState(1),
    [err, E] = useState("");
  return (
    <div className={paused ? "sound" : "sound playing"}>
      <audio
        id="player"
        ref={player}
        src={src}
        preload="metadata"
        onTimeUpdate={(e) => N(e.target.currentTime)}
        onPlay={() => P(false)}
        onPause={() => P(true)}
        onError={() => E("Recording cannot be played in this browser.")}
        onDurationChange={(e) => {
          if (Number.isFinite(e.target.duration)) D(e.target.duration);
        }}
      />
      <button
        className="primary"
        aria-label={paused ? "Play recording" : "Pause recording"}
        onClick={() =>
          paused
            ? player.current.play().catch(() => E("Playback unavailable"))
            : player.current.pause()
        }
      >
        {paused ? <Play /> : <Pause />}
      </button>
      <span>{clock(now)}</span>
      <div className="bars">
        {Array.from({ length: 150 }, (_, i) => (
          <i
            key={i}
            style={{
              height:
                5 + Math.abs(Math.sin(i * 0.145) * Math.cos(i * 1.42)) * 30,
              opacity: now > 0 && i / 150 < now / duration ? 1 : 0.28,
            }}
          />
        ))}
        <input
          aria-label="Recording position"
          type="range"
          min="0"
          max={duration || now || 1}
          value={now}
          step=".1"
          onChange={(e) => {
            player.current.currentTime = +e.target.value;
            N(+e.target.value);
          }}
        />
      </div>
      <span>{duration ? clock(duration) : "–:–"}</span>
      <button
        aria-label="Playback speed"
        onClick={() => {
          const speed = rate >= 2 ? 1 : rate + 0.25;
          R(speed);
          player.current.playbackRate = speed;
        }}
      >
        {rate}×
      </button>
      <button
        aria-label="Toggle sound"
        onClick={() => {
          player.current.muted = !muted;
          M(!muted);
        }}
      >
        {muted ? <VolumeX /> : <Volume2 />}
      </button>
      {err && <small>{err}</small>}
    </div>
  );
}
export function Difference({ finding }) {
  const amounts = [finding.claim, finding.fix].map(
    (x) => x?.match(/₹[\d,]+/)?.[0],
  );
  if (!amounts.every(Boolean) || amounts[0] === amounts[1]) return null;
  const delta = Math.abs(
    Number(amounts[0].replace(/\D/g, "")) -
      Number(amounts[1].replace(/\D/g, "")),
  );
  return (
    <div className="compare">
      <span>
        <small>In draft</small>
        <s>{amounts[0]}</s>
      </span>
      <span>→</span>
      <span>
        <small>In recording</small>
        {amounts[1]}
      </span>
      <span className="push">
        <small>Difference</small>₹{delta.toLocaleString("en-IN")}
      </span>
    </div>
  );
}
