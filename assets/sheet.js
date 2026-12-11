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

  /* ---- action sheet (one per page) ---- */
  let veil, lastFocus;
  function ensureSheet() {
    veil = document.getElementById("veil");
    if (!veil || veil.dataset.wired) return;
    veil.dataset.wired = "1";
    veil.addEventListener("click", e => {
      if (e.target === veil || e.target.closest("[data-close]")) return closeSheet();
      const c = e.target.closest("[data-copy]");
      if (c) navigator.clipboard?.writeText(c.dataset.copy).then(() => { c.querySelector("span").textContent = "Copied"; }).catch(() => { c.querySelector("span").textContent = c.dataset.copy; });
      else if (e.target.closest("a")) setTimeout(closeSheet, 300);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && veil.classList.contains("on")) closeSheet(); });
  }
  function openSheet(title, sub, acts) {
    ensureSheet(); lastFocus = document.activeElement;
    document.getElementById("shh").textContent = title;
    document.getElementById("shp").textContent = sub || "";
    const box = document.getElementById("acts");
    box.innerHTML = acts.map(a => a.copy
      ? `<button type="button" data-copy="${esc(a.copy)}">${esc(a.label)}<span>${esc(a.hint || "")}</span></button>`
      : `<a href="${esc(a.href)}" target="_blank" rel="noopener">${esc(a.label)}<span>${esc(a.hint || "")}</span></a>`).join("")
      + `<button type="button" class="x" data-close>Close</button>`;
    veil.classList.add("on"); veil.setAttribute("aria-hidden", "false");
    box.querySelector("a,button").focus();
  }
  function closeSheet() { veil.classList.remove("on"); veil.setAttribute("aria-hidden", "true"); lastFocus?.focus(); }
  const hasLL = o => o && o.lat !== "" && o.lat != null && isFinite(+o.lat) && isFinite(+o.lon);
  const mapActs = (addr, name, link, o) => {
    const ll = hasLL(o) ? `${+o.lat},${+o.lon}` : "";
    return [
    {label: "Google Maps", hint: "Directions", href: "https://www.google.com/maps/dir/?api=1&destination=" + enc(ll || addr)},
    {label: "Apple Maps", hint: "Directions", href: "https://maps.apple.com/?daddr=" + enc(ll || addr) + (ll ? "&q=" + enc(name || addr) : "")},
    {label: "Waze", hint: "Drive", href: ll ? "https://waze.com/ul?ll=" + enc(ll) + "&navigate=yes" : "https://waze.com/ul?q=" + enc(addr) + "&navigate=yes"},
    safeUrl(link) ? {label: "Location website", hint: "Open", href: safeUrl(link)}
                  : {label: "Look it up", hint: "Google search", href: "https://www.google.com/search?q=" + enc(name + " " + addr)},
    {label: "Copy address", hint: "", copy: ll && /^Pin /.test(addr) ? ll : addr}
  ];};
  const personActs = phone => [
    {label: "Call", hint: phone, href: "tel:" + digits(phone)},
    {label: "WhatsApp", hint: "Message", href: "https://wa.me/" + intl(phone)},
    {label: "Text", hint: "SMS", href: "sms:" + digits(phone)},
    {label: "Copy number", hint: "", copy: phone}
  ];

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

    root.innerHTML = `
      <h1>${esc(S.title)}</h1>
      <p class="date">${esc([S.day, hasDate ? noon.toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"}) : ""].filter(Boolean).join(" · "))}</p>
      <section class="hero">
        <div><div class="lab">General call</div><div class="call">${esc(S.call || "TBC")}</div></div>
        ${S.meeting.address ? `<div class="meet"><div class="lab">${esc(S.meeting.name || "Meeting point")}</div><b>${esc(S.meeting.address)}</b><button class="btn" data-act="meet" type="button">Get directions</button></div>` : ""}
      </section>
      ${(W.place || chips.length) ? `<h2>Weather <small>${esc(W.place || "")}</small></h2>
      <section class="wx">
        ${W.place ? `<div class="wxtop"><div class="wxt" data-wx="t">–</div><div class="wxd"><b data-wx="s">${hasGeo ? "Loading forecast" : esc(W.fallback || "Forecast to follow")}</b><small data-wx="x"></small></div></div><div class="hours" data-wx="h"></div>` : ""}
        ${chips.length ? `<div class="sun">${chips.map(([k, v, g]) => `<div class="chip${g ? " gold" : ""}"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join("")}</div>` : ""}
        ${W.place ? `<div class="links">${[["Met Office", "https://www.google.com/search?q=" + enc("Met Office forecast " + W.place)], ["AccuWeather", "https://www.accuweather.com/en/search-locations?query=" + enc(W.place)], ["Tides", "https://www.google.com/search?q=" + enc("tide times " + W.place)]].map(([t, h]) => `<a href="${h}" target="_blank" rel="noopener">${t} ›</a>`).join("")}</div>` : ""}
      </section>` : ""}
      ${S.schedule.length ? `<h2>Today</h2><div class="card">${S.schedule.map(r => `<div class="row"><div class="t">${esc(r.t)}</div><div class="main"><b>${esc(r.what)}</b>${r.where ? `<small>${esc(r.where)}</small>` : ""}</div></div>`).join("")}</div>` : ""}
      ${S.locations.length ? `<h2>Locations <small>Tap for maps</small></h2><div class="card">${S.locations.map((l, i) => `<button type="button" class="row" data-loc="${i}"><div class="main"><b>${esc(l.name)}</b><small>${esc(l.address || "Address to follow")}</small></div>${l.status ? `<span class="pill ${cls[l.status] || "tbc"}">${esc(l.status)}</span>` : ""}<span class="chev" aria-hidden="true">›</span></button>`).join("")}</div>` : ""}
      ${(S.shots?.items?.length || safeUrl(S.shots?.url)) ? `<h2>Shots today <small>${S.shots.items?.length ? S.shots.items.length + " shots" : ""}</small></h2>
        ${groupShots(S.shots.items || []).map(([ch, list]) => `<div class="card shots">${ch ? `<div class="chap">${esc(ch)}</div>` : ""}${list.map(i => `<div class="row"><span class="num${i.done ? " done" : ""}">${i.done ? "✓" : esc(i.n)}</span><div class="main"><b>${esc(i.product || i.action || "Shot " + i.n)}</b>${i.product && i.action ? `<small>${esc(i.action)}</small>` : ""}${(i.framing || i.type) ? `<small class="tags">${esc([i.framing, i.type].filter(Boolean).join(" · "))}</small>` : ""}</div></div>`).join("")}</div>`).join("")}
        ${safeUrl(S.shots.openUrl || S.shots.url) ? `<a class="btn full" data-sheet href="${esc(safeUrl(S.shots.openUrl || S.shots.url))}" target="_blank" rel="noopener">Open full shotlist</a>` : ""}` : ""}
      ${S.crew.length ? `<h2>Crew &amp; talent <small>Tap to call</small></h2><div class="card">${S.crew.map((p, i) => `<button type="button" class="row" data-p="${i}" ${p.phone ? "" : "disabled"}><span class="av" aria-hidden="true">${esc(initials(p.name))}</span><div class="main"><b>${esc(p.name)}</b><small>${esc(p.role || "")}${p.phone ? " · " + esc(p.phone) : ""}</small></div><div class="ct">${esc(p.call || S.call || "")}</div></button>`).join("")}</div>` : ""}
      ${S.notes ? `<h2>Notes</h2><div class="note">${esc(S.notes)}</div>` : ""}
      <h2>Safety</h2><div class="card safe">
        ${S.hospital ? `<button type="button" class="row" data-act="hosp"><div class="main"><b>Nearest A&amp;E</b><small>${esc(S.hospital)}</small></div><span class="chev" aria-hidden="true">›</span></button>` : ""}
        <div class="row"><div class="main"><b>Emergency</b><small>${esc(S.emergency || "999 in the UK, 112 in the EU")}</small></div></div>
      </div>
      <footer>${S.producer.name ? `Please confirm you've got this with <b>${esc(S.producer.name)}</b>${S.producer.phone ? " on " + esc(S.producer.phone) : ""}<br><br>` : ""}No posting from set until the campaign is live.${S.updated ? `<br><br>Updated ${esc(new Date(S.updated).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz}))}` : ""}</footer>`;

    root.onclick = e => {
      const a = e.target.closest("[data-act],[data-loc],[data-p]"); if (!a || a.disabled) return;
      if (a.dataset.act === "meet") openSheet(S.meeting.name || "Meeting point", S.meeting.address, mapActs(S.meeting.address, S.meeting.name || "", "", S.meeting));
      else if (a.dataset.act === "hosp") openSheet("Nearest A&E", S.hospital, mapActs(S.hospital, "A&E", ""));
      else if (a.dataset.loc != null) {
        const l = S.locations[+a.dataset.loc];
        openSheet(l.name, l.address || "Exact spot confirmed on the day", (l.address || hasLL(l)) ? mapActs(l.address, l.name, l.link, l) : [{label: "Look it up", hint: "Google search", href: "https://www.google.com/search?q=" + enc(l.name)}]);
      } else if (a.dataset.p != null) {
        const p = S.crew[+a.dataset.p];
        openSheet(p.name, (p.role ? p.role + " · " : "") + p.phone, personActs(p.phone));
      }
    };

    /* live forecast */
    if (!W.place || !hasGeo) return;
    const q = s => root.querySelector(`[data-wx="${s}"]`);
    const fallback = msg => { q("t").textContent = "–"; q("s").textContent = W.fallback || "Forecast not out yet"; q("x").textContent = msg; q("h").innerHTML = ""; };
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const away = Math.round((new Date(Y, M - 1, D) - today) / dayMs);
    if (!hasDate || away < 0 || away > 15) return fallback(away < 0 ? "This shoot day has passed" : "Live forecast appears 16 days before the shoot");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${+W.lat}&longitude=${+W.lon}&timezone=${enc(tz)}&start_date=${S.date}&end_date=${S.date}&wind_speed_unit=mph`
      + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&hourly=temperature_2m,precipitation_probability";
    const timer = setTimeout(() => fallback("Couldn't load the live forecast"), 10000);
    fetch(url).then(r => r.json()).then(j => {
      clearTimeout(timer);
      const d = j.daily;
      q("t").textContent = Math.round(d.temperature_2m_max[0]) + "°";
      q("s").textContent = WMO[d.weather_code[0]] || "Mixed";
      q("x").textContent = `Low ${Math.round(d.temperature_2m_min[0])}° · Rain ${d.precipitation_probability_max[0]}% · Wind ${Math.round(d.wind_speed_10m_max[0])} mph · live`;
      const h = j.hourly, from = Math.max(0, (parseInt(S.call) || 7) - 1), to = Math.min(23, (st ? +hm(st.set).slice(0, 2) : 20));
      q("h").innerHTML = h.time.map((t, i) => [+t.slice(11, 13), i]).filter(([hh]) => hh >= from && hh <= to)
        .map(([hh, i]) => `<div class="hr">${String(hh).padStart(2, "0")}:00<b>${Math.round(h.temperature_2m[i])}°</b><span>${h.precipitation_probability[i]}%</span></div>`).join("");
    }).catch(() => { clearTimeout(timer); fallback("Couldn't load the live forecast"); });
  }
  return {render, esc, intl, digits};
})();

/* Open Google Sheets links in the Sheets app first, browser as fallback. */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[data-sheet]");
  if (!a) return;
  const url = a.href, ua = navigator.userAgent;
  if (!/^https:\/\/docs\.google\.com\/spreadsheets\//.test(url)) return;
  const rest = url.replace(/^https:\/\//, "");
  if (/Android/i.test(ua)) {
    e.preventDefault();
    location.href = `intent://${rest}#Intent;scheme=https;package=com.google.android.apps.docs.editors.sheets;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  } else if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    e.preventDefault();
    const t = setTimeout(() => { if (!document.hidden) location.href = url; }, 1400);
    document.addEventListener("visibilitychange", () => document.hidden && clearTimeout(t), {once: true});
    location.href = "googlesheets://" + rest;
  }
}, true);
