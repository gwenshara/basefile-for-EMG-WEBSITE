window.emDefAv=function(n){n=String(n||"?").toLowerCase();var h=7;for(var i=0;i<n.length;i++)h=(h*131+n.charCodeAt(i))%100003;var hue=(h*137)%360;
var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl('+hue+',70%,82%)"/><circle cx="50" cy="38" r="19" fill="#1d1d1f"/><path d="M13 100c0-23 16-35 37-35s37 12 37 35z" fill="#1d1d1f"/></svg>';
return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)};
if(!window.__emTheme){try{var _t=document.createElement("script");_t.src="theme.js?v=1";document.head.appendChild(_t)}catch(e){}}
(function(){
const CFG=window.EM_SUPABASE||{};
const ready=!!(CFG.url&&CFG.anonKey&&!/YOUR/i.test(CFG.url+CFG.anonKey));
const ld=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const LIMIT="You're not able to make more accounts.";
const DOMAIN="@gwenvaluehub.com";
let S=ld("em_session",null);
if(S&&!S.token){S=null;try{localStorage.removeItem("em_session")}catch(e){}}
const hdr=(tok)=>{const h={apikey:CFG.anonKey,"Content-Type":"application/json"};
 if(tok)h.Authorization="Bearer "+tok;else if(!/^sb_/.test(CFG.anonKey))h.Authorization="Bearer "+CFG.anonKey;return h};
async function call(path,opt){
 if(!ready)throw new Error(!window.EM_SUPABASE?"supabase-config.js did not load. Upload it next to index.html in GitHub, then hard refresh (Ctrl+Shift+R).":"supabase-config.js still has the placeholder text. Put your real Project URL and anon key in it.");
 let r;try{r=await fetch(CFG.url+path,opt)}catch(e){throw new Error("Can't reach the server. Check your connection.")}
 let j=null;try{j=await r.json()}catch(e){}
 if(!r.ok){const e=new Error((j&&(j.msg||j.error_description||j.message||j.error))||("Server error "+r.status));e.status=r.status;e.body=j;throw e}
 return j}
function save(s){S=s;if(s)sv("em_session",s);else try{localStorage.removeItem("em_session")}catch(e){}}
async function loadProfile(uid,tok){
 const p=await call("/rest/v1/profiles?id=eq."+uid+"&select=username,role,roles",{headers:hdr(tok)});
 if(!p||!p[0])throw new Error("Account profile not found.");return p[0]}
function fromAuth(j){return{token:j.access_token,refresh:j.refresh_token,exp:Math.floor(Date.now()/1000)+(j.expires_in||3600),uid:j.user&&j.user.id}}
/* how long the visitor has been inactive (used to slow the background checks down on tabs nobody is touching) */
window.EMIdle={t:Date.now(),ms:function(){return Date.now()-this.t}};["mousemove","keydown","touchstart","scroll","click"].forEach(function(e){addEventListener(e,function(){EMIdle.t=Date.now()},{passive:true,capture:true})});
const API=window.EMAuth={
 configured:ready,
 user:()=>S&&S.u||null,isAdmin:()=>!!(S&&S.role==="admin"),canEdit:()=>!!(S&&(S.role==="admin"||(S.roles||[]).indexOf("value_handler")>-1)),canMod:()=>!!(S&&(S.role==="admin"||(S.roles||[]).indexOf("moderator")>-1)),isValueHandler:()=>!!(S&&(S.roles||[]).indexOf("value_handler")>-1),uid:()=>S&&S.uid||null,
 async token(){
  if(!S)return null;
  if(S.exp-60>Date.now()/1000)return S.token;
  try{const j=await call("/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:hdr(),body:JSON.stringify({refresh_token:S.refresh})});
   save(Object.assign({},S,fromAuth(j)));return S.token}
  catch(e){if(e.status&&e.status<500){save(null);location.reload()}throw e}},
 async rest(path,method,body,extra){
  const tok=await API.token();if(!tok)throw new Error("Log in first.");
  return call("/rest/v1/"+path,{method:method||"GET",headers:Object.assign(hdr(tok),extra||{}),body:body==null?undefined:JSON.stringify(body)})},
 async signIn(u,pw){
  u=u.trim();if(!u||!pw)throw new Error("Enter your username and password.");
  let j;try{j=await call("/auth/v1/token?grant_type=password",{method:"POST",headers:hdr(),body:JSON.stringify({email:u.toLowerCase()+DOMAIN,password:pw})})}
  catch(e){if(e.status===400||e.status===401)throw new Error("Wrong username or password.");throw e}
  const a=fromAuth(j),p=await loadProfile(a.uid,a.token);save(Object.assign({u:p.username,role:p.role,roles:p.roles||[]},a))},
 async signUp(u,pw){
  u=u.trim();
  if(!/^[A-Za-z0-9_]{3,20}$/.test(u))throw new Error("Username: 3–20 letters, numbers or _.");
  if(pw.length<6)throw new Error("Password must be at least 6 characters.");
  try{const c=await call("/rest/v1/rpc/can_signup",{method:"POST",headers:hdr(),body:"{}"});if(c&&c.ok===false)throw new Error(LIMIT)}catch(e){if(e.message===LIMIT)throw e}
  let j;try{j=await call("/auth/v1/signup",{method:"POST",headers:hdr(),body:JSON.stringify({email:u.toLowerCase()+DOMAIN,password:pw,data:{username:u}})})}
  catch(e){if(/already|registered|exists/i.test(e.message)||e.status===422&&/already/i.test(e.message))throw new Error("That username is taken.");
   if(/Database error/i.test(e.message))throw new Error("That username is taken or not allowed.");throw e}
  if(!j.access_token)throw new Error("Sign-up worked but e-mail confirmation is still ON in Supabase. Turn it off (see SETUP.md).");
  const a=fromAuth(j);
  try{const c=await call("/rest/v1/rpc/claim_signup_ip",{method:"POST",headers:hdr(a.token),body:"{}"});
   if(c&&c.ok===false){fetch(CFG.url+"/auth/v1/logout",{method:"POST",headers:hdr(a.token)}).catch(()=>{});throw new Error(LIMIT)}}
  catch(e){if(e.message===LIMIT)throw e}
  const p=await loadProfile(a.uid,a.token);save(Object.assign({u:p.username,role:p.role,roles:p.roles||[]},a))},
 listKey(k){const u=API.user();if(!u)return k;const ak=k+":"+u.toLowerCase();
  try{if(localStorage.getItem(ak)===null&&localStorage.getItem(k)!==null)localStorage.setItem(ak,localStorage.getItem(k))}catch(e){}return ak},
 signOut(){const t=S&&S.token;save(null);if(t&&ready)fetch(CFG.url+"/auth/v1/logout",{method:"POST",headers:hdr(t)}).catch(()=>{})}
};
if(S&&ready)(async()=>{try{const tok=await API.token();if(!tok)return;const p=await loadProfile(S.uid,tok);
 if(p.username!==S.u||p.role!==S.role||JSON.stringify(p.roles||[])!==JSON.stringify(S.roles||[])){save(Object.assign({},S,{u:p.username,role:p.role,roles:p.roles||[]}));location.reload()}}catch(e){}})();

const D=window.EMData={
 _ver:ld("em_ver",{}),_subs:[],_last:null,
 enabled:()=>ready,
 onChange(fn){D._subs.push(fn);setTimeout(D.sync,0)},
 async sync(){
  if(!ready||!D._subs.length)return;
  try{
   const meta=await call("/rest/v1/site_state?select=key,updated_at",{headers:hdr(),cache:"no-store"});
   const need=meta.filter(m=>D._ver[m.key]!==m.updated_at);
   if(!need.length){await D.seed(meta);return}
   const rows=await call("/rest/v1/site_state?select=key,value,updated_at&key=in.("+need.map(m=>m.key).join(",")+")",{headers:hdr(),cache:"no-store"});
   rows.sort((x,y)=>x.key==="custom"?-1:y.key==="custom"?1:0);
   for(const r of rows){let ok=true;for(const f of D._subs){try{if(f(r.key,r.value)===false)ok=false}catch(e){}}
    if(ok)D._ver[r.key]=r.updated_at}
   sv("em_ver",D._ver);await D.seed(meta)
  }catch(e){if(!D._retry){D._retry=1;setTimeout(function(){D._retry=0;D.sync()},4000)}}},
 async put(key,str){
  const tok=await API.token();if(!tok||!API.canEdit())throw new Error("Only the admin or a Value Handler can save for everyone.");
  const now=new Date().toISOString();
  await call("/rest/v1/site_state?on_conflict=key",{method:"POST",headers:Object.assign(hdr(tok),{Prefer:"resolution=merge-duplicates,return=minimal"}),body:JSON.stringify({key,value:str,updated_at:now,updated_by:API.user()})});
  D._ver[key]=now;sv("em_ver",D._ver)},
 url:p=>CFG.url+"/storage/v1/object/public/showcase/"+p,
 async upload(path,file,onp){
  const tok=await API.token();if(!tok||!API.canEdit())throw new Error("Only the admin or a Value Handler can upload.");
  const ct={mp4:"video/mp4",webm:"video/webm",gif:"image/gif"}[(path.split(".").pop()||"").toLowerCase()]||file.type||"application/octet-stream";
  return new Promise((res,rej)=>{const x=new XMLHttpRequest();x.open("POST",CFG.url+"/storage/v1/object/showcase/"+path);
   x.setRequestHeader("apikey",CFG.anonKey);x.setRequestHeader("Authorization","Bearer "+tok);x.setRequestHeader("Content-Type",ct);x.setRequestHeader("x-upsert","true");if(/^img\//.test(path))x.setRequestHeader("cache-control","max-age=31536000");
   x.upload.onprogress=e=>{if(e.lengthComputable&&onp)onp(Math.round(e.loaded/e.total*100))};
   x.onerror=()=>rej(new Error("Can't reach the server. Check your connection."));
   x.onload=()=>{if(x.status>=200&&x.status<300)return res(D.url(path));let m="Server error "+x.status;try{const j=JSON.parse(x.responseText);m=j.message||j.error||m}catch(e){}
    if(/bucket/i.test(m)&&/not found/i.test(m))m="The showcase storage isn't set up yet. Run supabase-setup-3.sql in Supabase (see SETUP.md).";
    if(x.status===413)m="That file is too big for the server (limit 50 MB).";rej(new Error(m))};
   x.send(file)})},
 async remove(path){
  const tok=await API.token();if(!tok||!API.canEdit())return;
  await fetch(CFG.url+"/storage/v1/object/showcase/"+path,{method:"DELETE",headers:{apikey:CFG.anonKey,Authorization:"Bearer "+tok}})},
 async seed(meta){
  if(!API.isAdmin()||ld("em_seeded",false))return;
  try{const has=new Set(meta.map(m=>m.key)),g=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
   const ov=g("ovr_saved"),cu=g("em_custom");
   if(!has.has("overrides")&&ov&&ov!=="{}")await D.put("overrides",ov);
   if(!has.has("custom")&&cu&&cu!=="[]")await D.put("custom",cu);
   const lg=ld("em_log",[]);
   if(lg.length){const ex=await call("/rest/v1/site_log?select=id&limit=1",{headers:hdr()});
    if(!ex.length)await API.rest("site_log","POST",lg.slice().reverse().map(e=>({username:API.user(),item:e.item||"",text:e.text,created_at:new Date(e.t).toISOString()})),{Prefer:"return=minimal"})}
   sv("em_seeded",true)}catch(e){}}
};
if(ready){D.sync();let sk=0;setInterval(()=>{if(document.hidden)return;if(EMIdle.ms()>90000&&(++sk%3))return;D.sync()},20000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)D.sync()})}

const cap=u=>(u||"Admin").charAt(0).toUpperCase()+(u||"Admin").slice(1);
let logQ=Promise.resolve();
window.EMLog={
 key:"em_log",
 all(){try{return JSON.parse(localStorage.getItem("em_log")||"[]")}catch(e){return[]}},
 add(item,text){
  const u=(window.EMAuth&&EMAuth.user())||"Admin";
  const L=EMLog.all();L.unshift({t:Date.now(),u:cap(u),item:item||"",text});
  try{localStorage.setItem("em_log",JSON.stringify(L.slice(0,1000)))}catch(e){}
  if(ready&&API.canEdit())logQ=logQ.then(()=>API.rest("site_log","POST",{username:API.user(),item:item||"",text},{Prefer:"return=minimal"})).catch(()=>{})},
 async load(){
  if(!ready)return EMLog.all();
  const r=await call("/rest/v1/site_log?select=created_at,username,item,text&order=created_at.desc,id.desc&limit=1000",{headers:hdr()});
  return r.map(e=>({t:Date.parse(e.created_at),u:cap(e.username),item:e.item,text:e.text}))},
 async stamp(){if(!ready)return "";const r=await call("/rest/v1/site_log?select=id&order=id.desc&limit=1",{headers:hdr()});return r&&r[0]?String(r[0].id):"0"},
 async clear(){
  try{localStorage.removeItem("em_log")}catch(e){}
  if(ready&&API.isAdmin())await API.rest("site_log?id=gt.0","DELETE")}
};
/* Profile pictures are big (about 15 to 30 KB each). Other people's pictures are kept on this device for 12 hours instead of being downloaded again on every page. */
const AVC={mem:{},db:null,TTL:43200000};
const avDB=()=>AVC.db||(AVC.db=new Promise(res=>{try{const q=indexedDB.open("em_cache",1);q.onupgradeneeded=()=>{try{q.result.createObjectStore("av")}catch(e){}};q.onsuccess=()=>res(q.result);q.onerror=()=>res(null);q.onblocked=()=>res(null)}catch(e){res(null)}}));
const avRead=async ids=>{const out={},now=Date.now();ids.forEach(i=>{const m=AVC.mem[i];if(m&&now-m.t<AVC.TTL)out[i]=m});
 const need=ids.filter(i=>!out[i]),db=need.length?await avDB():null;
 if(db)await new Promise(res=>{let n=need.length;const done=()=>{if(--n<=0)res()};try{const st=db.transaction("av","readonly").objectStore("av");need.forEach(i=>{const r=st.get(i);r.onsuccess=()=>{const v=r.result;if(v&&now-v.t<AVC.TTL){out[i]=v;AVC.mem[i]=v}done()};r.onerror=done})}catch(e){res()}});
 return out};
const avWrite=async rec=>{Object.assign(AVC.mem,rec);const db=await avDB();if(!db)return;try{const st=db.transaction("av","readwrite").objectStore("av");Object.keys(rec).forEach(i=>st.put(rec[i],i))}catch(e){}};
/* rows: objects with an id. Sets row.avatar from the cache and downloads only the pictures that are missing or older than 12 hours. */
API.fillAvatars=async rows=>{
 const list=(rows||[]).filter(r=>r&&r.id&&/^[0-9a-f-]{36}$/i.test(r.id));if(!list.length)return rows;
 const ids=[...new Set(list.map(r=>r.id))],got=await avRead(ids),miss=ids.filter(i=>!got[i]);
 for(let k=0;k<miss.length;k+=25){const ch=miss.slice(k,k+25);
  try{const r=await API.rest("profiles?select=id,avatar&id=in.("+ch.join(",")+")"),rec={},t=Date.now();(r||[]).forEach(p=>{rec[p.id]={a:p.avatar||"",t}});ch.forEach(i=>{if(!rec[i])rec[i]={a:"",t}});await avWrite(rec);Object.assign(got,rec)}catch(e){}}
 list.forEach(r=>{const g=got[r.id];if(g)r.avatar=g.a||""});return rows};
API.dropAvatar=id=>{delete AVC.mem[id];avDB().then(db=>{try{db&&db.transaction("av","readwrite").objectStore("av").delete(id)}catch(e){}})};
function build(){
 const host=document.querySelector(".emnav");if(!host)return;
 const box=document.createElement("div");box.className="em-auth";host.appendChild(box);
 const modal=document.createElement("div");modal.className="em-mo";modal.hidden=true;document.body.appendChild(modal);
 const avKey=()=>"em_av_"+API.uid(),cached=()=>{try{return localStorage.getItem(avKey())||""}catch(e){return""}};
 const pfp=u=>{const c=cached(),n=u.replace(/[<>&"]/g,"");return '<span class="em-pfp"><img src="'+(c?c.replace(/"/g,""):window.emDefAv(n))+'" alt=""></span>'};
 const paint=()=>{const u=API.user();
  box.innerHTML='<div class="em-row">'+(u?`<button id="em-me">${pfp(u)} ${u.replace(/[<>&"]/g,"")}${API.isAdmin()?' <i class="em-ad">ADMIN</i>':""} ▾</button><div class="em-menu" hidden><button id="em-vp">View profile</button>${API.isAdmin()?'<button id="em-rp">Reset password</button>':""}<button id="em-out">Log out</button></div>`:'<button id="em-in">👤 Log in</button>')+'</div>'};
 let mode="in";
const rpForm=()=>{modal.innerHTML='<div class="em-box" role="dialog" aria-modal="true"><div class="em-tabs"><button class="on">Reset password</button></div><input id="em-u" placeholder="Username" maxlength="20" autocomplete="off"><input id="em-p" type="text" placeholder="New password" autocomplete="off"><div id="em-e" class="em-err"></div><button id="em-go" class="em-pri">Change</button><button id="em-x" class="em-x" aria-label="Close">\u2715</button></div>';modal.querySelector("#em-u").focus()};
 const form=()=>{if(mode==="rp")return rpForm();modal.innerHTML=`<div class="em-box" role="dialog" aria-modal="true"><div class="em-tabs"><button data-m="in" class="${mode==="in"?"on":""}">Sign in</button><button data-m="up" class="${mode==="up"?"on":""}">Sign up</button></div>
  <input id="em-u" placeholder="Username" autocomplete="username" maxlength="20"><input id="em-p" type="password" placeholder="Password" autocomplete="${mode==="in"?"current-password":"new-password"}">
  ${mode==="in"?'<div class="em-note" style="font-size:12.5px;opacity:.75;margin:6px 2px 2px;line-height:1.4">If you can\'t remember your password, ask gwenshara on Discord.</div>':""}<div id="em-e" class="em-err"></div><button id="em-go" class="em-pri">${mode==="in"?"Sign in":"Create account"}</button><button id="em-x" class="em-x" aria-label="Close">✕</button></div>`;
  modal.querySelector("#em-u").focus()};
 const go=async()=>{const u=modal.querySelector("#em-u").value,p=modal.querySelector("#em-p").value,e=modal.querySelector("#em-e"),b=modal.querySelector("#em-go");
  e.textContent="";b.disabled=true;
  if(mode==="rp"){try{const r=await API.rest("rpc/gw_admin_set_password","POST",{uname:u.trim(),newpw:p});if(r&&r.error){e.textContent=r.error;b.disabled=false}else{e.style.color="#3ecf8e";e.textContent="Done.";modal.querySelector("#em-p").value="";b.disabled=false}}catch(x){e.textContent=/Could not find the function/i.test(x.message)?"Run supabase-setup-56.sql first.":x.message;b.disabled=false}return}
  try{await(mode==="in"?API.signIn(u,p):API.signUp(u,p));location.reload()}catch(x){e.textContent=x.message;b.disabled=false}};
 box.addEventListener("click",e=>{
  if(e.target.closest("#em-in")){mode="in";modal.hidden=false;form()}
  else if(e.target.closest("#em-me")){const m=box.querySelector(".em-menu");m.hidden=!m.hidden}
  else if(e.target.closest("#em-vp")){location.href="profile.html"}
  else if(e.target.closest("#em-rp")){box.querySelector(".em-menu").hidden=true;mode="rp";modal.hidden=false;form()}
  else if(e.target.closest("#em-out")){API.signOut();location.reload()}});
 modal.addEventListener("click",e=>{const t=e.target;
  if(t===modal||t.closest("#em-x"))modal.hidden=true;
  else if(t.dataset.m){mode=t.dataset.m;form()}
  else if(t.id==="em-go")go()});
 modal.addEventListener("keydown",e=>{if(e.key==="Enter")go();if(e.key==="Escape")modal.hidden=true});
 document.addEventListener("click",e=>{const m=box.querySelector(".em-menu");if(m&&!e.target.closest(".em-auth"))m.hidden=true});
 paint();
 if(API.user()&&!(()=>{try{return cached()&&Date.now()-(+localStorage.getItem("em_avt_"+API.uid())||0)<21600000}catch(e){return false}})()){API.rest("profiles?id=eq."+encodeURIComponent(API.uid())+"&select=avatar").then(r=>{try{localStorage.setItem("em_avt_"+API.uid(),Date.now())}catch(e){}const a=(r&&r[0]&&r[0].avatar)||"";if(a!==cached()){try{if(a)localStorage.setItem(avKey(),a);else localStorage.removeItem(avKey())}catch(e){}paint()}}).catch(()=>{})}}
document.addEventListener("DOMContentLoaded",build);
})();
if(!window.__emBadges){try{var _b=document.createElement("script");_b.src="badges.js?v=4";document.head.appendChild(_b)}catch(e){}}

if(!window.EMPresence){try{var _p=document.createElement("script");_p.src="presence.js?v=2";document.head.appendChild(_p)}catch(e){}}

if(!window.EMPush){try{var _n=document.createElement("script");_n.src="push.js?v=8";document.head.appendChild(_n)}catch(e){}}

if(!window.__emWarn){try{var _w=document.createElement("script");_w.src="modwarn.js?v=2";document.head.appendChild(_w)}catch(e){}}

if(!window.__emNP){try{var _q=document.createElement("script");_q.src="notifprompt.js?v=2";document.head.appendChild(_q)}catch(e){}}
if(!window.__emPop){try{var _m=document.createElement("script");_m.src="msgpop.js?v=2";document.head.appendChild(_m)}catch(e){}}
if(!window.__emMMA){try{var _a=document.createElement("script");_a.src="mmalert.js?v=2";document.head.appendChild(_a)}catch(e){}}
if(!window.__emGwb){try{var _g=document.createElement("script");_g.src="gwbanner.js?v=1";document.head.appendChild(_g)}catch(e){}}
if(!window.__emBan){try{var _b=document.createElement("script");_b.src="banguard.js?v=1";document.head.appendChild(_b)}catch(e){}}

/* legal disclaimer at the bottom of every page */
(function(){function add(){if(document.getElementById("em-legal"))return;var d=document.createElement("div");d.id="em-legal";
d.style.cssText="max-width:900px;margin:40px auto 0;padding:18px 16px 28px;border-top:1px solid rgba(128,128,140,.3);text-align:center;font:500 12px/1.6 Montserrat,Inter,system-ui,sans-serif;opacity:.7;color:inherit";
d.textContent="Legal disclaimer: EM Wiki is an unofficial, fan-made website. It is not an official website and is not affiliated with, endorsed by, sponsored by or connected to Epic Minigames, Roblox Corporation or their owners or developers. All game names, items, images and trademarks belong to their respective owners. Values and information on this site are community estimates and are provided as is.";
document.body.appendChild(d)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",add);else add()})();
