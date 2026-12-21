import React, { useState, useRef } from "react";
import { ArrowRight, Headphones, X } from "lucide-react";
import { script, example, verify } from "./logic";
import "./investigation.css";
const finding = verify(script, example).find(
  (x) => x.status === "Contradicted",
);
const turns = script.split("\n").map((line) => {
  const [, stamp, name, text] = line.match(/^\[(.*?)\] (.*?): (.*)$/);
  return { stamp, name, text, time: Number(stamp.slice(3)) };
});
export function Investigation({ demo }) {
  const box = useRef(),
    player = useRef(),
    [reveal, set] = useState(false),
    [read, show] = useState(false);
  React.useLayoutEffect(() => {
    if (!reveal) return;
    const result = box.current.querySelector('[role="status"]');
    result?.querySelector("button")?.focus({ preventScroll: true });
    result?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [reveal]);
  const open = () => {
    document.querySelectorAll("audio").forEach((a) => a.pause());
    set(false);
    show(false);
    box.current.showModal();
    box.current.scrollTop = 0;
    player.current.currentTime = 14;
    player.current.play().catch(() => show(true));
  };
  return (
    <>
      <button className="ink" onClick={open}>
        <Headphones /> Check the decision <ArrowRight />
      </button>
      <dialog
        ref={box}
        className="caseFile"
        aria-labelledby="question"
        onClose={() => player.current.pause()}
      >
        <div className="caseBar">
          <span>FESTIVAL COMMITTEE　 /　 DRAFT</span>
          <button
            aria-label="Close investigation"
            onClick={() => box.current.close()}
          >
            <X />
          </button>
        </div>
        <h2 id="question">What did the committee approve?</h2>
        <p>
          The draft says <b>₹25,000</b> for marketing. Check it against the
          recording.
        </p>
        <div className="excerpt">
          <strong>00:14　 Meera · President</strong>
          <audio
            controls
            ref={player}
            preload="none"
            src="/sample.mp3"
            aria-label="Meeting recording"
            onTimeUpdate={(e) => {
              if (e.target.currentTime >= 20.9) {
                e.target.pause();
                e.target.currentTime = 14;
              }
            }}
          />
          <button
            className="caseLink"
            aria-expanded={read}
            onClick={() => show(!read)}
          >
            {read ? "Hide transcript" : "Read transcript"}
          </button>
          {read && <p>{turns[2].text}</p>}
        </div>
        {!reveal ? (
          <div className="choices">
            {["₹25,000", "₹18,000"].map((x, i) => (
              <button
                key={x}
                onClick={() => {
                  player.current.pause();
                  set(i ? "right" : "proposal");
                }}
              >
                {x}
              </button>
            ))}
          </div>
        ) : (
          <div role="status">
            <h3>
              {reveal === "right"
                ? "You caught a ₹7,000 difference."
                : "₹25,000 was the proposal."}
            </h3>
            <p>
              <b>Vidur · 00:14</b>　{turns[2].text} The draft is ₹7,000 too
              high.
            </p>
            <button
              className="ink"
              onClick={() => {
                player.current.pause();
                demo(true);
              }}
            >
              Use ₹18,000 and continue <ArrowRight />
            </button>
          </div>
        )}
        <button
          className="caseLink"
          onClick={() => {
            player.current.pause();
            demo();
          }}
        >
          Review the draft myself
        </button>
        <small>Fictional example · Synthetic voices · No sign-in</small>
      </dialog>
    </>
  );
}
export function Replay() {
  const box = useRef(),
    player = useRef(),
    [time, set] = useState(0);
  const ix = turns.findLastIndex((x) => x.time <= time);
  return (
    <>
      <button
        className="caseLink"
        onClick={() => {
          box.current.showModal();
          player.current.currentTime = 0;
          player.current.play().catch(() => {});
        }}
      >
        Replay meeting
      </button>
      <dialog
        className="caseFile"
        ref={box}
        aria-label="Meeting replay"
        onClose={() => player.current.pause()}
      >
        <div className="caseBar">
          <span>REPLAY　 /　 SYNTHETIC AUDIO</span>
          <button aria-label="Close replay" onClick={() => box.current.close()}>
            <X />
          </button>
        </div>
        <h2>From proposal to decision</h2>
        <p>
          Sample recording and prepared transcript. Choose a line to listen
          again.
        </p>
        <audio
          controls
          src="/sample.mp3"
          ref={player}
          onTimeUpdate={(e) => set(e.target.currentTime)}
        />
        {turns.map(({ name, text, time, stamp }, i) => (
          <button
            className="turn"
            aria-current={i === ix}
            key={name + stamp}
            onClick={() => {
              player.current.currentTime = time;
              player.current.play().catch(() => {});
            }}
          >
            <b>
              {stamp}　{name}
            </b>
            {text}
          </button>
        ))}
        <details>
          <summary>Compare the original draft</summary>
          <p>{finding.claim}</p>
          <p>
            <strong>Evidence at 00:14</strong> · {finding.fix}
          </p>
        </details>
        <button className="ink" onClick={() => box.current.close()}>
          Return to my work <ArrowRight />
        </button>
        <small>Replay never changes your draft or approval.</small>
      </dialog>
    </>
  );
}
