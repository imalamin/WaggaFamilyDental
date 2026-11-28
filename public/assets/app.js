import { PRACTICE, generateSlots, nowInTz, validateRequest } from "./shared/practice.js";
import { faqAnswer } from "./shared/faq.js";

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Small page bits ---------- */
$$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

const toggle = $(".nav-toggle");
const navList = $("#nav-list");
toggle?.addEventListener("click", () => {
  const open = navList.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
$$("#nav-list a").forEach((a) => a.addEventListener("click", () => { navList.classList.remove("open"); toggle?.setAttribute("aria-expanded", "false"); closeMega(); }));

/* ---------- Services mega menu ---------- */
const megaLi = $(".has-mega");
const megaBtn = $(".mega-toggle");
function closeMega() { megaLi?.classList.remove("open"); megaBtn?.setAttribute("aria-expanded", "false"); }
megaBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const open = megaLi.classList.toggle("open");
  megaBtn.setAttribute("aria-expanded", String(open));
});
if (window.matchMedia("(hover: hover) and (min-width: 981px)").matches && megaLi) {
  let t;
  megaLi.addEventListener("mouseenter", () => { clearTimeout(t); megaLi.classList.add("open"); megaBtn.setAttribute("aria-expanded", "true"); });
  megaLi.addEventListener("mouseleave", () => { t = setTimeout(closeMega, 180); });
}
document.addEventListener("click", (e) => { if (megaLi && !megaLi.contains(e.target)) closeMega(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMega(); });

/* ---------- Service tabs (ARIA tabs pattern) ---------- */
const tabs = $$('#services [role="tab"]');
function selectTab(id, focus = false) {
  tabs.forEach((t) => {
    const on = t.id === `tab-${id}`;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute("aria-controls")}`).hidden = !on;
    if (on && focus) t.focus();
  });
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t.id.slice(4)));
  t.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    selectTab(n.id.slice(4), true);
  });
});
$$("[data-tab]").forEach((a) => a.addEventListener("click", () => selectTab(a.dataset.tab)));

/* ---------- Header shadow on scroll ---------- */
const header = $(".site-header");
const onScroll = () => header?.classList.toggle("scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

/* ---------- Scroll reveal ---------- */
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduce || !("IntersectionObserver" in window)) $$(".reveal").forEach((el) => el.classList.add("in"));
else {
  const rio = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); rio.unobserve(en.target); }
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  $$(".reveal").forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 60}ms`; rio.observe(el); });
}

/* ---------- Locations map ---------- */
const MAPS = {
  wagga: { q: "193 Tarcutta Street, Wagga Wagga NSW 2650", phone: "02 6921 4222" },
  tumbarumba: { q: "2 The Parade, Tumbarumba NSW 2653", phone: "02 6948 2151" },
};
const locCards = $$(".loc-card");
function selectLoc(id) {
  const m = MAPS[id]; if (!m) return;
  locCards.forEach((c) => { const on = c.dataset.map === id; c.setAttribute("aria-selected", String(on)); c.tabIndex = on ? 0 : -1; });
  const frame = $("#map-frame");
  frame.src = `https://maps.google.com/maps?q=${encodeURIComponent(m.q)}&z=16&output=embed`;
  frame.title = `Map showing Wagga Family Dentist, ${m.q}`;
  const call = $("#loc-call"); call.href = `tel:${m.phone.replace(/\s/g, "")}`; call.textContent = `Call ${m.phone}`;
  $("#loc-dir").href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(m.q)}`;
}
locCards.forEach((c) => c.addEventListener("click", () => selectLoc(c.dataset.map)));

/* ---------- Hero 3D (loaded after first paint; falls back to static art) ---------- */
const hero3d = $("#hero-3d");
if (hero3d && !navigator.connection?.saveData) {
  const load = () => import("./hero3d.js").then((m) => m.mountHero3D(hero3d)).catch(() => {});
  ("requestIdleCallback" in window) ? requestIdleCallback(load, { timeout: 1500 }) : setTimeout(load, 300);
}

// "Open today" strip + highlight today's row in the hours tables.
(function hoursToday() {
  const n = nowInTz();
  const dow = new Date(Date.UTC(n.y, n.m - 1, n.d)).getUTCDay();
  const mins = n.h * 60 + n.min;
  const fmt = (h) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  for (const [id, loc] of Object.entries(PRACTICE.locations)) {
    const ranges = loc.hours[dow];
    let text;
    if (!ranges) text = "Closed today";
    else {
      const [s, e] = ranges[ranges.length - 1];
      const [s0] = ranges[0];
      if (mins < s0 * 60) text = `Opens ${fmt(s0)} today`;
      else if (mins < e * 60) text = `Open now · until ${fmt(e)}`;
      else text = "Closed for today";
    }
    $$(`[data-today="${id}"]`).forEach((el) => (el.textContent = text));
  }
  $$(`.hours [data-dow="${dow}"]`).forEach((el) => el.classList.add("is-today"));
})();

/* ---------- Booking widget ---------- */
const widget = $("#booking-widget");
const state = { step: 1, location: null, visitType: null, date: null, time: null, slots: [] };
const visitById = (id) => PRACTICE.visitTypes.find((v) => v.id === id);
const dayLabel = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    dow: dt.toLocaleDateString("en-AU", { weekday: "short", timeZone: "UTC" }),
    day: d,
    mon: dt.toLocaleDateString("en-AU", { month: "short", timeZone: "UTC" }),
    long: dt.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
  };
};
const timeLabel = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`; };

function progress() {
  return `<div class="bk-progress" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<span class="${i <= state.step ? "on" : ""}"></span>`).join("")}</div>`;
}

function render() {
  if (!widget) return;
  if (state.step === 1) {
    widget.innerHTML = `${progress()}<div class="bk-step"><h3>Which practice?</h3>
      <div class="bk-options bk-options-2">
        ${Object.entries(PRACTICE.locations).map(([id, l]) => `<button type="button" class="bk-opt" data-loc="${id}" aria-pressed="${state.location === id}">${esc(l.label)}<small>${esc(l.address)}</small></button>`).join("")}
      </div></div>`;
    $$("[data-loc]", widget).forEach((b) => b.addEventListener("click", () => { state.location = b.dataset.loc; state.step = state.visitType ? 3 : 2; render(); }));
  }
  if (state.step === 2) {
    widget.innerHTML = `${progress()}<div class="bk-step"><h3>What's the visit for?</h3>
      <div class="bk-options">${PRACTICE.visitTypes.map((v) => `<button type="button" class="bk-opt" data-visit="${v.id}" aria-pressed="${state.visitType === v.id}">${esc(v.label)}</button>`).join("")}</div>
      <div class="bk-nav"><button type="button" class="btn btn-ghost" data-back>Back</button></div></div>`;
    $$("[data-visit]", widget).forEach((b) => b.addEventListener("click", () => { state.visitType = b.dataset.visit; state.step = 3; state.date = null; state.time = null; render(); }));
    $("[data-back]", widget).addEventListener("click", () => { state.step = 1; render(); });
  }
  if (state.step === 3) renderTimes();
  if (state.step === 4) renderDetails();
}

async function loadSlots() {
  try {
    const r = await fetch(`/api/slots?location=${state.location}`);
    if (!r.ok) throw new Error();
    const data = await r.json();
    return data.slots || [];
  } catch {
    return generateSlots(state.location); // static preview fallback
  }
}

async function renderTimes() {
  const loc = PRACTICE.locations[state.location];
  const visit = visitById(state.visitType);
  widget.innerHTML = `${progress()}<div class="bk-step"><h3>Pick a time at ${esc(loc.label)}</h3><p class="bk-loading">Checking available times…</p></div>`;
  state.slots = await loadSlots();
  if (!state.date && state.slots.length) state.date = state.slots[0].date;
  const day = state.slots.find((d) => d.date === state.date);
  widget.innerHTML = `${progress()}<div class="bk-step"><h3>Pick a time at ${esc(loc.label)}</h3>
    ${visit.urgent ? `<div class="bk-urgent"><strong>In pain or had an accident?</strong> Please call <a href="tel:${loc.phone.replace(/\s/g, "")}">${loc.phone}</a> now — we keep time aside for emergencies and can usually see you sooner than the times below.</div>` : ""}
    ${state.slots.length ? `
      <div class="bk-days" role="group" aria-label="Choose a day">
        ${state.slots.map((d) => { const l = dayLabel(d.date); return `<button type="button" class="bk-day" data-date="${d.date}" aria-pressed="${d.date === state.date}">${l.dow}<b>${l.day}</b>${l.mon}</button>`; }).join("")}
      </div>
      <div class="bk-times" role="group" aria-label="Choose a time">
        ${(day?.times || []).map((t) => `<button type="button" class="bk-time" data-time="${t}" aria-pressed="${t === state.time}">${timeLabel(t)}</button>`).join("")}
      </div>` : `<p>No online times in the next two weeks. Please call ${loc.phone}.</p>`}
    <div class="bk-nav"><button type="button" class="btn btn-ghost" data-back>Back</button>
    <button type="button" class="btn btn-primary" data-next>Continue</button></div><p class="bk-error" role="alert"></p></div>`;
  $$("[data-date]", widget).forEach((b) => b.addEventListener("click", () => { state.date = b.dataset.date; state.time = null; renderTimes(); }));
  $$("[data-time]", widget).forEach((b) => b.addEventListener("click", () => {
    state.time = b.dataset.time;
    $$("[data-time]", widget).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $(".bk-error", widget).textContent = "";
  }));
  $("[data-back]", widget).addEventListener("click", () => { state.step = 2; render(); });
  $("[data-next]", widget).addEventListener("click", () => {
    if (state.time) { state.step = 4; render(); } else $(".bk-error", widget).textContent = "Please choose a time to continue.";
  });
}

function renderDetails() {
  const loc = PRACTICE.locations[state.location];
  const visit = visitById(state.visitType);
  const l = dayLabel(state.date);
  widget.innerHTML = `${progress()}<form class="bk-step" novalidate>
    <h3>Your details</h3>
    <div class="bk-summary"><strong>${esc(visit.label)}</strong><br>${l.long} at ${timeLabel(state.time)} · ${esc(loc.label)}</div>
    <div class="bk-field"><label for="bk-name">Full name</label><input id="bk-name" name="name" autocomplete="name" required></div>
    <div class="bk-field"><label for="bk-phone">Mobile or phone</label><input id="bk-phone" name="phone" type="tel" autocomplete="tel" required><span class="hint">We'll call this number to confirm.</span></div>
    <div class="bk-field"><label for="bk-email">Email (optional)</label><input id="bk-email" name="email" type="email" autocomplete="email"></div>
    <div class="bk-field"><span class="bk-label">Have you been to us before?</span>
      <div class="bk-radio"><label><input type="radio" name="patientStatus" value="new" required> New patient</label><label><input type="radio" name="patientStatus" value="existing"> Existing patient</label></div></div>
    <div class="bk-field"><label for="bk-note">Anything we should know? (optional)</label><textarea id="bk-note" name="note" rows="2" maxlength="300" placeholder="e.g. best time to call, I'm a nervous patient"></textarea><span class="hint">Please don't include medical details. The dentist will ask about these at your visit.</span></div>
    <label class="bk-consent"><input type="checkbox" name="consent" required> I agree to Wagga Family Dentist using these details to contact me about this appointment, as set out in the <a href="/privacy" target="_blank">privacy policy</a>.</label>
    <p class="bk-error" role="alert"></p>
    <div class="bk-nav"><button type="button" class="btn btn-ghost" data-back>Back</button><button type="submit" class="btn btn-primary">Send request</button></div>
  </form>`;
  $("[data-back]", widget).addEventListener("click", () => { state.step = 3; render(); });
  $("form", widget).addEventListener("submit", submitRequest);
}

const FIELD_MSG = {
  name: "Please enter your name.", phone: "Please enter a valid phone number.", email: "Please check your email address.",
  patientStatus: "Please tell us if you're a new or existing patient.", consent: "Please tick the consent box.",
  slot: "Sorry, that time is no longer available. Please go back and choose another.", slot_taken: "Sorry, someone just requested that time. Please choose another.",
};

async function submitRequest(e) {
  e.preventDefault();
  const f = e.currentTarget;
  const err = $(".bk-error", f);
  const btn = $("button[type=submit]", f);
  const payload = {
    location: state.location, visitType: state.visitType, date: state.date, time: state.time,
    name: f.name.value, phone: f.phone.value, email: f.email.value,
    patientStatus: f.patientStatus.value, note: f.note.value, consent: f.consent.checked,
  };
  const local = validateRequest(payload);
  if (!local.ok) { err.textContent = FIELD_MSG[local.errors[0]] || "Please check the form."; return; }
  btn.disabled = true; btn.textContent = "Sending…"; err.textContent = "";
  let result;
  try {
    const r = await fetch("/api/appointment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    result = await r.json();
    if (!result.ok) { err.textContent = FIELD_MSG[result.errors?.[0]] || "Something went wrong. Please call us instead."; btn.disabled = false; btn.textContent = "Send request"; return; }
  } catch {
    result = { ok: true, demo: true }; // static preview: no backend
  }
  const loc = PRACTICE.locations[state.location];
  const l = dayLabel(state.date);
  widget.innerHTML = `<div class="bk-done">
    <div class="tick"><svg width="34" height="34" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#1f4d45" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h3>Request sent${result.ref ? ` · ${esc(result.ref)}` : ""}</h3>
    <p>Thanks${payload.name ? `, ${esc(payload.name.split(" ")[0])}` : ""}. You asked for <strong>${l.long} at ${timeLabel(state.time)}</strong> at ${esc(loc.label)}. Our reception team will call you to confirm.</p>
    ${result.demo ? `<p class="small">Demo mode: this concept site doesn't store or send your details.</p>` : ""}
    <button type="button" class="btn btn-ghost" data-again>Make another request</button></div>`;
  $("[data-again]", widget).addEventListener("click", () => { Object.assign(state, { step: 1, location: null, visitType: null, date: null, time: null }); render(); });
}

function openBooking(visit) {
  if (visit && visitById(visit)) { state.visitType = visit; state.step = state.location ? 3 : 1; }
  render();
  $("#book")?.scrollIntoView({ behavior: "smooth" });
}
// Pre-select visit type when a button carries data-visit (e.g. sedation consult).
$$("[data-open-booking]").forEach((a) => a.addEventListener("click", () => {
  if (a.dataset.visit) { state.visitType = a.dataset.visit; state.date = null; state.time = null; state.step = state.location ? 3 : 1; render(); }
}));
render();

/* ---------- Chat assistant ---------- */
const launcher = $(".chat-launcher");
const panel = $("#chat-panel");
const log = $(".chat-log");
const input = $("#chat-input");
const suggest = $(".chat-suggest");
const history = [];
const SUGGESTIONS = ["Are you open today?", "Do you bulk bill kids?", "I'm a nervous patient", "Book an appointment", "I have a toothache"];

function addMsg(role, text, action) {
  const div = document.createElement("div");
  div.className = `msg msg-${role === "user" ? "user" : "bot"}`;
  div.innerHTML = esc(text).replace(/(0\d \d{4} \d{4})/g, (p) => `<a href="tel:${p.replace(/\s/g, "")}">${p}</a>`).replace(/\b000\b/, '<a href="tel:000">000</a>');
  if (action === "book") {
    const b = document.createElement("button");
    b.className = "btn btn-primary"; b.type = "button"; b.textContent = "Open appointment form";
    b.addEventListener("click", () => { closeChat(); openBooking(); });
    div.appendChild(document.createElement("br")); div.appendChild(b);
  }
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

function openChat() {
  panel.hidden = false; launcher.hidden = true; launcher.setAttribute("aria-expanded", "true");
  if (!log.children.length) {
    addMsg("bot", "Hi! I can help with opening hours, locations, fees and health funds, or open the appointment form for you. For anything about your teeth or health, a dentist will need to see you.");
    suggest.innerHTML = SUGGESTIONS.map((s) => `<button type="button">${esc(s)}</button>`).join("");
    $$("button", suggest).forEach((b) => b.addEventListener("click", () => send(b.textContent)));
  }
  input.focus();
}
function closeChat() { panel.hidden = true; launcher.hidden = false; launcher.setAttribute("aria-expanded", "false"); launcher.focus(); }

async function send(text) {
  text = text.trim();
  if (!text) return;
  suggest.innerHTML = "";
  addMsg("user", text);
  history.push({ role: "user", content: text });
  const typing = addMsg("bot", "Typing…"); typing.classList.add("msg-typing");
  let reply, action;
  try {
    const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history }) });
    if (!r.ok) throw new Error();
    const data = await r.json();
    reply = data.reply; action = data.action;
  } catch {
    ({ reply, action } = faqAnswer(text)); // offline fallback
  }
  typing.remove();
  addMsg("bot", reply, action);
  history.push({ role: "assistant", content: reply });
}

launcher.addEventListener("click", openChat);
$(".chat-close").addEventListener("click", closeChat);
$(".chat-form").addEventListener("submit", (e) => { e.preventDefault(); const t = input.value; input.value = ""; send(t); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) closeChat(); });
