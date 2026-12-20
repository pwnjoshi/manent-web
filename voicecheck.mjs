import {chromium} from 'playwright'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage()
p.on('console',m=>{if(['error','warning'].includes(m.type())||m.text().startsWith('ASR'))console.log(m.text().slice(0,210))})
p.on('requestfailed',r=>console.log(r.url().slice(0,120),r.failure()))
await p.route("**/@vite/client",r=>r.fulfill({contentType:"application/javascript",body:"export function createHotContext(){return {accept(){},dispose(){}}};export const updateStyle=()=>{},removeStyle=()=>{}"}));await p.goto('http://127.0.0.1:4199')
await p.setContent('<input type="file">')
await p.setInputFiles('input','film/new/full.mp3')
const variant=process.argv[2]||'v2'
const result=await p.evaluate(async variant=>{
const ctx=new AudioContext({sampleRate:16000})
const mono=(await ctx.decodeAudioData(await document.querySelector('input').files[0].arrayBuffer())).getChannelData(0).slice()
const worker=new Worker('/assets/voices.worker-JnYSE1Tp.js',{type:'module'})
return await new Promise((resolve,reject)=>{
worker.onerror=e=>reject(Error(e.message))
worker.onmessage=({data:d})=>{if(d.error)reject(Error(d.stack||d.error));else if(d.words)resolve(d.words);else console.log("ASR "+JSON.stringify(d))}
worker.postMessage({mono,count:4},[mono.buffer])
})
},variant)
fs.writeFileSync('film/new/'+variant+'.json',JSON.stringify(result));console.log(result.length,result.slice(0,2))
}finally{await b.close()}



