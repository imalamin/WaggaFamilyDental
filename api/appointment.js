// POST /api/appointment  — submit an appointment REQUEST.
// Reception confirms by phone; nothing here books directly into the
// practice management system.
//
// DEMO_MODE (default "true"): the request is validated and a confirmation is
// shown, but NOTHING is stored or sent. Use this while pitching, so no real
// patient details are ever collected by a site the practice hasn't approved.
//
// Live (DEMO_MODE="false" + SHEET_WEBHOOK_URL + SHEET_TOKEN): the request is
// written to the practice's Google Sheet and reception gets an email.
import { PRACTICE, validateRequest } from "../public/assets/shared/practice.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST only" });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const { ok, errors, clean } = validateRequest(body || {});
  if (!ok) return res.status(400).json({ ok: false, errors });

  const loc = PRACTICE.locations[clean.location];
  const visit = PRACTICE.visitTypes.find((v) => v.id === clean.visitType);
  const summary = {
    location: loc.label, phone: loc.phone,
    visit: visit.label, date: clean.date, time: clean.time, urgent: !!visit.urgent,
  };

  if (process.env.DEMO_MODE !== "false") {
    return res.status(200).json({ ok: true, demo: true, summary });
  }

  const hook = process.env.SHEET_WEBHOOK_URL;
  if (!hook) return res.status(500).json({ ok: false, error: "Booking backend not configured" });

  try {
    const r = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // Apps Script friendly
      body: JSON.stringify({ token: process.env.SHEET_TOKEN || "", ...clean, visitLabel: visit.label, locationLabel: loc.label }),
      redirect: "follow",
    });
    const data = await r.json();
    if (data.ok) return res.status(200).json({ ok: true, demo: false, summary, ref: data.ref });
    if (data.error === "slot_taken") return res.status(409).json({ ok: false, errors: ["slot_taken"] });
    return res.status(502).json({ ok: false, error: "Could not save request" });
  } catch {
    return res.status(502).json({ ok: false, error: "Booking backend unreachable" });
  }
}
