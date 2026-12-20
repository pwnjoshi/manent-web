import fs from "node:fs"
import {combine,rescale} from "./cloud-combine.js"
import {renderCloud} from "./cloud-text.js"
for(const [id,path] of [["IN1009","film/new/"],["EN2006a","film/"]]){
 const file="film/cloud/"+id
 if(!fs.existsSync(file+"-slow.json"))continue
 const items=s=>JSON.parse(fs.readFileSync(file+s+".json")).results.items
 const slow=rescale(items("-slow"))
 fs.writeFileSync(path+"slow.txt",renderCloud(slow))
 fs.writeFileSync(path+"cross.txt",renderCloud(combine(items(""),slow)))
}
