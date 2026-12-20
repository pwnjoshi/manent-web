import {readFileSync,writeFileSync} from "node:fs"
const dir="film/new/", read=f=>readFileSync(dir+f,"utf8"), scores=JSON.parse(read("scores.json"))
const names={before:"Original web model",studio:"Desktop Studio",web:"Enhanced web"}
const data=Object.keys(names).map(k=>read(k+".txt").trim().split(/\r?\n/).map(line=>{
 const stamp=line.match(/^\[([\d:]+)\]/)[1]
 return [stamp.split(":").reduce((a,b)=>60*a+Number(b),0),line]
}))
const fmt=x=>x.toFixed(2)+"%"
const rows=Object.entries(names).map(([k,name])=>{
 const s=scores[k]
 return '<tr><th>'+name+'</th>'+[fmt(s.WER),s.substitutions,s.deletions,s.insertions,s.labels,fmt(s.attributedReferencePercent),s.reviewFlags].map(x=>'<td>'+x+'</td>').join("")+'</tr>'
}).join("")
writeFileSync(dir+"Comparison.html",`<!DOCTYPE html><html lang="en"><meta charset=utf-8><meta name="viewport" content="width=device-width, initial-scale=1"><title>Manent • IN1009</title>
<style>
body{margin:auto;max-width:1230px;padding:4vw;color:#232044;background:#f6f6ff;font:16px/1.55 system-ui}h1{font-size:clamp(26px,4vw,54px);letter-spacing:-.05em;margin:8px 0}header{color:#5547c9;letter-spacing:.14em;font-weight:bold}table{width:100%;border-collapse:collapse;background:white;white-space:nowrap}td,th{text-align:right;padding:12px;border-bottom:1px solid #ededff}th:first-child{text-align:left}tr:last-child{color:#4636af;font-weight:bold;background:#e4e2ff}audio,input{width:100%;accent-color:#5242db}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:16px}button{font:inherit;font-size:15px;display:block;text-align:left;color:inherit;width:100%;border:0;background:white;padding:12px;margin-bottom:4px;border-radius:8px;cursor:pointer}button:hover,button:focus{background:#dfddff}small{display:block;margin:16px 0;color:#535276}
</style><header>MANENT &nbsp; / &nbsp; AMI IN1009</header><h1>One recording, three transcripts</h1>
<p>20m 56s · Four speakers · 2,916 reference words · Mixed headset audio</p>
<div style="overflow:auto"><table><tr><th>Method</th><th>Word error ↓</th><th>Replaced</th><th>Missed</th><th>Added</th><th>Labels</th><th>Word + voice ↑</th><th>Flags</th></tr>${rows}</table></div>
<small>Word error counts substitutions, deletions and insertions per reference word. Word + voice counts reference words recognized and attributed using one label mapping for the entire meeting, within 20 seconds. This penalizes the original model’s per-minute label resets. Studio and Enhanced received the speaker count. Flags mark passages for review and vary with segmentation.</small>
<audio controls src="full.mp3"></audio><p>Jump to minute <strong id="minute">0</strong> or click any passage to listen.</p><input aria-label="Minute" type=range min=0 max=20 value=0>
<main>${Object.values(names).map(name=>'<section><h3>'+name+'</h3><div></div></section>').join("")}</main>
<small>Source <a href="https://groups.inf.ed.ac.uk/ami/corpus/signals.shtml">AMI Meeting Corpus</a>. All methods received the same MP3. The original web algorithm ran with native ONNX and FFmpeg. Enhanced ran in Chrome. Human annotations were used only for scoring. Overlapping words are ordered by start time.</small>
<script>
const data=${JSON.stringify(data).replaceAll("<","\\u003c")},audio=document.querySelector('audio'),slider=document.querySelector('input')
function play(t){audio.currentTime=t;audio.play()}
function draw(){document.querySelector('#minute').textContent=slider.value;document.querySelectorAll('section div').forEach((box,i)=>{box.replaceChildren();for(const [t,text] of data[i])if(Math.floor(t/60)==slider.value){const b=document.createElement('button');b.textContent=text;b.onclick=()=>play(t);box.append(b)}})}
slider.oninput=draw;slider.onchange=()=>play(slider.value*60);draw()
</script></html>`)
