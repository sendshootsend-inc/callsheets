// Renders one call sheet day. Used by the crew page (/s/) and the admin preview.
window.CallSheet = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const enc = encodeURIComponent;
  const digits = n => String(n || "").replace(/[^\d+]/g, "");
  const intl = n => { let d = digits(n); if (d.startsWith("+")) return d.slice(1); if (d.startsWith("00")) return d.slice(2); if (d.startsWith("0")) return "44" + d.slice(1); return d; };
  const initials = n => String(n || "?").split(/\s+/).filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const safeUrl = u => /^https:\/\//i.test(u || "") ? u : "";

  /* ---- sun maths (works for any date) ---- */
  const rad = Math.PI / 180, dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, J0 = 0.0009, ob = rad * 23.4397;
  function sunTimes(date, lat, lng) {
    const lw = rad * -lng, phi = rad * lat;
    const d = date.valueOf() / dayMs - 0.5 + J1970 - J2000;
    const n = Math.round(d - J0 - lw / (2 * Math.PI));
    const ds = J0 + lw / (2 * Math.PI) + n;
    const Ma = rad * (357.5291 + 0.98560028 * ds);
    const L = Ma + rad * (1.9148 * Math.sin(Ma) + 0.02 * Math.sin(2 * Ma) + 0.0003 * Math.sin(3 * Ma)) + rad * 102.9372 + Math.PI;
    const dec = Math.asin(Math.sin(ob) * Math.sin(L));
    const transit = a => J2000 + a + 0.0053 * Math.sin(Ma) - 0.0069 * Math.sin(2 * L);
    const Jnoon = transit(ds);
    const set = h => transit(J0 + (Math.acos((Math.sin(h * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))) + lw) / (2 * Math.PI) + n);
    const toDate = j => new Date((j + 0.5 - J1970) * dayMs);
    const s = set(-0.833), g = set(6);
    return {rise: toDate(Jnoon - (s - Jnoon)), set: toDate(s), gm: toDate(Jnoon - (g - Jnoon)), ge: toDate(g)};
  }
  const WMO = {0:"Clear",1:"Mostly clear",2:"Partly cloudy",3:"Overcast",45:"Fog",48:"Fog",51:"Light drizzle",53:"Drizzle",55:"Heavy drizzle",61:"Light rain",63:"Rain",65:"Heavy rain",66:"Freezing rain",67:"Freezing rain",71:"Light snow",73:"Snow",75:"Heavy snow",80:"Showers",81:"Showers",82:"Heavy showers",95:"Thunderstorms",96:"Thunderstorms",99:"Thunderstorms"};

  /* ---- icons (SF Symbols style, drawn inline) ---- */
  const P = {
    chev: '<path d="M1.5 1.5 6.5 7l-5 5.5"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    phone: '<path d="M6.6 3.5h2.6l1.4 4-2 1.4a11 11 0 0 0 6.5 6.5l1.4-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"/>',
    chat: '<path d="M4 18.5 5.2 15A7.6 7.6 0 1 1 8.6 18l-4.6.5Z"/>',
    sms: '<path d="M4 5.5h16v10H9l-5 4v-14Z"/>',
    copy: '<rect x="8" y="8" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2"/>',
    map: '<path d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5l-6-2Z"/><path d="M9 4.5v13M15 6.5v13"/>',
    car: '<path d="M5 16.5V12l2-5h10l2 5v4.5M3.5 12h17M7 16.5v2M17 16.5v2"/><circle cx="7.5" cy="14" r=".6"/><circle cx="16.5" cy="14" r=".6"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
    cross: '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5Z"/>',
    sos: '<path d="M12 4.5 21 19.5H3Z"/><path d="M12 10v4.2M12 16.8v.2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    camera: '<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4Z"/><circle cx="12" cy="13.3" r="3.3"/>',
    people: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.5" cy="9" r="2.4"/><path d="M16 14c2.4 0 4 1.5 4.5 4.3"/>',
    note: '<path d="M6 3.5h9l3.5 3.5v13.5H6Z"/><path d="M9 11h6.5M9 14.5h6.5M9 18h4"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 10h16M4 15h16M10 4v16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.4 2A3.5 3.5 0 0 1 17.5 18.5Z"/>',
    pcloud: '<path d="M8.5 6.5a3.5 3.5 0 0 1 5.8 1.4"/><path d="M5 9.5h0M9 2.5v1.2M3.5 6.5h1.2"/><path d="M8 20a4 4 0 0 1-.3-8 5.3 5.3 0 0 1 10.1 1.8A3.2 3.2 0 0 1 17.3 20Z"/>',
    rain: '<path d="M7 15a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.4 2A3.5 3.5 0 0 1 17.5 15Z"/><path d="m8.5 17.5-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/>',
    fog: '<path d="M7 12.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.4 2"/><path d="M4 15.5h16M6 19h12"/>',
    snow: '<path d="M7 14a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.4 2A3.5 3.5 0 0 1 17.5 14Z"/><path d="M8.5 18h0M12 20h0M15.5 18h0"/>',
    storm: '<path d="M7 14a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.4 2A3.5 3.5 0 0 1 17.5 14Z"/><path d="m12.5 14-2 3.5h3l-2 3.5"/>'
  };
  const I = (k, c = "i") => k === "chev" ? `<svg class="chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P.chev}</svg>` : `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
  const wxIcon = c => c === 0 || c === 1 ? ["sun", "var(--amber)"] : c === 2 ? ["pcloud", "var(--mut)"] : c === 3 ? ["cloud", "var(--mut)"] : c === 45 || c === 48 ? ["fog", "var(--mut)"] : c >= 95 ? ["storm", "var(--amber)"] : c >= 71 && c <= 77 ? ["snow", "var(--ink)"] : ["rain", "var(--blue)"];

  /* ---- action sheet (one per page) ---- */
  let veil, lastFocus;
  function ensureSheet() {
    veil = document.getElementById("veil");
    if (!veil || veil.dataset.wired) return;
    veil.dataset.wired = "1";
    veil.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="shh"><div class="grp"><header><h3 id="shh"></h3><p id="shp"></p></header><div class="acts" id="acts"></div></div><button type="button" class="cancel" data-close>Cancel</button></div>`;
    veil.addEventListener("click", e => {
      if (e.target === veil || e.target.closest("[data-close]")) return closeSheet();
      const c = e.target.closest("[data-copy]");
      if (c) { const l = c.querySelector("b"); navigator.clipboard?.writeText(c.dataset.copy).then(() => { l.textContent = "Copied"; setTimeout(closeSheet, 700); }).catch(() => { l.textContent = c.dataset.copy; }); }
      else if (e.target.closest("a")) setTimeout(closeSheet, 350);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && veil.classList.contains("on")) closeSheet(); });
    /* swipe down to dismiss */
    const sh = veil.querySelector(".sheet"); let y0 = null, dy = 0;
    sh.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; dy = 0; }, {passive: true});
    sh.addEventListener("touchmove", e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 4) { veil.classList.add("dragging"); sh.style.setProperty("--drag", dy + "px"); } }, {passive: true});
    sh.addEventListener("touchend", () => { veil.classList.remove("dragging"); sh.style.removeProperty("--drag"); if (dy > 90) closeSheet(); y0 = null; });
  }
  function openSheet(title, sub, acts) {
    ensureSheet(); lastFocus = document.activeElement;
    document.getElementById("shh").textContent = title;
    document.getElementById("shp").textContent = sub || "";
    const box = document.getElementById("acts");
    box.innerHTML = acts.map(a => a.copy
      ? `<button type="button" data-copy="${esc(a.copy)}">${I(a.icon || "copy")}<b style="font-weight:400">${esc(a.label)}</b></button>`
      : `<a href="${esc(a.href)}" ${/^(tel|sms):/.test(a.href) ? "" : 'target="_blank" rel="noopener"'}>${I(a.icon || "map")}<b style="font-weight:400">${esc(a.label)}</b></a>`).join("");
    document.documentElement.classList.add("lock");
    veil.classList.add("on"); veil.setAttribute("aria-hidden", "false");
    box.querySelector("a,button").focus({preventScroll: true});
  }
  function openImg(src, cap) {
    const v = document.createElement("div"); v.className = "lb"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", cap || "Reference image");
    v.innerHTML = `<img src="${esc(src)}" alt="${esc(cap)}" referrerpolicy="no-referrer"><p>${esc(cap)}</p><button type="button" aria-label="Close">Done</button>`;
    document.body.appendChild(v); document.documentElement.classList.add("lock"); requestAnimationFrame(() => v.classList.add("on"));
    const close = () => { v.classList.remove("on"); document.documentElement.classList.remove("lock"); setTimeout(() => v.remove(), 300); };
    v.onclick = close; document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
  }
  function closeSheet() { veil.classList.remove("on"); veil.setAttribute("aria-hidden", "true"); document.documentElement.classList.remove("lock"); lastFocus?.focus({preventScroll: true}); }
  const hasLL = o => o && o.lat !== "" && o.lat != null && isFinite(+o.lat) && isFinite(+o.lon);
  const mapActs = (addr, name, link, o) => {
    const ll = hasLL(o) ? `${+o.lat},${+o.lon}` : "";
    return [
    {label: "Google Maps", icon: "map", href: "https://www.google.com/maps/dir/?api=1&destination=" + enc(ll || addr)},
    {label: "Apple Maps", icon: "pin", href: "https://maps.apple.com/?daddr=" + enc(ll || addr) + (ll ? "&q=" + enc(name || addr) : "")},
    {label: "Waze", icon: "car", href: ll ? "https://waze.com/ul?ll=" + enc(ll) + "&navigate=yes" : "https://waze.com/ul?q=" + enc(addr) + "&navigate=yes"},
    safeUrl(link) ? {label: "Location website", icon: "globe", href: safeUrl(link)}
                  : {label: "Look it up", icon: "search", href: "https://www.google.com/search?q=" + enc(name + " " + addr)},
    {label: "Copy address", hint: "", copy: ll && /^Pin /.test(addr) ? ll : addr}
  ];};
  const personActs = phone => [
    {label: "Call", icon: "phone", href: "tel:" + digits(phone)},
    {label: "WhatsApp", icon: "chat", href: "https://wa.me/" + intl(phone)},
    {label: "Message", icon: "sms", href: "sms:" + digits(phone)},
    {label: "Copy number", hint: "", copy: phone}
  ];

  const wxLoads = new Map();
  const groupShots = items => { const m = new Map(); items.forEach(i => { const k = i.chapter || ""; if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); return [...m]; };
  function render(S, root) {
    S = Object.assign({schedule: [], locations: [], crew: [], meeting: {}, weather: {}, producer: {}}, S);
    const tz = S.tz || "Europe/London";
    const [Y, M, D] = String(S.date || "").split("-").map(Number);
    const noon = new Date(Date.UTC(Y, (M || 1) - 1, D || 1, 12));
    const hasDate = !!(Y && M && D);
    const hm = d => isNaN(d) ? "–" : d.toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit", timeZone: tz});
    const W = S.weather;
    const hasGeo = isFinite(+W.lat) && isFinite(+W.lon) && W.lat !== "" && W.lon !== "";
    const cls = {"Confirmed": "ok", "Weather backup": "wb", "Cancelled": "no"};
    const ver = document.getElementById("ver"); if (ver) ver.textContent = S.version || "";
    document.title = (S.title || "Call sheet") + (S.day ? " · " + S.day : "") + " call sheet";

    const st = hasDate && hasGeo ? sunTimes(noon, +W.lat, +W.lon) : null;
    const chips = [];
    if (st) chips.push(["Sunrise", hm(st.rise)], ["Sunset", hm(st.set)], ["Golden hour am", "until " + hm(st.gm), 1], ["Golden hour pm", "from " + hm(st.ge), 1]);
    if (S.lunch) chips.push(["Lunch", S.lunch]);
    if (S.breakfast) chips.push(["Breakfast", S.breakfast]);
    if (S.wrap) chips.push(["Est. wrap", S.wrap]);

    /* where are we in the day (in the shoot's time zone) */
    const wall = new Intl.DateTimeFormat("en-CA", {timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
    const nowParts = () => { const o = {}; wall.formatToParts(new Date()).forEach(x => o[x.type] = x.value); return {date: `${o.year}-${o.month}-${o.day}`, min: +o.hour * 60 + +o.minute}; };
    const toMin = t => { const m = String(t || "").match(/(\d{1,2})[:.h](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
    const daysAway = (n = nowParts()) => { const [y, m, d] = n.date.split("-").map(Number); return Math.round((Date.UTC(Y, M - 1, D) - Date.UTC(y, m - 1, d)) / dayMs); };
    const rel = () => {
      if (!hasDate) return "";
      const n = nowParts(), days = daysAway(n);
      if (days > 1) return `In ${days} days`;
      if (days === 1) return "Tomorrow";
      if (days < 0) return "Wrapped";
      const c = toMin(S.call); if (c == null) return "Today";
      const d = c - n.min; if (d <= 0) return "Today";
      return `Today · in ${d >= 60 ? Math.floor(d / 60) + " h " : ""}${d % 60} min`;
    };
    const tel = (S.emergency || "999").match(/\d{3}/)?.[0] || "999";
    /* phone opens the phone-friendly On set tab, desktop opens the full Shotlist */
    const isPhone = window.matchMedia?.("(pointer:coarse)").matches && Math.min(screen.width, screen.height) < 820;
    const okUrl = u => /^https:\/\/docs\.google\.com\/spreadsheets\//.test(u || "") ? u : "";
    const legacy = i => i.row && okUrl(S.shots?.rowUrl) ? S.shots.rowUrl.replace("{row}", +i.row) : "";
    const rowLink = i => isPhone ? (okUrl(i.link) || okUrl(S.shots?.openUrl) || legacy(i)) : (okUrl(i.full) || legacy(i) || okUrl(i.link) || okUrl(S.shots?.fullUrl || S.shots?.url));
    const fullLink = () => isPhone ? okUrl(S.shots?.openUrl) || okUrl(S.shots?.url) : okUrl(S.shots?.fullUrl) || okUrl(S.shots?.url) || okUrl(S.shots?.openUrl);
    const shotCount = () => { const it = S.shots?.items || [], d = it.filter(i => i.done).length; return it.length ? (d ? `${d} of ${it.length} done` : `${it.length} shots`) : ""; };
    const tile = (k, solid) => `<span class="tile${solid ? " solid" : ""}">${I(k)}</span>`;
    const H = (title, icon, small = "") => `<h2><span class="hd"><span class="gl">${I(icon)}</span>${title}</span>${small ? `<small>${small}</small>` : ""}</h2>`;

    root.innerHTML = `
      <h1 id="ttl">${esc(S.title)}</h1>
      <p class="date">${esc([S.day, hasDate ? noon.toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"}) : ""].filter(Boolean).join(" · "))}</p>
      <section class="hero" aria-label="Call time">
        <div><div class="lab"><span>General call</span><em data-rel>${esc(rel())}</em></div><div class="call">${esc(S.call || "TBC")}</div></div>
        ${S.meeting.address ? `<div class="meet"><div><div class="lab">${esc(S.meeting.name || "Meeting point")}</div><b>${esc(S.meeting.address)}</b></div><button class="btn" data-act="meet" type="button">${I("pin")}Get directions</button></div>` : ""}
      </section>
      ${(W.place || chips.length) ? `<div class="blk" style="--a:var(--blue)">${H("Weather", "pcloud", esc(W.place || ""))}
      <section class="wx">
        ${W.place ? `<div class="wxtop"><div class="wxt" data-wx="t"><span class="sk"></span></div><div class="wxd"><b data-wx="s">${hasGeo ? "Loading forecast" : esc(W.fallback || "Forecast to follow")}</b><small data-wx="x"></small></div></div><div class="hours" data-wx="h"></div>` : ""}
        ${chips.length ? `<div class="sun">${chips.map(([k, v, g]) => `<div class="chip${g ? " gold" : ""}"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join("")}</div>` : ""}
        ${W.place ? `<div class="links">${[["Met Office", "https://www.google.com/search?q=" + enc("Met Office forecast " + W.place)], ["AccuWeather", "https://www.accuweather.com/en/search-locations?query=" + enc(W.place)], ["Tides", "https://www.google.com/search?q=" + enc("tide times " + W.place)]].map(([t, h]) => `<a href="${h}" target="_blank" rel="noopener">${t}</a>`).join("")}</div>` : ""}
      </section></div>` : ""}
      ${S.schedule.length ? `<div class="blk" style="--a:var(--sage)">${H("Today", "clock", S.schedule.length + " items")}<section class="card sched">${S.schedule.map((r, i) => `<div class="row" data-si="${i}"><div class="t">${esc(r.t)}</div><div class="main"><b>${esc(r.what)}</b>${r.where ? `<small>${esc(r.where)}</small>` : ""}</div></div>`).join("")}</section></div>` : ""}
      ${S.locations.length ? `<div class="blk" style="--a:var(--mauve)">${H("Locations", "pin", "Tap for maps")}<section class="card loc">${S.locations.map((l, i) => `<button type="button" class="row" data-loc="${i}">${tile("pin")}<div class="main"><b>${esc(l.name)}</b><small>${esc(l.address || "Address to follow")}</small></div>${l.status ? `<span class="pill ${cls[l.status] || "tbc"}">${esc(l.status)}</span>` : ""}${I("chev")}</button>`).join("")}</section></div>` : ""}
      ${(S.shots?.items?.length || safeUrl(S.shots?.url)) ? `<div class="blk" style="--a:var(--amber)">${H("Shots today", "camera", shotCount())}
        ${groupShots(S.shots.items || []).map(([ch, list]) => `<section class="card shots">${ch ? `<div class="chap">${esc(ch)}</div>` : ""}${list.map(i => `${rowLink(i) ? `<a class="row go" data-sheet href="${esc(rowLink(i))}" target="_blank" rel="noopener" aria-label="Shot ${esc(i.n)}, open in the shotlist">` : `<div class="row">`}${safeUrl(i.img) ? `<${rowLink(i) ? "span" : "button type=\"button\""} class="thumb" data-img="${esc(safeUrl(i.img))}" data-cap="${esc((i.n ? i.n + " · " : "") + (i.product || i.action || ""))}" aria-label="View reference image"><img src="${esc(safeUrl(i.img))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">${i.done ? `<span class="tk">${I("check")}</span>` : ""}</${rowLink(i) ? "span" : "button"}>` : ""}<span class="num${i.done ? " done" : ""}">${i.done ? I("check") : esc(i.n)}</span><div class="main"><b>${esc(i.product || i.action || "Shot " + i.n)}</b>${i.product && i.action ? `<small>${esc(i.action)}</small>` : ""}${(i.framing || i.type) ? `<small class="tags">${esc([i.framing, i.type].filter(Boolean).join(" · "))}</small>` : ""}</div>${rowLink(i) ? I("chev") + "</a>" : "</div>"}`).join("")}</section>`).join("")}
        ${fullLink() ? `<a class="btn full" data-sheet href="${esc(fullLink())}" target="_blank" rel="noopener">${I("grid")}Open full shotlist</a>` : ""}</div>` : ""}
      ${S.crew.length ? `<div class="blk" style="--a:var(--slate-a)">${H("Crew &amp; talent", "people", "Tap to call")}<section class="card crew">${S.crew.map((p, i) => `<button type="button" class="row" data-p="${i}" ${p.phone ? "" : "disabled"}><span class="av" aria-hidden="true">${esc(initials(p.name))}</span><div class="main"><b>${esc(p.name)}</b><small>${esc(p.role || "")}</small></div><div class="ct">${esc(p.call || S.call || "")}</div></button>`).join("")}</section></div>` : ""}
      ${S.notes ? `<div class="blk" style="--a:var(--mut)">${H("Notes", "note")}<section class="note">${esc(S.notes)}</section></div>` : ""}
      <div class="blk" style="--a:var(--coral)">${H("Safety", "cross")}<section class="card safe">
        ${S.hospital ? `<button type="button" class="row" data-act="hosp">${tile("cross")}<div class="main"><b>Nearest A&amp;E</b><small>${esc(S.hospital)}</small></div>${I("chev")}</button>` : ""}
        <a class="row" href="tel:${tel}">${tile("sos", 1)}<div class="main"><b>Emergency</b><small>${esc(S.emergency || "999 in the UK, 112 in the EU")}</small></div>${I("phone")}</a>
      </section></div>
      <footer>${S.producer.name ? `<p>Please confirm you've got this with <b>${esc(S.producer.name)}</b>${S.producer.phone ? ` on <a href="tel:${esc(digits(S.producer.phone))}"><b>${esc(S.producer.phone)}</b></a>` : ""}</p>` : ""}<p>No posting from set until the campaign is live.</p>${S.updated ? `<p>Updated ${esc(new Date(S.updated).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz}))}</p>` : ""}</footer>`;

    /* compact nav title + live "now" marker */
    const nav = document.getElementById("navt"); if (nav) nav.textContent = S.title || "";
    const h1 = root.querySelector("#ttl");
    render.ob?.disconnect();
    if (h1 && "IntersectionObserver" in window) { const ob = render.ob = new IntersectionObserver(([en]) => document.documentElement.classList.toggle("scrolled", !en.isIntersecting && en.boundingClientRect.top < 0), {rootMargin: "-44px 0px 0px 0px"}); ob.observe(h1); }
    const tick = () => {
      const r = root.querySelector("[data-rel]"); if (r) r.textContent = rel();
      const n = nowParts(); if (n.date !== S.date) return;
      const rows = [...root.querySelectorAll(".sched .row")], mins = S.schedule.map(x => toMin(x.t));
      let cur = -1; mins.forEach((m, i) => { if (m != null && m <= n.min) cur = i; });
      rows.forEach((el, i) => { el.classList.toggle("now", i === cur); el.classList.toggle("past", i < cur); el.querySelector(".now-tag")?.remove(); if (i === cur) el.insertAdjacentHTML("beforeend", '<span class="now-tag">Now</span>'); });
    };
    tick(); clearInterval(render.iv); render.iv = setInterval(tick, 30000); render.tick = tick;
    if (!render.vis) { render.vis = 1; document.addEventListener("visibilitychange", () => { if (!document.hidden) render.tick?.(); }); }

    root.onclick = e => {
      const im = e.target.closest("[data-img]"); if (im && !im.closest("a")) return openImg(im.dataset.img, im.dataset.cap);
      const a = e.target.closest("[data-act],[data-loc],[data-p]"); if (!a || a.disabled) return;
      navigator.vibrate?.(8);
      if (a.dataset.act === "meet") openSheet(S.meeting.name || "Meeting point", S.meeting.address, mapActs(S.meeting.address, S.meeting.name || "", "", S.meeting));
      else if (a.dataset.act === "hosp") openSheet("Nearest A&E", S.hospital, mapActs(S.hospital, "A&E", ""));
      else if (a.dataset.loc != null) {
        const l = S.locations[+a.dataset.loc];
        openSheet(l.name, l.address || "Exact spot confirmed on the day", (l.address || hasLL(l)) ? mapActs(l.address, l.name, l.link, l) : [{label: "Look it up", icon: "search", href: "https://www.google.com/search?q=" + enc(l.name)}]);
      } else if (a.dataset.p != null) {
        const p = S.crew[+a.dataset.p];
        openSheet(p.name, (p.role ? p.role + " · " : "") + p.phone, personActs(p.phone));
      }
    };

    /* live forecast: show the saved copy straight away, then refresh it */
    const gen = render.gen = (render.gen || 0) + 1;
    if (!W.place || !hasGeo) return;
    const q = s => root.querySelector(`[data-wx="${s}"]`);
    const fallback = (head, msg) => { if (gen !== render.gen) return; q("t").textContent = "–"; q("s").textContent = head; q("x").textContent = msg; q("h").innerHTML = ""; };
    if (!hasDate) return fallback(W.fallback || "Forecast to follow", "");
    const away = daysAway();
    if (away < 0) return fallback("No live forecast", "This shoot day has passed");
    if (away > 15) return fallback(W.fallback || "Forecast not out yet", "Live forecast appears 16 days before the shoot");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${+W.lat}&longitude=${+W.lon}&timezone=${enc(tz)}&start_date=${S.date}&end_date=${S.date}&wind_speed_unit=mph`
      + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&hourly=temperature_2m,precipitation_probability,weather_code";
    const wk = "wx:" + url, clock = t => new Date(t).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"});
    const show = (j, tag) => {
      if (gen !== render.gen) return;   // a newer render owns the page now
      const d = j.daily, t = q("t");
      t.textContent = Math.round(d.temperature_2m_max[0]) + "°";
      if (t.previousElementSibling) t.previousElementSibling.remove();
      const [ic, col] = wxIcon(d.weather_code[0]); t.insertAdjacentHTML("beforebegin", `<span style="color:${col};font-size:2.6rem;display:flex">${I(ic)}</span>`);
      q("s").textContent = WMO[d.weather_code[0]] || "Mixed";
      q("x").textContent = `Low ${Math.round(d.temperature_2m_min[0])}° · Rain ${d.precipitation_probability_max[0]}% · Wind ${Math.round(d.wind_speed_10m_max[0])} mph · ${tag}`;
      const h = j.hourly, setH = st ? parseInt(hm(st.set)) : NaN, from = Math.max(0, (parseInt(S.call) || 7) - 1), to = Math.min(23, isNaN(setH) ? 20 : setH);
      q("h").innerHTML = h.time.map((t, i) => [+t.slice(11, 13), i]).filter(([hh]) => hh >= from && hh <= to)
        .map(([hh, i]) => { const [ic, col] = wxIcon(h.weather_code[i]); return `<div class="hr">${String(hh).padStart(2, "0")}<span style="color:${col}">${I(ic)}</span><b>${Math.round(h.temperature_2m[i])}°</b><span>${h.precipitation_probability[i] >= 10 ? h.precipitation_probability[i] + "%" : ""}</span></div>`; }).join("");
    };
    let saved = null; try { saved = JSON.parse(localStorage.getItem(wk) || "null"); } catch {}
    if (saved?.j) show(saved.j, "saved " + clock(saved.at));
    if (saved && Date.now() - saved.at < 10 * 60e3) return;   // fresh enough, skip the network
    /* one request per forecast, even when the page re-renders while it is in flight */
    const req = wxLoads.get(url) || wxLoads.set(url, (async () => {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 10000);
      try {
        const r = await fetch(url, {signal: ctl.signal}); if (!r.ok) throw new Error(r.status);
        const j = await r.json(); try { localStorage.setItem(wk, JSON.stringify({j, at: Date.now()})); } catch {}
        return j;
      } finally { clearTimeout(timer); wxLoads.delete(url); }
    })()).get(url);
    req.then(j => show(j, "live"), () => { if (!saved?.j) fallback(W.fallback || "Forecast unavailable", "Couldn't load the live forecast. Check your signal."); });
  }
  return {render, esc, intl, digits};
})();

/* Google Sheets links: Android goes straight into the Sheets app; on iPhone a plain link tap
   lets iOS hand docs.google.com to the Sheets app itself (universal link), else Safari opens it. */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[data-sheet]");
  if (!a || !/^https:\/\/docs\.google\.com\/spreadsheets\//.test(a.href) || !/Android/i.test(navigator.userAgent)) return;
  e.preventDefault();
  location.href = `intent://${a.href.replace(/^https:\/\//, "")}#Intent;scheme=https;package=com.google.android.apps.docs.editors.sheets;S.browser_fallback_url=${encodeURIComponent(a.href)};end`;
}, true);
