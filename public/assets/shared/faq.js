// Offline FAQ matcher: used when no AI key is configured or the AI is down.
// Also bundled into the page so the chat works with no backend at all.
const PHONE = "Wagga 02 6921 4222 or Tumbarumba 02 6948 2151";

export const FAQ = [
  { k: ["emergency", "urgent", "knocked", "swelling", "swollen", "bleeding", "broken", "cracked", "abscess", "severe pain", "pain"],
    a: `If it's urgent, please call us now on ${PHONE} — we offer same-day emergency appointments where we can. For difficulty breathing or swallowing, severe facial swelling or a serious injury, call 000.`, urgent: true },
  { k: ["book", "appointment", "available", "availability", "slot", "schedule", "see a dentist", "make a time"],
    a: "Happy to help — I'll open the appointment form so you can pick a location, visit type and time. Reception will call to confirm.", action: "book" },
  { k: ["hour", "open", "close", "today", "saturday", "sunday", "weekend", "late", "evening"],
    a: "Wagga Wagga: Mon 9–6, Wed 9–5, Thu 2–8pm, Fri 9–5. Tumbarumba: Tue 9–5, Thu 9–12. We're closed on weekends." },
  { k: ["where", "address", "location", "parking", "tumbarumba", "tarcutta", "find you", "directions"],
    a: "Wagga Wagga: 193 Tarcutta Street, Wagga Wagga NSW 2650 (02 6921 4222). Tumbarumba: 2 The Parade, Tumbarumba NSW 2653 (02 6948 2151)." },
  { k: ["cost", "price", "fee", "how much", "quote", "expensive", "cheap"],
    a: "Fees depend on the treatment you need, so our reception team will give you a quote. Payment plans are available through DENTICARE." },
  { k: ["health fund", "insurance", "bupa", "medibank", "hcf", "nib", "rebate", "claim", "hicaps", "preferred provider"],
    a: "We offer on-the-spot health fund claiming — just bring your card. Your rebate depends on your level of cover, so check with your fund or ask reception." },
  { k: ["cdbs", "child dental", "medicare", "bulk bill", "veteran", "dva"],
    a: "Yes — we bulk bill eligible children under the Child Dental Benefits Schedule (please bring their Medicare card) and Department of Veterans' Affairs patients." },
  { k: ["payment plan", "denticare", "afterpay", "pay later", "instalment"],
    a: "Payment plans are available through DENTICARE. Reception can explain how it works." },
  { k: ["nervous", "anxious", "scared", "fear", "sedation", "asleep", "general anaesthetic", "gag"],
    a: "Lots of people feel nervous — you're not alone. We can arrange relaxant tablets, and general anaesthesia is available through a nearby day surgery with a registered anaesthetist. A dentist will talk through what suits you." },
  { k: ["child", "kid", "baby", "toddler", "son", "daughter", "first visit"],
    a: "We love seeing children early so they feel comfortable. First visits focus on brushing, food habits and any questions you have. Eligible children can be bulk billed under the CDBS." },
  { k: ["whiten", "veneer", "implant", "cosmetic", "smile"],
    a: "We offer whitening, porcelain veneers, implants, crowns and bridges. Every option has its own limits and risks, so a dentist will assess you first and explain them. Would you like to book a consult?", action: "book" },
  { k: ["new patient", "first time", "register", "join"],
    a: "New patients are always welcome. Choose \"New patient\" in the appointment form and bring your health fund card (and Medicare card for CDBS)." },
  { k: ["clean", "steril", "hygiene", "covid", "safe"],
    a: "All instruments are sterilised to Australian standards, and we're happy to show you around the practice if you'd like." },
  { k: ["dentist", "doctor", "who", "team", "mabinse", "edwin"],
    a: "Our dentists are Dr Mabinse John and Dr Edwin John (both BDS), a husband-and-wife team with experience across hospital emergency departments, school dental care, aged care and private practice." },
];

export function faqAnswer(text = "") {
  const q = text.toLowerCase();
  let best = null, score = 0;
  for (const item of FAQ) {
    const s = item.k.reduce((n, k) => n + (q.includes(k) ? k.length : 0), 0);
    if (s > score) { score = s; best = item; }
  }
  if (!best) {
    return { reply: `I'm not sure about that one — our reception team can help on ${PHONE}, or I can open the appointment form for you.`, action: null };
  }
  return { reply: best.a, action: best.action || null, urgent: !!best.urgent };
}
