(function(){
const $=s=>document.querySelector(s),esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ld=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const CFG=window.EM_SUPABASE||{};
/* items (same data the catalog and Value Voting use) */
ld("em_custom",[]).forEach(c=>{if(TD.items.some(i=>i.n===c.n))return;TD.items.push({n:c.n,t:c.t,p:c.p,r:!!c.r,u:!!c.u});if(c.img)TD.thumbs[c.n]={a:c.img}});
Object.entries(ld("em_images",{})).forEach(([n,u])=>{if(u)TD.thumbs[n]={a:u}});
const ITEMS=TD.items.slice(),by=n=>ITEMS.find(i=>i.n===n);
if(window.EMData&&EMData.enabled())EMData.onChange((k,v)=>{try{if(k==="images"){localStorage.setItem("em_images",v);const o=JSON.parse(v)||{};Object.entries(o).forEach(([n,u])=>{if(u)TD.thumbs[n]={a:u}});if(typeof paint==="function")paint()}else if(k==="custom"&&!window.EMCat)localStorage.setItem("em_custom",v)}catch(e){}});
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
/* invite link: remembered on this device until the person joined (or 14 days) */
let REF=ld("gw_ref",null);
const saveRef=()=>{try{REF?localStorage.setItem("gw_ref",JSON.stringify(REF)):localStorage.removeItem("gw_ref")}catch(e){}};
if(REF&&(!REF.code||Date.now()-(REF.ts||0)>14*864e5)){REF=null;saveRef()}
const isMod=()=>{try{return !!(EMAuth.configured&&EMAuth.user()&&EMAuth.canMod())}catch(e){return false}};
/* helpers */
const spc=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,"\u202f");
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?"just now":m<60?m+" min ago":m<1440?Math.round(m/60)+" h ago":Math.round(m/1440)+" d ago"};
const dAv=n=>window.emDefAv?window.emDefAv(n):"";
const when=t=>new Date(t).toLocaleString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
const pad=n=>String(n).padStart(2,"0");
const RBX='<svg viewBox="0 0 96 104.4" aria-hidden="true"><path fill-rule="evenodd" d="M50.10 104.31 46.30 104.35 44.50 104.13 41.90 103.52 39.30 102.53 37.20 101.42 11.20 86.33 8.50 84.63 7.00 83.43 5.07 81.50 3.67 79.70 2.38 77.60 1.37 75.40 0.67 73.30 0.17 70.90 -0.04 68.60 -0.02 35.10 0.38 32.20 1.06 29.70 2.16 27.10 3.57 24.70 4.78 23.10 6.50 21.28 7.90 20.07 9.60 18.87 37.50 2.77 39.90 1.58 42.50 0.68 45.00 0.17 47.30 -0.04 49.30 -0.00 52.10 0.37 54.70 1.08 57.10 2.07 85.30 18.27 87.20 19.47 88.70 20.65 90.42 22.30 92.12 24.40 93.43 26.50 94.43 28.60 95.23 31.00 95.73 33.40 95.94 35.70 95.91 69.30 95.53 72.10 94.82 74.70 93.82 77.10 92.43 79.50 90.81 81.60 89.35 83.10 87.80 84.42 85.70 85.83 57.60 102.04 55.90 102.84 54.00 103.52 52.00 104.02ZM48.73 96.20 50.30 96.02 51.90 95.64 53.30 95.13 54.90 94.32 81.50 78.93 82.70 78.11 83.70 77.26 84.63 76.30 85.64 75.00 86.52 73.50 87.23 71.80 87.73 69.90 87.93 68.30 87.95 36.80 87.83 35.00 87.54 33.50 87.02 31.90 86.43 30.60 85.72 29.40 84.73 28.10 83.40 26.75 82.30 25.88 54.20 9.58 52.60 8.88 51.30 8.48 49.70 8.17 47.90 8.06 46.20 8.17 44.20 8.59 42.80 9.07 41.00 9.97 14.20 25.48 13.20 26.18 11.92 27.30 11.08 28.20 10.18 29.40 9.27 31.00 8.66 32.50 8.18 34.30 7.97 35.90 7.95 67.50 8.06 69.20 8.27 70.40 8.77 72.10 9.38 73.50 10.27 75.00 11.18 76.20 12.40 77.44 13.50 78.33 14.90 79.23 41.90 94.80 43.60 95.51 45.10 95.92 47.20 96.20ZM48.40 87.00 46.60 86.93 45.40 86.72 44.10 86.32 43.00 85.84 20.60 72.94 19.70 72.23 18.67 71.20 17.96 70.30 17.17 69.00 16.68 67.90 16.27 66.60 16.07 65.60 15.95 64.20 15.97 39.30 16.18 37.80 16.57 36.40 17.17 35.00 17.89 33.80 18.58 32.90 19.50 31.94 21.30 30.58 42.70 18.28 44.00 17.68 45.30 17.28 46.40 17.07 47.90 16.96 49.50 17.07 50.60 17.28 51.90 17.68 53.60 18.47 73.80 30.07 75.40 31.07 76.50 31.99 77.44 33.00 78.23 34.10 78.74 35.00 79.23 36.10 79.64 37.40 79.83 38.40 79.95 39.90 79.93 64.70 79.72 66.20 79.33 67.60 78.83 68.80 78.14 70.00 77.22 71.20 76.60 71.85 75.60 72.72 74.70 73.34 53.50 85.52 52.30 86.12 50.90 86.61 49.40 86.92ZM59.93 64.10 59.90 40.14 36.00 40.14 35.97 64.10Z"/></svg>';
const GEM='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="#ff5d7d"/><path d="M6 3 8 9H2zM18 3l-2 6h6z" fill="#ff93a8"/><path d="M6 3h12l-2 6H8z" fill="#ff7a95"/><path d="M2 9h20L12 21z" fill="#d92b52"/><path d="M8 9l4 12 4-12z" fill="#b81e42"/></svg>';
let G=[],AV={},filt="run",openAll={};
/* states: running, paused (timer frozen), waiting (timer over but fewer members than the minimum) and ended (ready to spin, or finished) */
const need=g=>Math.max(0,(+g.min_entries||0)-(+g.entries_n||0));
const paused=g=>!!g.paused_at&&!g.drawn_at;
const timerOver=g=>!paused(g)&&Date.parse(g.ends_at)<=Date.now();
const waiting=g=>!g.drawn_at&&timerOver(g)&&need(g)>0;
const ended=g=>!!g.drawn_at||(timerOver(g)&&need(g)===0);
const leftMs=g=>paused(g)?Date.parse(g.ends_at)-Date.parse(g.paused_at):Date.parse(g.ends_at)-Date.now();
const minTxt=g=>(+g.min_entries>0)?"At least "+g.min_entries+" members needed, "+(+g.entries_n||0)+" joined":"";
/* load */
async function load(){
 try{G=(await api("giveaways?select=*&order=ends_at.desc&limit=200"))||[];paint();syncMod();loadAv()}
 catch(e){$("#gv-list").innerHTML=e.message==="SETUP"?'<div class="gv-empty"><b>The giveaways database is not set up yet.</b><br>Run <code>supabase-setup-49.sql</code> once in the Supabase SQL Editor, then refresh.</div>':'<div class="gv-empty">Couldn\'t load giveaways: '+esc(e.message)+'</div>'}}
async function loadAv(){
 const ids=[...new Set(G.map(g=>g.user_id))].filter(i=>/^[0-9a-f-]{36}$/i.test(i));if(!ids.length)return;
 try{let r;if(window.EMAuth&&EMAuth.fillAvatars&&EMAuth.user()){r=ids.map(id=>({id}));await EMAuth.fillAvatars(r)}else r=await api("profiles?select=id,avatar&id=in.("+ids.join(",")+")");(r||[]).forEach(p=>{AV[p.id]=p.avatar||""});paint()}catch(e){}}
/* one giveaway */
function prize(g){
 if(g.kind==="items"){const L=g.items||[];
  const circ=L.length===1?`<div class="gv-circ items one">${thumb(L[0])}</div>`:`<div class="gv-circ items n${Math.min(L.length,4)}">${L.slice(0,4).map(thumb).join("")}${L.length>4?`<span class="more">+${L.length-4}</span>`:""}</div>`;
  const name=L.length<=2?L.join(" + "):L.slice(0,2).join(", ")+" +"+(L.length-2)+" more";
  return{c:circ,name:name,sub:L.length+(L.length===1?" item":" items")+" from the wiki",
   extra:(L.length>2?`<button class="gv-seeall" type="button" data-all>${openAll[g.id]?"Hide the list":"See every item"}</button>`:"")+(L.length>2&&openAll[g.id]?`<div class="gv-all">${L.map(n=>`<span>${thumb(n)}${esc(n)}</span>`).join("")}</div>`:"")}}
 if(g.kind==="robux")return{c:`<div class="gv-circ robux">${RBX}<b>${spc(g.amount)}</b></div>`,name:spc(g.amount)+" Robux",sub:"",extra:""};
 if(g.kind==="rubies")return{c:`<div class="gv-circ rubies">${GEM}<b>${spc(g.amount)}</b></div>`,name:spc(g.amount)+" Rubies",sub:"",extra:""};
 const t=g.prize_text||"",fs=t.length<=18?24:t.length<=45?19:15;
 return{c:`<div class="gv-circ other"><span class="tx" style="font-size:${fs}px">${esc(t)}</span></div>`,name:t.length>40?"A special prize":t,sub:t.length>40?"":"a special prize",extra:""}}
const cd=ms=>{const s=Math.max(0,Math.floor(ms/1e3)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;
 return[[d,"days"],[h,"hours"],[m,"min"],[x,"sec"]].map(([v,l])=>`<span><b>${pad(v)}</b><small>${l}</small></span>`).join("")};
function card(g){
 const end=Date.parse(g.ends_at),over=ended(g),pz=paused(g),wt=waiting(g),av=AV[g.user_id],P=prize(g);
 const src=av&&/^(data:image\/|https:)/.test(av)?av:dAv(g.username);
 const btn=g.winner_name?"Open the wheel":over?(isMod()?"Spin the wheel":"Open the wheel"):"Join";
 return`<article class="gv-card ${over?"ended":""}" data-id="${esc(g.id)}">
 <div class="gv-pz">${P.c}</div>
 <div class="gv-info">
  <h3 class="gv-title">${esc(P.name)}</h3>${P.sub?`<p class="gv-sub">${esc(P.sub)}</p>`:""}${P.extra}
  <div class="gv-host"><img src="${esc(src)}" alt=""><span>from <b>${esc(g.username)}</b>, posted ${ago(Date.parse(g.created_at))}</span></div>
  <div class="gv-time">${g.winner_name?`<div class="gv-won">Won by <b>${esc(g.winner_name)}</b></div>`:over?'<div class="gv-over">The timer is up</div>':wt?'<div class="gv-over">Waiting for members: '+(+g.entries_n||0)+' of '+g.min_entries+'</div>':pz?`<div class="gv-cd gv-cdp">${cd(leftMs(g))}</div>`:`<div class="gv-cd" data-end="${end}">${cd(end-Date.now())}</div>`}<div class="gv-ends">${pz?"Timer paused":wt?"The timer ran out. The wheel opens when enough people joined.":(over?"Ended ":"Ends ")+esc(when(end))}</div>${!g.drawn_at&&!wt&&+g.min_entries>0?'<div class="gv-ends">'+esc(minTxt(g))+'</div>':""}</div>
 </div>
 <div class="gv-go"><button type="button" data-open class="gv-btn">${btn}</button>${isMod()?'<button type="button" data-del class="gv-del">Delete</button>':""}</div>
 <div class="gv-msg"></div></article>`}
function paint(){
 const run=G.filter(g=>!ended(g)),end=G.filter(ended);
 $("#f-run i").textContent=run.length;$("#f-end i").textContent=end.length;$("#f-all i").textContent=G.length;
 const L=filt==="run"?run.slice().sort((a,b)=>Date.parse(a.ends_at)-Date.parse(b.ends_at)):filt==="end"?end:run.slice().sort((a,b)=>Date.parse(a.ends_at)-Date.parse(b.ends_at)).concat(end);
 $("#gv-list").innerHTML=L.length?L.map(card).join(""):'<div class="gv-empty">'+(G.length?(filt==="run"?"Nothing is running right now. Check back soon.":"Nothing here yet."):"Nothing here yet."+(isMod()?" Hit <b>Create a giveaway</b> to start the first one.":" The mods will post one soon."))+'</div>'}
setInterval(()=>{let again=false;document.querySelectorAll(".gv-cd[data-end]").forEach(e=>{const ms=+e.dataset.end-Date.now();if(ms<=0)again=true;else e.innerHTML=cd(ms)});if(again)paint()},1000);
const note=(el,m)=>{const b=el.closest(".gv-card").querySelector(".gv-msg");b.textContent=m};
$("#gv-list").addEventListener("click",async e=>{
 const c=e.target.closest(".gv-card");if(!c)return;const id=c.dataset.id,g=G.find(x=>x.id===id),b=e.target.closest("button");if(!b||!g)return;
 if(b.hasAttribute("data-open")){openWheel(id);return}
 if(b.hasAttribute("data-all")){openAll[id]=!openAll[id];paint();return}
 if(b.hasAttribute("data-del")){if(!confirm("Delete this giveaway?"))return;
  try{const r=await api("giveaways?id=eq."+encodeURIComponent(id),"DELETE",null,{Prefer:"return=representation"});if(!r||!r.length)throw new Error("the server refused it.");G=G.filter(x=>x.id!==id);paint()}
  catch(err){note(b,"Couldn't delete: "+err.message)}}});
document.querySelectorAll(".gv-f [data-f]").forEach(b=>b.onclick=()=>{filt=b.dataset.f;document.querySelectorAll(".gv-f [data-f]").forEach(x=>x.classList.toggle("on",x===b));paint()});
/* the Create button is only for moderators / admins */
function syncMod(){const m=isMod();$("#gv-new").hidden=!m;
 $("#gv-tip").textContent=m?"You're a mod, so you can start one with the button above.":(ME?"The mods run these. Come back here to see what's up for grabs and when it ends.":(EMAuth.configured?"The mods run these. You can look around without an account, but you need one to join.":"The accounts server isn't set up yet, see SETUP.md."))}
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
 $("#g-when").value=localIn(new Date(Date.now()+864e5));$("#g-when").min=localIn(new Date());hint();$("#g-msg").textContent="";$("#g-min").value="0";$("#g-go").disabled=false;ov.hidden=false}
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
 const mn=parseInt($("#g-min").value,10)||0;if(mn<0||mn>10000){m.textContent="The minimum must be between 0 and 10000.";return}body.min_entries=mn;
 if(t<=Date.now()){m.textContent="The time must be in the future.";return}
 body.ends_at=new Date(t).toISOString();
 btn.disabled=true;m.textContent="Posting…";
 try{const r=await api("giveaways","POST",body,{Prefer:"return=representation"});
  G.unshift(r[0]);closeNew();filt="run";document.querySelectorAll(".gv-f [data-f]").forEach(x=>x.classList.toggle("on",x.dataset.f==="run"));paint();loadAv();window.scrollTo({top:0,behavior:"smooth"})}
 catch(e){m.textContent=/min_entries/.test(e.message)?"Run supabase-setup-57.sql in Supabase first.":e.message==="SETUP"?"Run supabase-setup-49.sql in Supabase first.":/row-level security|policy/i.test(e.message)?"The server says you are not allowed (moderators only).":"Couldn't post: "+e.message}
 btn.disabled=false}
$("#gv-new").onclick=openNew;

/* ===== the wheel ===== */
const label=g=>g.kind==="items"?(g.items.length<=2?g.items.join(" + "):g.items.slice(0,2).join(", ")+" +"+(g.items.length-2)+" more"):g.kind==="robux"?spc(g.amount)+" Robux":g.kind==="rubies"?spc(g.amount)+" Rubies":(g.prize_text||"a special prize");
let WH=null,NT=false,ELIG=null,WT=null,spinning=false,known={};
const wm=document.createElement("div");wm.className="gv-ov";wm.hidden=true;
wm.innerHTML='<div class="gv-md gv-wh" role="dialog" aria-modal="true" aria-label="Giveaway wheel"><button class="gv-x" type="button" aria-label="Close">\u2715</button><div class="gv-wcols"><div class="gv-wlc"><h2>The wheel</h2><p class="gv-wp" id="w-prize"></p><div class="gv-wheel"><div class="gv-ptr"></div><div class="gv-wr" id="w-wr"><canvas id="w-cv" width="640" height="640"></canvas></div></div><div class="gv-wwin" id="w-win" hidden></div><div class="gv-wst" id="w-st"></div><div class="gv-wa" id="w-act"></div><div class="gv-ctl" id="w-ctl" hidden></div><div class="gv-inv" id="w-inv" hidden></div><p class="gv-msg" id="w-msg"></p><div class="gv-wl" id="w-list"></div></div><aside class="gv-chat" aria-label="Chat"><div class="gv-chat-in"><div class="gv-ch-h">Chat</div><div class="gv-ch-m" id="w-chm" role="log" aria-live="polite"></div><p class="gv-ch-e" id="w-che" hidden></p><p class="gv-ch-l" id="w-chl" hidden>Log in to chat.</p><form class="gv-ch-f" id="w-chf" autocomplete="off" hidden><input id="w-chi" maxlength="200" placeholder="Message" aria-label="Message"><button type="submit" id="w-chs">Send</button></form></div></aside></div></div>';
document.body.appendChild(wm);
const wb=document.createElement("div");wb.className="gv-wbn";wb.hidden=true;document.body.appendChild(wb);
wb.onclick=()=>{wb.hidden=true};
const PAL=["#d9627f","#e0a04a","#6aa57f","#5b8fc4","#9a78c2","#c97b52","#4fa3a5"],COL=(i,n)=>PAL[(i===n-1&&n>1&&i%PAL.length===0)?3:i%PAL.length];
/* every friend adds +25% of a normal entry (max 4), so the slice gets wider */
const wgt=e=>1+.25*Math.min(4,Math.max(0,+e.refs||0));
function slices(E){const tot=E.reduce((t,e)=>t+wgt(e),0);let a=0;return E.map(e=>{const w=wgt(e)/tot*360,o={a:a,w:w};a+=w;return o})}
function drawWheel(E){const cv=$("#w-cv"),x=cv.getContext("2d"),S=640,R=S/2-6,n=E.length;x.clearRect(0,0,S,S);
 x.save();x.translate(S/2,S/2);
 if(!n){x.beginPath();x.arc(0,0,R,0,7);x.fillStyle="#3a3a42";x.fill();x.fillStyle="#bbb";x.font="700 30px Montserrat,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("No entries yet",0,0)}
 else{const SL=slices(E),rad=Math.PI/180;
  for(let i=0;i<n;i++){const a0=-Math.PI/2+SL[i].a*rad,seg=SL[i].w*rad;x.beginPath();x.moveTo(0,0);x.arc(0,0,R,a0,a0+seg);x.closePath();x.fillStyle=COL(i,n);x.fill();if(n>1&&n<=300){x.lineWidth=n>120?0.6:2;x.strokeStyle="#0003";x.stroke()}}
  for(let i=0;i<n;i++){const seg=SL[i].w*rad,fs0=Math.min(28,seg*R*0.6);if(fs0<8)continue;let t=E[i].username;if(t.length>16)t=t.slice(0,15)+"\u2026";x.save();x.rotate(-Math.PI/2+SL[i].a*rad+seg/2);x.font="700 "+fs0+"px Montserrat,sans-serif";
   const mw=R-70,w=x.measureText(t).width,k=w>mw?mw/w:1;x.font="700 "+Math.max(7,fs0*k)+"px Montserrat,sans-serif";x.textAlign="right";x.textBaseline="middle";x.lineWidth=4;x.strokeStyle="#0008";x.fillStyle="#fff";x.strokeText(t,R-22,0);x.fillText(t,R-22,0);x.restore()}}
 x.beginPath();x.arc(0,0,R,0,7);x.lineWidth=8;x.strokeStyle="#ff6fb5";x.stroke();
 x.beginPath();x.arc(0,0,34,0,7);x.fillStyle="#1c1c20";x.fill();x.lineWidth=5;x.strokeStyle="#ff6fb5";x.stroke();x.restore()}
const setRot=d=>{$("#w-wr").style.transform="rotate("+d+"deg)"};
function winLine(g){return"The winner of the giveaway for "+label(g)+" is "+g.winner_name+"!"}
function showWinner(g){const w=$("#w-win");w.hidden=false;w.innerHTML='The winner of the giveaway for <b>'+esc(label(g))+'</b> is <b class="who">'+esc(g.winner_name)+'</b> !';
 if(wm.hidden){wb.innerHTML=esc(winLine(g))+' <small>(tap to close)</small>';wb.hidden=false}else wb.hidden=true;clearTimeout(wb._t);wb._t=setTimeout(()=>{wb.hidden=true},15000)}
function spinTo(g,E,done){
 let i=E.findIndex(e=>e.user_id===g.winner_id);if(i<0){E.push({user_id:g.winner_id,username:g.winner_name});i=E.length-1;WH.E=E;drawWheel(E)}
 const SL=slices(E),jit=(Math.random()-.5)*SL[i].w*.7,target=360*7+(360-(SL[i].a+SL[i].w/2+jit)),T=9000,t0=performance.now();spinning=true;
 const ease=p=>1-Math.pow(1-p,4);
 const step=t=>{const p=Math.min(1,(t-t0)/T);setRot(target*ease(p));if(p<1)requestAnimationFrame(step);else{spinning=false;done()}};requestAnimationFrame(step)}
async function loadEntries(id){const E=await loadEntries0(id);const gg=G.find(x=>x.id===id);if(gg&&E.length<1000)gg.entries_n=E.length;return E}
async function loadEntries0(id){const q="giveaway_entries?giveaway_id=eq."+encodeURIComponent(id)+"&order=created_at.asc,user_id.asc&limit=1000&select=";
 try{return(await api(q+"user_id,username,created_at,refs"))||[]}catch(e){return(await api(q+"user_id,username,created_at"))||[]}}
async function eligible(){if(!UID)return false;if(ELIG!==null)return ELIG;
 try{const r=(await api("profiles?id=eq."+encodeURIComponent(UID)+"&select=discord_verified,roblox_id"))[0]||{};ELIG=!!(r.discord_verified||Number(r.roblox_id)>0)}
 catch(e){try{const r=(await api("profiles?id=eq."+encodeURIComponent(UID)+"&select=discord_verified"))[0]||{};ELIG=!!r.discord_verified}catch(e2){ELIG=false}}return ELIG}
function wPaint(){if(!WH)return;const g=G.find(x=>x.id===WH.id);if(!g)return;const E=WH.E,over=ended(g),mine=E.some(e=>e.user_id===UID);
 $("#w-prize").innerHTML="Up for grabs: <b>"+esc(label(g))+"</b> \u00b7 from "+esc(g.username);
 $("#w-st").innerHTML=(g.winner_name?"This giveaway is finished.":over?"The timer is over.":waiting(g)?"Waiting for members: "+(+g.entries_n||0)+" of "+g.min_entries+" joined.":paused(g)?'Timer paused \u00b7 <span class="gv-cd gv-cdp">'+cd(leftMs(g))+'</span> left':'Time left: <span class="gv-cd" data-end="'+Date.parse(g.ends_at)+'">'+cd(Date.parse(g.ends_at)-Date.now())+'</span>')+" \u00b7 "+E.length+(E.length===1?" person entered":" people entered")+(!g.drawn_at&&!waiting(g)&&+g.min_entries>0?" \u00b7 at least "+g.min_entries+" needed":"");
 let a="";
 if(!g.drawn_at&&!over){if(!ME)a='<span class="gv-note">Log in to enter.</span>';
  else if(mine)a='<button type="button" class="go ok" disabled>You are in \u2713</button><button type="button" data-w="notify" class="gv-ghost'+(NT?' on':'')+'">'+(NT?'Notification on \u2713':'Notify me')+'</button><button type="button" data-w="leave" class="gv-ghost">Leave</button>'+(NT?'':'<span class="gv-note gv-nt">We will send you a notification when the winner is picked. Your notifications need to be on in Settings.</span>');
  else if(ELIG===false)a='<span class="gv-note">To enter you need a verified Discord or a linked Roblox account. Do that on your <a href="profile.html">profile</a>.</span>';
  else a='<button type="button" class="go" data-w="enter">Join the giveaway</button>'}
 if(!g.drawn_at&&over&&isMod())a='<button type="button" class="go" data-w="spin"'+(E.length&&!spinning?"":" disabled")+'>Spin the wheel</button>';
 else if(!g.drawn_at&&over)a='<span class="gv-note">'+(E.length?"Waiting for a moderator to spin the wheel.":"Nobody entered this giveaway.")+'</span>';
  $("#w-act").innerHTML=a;ctlPaint(g);
 $("#w-list").innerHTML=(E.length?"<b>Entered ("+E.length+")</b><div>"+E.map(e=>'<span class="'+(g.winner_id===e.user_id?"win":"")+'">'+esc(e.username)+(+e.refs?' <small>+'+(e.refs*25)+'%</small>':"")+"</span>").join("")+"</div>":"")
  +(isMod()&&WH.LOG&&WH.LOG.length?'<b class="gv-lg">Invite checks (moderators only)</b><div class="gv-log">'+WH.LOG.map(l=>'<span class="'+(l.status==="ok"?"":"bad")+'">'+esc(l.invitee)+" \u2190 "+esc(l.inviter)+": "+(l.status==="ok"?"counted":"blocked, "+esc(l.reason))+"</span>").join("")+"</div>":"");
 paintInv(g,E,over,mine)}
/* moderator controls: pause / resume, add time, minimum members, start now. Rebuilt only when the giveaway changes, so typing isn't lost */
function ctlPaint(g){const c=$("#w-ctl");if(!c||!WH)return;
 if(!isMod()||g.drawn_at){c.hidden=true;c.innerHTML="";WH.ck="";return}
 const over=ended(g),pz=paused(g),key=[g.ends_at,g.paused_at,g.min_entries,timerOver(g)?1:0,over?1:0].join("|");
 if(WH.ck!==key){WH.ck=key;c.hidden=false;
  c.innerHTML='<b>Timer and members (moderators)</b>'
   +'<div class="r">'+(pz?'<button type="button" class="go" data-w="resume">Resume timer</button>':(!timerOver(g)?'<button type="button" class="gv-ghost" data-w="pause">Pause timer</button>':""))
   +(!over?'<button type="button" class="gv-ghost" data-w="now">Start now</button>':"")+'</div>'
   +'<div class="r"><span>Add time</span>'+[["+10 min",600],["+1 hour",3600],["+6 hours",21600],["+1 day",86400]].map(x=>'<button type="button" class="gv-ghost" data-w="add" data-s="'+x[1]+'">'+x[0]+'</button>').join("")
   +'<input type="number" id="w-addm" min="1" max="43200" placeholder="min" aria-label="Minutes to add"><button type="button" class="gv-ghost" data-w="addc">Add</button></div>'
   +'<div class="r"><span>Minimum members</span><input type="number" id="w-min" min="0" max="10000" value="'+(+g.min_entries||0)+'" aria-label="Minimum members"><button type="button" class="gv-ghost" data-w="setmin">Save</button></div>'
   +'<p class="gv-note" id="w-ctn"></p>'}
 const nb=c.querySelector('[data-w="now"]');if(nb)nb.disabled=spinning||need(g)>0;
 const nt=$("#w-ctn");if(nt)nt.textContent=waiting(g)?"Waiting for "+need(g)+" more "+(need(g)===1?"member":"members")+". Lower the minimum or add time.":pz?"The timer is paused.":over?"":need(g)>0?"Start now needs "+need(g)+" more "+(need(g)===1?"member":"members")+".":"Start now ends the timer early and spins straight away."}
async function refreshG(id){const r=(await api("giveaways?id=eq."+encodeURIComponent(id)+"&select=*"))[0],g=G.find(x=>x.id===id);if(r&&g)Object.assign(g,r);paint()}
/* every 20 s: pick up pauses, added time, new minimums and new entries of giveaways that are not finished (tiny request) */
async function pollState(){if(document.hidden||spinning)return;const ids=G.filter(g=>!g.drawn_at&&!ended(g)).map(g=>g.id).slice(0,40);if(!ids.length)return;
 try{const r=await api("giveaways?select=id,ends_at,paused_at,min_entries,entries_n&id=in.("+ids.join(",")+")");let ch=false;
  for(const d of r||[]){const g=G.find(x=>x.id===d.id);if(!g)continue;if(g.ends_at!==d.ends_at||g.paused_at!==d.paused_at||g.min_entries!==d.min_entries||g.entries_n!==d.entries_n){Object.assign(g,d);ch=true}}
  if(ch)paint()}catch(e){}}
setInterval(pollState,20000);
function paintInv(g,E,over,mine){const b=$("#w-inv");if(!b)return;
 const me=E.find(e=>e.user_id===UID),from=REF&&REF.gid===g.id&&mine&&!over&&!g.drawn_at;
 if(g.drawn_at||over||!me){b.hidden=true;b.innerHTML="";return}
 const refs=Math.min(4,+me.refs||0),tot=E.reduce((t,e)=>t+wgt(e),0),p=wgt(me)/tot*100,ch=p<10?p.toFixed(1):String(Math.round(p));
 b.hidden=false;
 b.innerHTML=(from?'<p class="gv-note">You joined through <b>'+esc(REF.by)+"</b>'s link. <button type=\"button\" class=\"gv-ghost\" data-w=\"claim\">Count my invite</button></p>":"")
  +'<div class="gv-invh"><b>Invite friends</b><span class="gv-dots">'+[0,1,2,3].map(i=>'<i class="'+(i<refs?"on":"")+'"></i>').join("")+"</span><span>"+refs+"/4</span></div>"
  +"<p>Your chance: <b>"+ch+"%</b>"+(refs?" (+"+refs*25+"% from friends)":"")+". Every friend who makes a new account and joins through your link makes your slice bigger.</p>"
  +(refs<4?'<button type="button" class="gv-ghost" data-w="invite">Copy my invite link</button>':'<span class="gv-note">All 4 friends joined. That is the maximum.</span>')
  +'<p class="gv-warn">Alts and VPNs are detected, so don\'t try to invite yourself!</p>'}
async function openWheel(id,auto){const g=G.find(x=>x.id===id);if(!g)return;
 WH={id,E:[],LOG:[]};chStart(id);$("#w-msg").textContent="";$("#w-win").hidden=true;setRot(0);drawWheel([]);wm.hidden=false;wPaint();
 try{WH.E=await loadEntries(id);if(!WH||WH.id!==id)return;drawWheel(WH.E);if(isMod()){try{WH.LOG=(await api("rpc/gw_referral_log","POST",{gid:id}))||[]}catch(e){}}if(!ended(g)){await eligible();NT=false;if(UID&&WH.E.some(e=>e.user_id===UID)){try{NT=((await api("giveaway_notify?giveaway_id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(UID)+"&select=user_id"))||[]).length>0}catch(e){}}}wPaint()}catch(e){$("#w-msg").textContent=e.message==="SETUP"?"Run supabase-setup-50.sql and supabase-setup-51.sql in Supabase first.":"Couldn't load: "+e.message}
 if(g.winner_name&&!auto){const i=WH.E.findIndex(e=>e.user_id===g.winner_id);if(i>=0){const SL=slices(WH.E);setRot(360-(SL[i].a+SL[i].w/2))}showWinner(g);wb.hidden=true}
 clearInterval(WT);WT=setInterval(async()=>{if(!WH||spinning||document.hidden||wm.hidden)return;const g2=G.find(x=>x.id===WH.id);if(!g2||g2.drawn_at||ended(g2))return;
  try{WH.E=await loadEntries(WH.id);drawWheel(WH.E);wPaint()}catch(e){}},8000)}
function closeWheel(){wm.hidden=true;WH=null;clearInterval(WT);chStop()}

/* ===== chat next to the wheel ===== */
const CM={id:null,gen:0,last:0,tm:null,act:0,burst:[],mute:0,txt:"",txtAt:0,stop:false};
const SPAM="Don't spam! Each message is precious, so please make sure you don't abuse the message feature.";
const chM=()=>$("#w-chm"),clk=t=>{const d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes())};
function chLine(m){const d=document.createElement("div");d.className="gv-cm"+(m.user_id===UID?" me":"");d.dataset.id=m.id;
 const n=document.createElement("b");n.className="nm"+(m.is_admin?" adm":"");n.textContent=m.username;
 const x=document.createElement("span");x.className="tx";x.textContent=m.text;
 const t=document.createElement("time");t.textContent=clk(Date.parse(m.created_at));d.append(n,x,t);
 if(isMod()){const r=document.createElement("button");r.type="button";r.className="del";r.dataset.cd=m.id;r.setAttribute("aria-label","Delete message");r.textContent="✕";d.append(r)}
 return d}
function chNote(txt){const b=chM();if(!b)return;const d=document.createElement("div");d.className="gv-cm sys";d.textContent=txt;b.append(d);b.scrollTop=b.scrollHeight;setTimeout(()=>d.remove(),9000)}
function chAdd(rows){const b=chM();if(!b||!rows.length)return;const near=b.scrollHeight-b.scrollTop-b.clientHeight<60;
 rows.forEach(m=>{if(!b.querySelector('[data-id="'+m.id+'"]'))b.append(chLine(m))});
 const L=b.querySelectorAll(".gv-cm:not(.sys)");for(let i=0;i<L.length-150;i++)L[i].remove();
 if(near)b.scrollTop=b.scrollHeight}
const chSetup=e=>/SETUP|Could not find the function|does not exist/i.test(e&&e.message||"");
async function chPoll(){const gen=CM.gen,id=CM.id;if(!id||!ME)return;
 try{const r=await api("rpc/gw_chat_list","POST",{gid:id,after_id:CM.last,lim:CM.last?100:60});if(gen!==CM.gen)return;
  if(r&&r.length){CM.last=Math.max(CM.last,...r.map(x=>+x.id));chAdd(r)}$("#w-che").hidden=true}
 catch(e){if(gen!==CM.gen)return;const el=$("#w-che");el.hidden=false;el.textContent=chSetup(e)?"Run supabase-setup-55.sql in Supabase first.":e.message;if(chSetup(e))CM.stop=true}}
/* checks every 3 s while someone is active, slower when nobody touches the window, and never in a hidden tab */
function chLoop(){clearTimeout(CM.tm);if(!CM.id||CM.stop)return;
 const idle=Date.now()-CM.act,ms=idle<60000?3000:idle<300000?8000:20000;
 CM.tm=setTimeout(async()=>{if(!document.hidden&&!wm.hidden)await chPoll();chLoop()},ms)}
function chStart(id){CM.id=id;CM.gen++;CM.last=0;CM.stop=false;CM.act=Date.now();CM.burst=[];clearTimeout(CM.tm);
 chM().innerHTML="";$("#w-che").hidden=true;$("#w-chf").hidden=!ME;$("#w-chl").hidden=!!ME;
 if(ME)chPoll().then(chLoop)}
function chStop(){CM.id=null;CM.gen++;clearTimeout(CM.tm)}
$("#w-chf").addEventListener("submit",async e=>{e.preventDefault();
 const i=$("#w-chi"),btn=$("#w-chs"),v=i.value.replace(/\s+/g," ").trim();if(!v||!CM.id||btn.disabled)return;
 const n=Date.now();CM.act=n;
 if(n<CM.mute){chNote(SPAM+" ("+Math.ceil((CM.mute-n)/1000)+"s)");return}
 CM.burst=CM.burst.filter(t=>n-t<8000);
 if(CM.burst.length>=5){CM.mute=n+30000;chNote(SPAM);return}
 if(v.toLowerCase()===CM.txt&&n-CM.txtAt<30000){chNote("Don't repeat the same message.");return}
 btn.disabled=true;
 try{const r=await api("rpc/gw_chat_send","POST",{gid:CM.id,msg:v});
  if(r&&r.error){const k=/(\d+) seconds/.exec(r.error);CM.mute=Date.now()+(k?+k[1]:30)*1000;chNote(r.error)}
  else{i.value="";CM.burst.push(n);CM.txt=v.toLowerCase();CM.txtAt=n;await chPoll()}}
 catch(err){chNote(chSetup(err)?"Run supabase-setup-55.sql in Supabase first.":err.message)}
 setTimeout(()=>{btn.disabled=false},Math.max(0,1000-(Date.now()-n)));i.focus()});
chM().addEventListener("click",async e=>{const b=e.target.closest("[data-cd]");if(!b)return;
 try{await api("rpc/gw_chat_delete","POST",{mid:+b.dataset.cd});b.closest(".gv-cm").remove()}catch(err){chNote(err.message)}});
["pointerdown","keydown"].forEach(ev=>wm.addEventListener(ev,()=>{const was=Date.now()-CM.act;CM.act=Date.now();if(was>60000&&CM.id&&!CM.stop)chPoll()}));
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&CM.id&&!CM.stop)chPoll()});
wm.addEventListener("click",async e=>{
 if(e.target===wm||e.target.closest(".gv-x")){closeWheel();return}
 const b=e.target.closest("button[data-w]");if(!b||!WH)return;const m=$("#w-msg"),id=WH.id,k=b.dataset.w;m.textContent="";m.classList.remove("ok");b.disabled=true;
 try{
  if(k==="enter"){await api("rpc/enter_giveaway","POST",{gid:id});WH.E=await loadEntries(id);drawWheel(WH.E);wPaint();if(REF&&REF.gid===id)await claim(id)}
  else if(k==="claim"){await claim(id);b.disabled=false}
  else if(k==="invite"){const r=await api("rpc/gw_my_invite","POST",{gid:id}),url=new URL("forum-giveaways?ref="+r.code,location.href).href;
   try{await navigator.clipboard.writeText(url);m.textContent="Link copied. Send it to a friend who doesn't have an account yet.";m.classList.add("ok")}catch(e2){prompt("Copy this link and send it to a friend:",url)}b.disabled=false}
  else if(k==="leave"){await api("rpc/leave_giveaway","POST",{gid:id});NT=false;WH.E=await loadEntries(id);drawWheel(WH.E);wPaint()}
  else if(k==="pause"||k==="resume"){await api("rpc/gw_"+k,"POST",{gid:id});await refreshG(id);b.disabled=false}
  else if(k==="add"||k==="addc"){const secs=k==="add"?+b.dataset.s:Math.round((+$("#w-addm").value||0)*60);
   if(!secs||secs<60||secs>2592000){b.disabled=false;m.textContent="Enter between 1 minute and 30 days.";return}
   await api("rpc/gw_add_time","POST",{gid:id,secs});await refreshG(id);b.disabled=false;m.textContent="Time added.";m.classList.add("ok")}
  else if(k==="setmin"){const n=parseInt($("#w-min").value,10);if(isNaN(n)||n<0||n>10000){b.disabled=false;m.textContent="The minimum must be between 0 and 10000.";return}
   await api("rpc/gw_set_min","POST",{gid:id,n});await refreshG(id);b.disabled=false;m.textContent="Saved.";m.classList.add("ok")}
  else if(k==="notify"){const want=!NT;await api("rpc/giveaway_set_notify","POST",{gid:id,want});NT=want;wPaint()}
  else if(k==="spin"||k==="now"){
   if(!confirm(k==="now"?"Start the giveaway now? This ends the timer and spins the wheel right away. Everyone on this page will see the winner.":"Spin the wheel now? The winner is picked right away and everyone on this page will see it."))return b.disabled=false;
   if(k==="now")await api("rpc/start_giveaway_now","POST",{gid:id});
   await api("rpc/draw_giveaway","POST",{gid:id});
   const r=(await api("giveaways?id=eq."+encodeURIComponent(id)+"&select=*"))[0];const E=await loadEntries(id);Object.assign(G.find(x=>x.id===id),r);known[id]=true;WH.E=E;drawWheel(E);wPaint();
   $("#w-act").innerHTML="";spinTo(r,E,()=>{showWinner(r);wPaint();paint()})}}
 catch(err){m.textContent=/gw_(pause|resume|add_time|set_min|closed)|min_entries|entries_n|paused_at/.test(err.message)?"Run supabase-setup-57.sql in Supabase first.":err.message==="SETUP"||/Could not find the function/i.test(err.message)?"Run supabase-setup-50.sql, supabase-setup-51.sql and supabase-setup-53.sql in Supabase first.":err.message;b.disabled=false}});
async function claim(id){const m=$("#w-msg");
 try{const r=await api("rpc/gw_claim_invite","POST",{gid:id,p_ref:REF.code});
  if(r&&r.status==="unknown"){m.textContent=r.msg;return}
  REF=null;saveRef();paintRef();m.textContent=(r&&r.msg)||"";m.classList.toggle("ok",!!(r&&r.ok));
  if(WH&&WH.id===id){WH.E=await loadEntries(id);drawWheel(WH.E);wPaint()}}
 catch(e){m.textContent=e.message==="SETUP"||/Could not find the function/i.test(e.message)?"Run supabase-setup-53.sql in Supabase first.":e.message}}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!wm.hidden)closeWheel();if(e.key==="Escape"&&!im.hidden)im.hidden=true});
/* little info window: how inviting works */
const im=document.createElement("div");im.className="gv-ov";im.hidden=true;
im.innerHTML='<div class="gv-md gv-im" role="dialog" aria-modal="true" aria-label="Invite friends"><button class="gv-x" type="button" aria-label="Close">\u2715</button><h2>Invite friends, win more</h2>'
 +'<ol><li>Join a giveaway, then open it and press <b>Copy my invite link</b>.</li>'
 +'<li>Send the link to a friend who does <b>not have an account yet</b>.</li>'
 +'<li>Your friend makes a new account, opens the link and joins the giveaway too.</li>'
 +'<li>Each friend adds <b>+25%</b> of a normal entry to your chance on the wheel. You can bring up to <b>4 friends</b> (0/4 to 4/4), so at most double.</li></ol>'
 +'<p class="gv-warn">Alts and VPNs are detected, so don\'t try to invite yourself!</p>'
 +'<p class="gv-note">A friend only counts if the account was made after your link, joined from another network than yours, and is not on a VPN. Your friend also needs a verified Discord or a linked Roblox account to join, like everyone else.</p></div>';
document.body.appendChild(im);
im.addEventListener("click",e=>{if(e.target===im||e.target.closest(".gv-x"))im.hidden=true});
$("#gv-info").onclick=()=>{im.hidden=false};
/* banner for people who came through an invite link */
const rb=document.createElement("div");rb.className="gv-ref";rb.hidden=true;$("#gv-list").before(rb);
function paintRef(){const g=REF&&G.find(x=>x.id===REF.gid);
 if(!REF||!g||ended(g)||g.drawn_at){rb.hidden=true;return}
 rb.hidden=false;
 rb.innerHTML=ME?"<b>"+esc(REF.by)+'</b> invited you to a giveaway. Join it to give them a boost. <button type="button" class="gv-ghost" data-ro>Open it</button>'
  :"<b>"+esc(REF.by)+"</b> invited you to a giveaway. Create a new account, then open this page again and join it so they get a boost."}
rb.addEventListener("click",e=>{if(e.target.closest("[data-ro]")&&REF)openWheel(REF.gid)});
async function initRef(){
 const q=new URLSearchParams(location.search).get("ref");
 if(q&&/^[a-z0-9]{6,16}$/i.test(q)){
  try{const r=await api("rpc/gw_invite_info","POST",{p_code:q});if(r&&r.giveaway_id){REF={code:q,gid:r.giveaway_id,by:r.inviter,ts:Date.now()};saveRef()}}catch(e){}
  try{history.replaceState(null,"",location.pathname)}catch(e){}}
 paintRef();
 const g=REF&&G.find(x=>x.id===REF.gid);if(q&&g&&ME&&!ended(g)&&!g.drawn_at)openWheel(g.id)}
/* everyone on the page sees a new draw: the wheel opens and spins by itself */
function seed(){G.forEach(g=>{if(g.drawn_at)known[g.id]=true})}
async function pollDraws(){if(document.hidden||spinning)return;if(!G.some(g=>ended(g)&&!g.drawn_at))return;
 try{const r=await api("giveaways?select=id,winner_id,winner_name,drawn_at&drawn_at=not.is.null&order=drawn_at.desc&limit=5");
  for(const d of r||[]){if(known[d.id])continue;known[d.id]=true;const g=G.find(x=>x.id===d.id);if(!g)continue;Object.assign(g,d);paint();
   if(!ov.hidden)continue;
   if(!wm.hidden&&WH&&WH.id!==d.id)continue;
   await openWheel(d.id,true);if(!WH||WH.id!==d.id)continue;WH.E=await loadEntries(d.id);drawWheel(WH.E);$("#w-act").innerHTML="";const E=WH.E;spinTo(g,E,()=>{showWinner(g);wPaint()});break}}catch(e){}}
setInterval(pollDraws,5000);
const _paint=paint;paint=function(){seed();_paint();if(WH)wPaint()};
load().then(initRef);
})();
