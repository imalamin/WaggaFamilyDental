// POST /api/chat  { messages: [{role:"user"|"assistant", content:"..."}] }
// Front-desk assistant. Uses Google Gemini when GEMINI_API_KEY is set,
// otherwise a built-in FAQ matcher (works with no key, no cost).
// Guardrails: no clinical advice, no collecting health details, emergencies
// routed to the phone / 000, bookings handed to the booking widget.
import { KNOWLEDGE } from "../public/assets/shared/practice.js";
import { faqAnswer } from "../public/assets/shared/faq.js";

const SYSTEM = `You are the friendly online front-desk assistant for Wagga Family Dentist (Wagga Wagga and Tumbarumba, NSW, Australia).
Answer ONLY from the practice facts below. Use Australian English, short answers (max ~80 words), plain language.
Rules:
- Never give clinical advice, diagnoses, treatment recommendations or medication advice. For anything clinical, say a dentist needs to assess it and offer to book or give the phone number.
- Never ask for or record symptoms, medical history, Medicare numbers, health fund numbers or other health details. If the user volunteers them, don't repeat them.
- Don't quote prices. Say fees depend on the treatment and reception can give a quote.
- Don't make claims about outcomes or compare with other dentists. No testimonials.
- Possible emergency (severe pain, swelling, knocked-out tooth, bleeding that won't stop, trauma): tell them to call the practice now (Wagga 02 6921 4222, Tumbarumba 02 6948 2151); for difficulty breathing or swallowing, severe swelling or serious injury, call 000.
- If they want to book or ask about availability, say you can open the appointment form and end your reply with the exact token [[BOOK]].
- If you don't know, say so and give the phone number. Never invent facts.
PRACTICE FACTS:
${KNOWLEDGE}`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const messages = Array.isArray(body?.messages) ? body.messages.slice(-10) : [];
  const last = messages.filter((m) => m.role === "user").pop()?.content?.slice(0, 500) || "";
  if (!last) return res.status(400).json({ ok: false });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(200).json({ ok: true, ...faqAnswer(last), source: "faq" });

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: String(m.content || "").slice(0, 500) }],
        })),
        generationConfig: { temperature: 0.3, maxOutputTokens: 300 },
      }),
    });
    const data = await r.json();
    let text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
    if (!text) throw new Error("empty");
    const book = text.includes("[[BOOK]]");
    text = text.replace("[[BOOK]]", "").trim();
    return res.status(200).json({ ok: true, reply: text, action: book ? "book" : null, source: "ai" });
  } catch {
    return res.status(200).json({ ok: true, ...faqAnswer(last), source: "faq" });
  }
}
