import fs from "node:fs"
const read=f=>fs.readFileSync(f,"utf8")
const rate=Number(JSON.parse(read("film/cloud/price.json")).pricePerUnit.USD)
const all=[["IN1009","film/new/",1256.38,1478.115],["EN2006a","film/",3525.53,4147.70]].map(([id,path,duration,slow])=>{
const scores=JSON.parse(read(path+"scores.json"))
const seconds=suffix=>JSON.parse(read("film/cloud/"+id+suffix+".time")).wall
const base=seconds(""),gb=seconds("-gb"),slowed=seconds("-slow")
const single=Number(read(path+"single.time"))
const additional=Number(read(path+"selective.time"))
const gapSeconds=id==="IN1009"?251:705
const methods=[["Previous two-pass","verified",Number(read(path+"verified.time")),duration,duration/.85],["First pass","single",single,duration],["Selective check","selective",single+additional,duration,gapSeconds]]
const results=methods.map(([label,k,wall,...lengths])=>({label,...scores[k],seconds:wall,usd:rate*lengths.reduce((n,l)=>n+Math.ceil(l),0),speakerMatch:100*scores[k].attributed/scores[k].matched}))
return {id,duration,results,workflow:JSON.parse(read(path+"selective-workflow.json")).handover,lines:methods.map(([,k])=>read(path+k+".txt").trim().split(/\r?\n/))}})
const summary=all.map(({lines,...data})=>data)
fs.writeFileSync("film/cloud/cost-results.json",JSON.stringify(summary,null,2))
for(let i=0;i<3;i++){
 const a=all.map(d=>d.results[i]),sum=k=>a.reduce((n,s)=>n+s[k],0)
 console.log(a[0].label,100*sum("edits")/sum("reference"),100*sum("attributed")/sum("matched"),sum("seconds"),sum("usd"),sum("deletions"))
}
const source=read("film/cloud/Results.html")
const page=source.slice(0,source.indexOf("<script>")).replace("What did the cloud hear?","How much does a meeting cost?").replace("MANENT / FULL RECORDINGS","MANENT / AWS TRANSCRIBE").replace(/The original model resets.*?Human annotations/,"Times include uploads and polling. The selective total includes the first pass. Added words without reliable speaker labels receive no attribution credit. Human annotations").replace("All cloud results shown are from Amazon Transcribe.","All jobs used Amazon Transcribe. The browser sent up to 20% extra audio for gap recovery. Prices exclude credits, storage, requests and tax.")
fs.writeFileSync("film/cloud/cost.html",page+`<script>
const data=${JSON.stringify(all).replaceAll("<","\\u003c")},q=x=>document.querySelector(x),a=q("audio"),m=q("select"),n=q("input")
function render(){const d=data[m.selectedIndex];q("#minute").textContent=n.value;q("main").replaceChildren();for(const i of [0,1,2]){const col=document.createElement("div");col.textContent=d.results[i].label;q("main").append(col);for(const line of d.lines[i]){const t=line.split("]")[0].slice(1).split(":").reduce((p,x)=>p*60+Number(x),0);if(Math.floor(t/60)!=n.value)continue;const b=document.createElement("button");b.textContent=line;b.onclick=()=>{a.currentTime=t;a.play()};col.append(b)}}}
function change(){const d=data[m.selectedIndex];n.value=0;n.max=Math.floor(d.duration/60);a.src=m.selectedIndex?"../full.mp3":"../new/full.mp3";q("#metrics").textContent=d.results[0].reference+" reference words · 4 speakers · "+(d.workflow?"Handover passed":"Incomplete");q("table").innerHTML="<tr><th>Method</th><th>Word error</th><th>Missed</th><th>Replaced</th><th>Added</th><th>Speaker match</th><th>Time</th><th>Est. cost</th></tr>"+d.results.map(r=>"<tr>"+[r.label,r.WER.toFixed(2)+"%",r.deletions,r.substitutions,r.insertions,r.speakerMatch.toFixed(2)+"%",Math.round(r.seconds)+"s","$"+r.usd.toFixed(4)].map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("");render()}
n.oninput=render;m.onchange=change;change()</script></html>`)
