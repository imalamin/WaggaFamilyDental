# Wagga Family Dentist: concept website + appointment requests + front-desk assistant

This is a concept redesign of waggafamilydentist.com.au, built from the practice's own content. It's made to be shown to the practice as a pitch, then turned into their real site if they say yes.

## What's inside

| Path | What it does |
|---|---|
| `public/index.html` | The website: a single mobile-first page (services, emergencies, nervous patients, fees, about, locations, FAQ, booking) |
| `public/privacy.html` | Draft privacy policy that covers the chat and booking tools (needed for the Privacy Act change on 10 Dec 2026) |
| `public/assets/app.js` | Booking widget, "open today" strip, chat assistant |
| `public/assets/shared/practice.js` | **Single source of truth**: hours, locations, visit types, slot logic, assistant knowledge |
| `public/assets/shared/faq.js` | Built-in FAQ answers (used when no AI key is set) |
| `api/slots.js` | `GET /api/slots?location=wagga` returns open times for the next 14 days |
| `api/appointment.js` | `POST /api/appointment` validates and saves an appointment request |
| `api/chat.js` | `POST /api/chat` answers questions with the assistant (Gemini, or the built-in FAQ) |
| `google-apps-script/Code.gs` | Google Sheets backend: stores requests, blocks double-booking, emails reception |
| `dev-server.js` | Local preview: `node dev-server.js`, then open http://localhost:3000 |

## Step 1: Deploy the pitch version to Vercel (≈10 minutes, free)

1. Create a free account at vercel.com (sign in with GitHub).
2. Install the CLI: `npm i -g vercel`
3. In this folder, run `vercel` and accept the defaults. Project name suggestion: `wfd-concept-a1` (avoid the practice's exact name in the URL).
4. Run `vercel --prod`. You'll get a URL like `https://wfd-concept-a1.vercel.app`.

Leave the environment variables **unset** for the pitch. That keeps the site in safe demo mode:
- the booking flow works fully, but nothing is stored or sent
- the chat uses the built-in FAQ (no API cost)
- the concept banner, `noindex` tag and `robots.txt` keep it out of Google

**Optional: smarter chat for the demo.** Get a free Gemini API key at aistudio.google.com. In Vercel → Project → Settings → Environment Variables, add `GEMINI_API_KEY`, then redeploy. If the key ever fails, the chat falls back to the FAQ.

## Step 2: Going live (only after the practice agrees and pays the deposit)

1. **Domain.** Point waggafamilydentist.com.au to Vercel (Vercel → Domains). Remove the concept bar from `index.html` and `privacy.html`, remove `public/robots.txt`, and remove the `X-Robots-Tag` header from `vercel.json` plus the `robots` meta tags.
2. **Bookings.** In the practice's own Google account, follow the setup notes at the top of `google-apps-script/Code.gs`. Then set these on Vercel:
   - `DEMO_MODE` = `false`
   - `SHEET_WEBHOOK_URL` = the Apps Script /exec URL
   - `SHEET_TOKEN` = the same random string as the script's TOKEN
3. **Chat.** The practice should use its own `GEMINI_API_KEY` (its own Google account, so the data processing is under their agreement).
4. **Privacy policy.** The practice fills in the bracketed items in `privacy.html` and confirms the details.
5. **Confirm with the practice** (all marked in the code):
   - the dentists' full names and qualifications (Dr Mabinse, Dr Edwin)
   - current hours for both sites, and which visit types they want online
   - which health funds they're a preferred provider for
   - their real logo and photos of the team and premises (replace the illustration)
   - their own site says both "since 1970 / 45+ years" and "20+ years combined": which is right?
6. **Optional upgrade.** If they use practice software with an online booking API (e.g. Dentally, Core Practice, Centaur D4W), the request form can later send bookings straight into it.

## Compliance notes (built in)

- No patient testimonials or reviews on the page (Ahpra advertising guidelines).
- Cosmetic and implant copy mentions that suitability and results vary, and that the dentist explains risks first.
- The assistant never gives clinical advice, never asks for health details, sends emergencies to the phone or 000, and doesn't quote prices.
- The booking form collects only contact details and a preferred time, and tells patients not to include medical details.
- The privacy policy describes the automated tools, as required from 10 Dec 2026.

## v2 redesign notes

- The design uses the practice's own brand (violet and lime from their logo, the tagline "Experience the gentle difference", their logo and their practice photo, both loaded from their current site). Before go-live, copy the logo and photos into `public/assets/img/`.
- The hero 3D tooth is `src/hero3d.js` (three.js r187), bundled to `public/assets/hero3d.js`:
  `npm i three esbuild && npx esbuild src/hero3d.js --bundle --format=esm --minify --outfile=public/assets/hero3d.js`
  It loads after the page has finished loading, pauses when scrolled off-screen, respects reduced-motion settings, and falls back to a static drawing if the browser has no WebGL.
- The locations map is a Google Maps embed. It loads only when scrolled near, and switches between Wagga and Tumbarumba.
- CONFIRM with the practice: "QIP accredited" (their site shows the QIP badge), the dentists' names from their sign (Dr Mabinse John BDS, Dr Edwin John BDS), and their preferred-provider health funds.
