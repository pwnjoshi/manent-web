import { readFileSync, writeFileSync } from "node:fs";
const read = (file) => readFileSync("film/" + file, "utf8");
const scores=JSON.parse(read("scores.json"));const {before:a,after:b}=scores;
const h = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const pair = ["before", "after"];
const data = pair.map((name) =>
  read(name + ".txt")
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [, stamp, text] = line.match(/^\[([\d:]+)\]\s*(.*)$/);
      return {
        time: stamp.split(":").reduce((a, v) => a * 60 + Number(v), 0),
        stamp,
        text,
      };
    }),
);
const pct = (x) => x.toFixed(1) + "%";
const results = pair.map((name) => JSON.parse(read(name + "-workflow.json")));
function metric(name, key, format = (x) => x) {
  return (
    "<tr><th>" +
    name +
    "</th><td>" +
    format(a[key]) +
    "</td><td>" +
    format(b[key]) +
    "</td></tr>"
  );
}
writeFileSync(
  "film/Comparison.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Manent • Meeting replay</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:38px 5%;max-width:1150px;color:#1c1943;font:16px/1.55 system-ui;background:#f6f6ff}header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #d5d3e9;padding-bottom:18px}strong{color:#4837ca}h1{font-size:clamp(32px,5vw,59px);line-height:1.1;letter-spacing:-.05em;margin:34px 0 10px}h2{letter-spacing:-.035em;margin-top:32px}small{color:#555272}section,table{background:white;border-radius:16px;padding:18px;width:100%}table{border-spacing:0}th,td{padding:10px;border-bottom:1px solid #ebebfa;text-align:left}td:last-child{font-weight:750;color:#4636c3}article{display:grid;grid-template-columns:1fr 1fr;gap:16px}audio,input{width:100%;accent-color:#503ce7}button{background:#ecebff;color:#4336ba;border:none;font-weight:600;border-radius:8px;padding:8px;cursor:pointer}button:hover{background:#d4d1ff}pre{white-space:pre-wrap;font:inherit}summary{cursor:pointer;font-weight:600}a{color:#4336ba}@media(max-width:660px){article{grid-template-columns:1fr}body{font-size:14px}table{padding:5px}td,th{padding:6px}}
</style>
<header><strong>Manent / Evidence lab</strong><small>AMI EN2006a · 58m 45s</small></header>
<h1>One meeting, two transcripts</h1>
<p>Both engines heard the same mixed audio. The automatic transcript and draft used no human transcript. The browser run failed to save, so the baseline used the same Whisper Base English code on native ONNX with one-minute checkpoints. Its speaker labels restart each minute. Studio combined Whisper Small English and Parakeet. It was given four speakers and grouped voices across the recording. Both outputs went through the same current review flow.</p>
<table><thead><tr><th>Full recording</th><th>Base English · native</th><th>Studio · combined</th></tr></thead>
${metric("Word error rate", "WER", pct)}${metric("Substitutions", "substitutions")}${metric("Missing words", "deletions")}${metric("Extra words", "insertions")}${metric("Distinct speaker labels", "labels")}${metric("Words with a consistent meeting-wide speaker", "attributed")}${metric("Share of all reference words correctly attributed", "attributedReferencePercent", pct)}
${metric("Speaker match on recognized words, remapped each minute","localSpeakerPercent",pct)}</table>
<p><small>${a.reference.toLocaleString("en-US")} reference words. Word error rate counts substitutions, omissions and extra words divided by reference length. Speaker credit requires an exact aligned word within 20 seconds and one consistent mapping per voice for the entire meeting. This penalizes label resets and is not diarization error rate. The last row remaps labels every minute to compare local speaker separation without rewarding label persistence. Overlaps can change word order.</small></p>
<details><summary>Other full runs and limitations</summary><p>Filtered Whisper Small English scored ${pct(scores.filtered.WER)}. A shorter-window pass without filtering scored ${pct(scores.continuous.WER)}. Parakeet alone scored ${pct(scores.parakeet.WER)}. These experiments informed development on this recording. An unseen meeting is needed to measure generalization.</p><p>Review markers are omitted from scoring. Incorrect speaker attribution, missed words and inaccurate amounts are still possible. The demo test published a rough draft to check the workflow. It did not validate the meaning of those minutes.</p></details><h2>Listen for yourself</h2>
<p>Choose a minute, then select a timestamp to replay the original audio. Each column shows the automatic output without edits.</p>
<section><audio id="player" src="full.mp3" preload="metadata" controls></audio>
<label>Minute <output id="num"></output><input type="range" id="minute" value="48" min="0" max="58"></label></section>
<article><section><strong>Before · baseline</strong><div id="one"></div></section><section><strong>After · Studio</strong><div id="two"></div></section></article>
<h2>What the app drafted</h2><p>The automated test exercised review, role switching, publication, assignment and handover in a sandbox. It kept flagged lines for testing. No human approved these minutes for real use.</p>
<article>${results.map((x) => "<section><strong>" + h(x.engine) + " · " + x.claims + " checks</strong><p>" + x.retained + " flags kept · " + x.checks + " president checks · " + (x.handover ? "Handover passed" : "Incomplete") + "</p><details><summary>Read automatic draft</summary><pre>" + h(x.draft) + "</pre></details></section>").join("")}</article>
<p><small>Source · <a href="https://groups.inf.ed.ac.uk/ami/corpus/signals.shtml">AMI Meeting Corpus</a>. This report stays on your computer. Keep full.mp3 beside it for playback.</small></p>
<script>const transcripts=${JSON.stringify(data).replaceAll("<", "\\u003c")};const slider=document.querySelector('#minute'),audio=document.querySelector('audio')
function render(){
document.querySelector('output').value=slider.value
transcripts.forEach((lines,i)=>{
const panel=document.querySelector(i?'#two':'#one');panel.replaceChildren()
for(const x of lines.filter(v=>Math.floor(v.time/60)==slider.value)){
const p=document.createElement('p'),button=document.createElement('button');button.textContent=x.stamp;button.onclick=()=>{audio.currentTime=x.time;audio.play().catch(e=>{if(e.name!=="AbortError")panel.prepend("Playback unavailable. Keep full.mp3 beside the report.")})};p.append(button,' '+x.text);panel.append(p)
}
if(!panel.children.length)panel.textContent='No lines started in this minute.'
})}
slider.oninput=render;render()</script></html>`,
);



