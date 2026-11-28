// Single source of truth for practice facts. Used by the API functions.
// Everything here comes from the practice's current website (Nov 2026).
// Items marked CONFIRM should be checked with the practice before go-live.

export const PRACTICE = {
  name: "Wagga Family Dentist",
  dentists: ["Dr Mabinse John BDS", "Dr Edwin John BDS"], // from the practice sign; CONFIRM
  email: "reception@waggafamilydentist.com.au",
  locations: {
    wagga: {
      label: "Wagga Wagga",
      address: "193 Tarcutta Street, Wagga Wagga NSW 2650",
      phone: "02 6921 4222",
      // 0=Sun ... 6=Sat. Each entry: [startHour, endHour] in 24h local time.
      hours: { 1: [[9, 18]], 3: [[9, 17]], 4: [[14, 20]], 5: [[9, 17]] },
    },
    tumbarumba: {
      label: "Tumbarumba",
      address: "2 The Parade, Tumbarumba NSW 2653",
      phone: "02 6948 2151",
      hours: { 2: [[9, 17]], 4: [[9, 12]] },
    },
  },
  visitTypes: [
    { id: "checkup", label: "Check-up & clean", minutes: 30 },
    { id: "toothache", label: "Toothache or dental emergency", minutes: 30, urgent: true },
    { id: "filling", label: "Filling, crown or bridge", minutes: 60 },
    { id: "cosmetic", label: "Cosmetic consult (whitening, veneers, implants)", minutes: 30 },
    { id: "child", label: "Child's check-up (incl. CDBS)", minutes: 30 },
    { id: "sedation", label: "Nervous patient / sedation consult", minutes: 30 },
    { id: "other", label: "Something else", minutes: 30 },
  ],
  timezone: "Australia/Sydney",
};

const pad = (n) => String(n).padStart(2, "0");

// Current date/time parts in the practice's timezone.
export function nowInTz(tz = PRACTICE.timezone, base = new Date()) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(base);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

// Generate open 30-minute slots for the next `days` days for a location,
// excluding any slot keys in `booked` (format "YYYY-MM-DD HH:MM").
export function generateSlots(locationId, { days = 14, booked = [], base = new Date(), leadHours = 2 } = {}) {
  const loc = PRACTICE.locations[locationId];
  if (!loc) return [];
  const taken = new Set(booked);
  const now = nowInTz(PRACTICE.timezone, base);
  const todayUTC = Date.UTC(now.y, now.m - 1, now.d);
  const nowMinutes = now.h * 60 + now.min;
  const out = [];
  for (let i = 0; i < days; i++) {
    const dt = new Date(todayUTC + i * 86400000);
    const dow = dt.getUTCDay();
    const ranges = loc.hours[dow];
    if (!ranges) continue;
    const date = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
    const times = [];
    for (const [start, end] of ranges) {
      for (let t = start * 60; t + 30 <= end * 60; t += 30) {
        if (i === 0 && t < nowMinutes + leadHours * 60) continue;
        const time = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
        if (!taken.has(`${date} ${time}`)) times.push(time);
      }
    }
    if (times.length) out.push({ date, times });
  }
  return out;
}

// Validate an appointment request. Returns { ok, errors, clean }.
export function validateRequest(body = {}) {
  const errors = [];
  const s = (v, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const clean = {
    location: s(body.location, 20),
    visitType: s(body.visitType, 20),
    date: s(body.date, 10),
    time: s(body.time, 5),
    name: s(body.name, 80),
    phone: s(body.phone, 20),
    email: s(body.email, 120),
    patientStatus: s(body.patientStatus, 10),
    note: s(body.note, 300),
    consent: body.consent === true,
  };
  if (!PRACTICE.locations[clean.location]) errors.push("location");
  if (!PRACTICE.visitTypes.some((v) => v.id === clean.visitType)) errors.push("visitType");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean.date)) errors.push("date");
  if (!/^\d{2}:\d{2}$/.test(clean.time)) errors.push("time");
  if (clean.name.length < 2) errors.push("name");
  if (!/^[0-9 +()-]{8,20}$/.test(clean.phone)) errors.push("phone");
  if (clean.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean.email)) errors.push("email");
  if (!["new", "existing"].includes(clean.patientStatus)) errors.push("patientStatus");
  if (!clean.consent) errors.push("consent");
  // The slot must be a real open slot for that location.
  if (!errors.length) {
    const open = generateSlots(clean.location, { days: 21, leadHours: 0 });
    const ok = open.some((d) => d.date === clean.date && d.times.includes(clean.time));
    if (!ok) errors.push("slot");
  }
  return { ok: errors.length === 0, errors, clean };
}

// Knowledge used by the AI assistant and the offline FAQ fallback.
export const KNOWLEDGE = `
PRACTICE: Wagga Family Dentist — family-run, independent dental practice (not corporate).
Dentists: Dr Mabinse John BDS and Dr Edwin John BDS, a husband-and-wife team. QIP accredited practice (CONFIRM). Their experience covers hospital emergency departments, school dental care, aged care and private clinics, first in Victorian towns and suburbs and now Wagga Wagga and Tumbarumba.
LOCATIONS & HOURS:
- Wagga Wagga, 193 Tarcutta Street, Wagga Wagga NSW 2650, phone 02 6921 4222. Mon 9am–6pm, Wed 9am–5pm, Thu 2pm–8pm, Fri 9am–5pm.
- Tumbarumba, 2 The Parade, Tumbarumba NSW 2653, phone 02 6948 2151. Tue 9am–5pm, Thu 9am–12pm.
- Closed weekends. Email reception@waggafamilydentist.com.au.
SERVICES: check-ups and cleans, fillings, crowns and bridges, root canal treatment, wisdom teeth, gum care and sensitive teeth, bad breath, fissure sealants, pregnancy dental care, bruxism (teeth grinding), whitening, implants, porcelain veneers, children's dentistry, dental emergencies (trauma/knocked-out tooth, cracked tooth, abscess, lost filling).
SEDATION: oral sedation (relaxant tablets) can be arranged; general anaesthesia is available through a nearby day surgery, given by a registered anaesthetist, with the practice's dentists doing the treatment. Suits nervous patients, strong gag reflex, people who don't numb easily, or several treatments in one visit.
FEES & FUNDS: fees depend on the treatment, so reception gives quotes. Health fund rebates depend on the patient's cover. On-the-spot health fund claiming (swipe your card). Bulk billing for eligible children under the Child Dental Benefits Schedule (bring Medicare card) and for Department of Veterans' Affairs patients. DENTICARE payment plans available.
EMERGENCIES: same-day emergency appointments are offered where possible — call the practice. Knocked-out adult tooth: hold it by the crown (not the root), put it back in the socket if you can, otherwise keep it in milk or saliva and see a dentist immediately. For severe facial swelling, difficulty breathing or swallowing, or serious injury call 000.
INFECTION CONTROL: instruments are sterilised to Australian standards; tours of the facility on request.
CHILDREN: early visits are encouraged so children get comfortable; first visits focus on brushing, food habits and parents' questions.
`;
