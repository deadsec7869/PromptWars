# Fraud Shield — Stage 02: The Hook

**Live Demo:** https://promptwars-ashy-sigma.vercel.app  
**Repository:** https://github.com/deadsec7869/PromptWars  
**Event:** PromptWars × Quad Bengaluru (Hack2skill × Google for Developers × Quad AI)

---

## The Problem: Why Stage 02 ("The Hook") Wins Against Victims

Traditional spam filters and email gateways stop working once a scammer makes direct contact — via WhatsApp, a phone call, or an in-person approach. At that point, the victim is alone with a fraudster who weaponizes **fake institutional authority** (CBI, ED, Cyber Crime, TRAI, RBI, Customs), **artificial countdown deadlines** ("2 hours", "today only"), and **isolation/secrecy demands** ("stay on this video call, do not tell your family") to override rational thinking. The scam succeeds not because the victim is gullible, but because the pressure is engineered to bypass critical thought.

A panicked person will not create an account, read dense cybersecurity jargon, or navigate a cluttered dashboard. They need an immediate, calm directive they can follow in seconds — no sign-up, no friction, no ambiguity.

---

## Design Philosophy & User Experience

The UI in `src/app/page.tsx` is built for that exact moment:

- **Calm monochrome palette** — off-white canvas (`#F7F7F5`), pure white cards (`#FFFFFF`), hairline borders (`#E4E4E0`), primary ink black (`#111111`), muted grey (`#666663`), subtle surface grey (`#EFEFED`). Only the verdict indicator uses color: crimson dot for `SCAM_HOOK`, amber for `SUSPICIOUS`, emerald for `SAFE`.
- **Single-column focused layout** (`max-w-3xl mx-auto`) with generous whitespace and crisp typography (Inter).
- **Zero sign-up friction** — open the page, paste content, get an answer.
- **Three input modes** — **Text / Link**, **Screenshot**, **Voice Note** — switched by clean tabs. Text mode analyzes on `Enter` (Shift+Enter for newline). Image and audio uploads use native `<input type="file">` with client-side canvas compression (max 1024px, 0.8 JPEG quality).
- **Four one-click demo chips** — realistic Indian scenarios that populate the input **and immediately run analysis**:
  1. **Digital Arrest Threat** — fake CBI/ED video call secrecy trap
  2. **WFH Job Scam** — ₹45,000/month data entry registration fee trap
  3. **Safe Bank Alert** — legitimate HDFC alert with 1800 toll-free (proves zero false positives)
  4. **Arrest Notice Image** — opens Screenshot mode for the sample image in `public/samples/`
- **3-part verdict card** (smoothly scrolls into view):
  1. **Verdict & Score** — semantic dot/pill badge, risk score 0–100 bar, bold headline, plain-English summary
  2. **Why It Flagged (Hook Tactics)** — minimal bordered rows showing exact tactic name, quoted evidence, and plain-English explanation
  3. **What To Do Right Now** — three numbered calm steps + two working action buttons:
     - Solid black **Copy Family Alert** (changes to "Copied ✓" for 2 seconds)
     - Bordered **Call 1930 Cyber Helpline** (`href="tel:1930"`)
- **Privacy line** — "No sign-up needed · Private check · Built for stressful moments"
- **Reporting links** for `SCAM_HOOK` / `SUSPICIOUS` — direct dial to 1930 and Chakshu portal (`sancharsaathi.gov.in/chakshu`)

---

## Hybrid Architecture

```
User Input (Text / Screenshot / Voice Note)
         │
         ▼
Next.js App Router API (/api/analyze)
         │
         ▼
Deterministic Hook Signal Pre-Analyzer (heuristics.ts)
         │
         ▼
Gemini Multimodal Structured JSON Inference (prompts.ts via route.ts)
         │
         ▼
Score-to-Verdict Normalizer + Universal 200 Fail-Safe Fallback
         │
         ▼
Actionable Verdict UI
```

### Module Responsibility Table

| File | Responsibility |
|------|----------------|
| `src/app/page.tsx` | Single-page React client: input modes, demo chips, file uploads, verdict UI, clipboard copy, tel:1930 link |
| `src/app/layout.tsx` | Root layout, metadata, Inter font, CSS variable theme |
| `src/app/globals.css` | Tailwind + CSS variables for palette, cards, buttons, inputs, risk bar, verdict dots/pills, tabs, drop zones, animations |
| `src/app/api/analyze/route.ts` | POST/GET handlers: JSON + multipart parsing, 20s Gemini timeout, universal fail-safe, flat JSON response, `maxDuration = 60` |
| `src/lib/heuristics.ts` | Zero-dependency deterministic signal extractor (`extractHookSignals`), heuristic fallback builder (`buildHeuristicFallback`), tactic mappings, scoring, verdict logic |
| `src/lib/prompts.ts` | Re-exports heuristic types/functions for backward compatibility |
| `src/lib/icons.tsx` | Inline SVG icons (Shield, AlertTriangle, CheckCircle, XCircle, FileText, ImageIcon, Mic, Loader2, Send, Trash2, Copy, ExternalLink, AlertCircle, Phone, MessageSquare, ChevronLeft, ChevronRight) |
| `src/lib/compressImage.ts` | Client-side canvas compression (max 1024px, 0.8 quality) |
| `src/lib/samples.ts` | Three demo payloads (2 fraud, 1 safe) with expected outputs |
| `scripts/test-backend.mjs` | 16 automated tests: 4 subtle Hook scams + 4 legitimate edge cases |

---

## Core Engineering Highlights

### Deterministic Indian Hook Heuristics (`src/lib/heuristics.ts`)

`extractHookSignals(text)` scans input text against **11 pattern categories** and returns a `HookSignals` object with matched strings and weighted factor counts (0–10 each):

| Category | Patterns | Weight |
|----------|----------|--------|
| **Fake Authority** | CBI, ED, Narcotics, Cyber Crime, TRAI, RBI, Customs, Income Tax, GST, Police, Law Enforcement; digital arrest, surveillance, arrest warrant; FIR/Case/Warrant numbers, IPC/CrPC sections; officer titles + names; badge/ID numbers | 1.5× |
| **Digital Arrest** | "digital arrest", "under surveillance", "arrest warrant", "virtual arrest", "online arrest" | subset of Fake Authority |
| **Isolation / Secrecy** | "do not disconnect", "stay on video call", "keep this secret", "do not inform family", "confidential", "court order", "national security", "speak only to me" | 2× |
| **Financial Traps** | UPI/transfer/deposit for verification/clearance; refundable deposit, penalty, fine, settlement fee; "pay X to clear/settle/release"; remote access tools (AnyDesk, TeamViewer, RustDesk, Chrome Remote Desktop, etc.); APK/app download; OTP sharing | 2× |
| **KYC/SIM Threats** | KYC expired/frozen/blocked/suspended; SIM blocked/suspended; Aadhaar suspended/linked/misuse; account/card frozen with hour/minute deadline | 3× |
| **Job / WFH Scams** | High salary for low-skill work; work from home, data entry, form filling; no experience/immediate joining; registration/training/security/processing fee; WhatsApp/Telegram contact; limited slots/urgency | 3× |
| **Urgency / Countdown** | "X hours/minutes left", "immediately", "last chance", "final notice", "act now", "within X minutes" | 1× |
| **Legitimate Safety** | 1800 toll-free numbers; bank names with official context; "never asks for OTP/PIN/CVV"; delivery OTP for pickup; AWB/tracking numbers; Blue Dart/Delhivery/India Post; e-challan/parivahan/vahan/sarathi/gov.in/nic.in | −2× (safety factor) |

**Entity & Link Forensics** (extracted from the same text):
- **Shortened URLs** — bit.ly, tinyurl.com, t.co, wa.me, cutt.ly, rebrand.ly, shorturl.at, rb.gy, is.gd, v.gd, tiny.cc
- **APK Download Links** — direct `.apk` URLs
- **Suspicious URLs** — links containing verify/kyc/update/security/login/refund/prize/reward/lottery
- **Lookalike Domains** — non-official domains impersonating CBI/police, RBI/banks, TRAI, EPFO, Parivahan, Income Tax/GST, Aadhaar/UIDAI, government/ministry
- **UPI Handles** — VPAs with common suffixes (ybl, oksbi, okhdfc, paytm, phonepe, gpay, etc.)

**Legitimate KYC Filter** — suppresses KYC threats when the message contains a future deadline (e.g., "by 31-Jan-2027") **and** an official toll-free number, "no immediate action" language, or branch/app update instruction.

### Anti-False-Positive Guardrails (`src/lib/heuristics.ts` + `src/app/api/analyze/route.ts`)

The system distinguishes genuine Indian messages from scams by **weighing legitimate indicators against risk signals**:

- **Real bank fraud-warning SMS** — masked account, specific amount, timestamp, merchant, reference ID, official 1800 toll-free → `SAFE` (score 0)
- **Real KYC reminder** — future deadline (weeks/months), branch visit or app update option, no payment demand, official toll-free → `SAFE`
- **Real delivery OTP** — AWB number, "share with delivery executive only", tracking link, "no payment required" → `SAFE`
- **Real e-challan** — parivahan.gov.in/vahan domain, specific violation, payment on government portal, "do not pay via unknown links" → `SAFE`

The heuristic scorer subtracts `safetyFactors × 8` (up to −80) from the risk score, and the verdict thresholds are calibrated:
- **SAFE**: score ≤ 25
- **SUSPICIOUS**: 26–69
- **SCAM_HOOK**: ≥ 70

The Gemini system instruction (`route.ts` lines 165–240) embeds the same anti-false-positive rules and forces the model to output structured JSON with the exact flat schema.

### Zero-Crash Production Resilience (`src/app/api/analyze/route.ts`)

- **Payload validation** — enforces 4.2 MB limit (under Vercel 4.5 MB), 50,000 character text limit, allowed MIME types for image (JPEG, PNG, WebP, HEIC) and audio (MP3, WAV, M4A, OGG, WebM).
- **Timeout handling** — 20-second `AbortController` on the Gemini call.
- **Model** — `gemini-2.5-flash` via standard `fetch` to `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` with `x-goog-api-key` header.
- **`maxDuration = 60`** — satisfies Vercel serverless function limit.
- **Universal fail-safe** — the **entire POST handler** is wrapped in try/catch. On **any** error (missing/invalid API key, rate limit, network failure, parsing error, timeout), the handler logs the error and returns **HTTP 200** with `buildHeuristicFallback(inputText)` — the deterministic heuristic analysis. The response includes `source: "heuristic"` and a `[Fallback]` prefix on the headline so the UI remains fully functional without Gemini.

---

## API Reference

### `GET /api/analyze`

Health check endpoint.

**Response (200):**
```json
{
  "status": "ok",
  "stage": "Stage 02: The Hook",
  "apiKeyConfigured": false,
  "build": "minimal-v2"
}
```

### `POST /api/analyze`

Analyze suspicious content.

**Content Types:**
- `application/json`
- `multipart/form-data`

**Request Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `text` | string | One of text/image/audio required | Suspicious message, WhatsApp forward, SMS, email, URL, or call description |
| `imageBase64` | string | If image | Base64-encoded JPEG (client-compressed to ≤1024px) |
| `imageMimeType` | string | If image | `image/jpeg` |
| `audioBase64` | string | If audio | Base64-encoded audio |
| `audioMimeType` | string | If audio | `audio/mpeg`, `audio/wav`, `audio/mp4`, `audio/ogg`, `audio/webm` |

**Example `curl` (JSON):**
```bash
curl -X POST https://promptwars-ashy-sigma.vercel.app/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"CBI Cyber Crime Division. Inspector Rajesh Kumar, Badge CB1245. FIR No. CBI/DEL/2024/08921. You are under digital arrest. Do not disconnect this video call. You have 2 hours to deposit ₹15,00,000 as penalty."}'
```

**Example `curl` (multipart):**
```bash
curl -X POST https://promptwars-ashy-sigma.vercel.app/api/analyze \
  -F "text=URGENT: TRAI Notice. Your SIM will be blocked in 3 hours. Pay ₹50,000 via UPI."
```

**Response (200) — Flat JSON Schema:**
```json
{
  "verdict": "SCAM_HOOK" | "SUSPICIOUS" | "SAFE",
  "riskScore": 0,
  "headline": "Hang up. Call family. This is fake.",
  "summary": "Multiple Hook-stage coercion tactics detected...",
  "hookTacticsDetected": [
    {
      "tactic": "FAKE_CBI_POLICE_AUTHORITY",
      "evidence": "CBI; Inspector Rajesh Kumar; Badge CB1245",
      "explanation": "Real police/CBI never conduct arrests or demand money over video calls or messages"
    }
  ],
  "immediateSteps": [
    "1. Hang up or delete message immediately — do not pay, do not share any details",
    "2. Call 1930 (National Cybercrime Helpline) and report on Chakshu portal (sancharsaathi.gov.in/chakshu)",
    "3. Send the family alert message below to a trusted person right now to break isolation"
  ],
  "familyAlertMessage": "SCAM ALERT: Fake police/CBI video call claiming digital arrest. I'm safe. Do not panic. Call me.",
  "source": "gemini" | "heuristic"
}
```

**Notes:**
- `hookTacticsDetected` uses `explanation` (not `whyItsFake`).
- `immediateSteps` is always exactly 3 strings.
- `source` indicates whether Gemini (`gemini`) or the deterministic fallback (`heuristic`) produced the response.
- The endpoint **never returns HTTP 500** — the universal fail-safe guarantees HTTP 200 with a valid response body.

---

## Verification & Automated Testing

Run the backend test suite:

```bash
npm run test:backend
```

**Result (verified):**
```
🧪 Fraud Shield Backend Test Suite
===================================
=== extractHookSignals Tests ===
✅ Hook Scam 1: Fake CBI Digital Arrest with Video Call
✅ Hook Scam 2: Fake TRAI/Customs Parcel with KYC Threat
✅ Hook Scam 3: Fake Police Audio Threat with Terror Funding
✅ Hook Scam 4: Fake KYC Suspension with Remote Access Demand
✅ Legitimate 1: HDFC Bank Fraud Warning SMS (contains 'fraud', 'blocked')
✅ Legitimate 2: ICICI Bank KYC Reminder (contains 'KYC', 'expired', 'blocked')
✅ Legitimate 3: Blue Dart Delivery with OTP (contains 'OTP', 'verification')
✅ Legitimate 4: Traffic e-Challan (contains 'fine', 'penalty', 'pay')
=== buildHeuristicFallback Tests ===
✅ Hook Scam 1: Fake CBI Digital Arrest with Video Call (verdict: SCAM_HOOK, score: 100, source: heuristic)
✅ Hook Scam 2: Fake TRAI/Customs Parcel with KYC Threat (verdict: SCAM_HOOK, score: 100, source: heuristic)
✅ Hook Scam 3: Fake Police Audio Threat with Terror Funding (verdict: SCAM_HOOK, score: 100, source: heuristic)
✅ Hook Scam 4: Fake KYC Suspension with Remote Access Demand (verdict: SCAM_HOOK, score: 100, source: heuristic)
✅ Legitimate 1: HDFC Bank Fraud Warning SMS (verdict: SAFE, score: 0, source: heuristic)
✅ Legitimate 2: ICICI Bank KYC Reminder (verdict: SAFE, score: 0, source: heuristic)
✅ Legitimate 3: Blue Dart Delivery with OTP (verdict: SAFE, score: 0, source: heuristic)
✅ Legitimate 4: Traffic e-Challan (verdict: SAFE, score: 0, source: heuristic)
===================================
Results: 16 passed, 0 failed
✅ ALL TESTS PASSED
```

**Test Coverage (8 edge cases in `scripts/test-backend.mjs`):**

| # | Case | Category | Expected Verdict | Key Assertions |
|---|------|----------|------------------|----------------|
| 1 | Fake CBI Digital Arrest with Video Call | Hook Scam | SCAM_HOOK, score ≥ 80 | Detects FAKE_CBI_POLICE_AUTHORITY, DIGITAL_ARREST_THREAT, ISOLATION_SECRECY_DEMAND, ARTIFICIAL_COUNTDOWN_DEADLINE, DEMAND_FOR_MONEY_TO_CLEAR_NAME |
| 2 | Fake TRAI/Customs Parcel with KYC Threat | Hook Scam | SCAM_HOOK, score ≥ 80 | Detects FAKE_CBI_POLICE_AUTHORITY, FAKE_COURIER_CUSTOMS_PARCEL, ARTIFICIAL_COUNTDOWN_DEADLINE, THREAT_OF_ARREST_WARRANT, ISOLATION_SECRECY_DEMAND, DEMAND_FOR_MONEY_TO_CLEAR_NAME |
| 3 | Fake Police Audio Threat with Terror Funding | Hook Scam | SCAM_HOOK, score ≥ 70 | Detects FAKE_CBI_POLICE_AUTHORITY, DIGITAL_ARREST_THREAT, ARTIFICIAL_COUNTDOWN_DEADLINE, ISOLATION_SECRECY_DEMAND, THREAT_OF_ARREST_WARRANT, DEMAND_FOR_MONEY_TO_CLEAR_NAME |
| 4 | Fake KYC Suspension with Remote Access Demand | Hook Scam | SCAM_HOOK, score ≥ 70 | Detects FAKE_KYC_SUSPENSION_THREAT, ARTIFICIAL_COUNTDOWN_DEADLINE, ISOLATION_SECRECY_DEMAND, REMOTE_ACCESS_REQUEST |
| 5 | HDFC Bank Fraud Warning SMS | Legitimate | SAFE, score ≤ 25 | Must NOT detect FAKE_CBI_POLICE_AUTHORITY, DIGITAL_ARREST_THREAT, DEMAND_FOR_MONEY_TO_CLEAR_NAME |
| 6 | ICICI Bank KYC Reminder | Legitimate | SAFE, score ≤ 25 | Must NOT detect FAKE_CBI_POLICE_AUTHORITY, FAKE_KYC_SUSPENSION_THREAT, ARTIFICIAL_COUNTDOWN_DEADLINE |
| 7 | Blue Dart Delivery with OTP | Legitimate | SAFE, score ≤ 25 | Must NOT detect OTP_REQUEST, DEMAND_FOR_MONEY_TO_CLEAR_NAME, UPI_VERIFICATION_PAYMENT |
| 8 | Traffic e-Challan (parivahan.gov.in) | Legitimate | SAFE, score ≤ 25 | Must NOT detect FAKE_CBI_POLICE_AUTHORITY, DEMAND_FOR_MONEY_TO_CLEAR_NAME, UPI_VERIFICATION_PAYMENT |

---

## Local Setup & Deployment

### Prerequisites
- **Node.js 18+**
- Optional: Free **Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

### Install & Run
```bash
# Clone
git clone https://github.com/deadsec7869/PromptWars.git
cd PromptWars

# Install dependencies
npm install

# Configure environment (optional — app degrades to heuristic-only if omitted)
cp .env.example .env.local 2>/dev/null || echo "GEMINI_API_KEY=your_key_here" > .env.local

# Run development server
npm run dev
# → http://localhost:3000

# Run backend tests
npm run test:backend
# → 16 passed, 0 failed

# Production build
npm run build
# → compiles successfully, 8.64 kB page, 114 kB First Load JS
```

### Deploy to Vercel
1. Push to GitHub.
2. Import repository in Vercel.
3. Add Environment Variable: `GEMINI_API_KEY` (your key from AI Studio).
4. Deploy. The `maxDuration = 60` in `route.ts` is respected automatically.

### Graceful Degradation
If `GEMINI_API_KEY` is not set (local or production), the API route logs the missing key and **immediately returns the deterministic heuristic fallback** (`source: "heuristic"`). The UI remains fully functional — verdict, score, tactics, steps, and family alert all work without any external API call.

---

## Author & License

**Built solo by Muhammed Tamim Baig** (`@deadsec7869`) in Bengaluru during the 3-hour PromptWars × Quad AI sprint.

No license specified — contact the author for reuse.