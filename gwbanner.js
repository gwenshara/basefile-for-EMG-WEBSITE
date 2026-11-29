/* Home page: a big card for every running giveaway (prize, time left, button to the giveaways page). */
(function(){
if(window.__emGwb)return;window.__emGwb=1;
var C=window.EM_SUPABASE;if(!C||!C.url)return;
var RB='<svg viewBox="0 0 96 104.4" aria-hidden="true"><path fill-rule="evenodd" d="M50.10 104.31 46.30 104.35 44.50 104.13 41.90 103.52 39.30 102.53 37.20 101.42 11.20 86.33 8.50 84.63 7.00 83.43 5.07 81.50 3.67 79.70 2.38 77.60 1.37 75.40 0.67 73.30 0.17 70.90 -0.04 68.60 -0.02 35.10 0.38 32.20 1.06 29.70 2.16 27.10 3.57 24.70 4.78 23.10 6.50 21.28 7.90 20.07 9.60 18.87 37.50 2.77 39.90 1.58 42.50 0.68 45.00 0.17 47.30 -0.04 49.30 -0.00 52.10 0.37 54.70 1.08 57.10 2.07 85.30 18.27 87.20 19.47 88.70 20.65 90.42 22.30 92.12 24.40 93.43 26.50 94.43 28.60 95.23 31.00 95.73 33.40 95.94 35.70 95.91 69.30 95.53 72.10 94.82 74.70 93.82 77.10 92.43 79.50 90.81 81.60 89.35 83.10 87.80 84.42 85.70 85.83 57.60 102.04 55.90 102.84 54.00 103.52 52.00 104.02ZM48.73 96.20 50.30 96.02 51.90 95.64 53.30 95.13 54.90 94.32 81.50 78.93 82.70 78.11 83.70 77.26 84.63 76.30 85.64 75.00 86.52 73.50 87.23 71.80 87.73 69.90 87.93 68.30 87.95 36.80 87.83 35.00 87.54 33.50 87.02 31.90 86.43 30.60 85.72 29.40 84.73 28.10 83.40 26.75 82.30 25.88 54.20 9.58 52.60 8.88 51.30 8.48 49.70 8.17 47.90 8.06 46.20 8.17 44.20 8.59 42.80 9.07 41.00 9.97 14.20 25.48 13.20 26.18 11.92 27.30 11.08 28.20 10.18 29.40 9.27 31.00 8.66 32.50 8.18 34.30 7.97 35.90 7.95 67.50 8.06 69.20 8.27 70.40 8.77 72.10 9.38 73.50 10.27 75.00 11.18 76.20 12.40 77.44 13.50 78.33 14.90 79.23 41.90 94.80 43.60 95.51 45.10 95.92 47.20 96.20ZM48.40 87.00 46.60 86.93 45.40 86.72 44.10 86.32 43.00 85.84 20.60 72.94 19.70 72.23 18.67 71.20 17.96 70.30 17.17 69.00 16.68 67.90 16.27 66.60 16.07 65.60 15.95 64.20 15.97 39.30 16.18 37.80 16.57 36.40 17.17 35.00 17.89 33.80 18.58 32.90 19.50 31.94 21.30 30.58 42.70 18.28 44.00 17.68 45.30 17.28 46.40 17.07 47.90 16.96 49.50 17.07 50.60 17.28 51.90 17.68 53.60 18.47 73.80 30.07 75.40 31.07 76.50 31.99 77.44 33.00 78.23 34.10 78.74 35.00 79.23 36.10 79.64 37.40 79.83 38.40 79.95 39.90 79.93 64.70 79.72 66.20 79.33 67.60 78.83 68.80 78.14 70.00 77.22 71.20 76.60 71.85 75.60 72.72 74.70 73.34 53.50 85.52 52.30 86.12 50.90 86.61 49.40 86.92ZM59.93 64.10 59.90 40.14 36.00 40.14 35.97 64.10Z"/></svg>';
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function num(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g," ")}
function ld(){try{return JSON.parse(localStorage.getItem("em_gwb")||"[]")}catch(e){return[]}}
function sv(a){try{localStorage.setItem("em_gwb",JSON.stringify(a.slice(-50)))}catch(e){}}
function prize(g){
 if(g.kind==="robux")return RB+"<span>"+num(g.amount)+"</span>";
 if(g.kind==="rubies")return"<span>"+num(g.amount)+" Rubies</span>";
 if(g.kind==="items"){var L=g.items||[];return"<span>"+L.slice(0,3).map(esc).join(", ")+(L.length>3?" +"+(L.length-3):"")+"</span>"}
 return"<span>"+esc(g.prize_text)+"</span>"}
function left(ms){var s=Math.max(0,Math.floor(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;
 function p(n){return n<10?"0"+n:n}return(d?d+"d ":"")+p(h)+":"+p(m)+":"+p(x)}
function css(){if(document.getElementById("gwb-css"))return;var s=document.createElement("style");s.id="gwb-css";
 s.textContent=".gwb{max-width:860px;margin:18px auto 0;display:grid;gap:12px}"+
 ".gwb.top{width:calc(100% - 28px)}.gwb-c{position:relative;display:flex;align-items:center;gap:18px;padding:20px 54px 20px 22px;border-radius:16px;border:1px solid var(--hl,#3a3a42);border-left:5px solid #ff4f8b;background:var(--hb,#1c1c20);color:var(--text,#f1f1f4);font-family:Montserrat,Inter,system-ui,sans-serif}"+
 ".gwb-t{flex:1;min-width:0}.gwb-k{font-weight:800;font-size:13px;color:#ff4f8b}"+
 ".gwb-p{display:flex;align-items:center;gap:10px;margin:4px 0;font-weight:800;font-size:clamp(20px,4.4vw,28px);line-height:1.2;overflow-wrap:anywhere}"+
 ".gwb-p svg{width:auto;height:1em;fill:currentColor;flex:none}.gwb-e{font-weight:600;font-size:14px;color:var(--mute,#a0a0ab);font-variant-numeric:tabular-nums}"+
 ".gwb-go{flex:none;padding:11px 22px;border-radius:12px;background:#ff4f8b;color:#fff;font-weight:800;font-size:15px;text-decoration:none}.gwb-go:hover{filter:brightness(1.1)}"+
 ".gwb-x{position:absolute;top:8px;right:8px;width:32px;height:32px;border:0;border-radius:8px;background:transparent;color:var(--mute,#a0a0ab);font-size:16px;cursor:pointer}.gwb-x:hover{color:var(--text,#f1f1f4);background:rgba(255,255,255,.08)}"+
 "@media(max-width:560px){.gwb-c{flex-direction:column;align-items:stretch;gap:12px;padding:18px 44px 18px 18px}.gwb-go{text-align:center}}";
 document.head.appendChild(s)}
/* the list is remembered for 2 minutes in this tab, so moving between pages doesn't ask the server again */
function getRows(cb){
 try{var c=JSON.parse(sessionStorage.getItem("em_gwb_c")||"null");if(c&&Date.now()-c.t<120000){cb(c.rows);return}}catch(e){}
 fetch(C.url+"/rest/v1/giveaways?select=id,kind,items,amount,prize_text,ends_at,paused_at,min_entries,entries_n&drawn_at=is.null&order=ends_at.desc&limit=30",{headers:{apikey:C.anonKey}})
 .then(function(r){return r.ok?r:fetch(C.url+"/rest/v1/giveaways?select=id,kind,items,amount,prize_text,ends_at&ends_at=gt."+encodeURIComponent(new Date().toISOString())+"&order=ends_at.asc&limit=3",{headers:{apikey:C.anonKey}})})
 .then(function(r){return r.ok?r.json():[]}).then(function(rows){rows=Array.isArray(rows)?rows:[];try{sessionStorage.setItem("em_gwb_c",JSON.stringify({t:Date.now(),rows:rows}))}catch(e){}cb(rows)}).catch(function(){})}
function init(){
 var page=(location.pathname.split("/").pop()||"index.html").toLowerCase();
 if(/^forum-giveaways(\.html)?$/.test(page))return;
 var home=document.querySelector(".hm"),nav=document.querySelector(".emnav");if(!home&&!nav)return;
 getRows(function(rows){
  var now=Date.now(),hid=ld();
  /* running, paused (timer frozen) or waiting for members (timer over, fewer joined than the minimum) */
  rows=rows.filter(function(g){if(hid.indexOf(g.id)>=0)return false;g.mode=g.paused_at?"p":new Date(g.ends_at).getTime()>now?"r":((+g.min_entries||0)>(+g.entries_n||0)?"w":"");return !!g.mode})
   .sort(function(a,b){return new Date(a.ends_at)-new Date(b.ends_at)}).slice(0,3);
  if(!rows.length)return;css();
  var box=document.createElement("section");box.className="gwb"+(home?"":" top");box.setAttribute("aria-label","Giveaway");
  box.innerHTML=rows.map(function(g){return'<div class="gwb-c" data-id="'+esc(g.id)+'"><div class="gwb-t"><div class="gwb-k">Giveaway</div><div class="gwb-p">'+prize(g)+'</div><div class="gwb-e" '+(g.mode==="r"?'data-end="'+esc(g.ends_at)+'"':"")+'>'+(g.mode==="p"?"Paused":g.mode==="w"?"Waiting for members "+(+g.entries_n||0)+"/"+g.min_entries:"")+'</div></div><a class="gwb-go" href="forum-giveaways.html">Join</a><button type="button" class="gwb-x" aria-label="Close">\u2715</button></div>'}).join("");
  if(home)home.insertBefore(box,home.firstChild);else nav.parentNode.insertBefore(box,nav.nextSibling);
  function tick(){var now=Date.now();box.querySelectorAll(".gwb-e[data-end]").forEach(function(e){var ms=new Date(e.dataset.end).getTime()-now;if(ms<=0){var c=e.closest(".gwb-c");if(c)c.remove()}else e.textContent=left(ms)});if(!box.children.length)clearInterval(t)}
  var t=setInterval(tick,1000);tick();
  box.addEventListener("click",function(e){var b=e.target.closest(".gwb-x");if(!b)return;var c=b.closest(".gwb-c"),a=ld();a.push(c.dataset.id);sv(a);c.remove()})
 })}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
