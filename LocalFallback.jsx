import React, { useEffect, useState, useRef } from "react";
import { maxWait, nextAction, queueKey } from "./local-queue";
export default function LocalFallback({
  audio,
  scope,
  disabled,
  transcript,
  start,
}) {
  const [due, setDue] = useState(0),
    [now, time] = useState(Date.now),
    [key, bind] = useState(""),
    [message, show] = useState("");
  const running = useRef(false);
  useEffect(() => {
    let alive = true;
    queueKey(scope, audio)
      .then((k) => {
        if (!alive) return;
        bind(k);
        const pending = Number(localStorage.getItem(k));
        if (pending > 0 && Number.isFinite(pending))
          setDue(Math.min(pending, Date.now() + maxWait));
      })
      .catch(() => {
        if (alive)
          show(
            "Cannot save a waiting time on this device. You can still start now.",
          );
      });
    return () => {
      alive = false;
    };
  }, [audio, scope]);
  function remove() {
    if (key)
      try {
        localStorage.removeItem(key);
      } catch {}
    setDue(0);
  }
  function run() {
    if (running.current || disabled || transcript.trim()) return;
    running.current = true;
    remove();
    show("Starting on this device…");
    Promise.resolve(start()).finally(() => {
      running.current = false;
      show("");
    });
  }
  useEffect(() => {
    if (!due) return;
    const tick = () => time(Date.now());
    const sync = (e) => {
      if (e.key === key) setDue(Number(e.newValue) || 0);
    };
    const timer = setInterval(
      tick,
      Math.min(30000, Math.max(1000, due - Date.now())),
    );
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [due, key]);
  useEffect(() => {
    const action = nextAction({ deadline: due, now, disabled, transcript });
    if (action === "protect") {
      remove();
      show("Queue cancelled to preserve your transcript.");
    }
    if (action === "start") {
      try {
        if (!localStorage.getItem(key)) {
          setDue(0);
          return;
        }
      } catch {
        return;
      }
      run();
    }
  }, [due, now, disabled, transcript, key]);
  return (
    <div className="fallback">
      <strong>
        {due ? "Waiting for on-device transcription" : "Free on-device draft"}
      </strong>
      <p>
        English audio stays in this browser. No cheaper cloud route is
        connected.
      </p>
      {due ? (
        <p role="status">
          Starts in {Math.max(0, Math.ceil((due - now) / 60000))} min. If you
          close the page, reopen this workspace, confirm consent and select the
          same file. Only the deadline and a recording identifier are saved.
        </p>
      ) : (
        <p>
          Start now or schedule a two-hour fallback. Keep this tab open while
          processing.
        </p>
      )}
      <div className="row wrap">
        <button
          type="button"
          className="primary"
          disabled={disabled || !!transcript.trim()}
          onClick={run}
        >
          Process locally now
        </button>
        {due ? (
          <button
            type="button"
            onClick={() => {
              remove();
              show("Queue cancelled.");
            }}
          >
            Cancel wait
          </button>
        ) : (
          <button
            type="button"
            disabled={!key || disabled || !!transcript.trim()}
            onClick={() => {
              try {
                const d = Date.now() + maxWait;
                localStorage.setItem(key, String(d));
                time(Date.now());
                setDue(d);
                show("");
              } catch {
                show("Unable to queue. Start locally instead.");
              }
            }}
          >
            Wait two hours
          </button>
        )}
      </div>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
