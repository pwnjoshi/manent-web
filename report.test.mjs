import {chromium} from "playwright"
import {pathToFileURL} from "node:url"
import assert from "node:assert/strict"
const b=await chromium.launch({channel:"chrome"})
try{
 const p=await b.newPage({viewport:{width:1320,height:1000}})
 const errors=[]
 p.on("pageerror",x=>errors.push(x.message))
 await p.goto(pathToFileURL("film/Comparison.html").href)
 await p.locator("#one button").first().waitFor({timeout:5000})
 await p.screenshot({path:"film/Results.png"})
 for(const selector of ["#one","#two"]){
  await p.locator(selector+" button").first().click()
  await p.waitForFunction(()=>document.querySelector("audio").currentTime>=48*60&&!document.querySelector("audio").paused)
  await p.waitForFunction(()=>!document.querySelector("audio").seeking&&document.querySelector("audio").readyState>=3)
  await p.waitForTimeout(450)
  await p.locator("audio").evaluate(a=>a.pause())
 }
 await p.locator("input").fill("10")
 assert((await p.locator("#two").innerText()).includes("00:10:"))
 assert.deepEqual(errors,[])
 console.log("Both columns, minute navigation and audio work.")
}finally{await b.close()}

