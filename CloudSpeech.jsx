import { mergeTranscript } from "./merge-transcript";
import LocalFallback from "./LocalFallback";
import { estimateSpeech, rupees, speechLimit } from "./speech-budget.js";
import React, { useState, useEffect, useRef } from "react";
import { compact, recover } from "./selective.js";
const price = (seconds) => rupees(estimateSpeech(seconds));
export default function CloudSpeech({
  audio,
  transcript,
  api,
  org,
  actor,
  localStart,
  disabled,
  busy,
  done,
}) {
  const [msg, set] = useState(""),
    [running, run] = useState(false),
    [base, save] = useState(null),
    [pack, stage] = useState(null),
    [seconds, duration] = useState(0),
    [complete, finish] = useState(false);
  const [reserved, setReserved] = useState(0);
  const [conflicts, review] = useState([]);
  const currentText = useRef(transcript);
  currentText.current = transcript;
  const cost = estimateSpeech(pack ? pack.seconds : seconds);
  const projected = reserved + cost;
  useEffect(() => {
    const player = new Audio();
    player.onloadedmetadata = () =>
      duration(Number.isFinite(player.duration) ? player.duration : 0);
    player.preload = "metadata";
    player.src = audio;
    return () => {
      player.onloadedmetadata = null;
      player.removeAttribute("src");
    };
  }, [audio]);
  async function request(file, format) {
    const original = pack ? await (await fetch(audio)).blob() : file;
    const fingerprint = await crypto.subtle.digest(
      "SHA-256",
      await original.arrayBuffer(),
    );
    const recordingKey = Array.from(new Uint8Array(fingerprint), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    const { ticket, url, reservedPaise } = await api({
      recordingKey,
      seconds: pack ? pack.seconds : seconds,
      op: "speechStart",
      org,
      format,
      size: file.size,
      consent: true,
    });
    setReserved(reservedPaise);
    set("Uploading to private storage…");
    const r = await fetch(url, {
      method: "PUT",
      headers: { "If-None-Match": "*" },
      body: file,
    });
    if (!r.ok)
      throw Error("Upload failed. Check the connection before trying again.");
    for (let n = 0; n < 240; n++) {
      set(
        "Amazon Transcribe is processing audio. Keep this tab open. " +
          Math.floor(n / 6) +
          " min elapsed.",
      );
      await new Promise((resolve) => setTimeout(resolve, 10000));
      const result = await api({
        op: "speechStatus",
        org,
        ticket,
        format,
        timings: true,
      });
      if (result.text) return result;
    }
    throw Error("Timed out. AWS may still be processing. Avoid resubmitting.");
  }
  async function submit() {
    if (projected > speechLimit || running) return;
    const amount =
      rupees(cost) + " (estimated session total " + rupees(projected) + ")";
    const originalText = transcript;
    if (
      !confirm(
        "I have permission to send " +
          (pack ? "selected gaps" : "this recording") +
          " to Amazon Transcribe in US East (Virginia). Estimated transcription charge " +
          amount +
          (pack
            ? ". Apply updates to untouched lines and keep your edits?"
            : ". Replace the transcript when complete?"),
      )
    )
      return;
    run(true);
    busy(true);
    try {
      if (pack) {
        const response = await request(
          new Blob([pack.wav], { type: "audio/wav" }),
          "wav",
        );
        const result = recover(base.items, response.items, pack.windows);
        const merged = mergeTranscript(
          base.text,
          currentText.current,
          result.text,
        );
        done(merged.text);
        review(merged.conflicts);
        finish(true);
        stage(null);
        set(
          "Cloud transcript ready. " +
            result.count +
            " extra word candidates. Verify unlabelled passages before assigning speakers.",
        );
        return;
      }
      const file = await (await fetch(audio)).blob();
      const format = {
        "audio/mpeg": "mp3",
        "audio/mp3": "mp3",
        "audio/webm": "webm",
        "audio/ogg": "ogg",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
        "audio/flac": "flac",
        "audio/mp4": "m4a",
        "audio/x-m4a": "m4a",
        "video/mp4": "mp4",
        "video/webm": "webm",
      }[file.type.split(";")[0]];

      if (!format) throw Error("Use MP3, WAV, WebM, Ogg, FLAC or M4A audio.");
      const result = await request(file, format);
      if (currentText.current !== originalText)
        throw Error(
          "Your transcript changed during processing. Your edits were preserved.",
        );
      save(result);
      done(result.text);
      set("Checking for missed speech on this device…");
      try {
        const ctx = new AudioContext({ sampleRate: 16000 });
        try {
          const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
          if (decoded.duration > 3600) throw Error();
          const samples = decoded.getChannelData(0);
          if (decoded.numberOfChannels > 1) {
            const right = decoded.getChannelData(1);
            for (let i = 0; i < samples.length; i++)
              samples[i] = (samples[i] + right[i]) / 2;
          }
          const extra = compact(samples, result.items);
          stage(extra);
          set(
            extra
              ? "Cloud transcript ready. Continue free or check possible gaps."
              : "Cloud transcript ready. No additional check needed.",
          );
        } finally {
          await ctx.close();
        }
      } catch {
        set("Cloud transcript ready. Optional gap analysis unavailable.");
      }
    } catch (e) {
      set(e.message);
    } finally {
      busy(false);
      run(false);
    }
  }
  return (
    <>
      {import.meta.env.VITE_LOCAL_SPEECH === "true" &&
        !base &&
        !complete &&
        Number.isFinite(projected) &&
        projected > speechLimit && (
          <LocalFallback
            audio={audio}
            scope={JSON.stringify([org, actor])}
            disabled={disabled || running}
            transcript={transcript}
            start={localStart}
          />
        )}
      <details className="hear">
        <summary>Cloud transcription · Amazon Transcribe</summary>
        <p>
          Already have captions? Import VTT, SRT or text for no transcription
          charge.
        </p>
        {!base && (
          <p>
            English · Up to four speaker groups ·{" "}
            {seconds
              ? price(seconds) + " estimated for this recording"
              : "Waiting for a reliable duration"}
          </p>
        )}
        {pack && (
          <p>
            Optional check · {Math.ceil(pack.seconds)} seconds of possible
            missed speech · {price(pack.seconds)} extra. New words need review
            and have no automatic speaker names.
          </p>
        )}
        <small>
          Only presidents and secretaries can upload. Audio goes to AWS.
          Temporary uploads expire after one day if retrieval fails. Estimates
          exclude credits, taxes and storage.
        </small>
        {(!base || pack) && !complete && (
          <p role="status">
            {!Number.isFinite(projected)
              ? "Cloud upload paused until duration is known. You can still import captions."
              : projected > speechLimit
                ? "Cloud upload blocked. Estimated " +
                  rupees(projected) +
                  " including this session’s checks. Use captions or on-device transcription."
                : "Estimated speech total this session " +
                  rupees(projected) +
                  " of ₹30."}{" "}
            ₹10 of the ₹40 target is set aside for other costs. Planning rate
            ₹100/USD. Earlier attempts may also count.
          </p>
        )}
        {(!base || pack) && !complete && (
          <button
            type="button"
            disabled={disabled || running || projected > speechLimit}
            onClick={submit}
          >
            {pack ? "Check selected gaps" : "Transcribe in cloud"}
          </button>
        )}
        {pack && base && transcript !== base.text && (
          <small>
            Your edits will stay in place. Only unchanged timestamped lines can
            update.
          </small>
        )}
        {msg && <p role="status">{msg}</p>}
        {!!conflicts.length && (
          <section className="fallback">
            <strong>{conflicts.length} suggestions held for review</strong>
            <p>
              Your transcript was kept where the wording or timing differed.
              Compare each suggestion against the recording before editing.
            </p>
            {conflicts.slice(0, 4).map((c, i) => (
              <article className="linkedClaim" key={i}>
                {c.current && <p>Kept · {c.current}</p>}
                <p>Suggestion · {c.proposal}</p>
                <div className="row wrap">
                  {c.id && (
                    <button
                      type="button"
                      onClick={() => {
                        const player =
                          document.getElementById("capture-recording");
                        if (!player) return;
                        player.currentTime = c.id
                          .split(":")
                          .reduce((a, b) => a * 60 + Number(b), 0);
                        player.scrollIntoView({ block: "center" });
                        player
                          .play()
                          .catch(() =>
                            set(
                              "Use the recording controls to play this passage.",
                            ),
                          );
                      }}
                    >
                      Listen at {c.id}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      review((list) => list.filter((x) => x !== c))
                    }
                  >
                    Keep current text
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </details>
    </>
  );
}
