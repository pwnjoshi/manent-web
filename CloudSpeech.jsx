import React, { useState, useEffect } from "react";
import { compact, recover } from "./selective.js";
const price = (seconds) => "$" + (Math.ceil(seconds) * 0.0001).toFixed(4);
export default function CloudSpeech({
  audio,
  transcript,
  api,
  org,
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
    const { ticket, url } = await api({
      op: "speechStart",
      org,
      format,
      size: file.size,
      consent: true,
    });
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
    const amount = pack
      ? price(pack.seconds)
      : seconds
        ? price(seconds)
        : "$0.36 per hour";
    if (
      !confirm(
        "I have permission to send " +
          (pack ? "selected gaps" : "this recording") +
          " to Amazon Transcribe in US East (Virginia). Estimated transcription charge " +
          amount +
          ". Replace the transcript when complete?",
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
        done(result.text);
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
            : "$0.36 per audio hour"}
        </p>
      )}
      {pack && (
        <p>
          Optional check · {Math.ceil(pack.seconds)} seconds of possible missed
          speech · {price(pack.seconds)} extra. New words need review and have
          no automatic speaker names.
        </p>
      )}
      <small>
        Only presidents and secretaries can upload. Audio goes to AWS. Temporary
        uploads expire after one day if retrieval fails. Estimates exclude
        credits, taxes and storage.
      </small>
      {(!base || pack) && !complete && (
        <button
          type="button"
          disabled={disabled || running || !!(base && transcript !== base.text)}
          onClick={submit}
        >
          {pack ? "Check selected gaps" : "Transcribe in cloud"}
        </button>
      )}
      {pack && base && transcript !== base.text && (
        <small>Gap checking is disabled to protect your edits.</small>
      )}
      {msg && <p role="status">{msg}</p>}
    </details>
  );
}
