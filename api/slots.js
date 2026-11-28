// GET /api/slots?location=wagga|tumbarumba
// Returns open appointment times for the next 14 days.
// If SHEET_WEBHOOK_URL is set, already-requested slots are read from the
// Google Sheet so the same time can't be requested twice.
import { PRACTICE, generateSlots } from "../public/assets/shared/practice.js";

export default async function handler(req, res) {
  const location = String(req.query?.location || "");
  if (!PRACTICE.locations[location]) {
    return res.status(400).json({ ok: false, error: "Unknown location" });
  }
  let booked = [];
  const hook = process.env.SHEET_WEBHOOK_URL;
  if (hook && process.env.DEMO_MODE === "false") {
    try {
      const url = `${hook}?action=booked&location=${encodeURIComponent(location)}&token=${encodeURIComponent(process.env.SHEET_TOKEN || "")}`;
      const r = await fetch(url, { redirect: "follow" });
      const data = await r.json();
      if (Array.isArray(data.booked)) booked = data.booked;
    } catch {
      // Sheet unreachable: still show hours-based slots; the Sheet re-checks on submit.
    }
  }
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({ ok: true, location, slots: generateSlots(location, { booked }) });
}
