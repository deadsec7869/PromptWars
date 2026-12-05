# Fraud Shield - Stage 02: The Hook — Digital Arrest & Coercion Shield

[![PromptWars x Quad Hackathon](https://img.shields.io/badge/PromptWars-x%20Quad%20Hackathon-purple)](https://promptwars.com)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38bdf8)](https://tailwindcss.com)
[![Gemini 2.5 Flash](https://img.shields.io/badge/Gemini-2.5%20Flash-4285f4)](https://ai.google.dev)

A production-ready multimodal fraud detection web app focused on **Stage 02: The Hook** — "Digital Arrest", Fake Police/CBI/TRAI/Customs, and High-Pressure Coercion scams. Built for the **PromptWars x Quad Bengaluru Hackathon** with focus on prompt engineering quality, codebase cleanliness, and live functionality for scared, rushed, non-tech-savvy Indian users.

## 🎯 Problem Solved: Stage 02 "The Hook"

Indian users are increasingly targeted by **Hook-stage coercion scams** where scammers impersonate authority to terrify victims into immediate compliance:

- **Digital Arrest Threats**: "You're under digital arrest via video call" (legally impossible in India)
- **Fake CBI/Police/TRAI/Customs**: Impersonation with fake badges, FIR numbers, officer names
- **Fake Courier/Customs Parcels**: "Your parcel with drugs/passports seized" — demands payment to clear
- **Artificial Countdown Deadlines**: "2 hours", "3 hours", "today only" — manufactured urgency
- **Isolation/Secrecy Demands**: "Don't tell anyone", "court order", "national security" — breaks family contact
- **KYC/SIM Suspension Threats**: "Account frozen", "SIM blocked in 3 hours" — fake urgency
- **Demand for Money to "Clear Name"**: UPI payments to "settle case", "penalty", "refundable deposit"

**Target Users**: Elderly parents, first-time smartphone users, students, job seekers — anyone scared and rushed in the moment who needs calm, clear, immediate guidance in plain English.

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Hook-Focused Detection** | 12 specific Stage 02 coercion tactics (fake authority, digital arrest, countdown, isolation, fake parcels, KYC threats, video call impersonation, case numbers, arrest warrants, money demands, no verification, fake badges) |
| **Multimodal Input** | Text/Chat paste, screenshot upload, voice note recording — all analyzed for Hook tactics |
| **Client-Side Compression** | Auto-compresses images to ≤1024px, 0.8 JPEG quality (stays under Vercel 4.5MB limit) |
| **Structured JSON Output** | Verdict (SCAM_HOOK/SUSPICIOUS/SAFE), risk score (0-100), calm headline, hook tactics with evidence & why fake, 3 immediate steps, family alert message |
| **One-Click Family Alert** | Ready-to-send WhatsApp/SMS text breaks isolation — one tap copies to clipboard |
| **Anti-False-Positive Design** | Legitimate bank alerts, real courier tracking, official KYC reminders → clearly SAFE |
| **Indian Reporting Built-In** | 1930 National Cybercrime Helpline & Chakshu portal in every SCAM_HOOK/SUSPICIOUS result |
| **Zero Auth/DB** | Stateless, works immediately on first load |
| **Vercel Ready** | `maxDuration = 60`, optimized for serverless deployment |

## 🏗 Architecture

```
src/
├── app/
│   ├── api/analyze/route.ts    # API endpoint with Gemini 2.5 Flash (maxDuration=60)
│   ├── globals.css             # Tailwind + design tokens
│   ├── layout.tsx              # Root layout + metadata
│   └── page.tsx                # Single-page responsive UI (Hook-focused)
├── lib/
│   ├── prompts.ts              # System instruction, few-shots, responseSchema (Stage 02)
│   ├── compressImage.ts        # Client-side canvas compression
│   └── samples.ts              # 3 hyper-realistic demo payloads
├── components/                 # (UI components inline in page.tsx)
└── types/                      # (Types inline with components)
```

## 🎨 Prompt Architecture (`src/lib/prompts.ts`)

The prompt engineering is the core innovation, tailored for **Stage 02 Hook scams**:

1. **System Instruction** — Calm, protective anti-coercion guardian trained on 12 Hook tactics with strict anti-false-positive rules for legitimate messages
2. **Strict JSON Schema** — `responseMimeType: "application/json"` with typed `responseSchema` returning:
   - `verdict`: "SCAM_HOOK" | "SUSPICIOUS" | "SAFE"
   - `riskScore`: 0-100
   - `headline`: Calm 8-word directive for panicked user
   - `hookTacticsDetected`: Array of `{ tactic, evidence, whyItsFake }`
   - `immediateSteps`: Exactly 3 short numbered actions
   - `familyAlertMessage`: Ready-to-send WhatsApp/SMS (≤160 chars)
   - `confidence`: 0.0-1.0
3. **Few-Shot Examples** — 5 hyper-realistic examples:
   - Digital Arrest / Fake CBI Video Call Threat (SCAM_HOOK, 98)
   - Urgent KYC / Customs Parcel Coercion (SCAM_HOOK, 95)
   - Legitimate Bank Transaction & Delivery (SAFE, 3)
   - Legitimate Bank KYC Reminder (SAFE, 2)
   - Fake Police WhatsApp Audio Threat (SCAM_HOOK, 97)
4. **Risk Calibration for Hook Scams**:
   - 0-15: SAFE (genuine bank/courier/official messages)
   - 16-50: SUSPICIOUS (ambiguous Hook elements)
   - 51-100: SCAM_HOOK (multiple coercion tactics detected)
5. **Guardrails** — Never asks for OTP/PIN, always includes 1930/Chakshu for SCAM_HOOK/SUSPICIOUS

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Google Gemini API key ([Get one free](https://aistudio.google.com/apikey))

### Local Development

```bash
# Clone and install
git clone <your-repo>
cd fraud-shield
npm install

# Configure environment
cp .env.local.example .env.local
# Edit .env.local and add your GEMINI_API_KEY

# Run dev server
npm run dev
# Open http://localhost:3000
```

### Vercel Deployment

1. Push to GitHub
2. Import in Vercel
3. Add `GEMINI_API_KEY` in Environment Variables
4. Deploy - works out of the box!

## 🔧 Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | Yes | Google Gemini API key from [AI Studio](https://aistudio.google.com/apikey) |

### Model Settings (in `src/app/api/analyze/route.ts`)

```typescript
model: "gemini-2.5-flash",
temperature: 0.1,        // Low for consistent structured output
topP: 0.95,
topK: 40,
maxOutputTokens: 8192,
```

## 🧪 Testing the Demos

Click any sample card to instantly test:

1. **Digital Arrest / Fake CBI Video Call Threat** → Expects SCAM_HOOK (90-100)
   - Fake Inspector, "digital arrest", seized parcel with drugs/passports, 2-hour ₹15L deadline, secrecy demand
2. **Urgent KYC / Customs Parcel Coercion** → Expects SCAM_HOOK (90-100)
   - Fake TRAI/Customs, SIM block in 3 hours, FedEx parcel with heroin/Aadhaar, ₹50K UPI settlement, arrest warrant threat
3. **Legitimate Bank Transaction & Delivery Notification** → Expects SAFE (0-10)
   - Real HDFC salary credit with masked account/reference/toll-free + Blue Dart delivery with AWB tracking

## 📊 API Response Format (Stage 02)

```json
{
  "verdict": "SCAM_HOOK",
  "riskScore": 98,
  "headline": "Hang up. Call family. This is fake.",
  "hookTacticsDetected": [
    {
      "tactic": "FAKE_CBI_POLICE_AUTHORITY",
      "evidence": "Inspector Rajesh Kumar, Badge CB1245, CBI Cyber Crime Division",
      "whyItsFake": "Real CBI never conducts arrests or demands money over video calls"
    },
    {
      "tactic": "DIGITAL_ARREST_THREAT",
      "evidence": "You are under digital arrest effective immediately",
      "whyItsFake": "Digital arrest does not exist in Indian law - no one can be arrested over video call"
    }
  ],
  "immediateSteps": [
    "1. Hang up immediately - do not pay, do not share details",
    "2. Call 1930 (National Cybercrime Helpline) and report this",
    "3. Send the family alert message below to a trusted person right now"
  ],
  "familyAlertMessage": "SCAM ALERT: Fake CBI video call claiming digital arrest. Do not panic. I'm safe. Call me back.",
  "confidence": 0.99
}
```

## 🛡 Security & Privacy

- **No data storage** — All analysis happens in-memory, nothing persisted
- **No auth required** — Works immediately, no accounts
- **Client-side compression** — Images compressed before upload
- **API key server-side only** — Never exposed to client
- **CORS/CSRF protected** — Next.js built-in protections
- **100% English UI** — Hack2Skill AI evaluates submissions in English

## 📁 Project Structure

```
fraud-shield/
├── .git/
│   └── info/exclude          # Local ignores (not in public repo)
├── .env.local                # Your API key (gitignored)
├── .env.local.example        # Template (tracked)
├── CLAUDE.md                 # Architecture notes (gitignored)
├── SPEC.md                   # Technical spec (gitignored)
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
├── README.md
└── src/
    ├── app/
    │   ├── api/analyze/route.ts
    │   ├── globals.css
    │   ├── layout.tsx
    │   └── page.tsx
    └── lib/
        ├── compressImage.ts
        ├── prompts.ts
        └── samples.ts
```

## 🔍 Verification Commands

```bash
# TypeScript type check
npx tsc --noEmit

# Production build (verifies for Vercel)
npm run build

# Development server
npm run dev
```

## 📝 License

MIT License - Built for PromptWars x Quad Hackathon

## 🙏 Acknowledgments

- Google Gemini 2.5 Flash for multimodal AI
- Vercel for seamless deployment
- Indian Cybercrime Coordination Centre (I4C) for 1930/Chakshu
- PromptWars & Quad for the hackathon platform