(function(){
const $=s=>document.querySelector(s),esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ld=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const CFG=window.EM_SUPABASE||{};
/* items (same data the catalog and Value Voting use) */
ld("em_custom",[]).forEach(c=>{if(TD.items.some(i=>i.n===c.n))return;TD.items.push({n:c.n,t:c.t,p:c.p,r:!!c.r,u:!!c.u});if(c.img)TD.thumbs[c.n]={a:c.img}});
Object.entries(ld("em_images",{})).forEach(([n,u])=>{if(u)TD.thumbs[n]={a:u}});
const ITEMS=TD.items.slice(),by=n=>ITEMS.find(i=>i.n===n);
const thumb=n=>{const i=by(n),t=TD.thumbs[n]||{};let h="";
 if(t.fx){h=(t.m?`<img class="fxm" src="${t.m}" alt="">`:"")+`<img class="fxa" src="${t.a}" alt="">`}else if(t.a)h=`<img src="${t.a}" alt="">`;
 return`<span class="th ${i?i.t:"g"}">${h}</span>`};
/* server */
const hdr=async()=>{const h={apikey:CFG.anonKey,"Content-Type":"application/json"};let t=null;try{t=await EMAuth.token()}catch(e){}
 if(t)h.Authorization="Bearer "+t;else if(!/^sb_/.test(CFG.anonKey||""))h.Authorization="Bearer "+CFG.anonKey;return h};
async function api(path,method,body,extra){
 if(!EMAuth.configured)throw new Error("The accounts server isn't set up yet, see SETUP.md.");
 const h=Object.assign(await hdr(),extra||{});let r;
 try{r=await fetch(CFG.url+"/rest/v1/"+path,{method:method||"GET",headers:h,body:body==null?undefined:JSON.stringify(body)})}catch(e){throw new Error("Can't reach the server. Check your connection.")}
 let j=null;try{j=await r.json()}catch(e){}
 if(!r.ok){const m=(j&&(j.message||j.msg||j.error))||("Server error "+r.status);
  throw new Error(/relation .*does not exist|Could not find the table|schema cache/i.test(m)?"SETUP":m)}
 return j}
const ME=EMAuth.user(),UID=EMAuth.uid();
const isMod=()=>{try{return !!(EMAuth.configured&&EMAuth.user()&&EMAuth.canMod())}catch(e){return false}};
/* helpers */
const spc=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,"\u202f");
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?"just now":m<60?m+" min ago":m<1440?Math.round(m/60)+" h ago":Math.round(m/1440)+" d ago"};
const dAv=n=>window.emDefAv?window.emDefAv(n):"";
const when=t=>new Date(t).toLocaleString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
const pad=n=>String(n).padStart(2,"0");
const RBX='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 1.5l9.1 5.25v10.5L12 22.5l-9.1-5.25V6.75zM12 6.2l-5.2 3v5.6l5.2 3 5.2-3V9.2z"/></svg>';
const GEM='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="#ff5d7d"/><path d="M6 3 8 9H2zM18 3l-2 6h6z" fill="#ff93a8"/><path d="M6 3h12l-2 6H8z" fill="#ff7a95"/><path d="M2 9h20L12 21z" fill="#d92b52"/><path d="M8 9l4 12 4-12z" fill="#b81e42"/></svg>';
let G=[],AV={},filt="run",openAll={};
const ended=g=>Date.parse(g.ends_at)<=Date.now();
/* load */
async function load(){
 try{G=(await api("giveaways?select=*&order=ends_at.desc&limit=200"))||[];paint();syncMod();loadAv()}
 catch(e){$("#gv-list").innerHTML=e.message==="SETUP"?'<div class="gv-empty"><b>The giveaways database is not set up yet.</b><br>Run <code>supabase-setup-49.sql</code> once in the Supabase SQL Editor, then refresh.</div>':'<div class="gv-empty">Couldn\'t load giveaways: '+esc(e.message)+'</div>'}}
async function loadAv(){
 const ids=[...new Set(G.map(g=>g.user_id))].filter(i=>/^[0-9a-f-]{36}$/i.test(i));if(!ids.length)return;
 try{const r=await api("profiles?select=id,avatar&id=in.("+ids.join(",")+")");(r||[]).forEach(p=>{AV[p.id]=p.avatar||""});paint()}catch(e){}}
/* one giveaway */
function prize(g){
 if(g.kind==="items"){const L=g.items||[];
  const circ=L.length===1?`<div class="gv-circ items one">${thumb(L[0])}</div>`:`<div class="gv-circ items n${Math.min(L.length,4)}">${L.slice(0,4).map(thumb).join("")}${L.length>4?`<span class="more">+${L.length-4}</span>`:""}</div>`;
  const name=L.length<=2?L.join(" + "):L.slice(0,2).join(", ")+" +"+(L.length-2)+" more";
  return circ+`<b class="gv-name">${esc(name)}</b><span class="gv-sub">${L.length} EMG item${L.length===1?"":"s"}</span>`+
   (L.length>2?`<button class="gv-seeall" type="button" data-all>${openAll[g.id]?"Hide list":"See all items"}</button>`:"")+
   (L.length>2&&openAll[g.id]?`<div class="gv-all">${L.map(n=>`<span>${thumb(n)}${esc(n)}</span>`).join("")}</div>`:"")}
 if(g.kind==="robux")return`<div class="gv-circ robux">${RBX}<b>${spc(g.amount)}</b></div><b class="gv-name">${spc(g.amount)} Robux</b>`;
 if(g.kind==="rubies")return`<div class="gv-circ rubies">${GEM}<b>${spc(g.amount)}</b></div><b class="gv-name">${spc(g.amount)} Rubies</b>`;
 const t=g.prize_text||"",fs=t.length<=18?26:t.length<=45?20:16;
 return`<div class="gv-circ other"><span class="tx" style="font-size:${fs}px">${esc(t)}</span></div><b class="gv-name">Special prize</b>`}
const cd=ms=>{const s=Math.max(0,Math.floor(ms/1e3)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;
 return[[d,"days"],[h,"hours"],[m,"min"],[x,"sec"]].map(([v,l])=>`<span><b>${pad(v)}</b><small>${l}</small></span>`).join("")};
function card(g){
 const end=Date.parse(g.ends_at),over=end<=Date.now(),av=AV[g.user_id];
 const src=av&&/^(data:image\/|https:)/.test(av)?av:dAv(g.username);
 return`<article class="gv-card ${over?"ended":""}" data-id="${esc(g.id)}">
 <div class="gv-top"><span class="gv-ago">Posted ${ago(Date.parse(g.created_at))}</span><span class="gv-st">${over?"Ended":"Running"}</span></div>
 <div class="gv-circles">
  <div class="gv-col"><span class="gv-lab">Hosted by</span><div class="gv-circ host"><img src="${esc(src)}" alt=""></div><b class="gv-name">${esc(g.username)}</b></div>
  <div class="gv-col"><span class="gv-lab">Giving away</span>${prize(g)}</div>
 </div>
 <div class="gv-time">${over?'<div class="gv-over">This giveaway has ended</div>':`<div class="gv-cd" data-end="${end}">${cd(end-Date.now())}</div>`}<div class="gv-ends">${over?"Ended":"Happens"} ${esc(when(end))}</div></div>
 ${isMod()?'<div class="gv-act"><button type="button" data-del>Delete</button></div>':""}
 <div class="gv-msg"></div></article>`}
function paint(){
 const run=G.filter(g=>!ended(g)),end=G.filter(ended);
 $("#f-run i").textContent=run.length;$("#f-end i").textContent=end.length;$("#f-all i").textContent=G.length;
 const L=filt==="run"?run.slice().sort((a,b)=>Date.parse(a.ends_at)-Date.parse(b.ends_at)):filt==="end"?end:run.slice().sort((a,b)=>Date.parse(a.ends_at)-Date.parse(b.ends_at)).concat(end);
 $("#gv-list").innerHTML=L.length?L.map(card).join(""):'<div class="gv-empty">'+(G.length?(filt==="run"?"No giveaway is running right now.":"Nothing here yet."):"No giveaways yet."+(isMod()?" Press <b>Create a giveaway</b> to start one.":" Check back soon!"))+'</div>'}
setInterval(()=>{let again=false;document.querySelectorAll(".gv-cd").forEach(e=>{const ms=+e.dataset.end-Date.now();if(ms<=0)again=true;else e.innerHTML=cd(ms)});if(again)paint()},1000);
const note=(el,m)=>{const b=el.closest(".gv-card").querySelector(".gv-msg");b.textContent=m};
$("#gv-list").addEventListener("click",async e=>{
 const c=e.target.closest(".gv-card");if(!c)return;const id=c.dataset.id,g=G.find(x=>x.id===id),b=e.target.closest("button");if(!b||!g)return;
 if(b.hasAttribute("data-all")){openAll[id]=!openAll[id];paint();return}
 if(b.hasAttribute("data-del")){if(!confirm("Delete this giveaway?"))return;
  try{const r=await api("giveaways?id=eq."+encodeURIComponent(id),"DELETE",null,{Prefer:"return=representation"});if(!r||!r.length)throw new Error("the server refused it.");G=G.filter(x=>x.id!==id);paint()}
  catch(err){note(b,"Couldn't delete: "+err.message)}}});
document.querySelectorAll(".gv-f [data-f]").forEach(b=>b.onclick=()=>{filt=b.dataset.f;document.querySelectorAll(".gv-f [data-f]").forEach(x=>x.classList.toggle("on",x===b));paint()});
/* the Create button is only for moderators / admins */
function syncMod(){const m=isMod();$("#gv-new").hidden=!m;
 $("#gv-tip").textContent=m?"You're a moderator: press Create a giveaway to start one.":(ME?"Giveaways are hosted by the moderators. Check back here to see what is being given away and when.":(EMAuth.configured?"Giveaways are hosted by the moderators. You can read everything without an account.":"The accounts server isn't set up yet, see SETUP.md."))}
syncMod();[1500,4000].forEach(t=>setTimeout(()=>{syncMod();paint()},t));
/* create window */
const ov=$("#gv-ov");
let N={kind:"items",items:[],amount:"",text:""};
const localIn=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes());
function hint(){const v=$("#g-when").value,t=v?new Date(v).getTime():NaN,h=$("#g-hint");
 if(isNaN(t)){h.textContent="Pick a date and time.";return}
 const ms=t-Date.now();h.textContent=ms<=0?"That time is in the past.":"Happens in "+cd(ms).replace(/<b>(\d+)<\/b><small>(\w+)<\/small>/g,"$1 $2").replace(/<\/span><span>/g," · ").replace(/<\/?span>/g,"")}
function openNew(){if(!isMod()){alert("Only moderators can create giveaways.");return}
 N={kind:"items",items:[],amount:"",text:""};drawKinds();drawPrize();
 $("#g-when").value=localIn(new Date(Date.now()+864e5));$("#g-when").min=localIn(new Date());hint();$("#g-msg").textContent="";$("#g-go").disabled=false;ov.hidden=false}
const closeNew=()=>{ov.hidden=true};
function drawKinds(){document.querySelectorAll("#g-kinds button").forEach(b=>b.classList.toggle("on",b.dataset.k===N.kind))}
function drawPrize(){const w=$("#g-prize");
 if(N.kind==="items"){w.innerHTML='<label>Pick one or more items</label><div class="gv-chips" id="g-chips"></div><input id="g-q" autocomplete="off" placeholder="Search an item…"><div class="gv-rs" id="g-rs" hidden></div>';drawChips()}
 else if(N.kind==="other"){w.innerHTML='<label>What are you giving away?</label><input id="g-txt" maxlength="120" placeholder="e.g. A Nitro subscription, a custom role…" value="'+esc(N.text)+'">'}
 else{const nm=N.kind==="robux"?"Robux":"Rubies";w.innerHTML='<label>How many '+nm+'?</label><input id="g-amt" inputmode="numeric" maxlength="10" placeholder="e.g. 10000" value="'+esc(N.amount)+'">'}}
function drawChips(){const c=$("#g-chips");if(!c)return;
 c.innerHTML=N.items.map(n=>`<span class="gv-chip">${thumb(n)}${esc(n)}<button type="button" data-rm="${esc(n)}" aria-label="Remove">✕</button></span>`).join("")}
function results(){const q=$("#g-q"),r=$("#g-rs");if(!q||!r)return;const s=q.value.trim().toLowerCase();if(!s){r.hidden=true;return}
 const L=ITEMS.filter(i=>i.n.toLowerCase().includes(s)).sort((a,b)=>(a.n.toLowerCase().startsWith(s)?0:1)-(b.n.toLowerCase().startsWith(s)?0:1)).slice(0,40);
 r.hidden=false;r.innerHTML=L.length?L.map(i=>{const on=N.items.includes(i.n);return`<button type="button" class="${on?"on":""}" data-i="${esc(i.n)}">${thumb(i.n)}<span class="s"><b>${esc(i.n)}</b></span>${on?"<i>✓</i>":""}</button>`}).join(""):'<div class="none">No item found.</div>'}
ov.addEventListener("input",e=>{
 if(e.target.id==="g-q")results();
 else if(e.target.id==="g-amt"){const v=e.target.value.replace(/\D/g,"").slice(0,10);if(v!==e.target.value)e.target.value=v;N.amount=v}
 else if(e.target.id==="g-txt")N.text=e.target.value;
 else if(e.target.id==="g-when")hint()});
ov.addEventListener("click",e=>{
 if(e.target===ov||e.target.closest(".gv-x")){closeNew();return}
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.k){N.kind=b.dataset.k;drawKinds();drawPrize()}
 else if(b.dataset.i){const n=b.dataset.i,k=N.items.indexOf(n);if(k>-1)N.items.splice(k,1);else if(N.items.length<30)N.items.push(n);else $("#g-msg").textContent="Up to 30 items per giveaway.";drawChips();results()}
 else if(b.dataset.rm){N.items=N.items.filter(x=>x!==b.dataset.rm);drawChips();results()}
 else if(b.dataset.h){$("#g-when").value=localIn(new Date(Date.now()+(+b.dataset.h)*36e5));hint()}
 else if(b.id==="g-go")submit(b)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!ov.hidden)closeNew()});
async function submit(btn){
 const m=$("#g-msg");m.className="gv-msg";
 if(!isMod()){m.textContent="Only moderators can create giveaways.";return}
 const body={user_id:UID,username:ME,kind:N.kind,items:[],amount:null,prize_text:""};
 if(N.kind==="items"){if(!N.items.length){m.textContent="Pick at least one item.";return}body.items=N.items.slice()}
 else if(N.kind==="other"){const t=N.text.trim();if(!t){m.textContent="Write what you are giving away.";return}body.prize_text=t.slice(0,120)}
 else{const a=parseInt(N.amount,10);if(!a||a<1){m.textContent="Enter an amount of "+(N.kind==="robux"?"Robux":"Rubies")+".";return}body.amount=a}
 const v=$("#g-when").value,t=v?new Date(v).getTime():NaN;
 if(isNaN(t)){m.textContent="Pick the date and time of the giveaway.";return}
 if(t<=Date.now()){m.textContent="The time must be in the future.";return}
 body.ends_at=new Date(t).toISOString();
 btn.disabled=true;m.textContent="Posting…";
 try{const r=await api("giveaways","POST",body,{Prefer:"return=representation"});
  G.unshift(r[0]);closeNew();filt="run";document.querySelectorAll(".gv-f [data-f]").forEach(x=>x.classList.toggle("on",x.dataset.f==="run"));paint();loadAv();window.scrollTo({top:0,behavior:"smooth"})}
 catch(e){m.textContent=e.message==="SETUP"?"Run supabase-setup-49.sql in Supabase first.":/row-level security|policy/i.test(e.message)?"The server says you are not allowed (moderators only).":"Couldn't post: "+e.message}
 btn.disabled=false}
$("#gv-new").onclick=openNew;
load();
})();
