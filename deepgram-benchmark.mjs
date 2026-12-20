import fs from "node:fs"
import {renderCloud} from "./cloud-text.js"
const key=process.env.DEEPGRAM_API_KEY
if(!key)throw Error("Set DEEPGRAM_API_KEY locally. Do not commit it.")
if(!process.argv.includes("--run"))throw Error("Use --run to authorize two billable full recordings.")
for(const [id,path] of [["IN1009","film/new/"],["EN2006a","film/"]]){
 const prefix="film/cloud/"+id+"-deepgram"
 if(!fs.existsSync(prefix+".json")){
  const start=Date.now()
  const r=await fetch("https://api.deepgram.com/v1/listen?model=nova-3&language=en&diarize=true&punctuate=true&filler_words=true&mip_opt_out=true",{method:"POST",headers:{Authorization:"Token "+key,"Content-Type":"audio/mpeg"},body:fs.readFileSync(path+"full.mp3")})
  if(!r.ok)throw Error("Deepgram HTTP "+r.status)
  const data=await r.json()
  fs.writeFileSync(prefix+".json",JSON.stringify(data))
  fs.writeFileSync(prefix+".time",JSON.stringify({wall:(Date.now()-start)/1000}))
 }
 const words=JSON.parse(fs.readFileSync(prefix+".json")).results.channels[0].alternatives[0].words
 const text=renderCloud(words.map(w=>({type:"pronunciation",speaker_label:"spk_"+w.speaker,start_time:w.start,end_time:w.end,alternatives:[{content:w.punctuated_word||w.word,confidence:w.confidence}]})))
 fs.writeFileSync(path+"deepgram.txt",text)
 console.log(id,words.length)
}
