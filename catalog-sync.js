/* catalog-sync.js: ONE place that keeps the shared catalog data the same on every page and every device.
   Pages: home, catalog (all 5), value voting, giveaways, discussions, trade.
   Shared data (saved by admins / value handlers in Supabase "site_state"):
     custom (added items), overrides (price and flag edits), images, showcases, facts.
   What it does:
   1) Receives every change from the server and stores it the same way for all pages (so phone and PC match).
   2) Saving never overwrites other people's work: the newest list is read first, changes are merged in, then the result is checked.
   3) Items that could not be saved yet are remembered on the device and retried until the server has them.
   4) Pages that cannot update live show a small "Tap to refresh" bar (or refresh by themselves right after opening). */
(function () {
  "use strict";
  if (window.EMCat) return;
  var K = { custom: "em_custom", overrides: "ovr", images: "em_images", showcases: "em_showcases", facts: "em_facts" };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function ldJ(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
  var PEND = ldJ("em_cpend", []), DELN = ldJ("em_cdel", []);
  if (!Array.isArray(PEND)) PEND = [];
  if (!Array.isArray(DELN)) DELN = [];
  function savePend() { var a = put("em_cpend", JSON.stringify(PEND)), b = put("em_cdel", JSON.stringify(DELN)); return a && b; }
  function say(m) { try { if (EMCat.notice) EMCat.notice(m); } catch (e) {} }

  /* a server list + the items still waiting to be saved - the items deleted here */
  function mergeList(list) {
    var dl = {}; DELN.forEach(function (n) { dl[n] = 1; });
    var out = (Array.isArray(list) ? list : []).filter(function (c) { return c && c.n && !dl[c.n]; }), have = {};
    out.forEach(function (c) { have[c.n] = 1; });
    PEND.forEach(function (c) { if (c && c.n && !have[c.n] && !dl[c.n]) { out.push(c); have[c.n] = 1; } });
    return out;
  }
  var canPub = function () { return !!(window.EMData && EMData.enabled() && window.EMAuth && EMAuth.canEdit()); };

  async function readRemote(key) {
    var r = await EMAuth.rest("site_state?select=value&key=eq." + key, "GET");
    if (!Array.isArray(r)) throw new Error("Could not read the shared data.");
    if (!r.length) return null;
    var v = r[0].value;
    if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { throw new Error("The shared data is unreadable."); } }
    return v;
  }
  /* 3-way merge of edits: where this device changed an item since the last save, keep this device's version; everywhere else take the server's */
  function merge3(base, loc, rem) {
    var out = {}, b = base || {}, l = loc || {}, r = rem || {};
    var keys = {}; [b, l, r].forEach(function (o) { Object.keys(o).forEach(function (k) { keys[k] = 1; }); });
    Object.keys(keys).forEach(function (k) {
      var pick = JSON.stringify(l[k]) !== JSON.stringify(b[k]) ? l : r;
      if (pick[k] !== undefined) out[k] = pick[k];
    });
    return out;
  }

  var q = Promise.resolve();
  function flush(force, over) { var run = function () { return doPub(force, over); }; q = q.then(run, run); return q; }
  async function doPub(force, over) {
    if (!canPub()) return false;
    if (!PEND.length && !DELN.length && !force) return true;
    var pend = PEND.slice(), del = {}; DELN.forEach(function (n) { del[n] = 1; });
    var rem = await readRemote("custom");
    var arr = (Array.isArray(rem) ? rem : []).filter(function (c) { return c && c.n && !del[c.n]; });
    if (over) arr = arr.map(function (c) { return over.filter(function (x) { return x && x.n === c.n; })[0] || c; });
    var have = {}; arr.forEach(function (c) { have[c.n] = 1; });
    for (var i = 0; i < pend.length; i++) {
      var c = pend[i];
      if (c.img && c.img.indexOf("data:image/") === 0 && EMCat.upload) { try { c.img = await EMCat.upload(c.img); } catch (e) {} }
      if (!have[c.n] && !del[c.n]) { arr.push(c); have[c.n] = 1; }
    }
    await EMData.put("custom", JSON.stringify(arr));
    var chk = await readRemote("custom"), got = {};
    (Array.isArray(chk) ? chk : []).forEach(function (c) { if (c) got[c.n] = 1; });
    var lost = pend.filter(function (c) { return !del[c.n] && !got[c.n]; }).map(function (c) { return c.n; });
    if (lost.length) throw new Error("The server did not keep: " + lost.join(", "));
    PEND = PEND.filter(function (p) { return !pend.some(function (x) { return x.n === p.n; }); });
    DELN = DELN.filter(function (n) { return !del[n] || got[n]; });
    savePend();
    put(K.custom, JSON.stringify(mergeList(arr)));
    return true;
  }
  var rt = null, tries = 0;
  function retry() {
    if (!canPub() || !(PEND.length || DELN.length)) { tries = 0; return; }
    flush().then(function () { tries = 0; say("\u2713 Saved for everyone"); }).catch(function () {
      clearTimeout(rt); if (++tries < 12) rt = setTimeout(retry, 8000);
    });
  }

  /* ---- receive changes ---- */
  var listeners = [], loaded = {}, mem = {};
  Object.keys(K).forEach(function (k) { loaded[k] = get(K[k]); });
  var touched = false;
  ["pointerdown", "keydown", "touchstart"].forEach(function (e) { addEventListener(e, function () { touched = true; }, { passive: true, capture: true }); });
  function busy() { var a = document.activeElement; return !!(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)); }
  var barShown = false;
  function bar() {
    if (barShown || !document.body) return; barShown = true;
    var b = document.createElement("button"); b.type = "button";
    b.textContent = "The catalog was updated. Tap to refresh";
    b.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 16px);z-index:99999;padding:11px 18px;border-radius:99px;border:1px solid #3a3a42;background:#232327;color:#fff;font:700 14px Montserrat,Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.45)";
    b.onclick = function () { location.reload(); };
    document.body.appendChild(b);
  }
  function refreshSoon(stored) {
    if (EMCat.live) return;
    var last = 0; try { last = +sessionStorage.getItem("em_cat_rt") || 0; } catch (e) {}
    var early = (window.performance && performance.now() < 9000) && !touched && !busy();
    if (stored && early && Date.now() - last > 20000) { try { sessionStorage.setItem("em_cat_rt", Date.now()); } catch (e) {} location.reload(); return; }
    bar();
  }
  function onRemote(k, v) {
    if (!K[k]) return;
    var stored = true;
    try { mem[k] = JSON.parse(v); } catch (e) { return; }
    if (k === "custom") {
      var arr; try { arr = JSON.parse(v); } catch (e) { return; }
      if (!Array.isArray(arr)) return;
      if (get("em_custom_pend") === "1") { /* old unsaved-items flag from the previous version: keep those items */
        var want = {}; arr.forEach(function (c) { want[c.n] = 1; });
        ldJ(K.custom, []).forEach(function (c) { if (c && c.n && !want[c.n] && !PEND.some(function (p) { return p.n === c.n; })) PEND.push(c); });
        savePend(); try { localStorage.removeItem("em_custom_pend"); } catch (e) {}
      }
      stored = put(K.custom, JSON.stringify(mergeList(arr)));
      if (PEND.length || DELN.length) setTimeout(retry, 300);
    } else if (k === "overrides") {
      if (EMCat.dirty && EMCat.dirty()) return false; /* this page has edits that are not saved yet: do not overwrite them */
      stored = put("ovr", v) && put("ovr_saved", v);
    } else stored = put(K[k], v);
    var changed = get(K[k]) !== loaded[k];
    listeners.forEach(function (fn) { try { fn(k, stored, mem[k]); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent("em-catalog", { detail: { key: k } })); } catch (e) {}
    if (changed && k !== "facts") refreshSoon(stored);
    return stored ? undefined : false; /* no room on this device: do not mark as received, so it is downloaded again next time */
  }

  window.EMCat = {
    live: false, dirty: null, notice: null, upload: null,
    custom: function () { return mergeList(mem.custom || ldJ(K.custom, [])); },
    get: function (k) { return mem[k] !== undefined ? mem[k] : ldJ(K[k], null); },
    queueAdd: function (c) { PEND = PEND.filter(function (x) { return x.n !== c.n; }); PEND.push(c); DELN = DELN.filter(function (n) { return n !== c.n; }); savePend(); },
    queueDel: function (n) { PEND = PEND.filter(function (x) { return x.n !== n; }); if (DELN.indexOf(n) < 0) DELN.push(n); savePend(); },
    pending: function () { return PEND.length + DELN.length; },
    flush: flush, readRemote: readRemote, merge3: merge3, canPub: canPub,
    on: function (fn) { listeners.push(fn); }
  };
  if (window.EMData && EMData.enabled()) {
    EMData.onChange(onRemote);
    setTimeout(retry, 2500);
    addEventListener("online", retry);
    addEventListener("pageshow", function () { setTimeout(retry, 1200); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) retry(); });
  }
})();
