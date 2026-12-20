const $=id=>document.getElementById(id), items=['Blankets','Pairs of socks','Warm caps'], key='relay-v1'
const fresh=sample=>({sample,stock:sample?[42,18,35]:[0,0,0],sites:sample?[['North Gate shelter',30,8,true],['River Road camp',24,6,false],['Station outreach',16,0,false]]:[],log:[]})
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const num=n=>Number.isInteger(n)&&n>=0&&n<=99999
function parse(s){
 const d=JSON.parse(s)
 if(typeof d.sample!=='boolean'||d.stock.length!==3||!d.stock.every(num)||!d.sites.every(([n,r,f,u])=>typeof n==='string'&&num(r)&&r>0&&num(f)&&f<=r&&typeof u==='boolean')||!d.log.every(x=>typeof x==='string'))throw Error()
 return d
}
let data=fresh(true),shared=false,timer
function tell(s){$('notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',3500)}
try{if(localStorage.getItem(key))data=parse(localStorage.getItem(key))}catch{tell('Storage unavailable or invalid')}
if(location.hash.startsWith('#shift=')){
 try{data=parse(decodeURIComponent(location.hash.slice(7)));shared=true}catch{tell('Invalid snapshot. Showing your board.')}
}
function save(msg){
 if(msg)data.log.unshift(new Date().toLocaleString()+' · '+msg)
 try{
 if(shared)history.replaceState(null,'','#shift='+encodeURIComponent(JSON.stringify(data)))
 else localStorage.setItem(key,JSON.stringify(data))
 tell(msg||'Board reset')
 }catch{tell('Changes only available in this tab')}
 render()
}
function reset(sample){
 if(!confirm('Replace this board? Save your handover first.'))return
 data=fresh(sample);save()
}
function totals(){
 const sum=i=>data.sites.reduce((a,b)=>a+b[i],0),done=sum(2),need=sum(1)-done,ready=Math.min(need,...data.stock)
 const next=data.sites.filter(s=>s[1]>s[2]).sort((a,b)=>Number(b[3])-Number(a[3]))[0]
 return {done,need,ready,next,qty:next?Math.min(ready,next[1]-next[2]):0}
}
const gap=i=>Math.max(0,totals().need-data.stock[i])
function render(){
 const {done,need,ready,next,qty}=totals()
 $('context').innerHTML='<small>'+(shared?'Shared copy · Changes stay in this URL. <a href="./">My board</a>':data.sample?'Practice board · Fictional locations. Try a delivery.':'Local board · Saved on this device')+'</small><button onclick="reset(false)">Start empty</button>'
 $('headline').textContent=need?need+' kits still needed.':done?'All requests fulfilled.':'Start your winter drive.'
 $('summary').textContent='One kit warms one person with a blanket, a pair of socks and a cap.'
 $('stats').innerHTML=['Requested','Delivered','Ready to pack','Missing supplies for'].map((x,i)=>'<div class="stat"><small>'+x+'</small><b>'+[need+done,done,ready,need-ready][i]+' kits</b></div>').join('')
 $('sites').innerHTML=data.sites.map(([name,r,d,u],i)=>'<div class="site"><div class="row"><strong>'+safe(name)+'</strong><span class="pill '+(u&&r>d?'urgent':'')+'">'+(r===d?'Complete':u?'Urgent':'Standard')+'</span></div><div class="bar"><div style="width:'+100*d/r+'%"></div></div><div class="row"><small>'+d+' of '+r+' delivered · '+(r-d)+' left</small><div><button onclick="site('+i+')">Edit</button> '+(ready&&r>d?'<button onclick="dispatch('+i+')">Deliver</button>':'')+'</div></div></div>').join('')||'<p>Add your first request to plan a delivery.</p>'
 $('plan').innerHTML='<h2>Next delivery</h2><div class="focus">'+(qty?'<strong>'+safe(next[0])+'</strong><p>Urgent requests first, then oldest first.</p><button class="primary full" onclick="dispatch()">Deliver '+qty+' kits</button>':need?'<p>Replenish missing items to pack a kit.</p><button class="primary full" onclick="stock()">Update supplies</button>':'No open requests.')+'</div><h2>Donation gaps</h2><p class="sub">To cover every remaining request</p>'+items.map((x,i)=>'<div class="row line"><strong>'+x+'</strong><small>'+data.stock[i]+' in stock · '+gap(i)+' needed</small></div>').join('')
 $('history').innerHTML=data.log.map(x=>'<div class="line">'+safe(x)+'</div>').join('')||'<p class="sub">Supply changes and deliveries will appear here.</p>'
}
function dialog(title,html,action,fn){
 $('title').textContent=title;$('fields').innerHTML=html;$('error').textContent=''
 $('buttons').innerHTML='<button type="button" onclick="document.getElementById(\'modal\').close()">Cancel</button><button class="primary">'+action+'</button>'
 $('form').onsubmit=e=>{e.preventDefault();if(fn()!==false)$('modal').close()}
 $('modal').showModal()
}
const field=(label,id,v,min=0,max=99999)=>'<label>'+label+'<input required type="number" id="'+id+'" min="'+min+'" max="'+max+'" value="'+v+'"></label>'
function stock(){
 dialog('Update supplies','<p>Enter total quantities now on hand.</p>'+items.map((x,i)=>field(x,'s'+i,data.stock[i])).join(''),'Save supplies',()=>{
 data.stock=items.map((x,i)=>+$('s'+i).value);save('Stock counted · '+items.map((x,i)=>x+' '+data.stock[i]).join(', '))
 })
}
function site(i){
 const s=data.sites[i]||['',10,0,false]
 dialog(i==null?'Add request':'Edit request','<label>Location (avoid personal details)<input id="place" required maxlength="60"></label>'+field('Total kits requested','count',s[1],Math.max(1,s[2]))+'<label><select id="priority"><option>Standard</option><option>Urgent</option></select>Priority</label>','Save request',()=>{
 const name=$('place').value.trim()
 if(!name||data.sites.some((a,j)=>i!==j&&a[0].toLowerCase()===name.toLowerCase())){$('error').textContent='Enter a unique location.';return false}
 data.sites[i??data.sites.length]=[name,+$('count').value,s[2],!!$('priority').selectedIndex];save(name+' · '+$('count').value+' requested')
 })
 $('place').value=s[0];$('priority').selectedIndex=+s[3]
}
function dispatch(i){
 const s=data.sites[i]||totals().next,m=Math.min(s[1]-s[2],...data.stock)
 dialog('Confirm delivery','<p>'+safe(s[0])+' · Record only kits already handed out. This deducts one of each item per kit.</p>'+field('Kits delivered','qty',m,1,m),'Confirm delivery',()=>{
 const n=+$('qty').value;s[2]+=n;data.stock=data.stock.map(x=>x-n);save(n+' kits delivered to '+s[0])
 })
}
function handover(){
 const {need,ready,next,done}=totals()
 const msg=['Winter Relay'+(data.sample?' · Practice board':''),done+' delivered · '+need+' remaining · '+ready+' ready','Next location: '+(next?.[0]||'None'),'Donations needed',...items.map((x,i)=>x+': '+gap(i)),...data.sites.map(([n,r,d,u])=>n+' · '+(r-d)+' left'+(u&&r>d?' (urgent)':'')),...data.log.slice(0,2)].join('\n')
 const url=location.origin+location.pathname+'#shift='+encodeURIComponent(JSON.stringify({...data,log:data.log.slice(0,10)}))
 dialog('Shift handover','<textarea readonly id="report" rows="10" style="width:100%;font:inherit"></textarea><p>Anyone with the link gets a separate copy including the last 10 updates. No live sync. Share only non-sensitive details.</p><button type="button" id="link">Copy snapshot link</button>','Copy summary',()=>copy(msg))
 $('report').value=msg;$('link').onclick=()=>copy(url)
 async function copy(text){try{await navigator.clipboard.writeText(text);$('error').textContent='Copied to clipboard'}catch{$('report').value=text;$('report').select();$('error').textContent='Copy the selected text manually.'}return false}
}
render()
