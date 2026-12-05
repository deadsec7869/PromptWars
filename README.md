# Fraud Shield - AI-Powered Scam Detection for India

[![PromptWars x Quad Hackathon](https://img.shields.io/badge/PromptWars-x%20Quad%20Hackathon-purple)](https://promptwars.com)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38bdf8)](https://tailwindcss.com)
[![Gemini 2.5 Flash](https://img.shields.io/badge/Gemini-2.5%20Flash-4285f4)](https://ai.google.dev)

A production-ready multimodal fraud detection web app that helps Indian users instantly identify scams across text messages, screenshots, and voice notes. Built for the **PromptWars x Quad Hackathon** with focus on prompt engineering quality, codebase cleanliness, and live functionality.

## 🎯 Problem Solved

Indian users face an epidemic of digital fraud:
- **UPI Collect Request Scams**: Fake "money received" links that actually send money OUT
- **OTP Scams**: Scammers tricking users into sharing one-time passwords
- **Fake Customer Care**: Impersonating banks/companies to gain remote access
- **Job/Loan Scams**: Advance-fee fraud targeting job seekers
- **QR Code Scams**: "Scan to receive" that authorizes payments FROM your account

Fraud Shield analyzes suspicious content in seconds and provides structured, actionable guidance including Indian cybercrime reporting (1930 helpline, Chakshu portal).

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Multimodal Input** | Text/URL paste, screenshot upload, voice note recording |
| **Client-Side Compression** | Auto-compresses images to ≤1024px, 0.8 JPEG quality (stays under Vercel 4.5MB limit) |
| **Structured JSON Output** | Risk score (0-100), verdict, red flags, explanation, immediate actions, reporting info |
| **One-Click Demos** | 3 realistic test cases: UPI scam, Job scam, Legitimate bank SMS |
| **Indian Context** | Detects UPI, OTP, KYC, Aadhaar, PAN, bank SMS formats, common Indian scam patterns |
| **Zero Auth/DB** | Stateless, works immediately on first load |
| **Vercel Ready** | `maxDuration = 60`, optimized for serverless deployment |

## 🏗 Architecture

```
src/
├── app/
│   ├── api/analyze/route.ts    # API endpoint with Gemini 2.5 Flash
│   ├── globals.css             # Tailwind + design tokens
│   ├── layout.tsx              # Root layout + metadata
│   └── page.tsx                # Single-page responsive UI
├── lib/
│   ├── prompts.ts              # System instruction, few-shots, responseSchema
│   ├── compressImage.ts        # Client-side canvas compression
│   └── samples.ts              # 3 demo payloads
├── components/                 # (UI components inline in page.tsx)
└── types/                      # (Types inline with components)
```

## 🎨 Prompt Architecture (`src/lib/prompts.ts`)

The prompt engineering is the core innovation:

1. **System Instruction** - Indian-context cybersecurity expert persona with strict guardrails
2. **Strict JSON Schema** - `responseMimeType: "application/json"` with typed `responseSchema`
3. **Few-Shot Examples** - 6 examples covering UPI collect, job scam, legitimate SMS, fake support, QR scam, OTP scam
4. **Risk Calibration** - 0-20 SAFE, 21-50 SUSPICIOUS, 51-80 HIGH_RISK, 81-100 CRITICAL
5. **Guardrails** - Never asks for OTP/PIN, always includes 1930/Chakshu for suspicious+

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

1. **UPI Collect Request Scam** → Expects CRITICAL (90-100)
2. **Work-From-Home Job Scam** → Expects HIGH_RISK (70-85)
3. **Legitimate HDFC Bank SMS** → Expects SAFE (0-15)

## 📊 API Response Format

```json
{
  "riskScore": 95,
  "verdict": "CRITICAL",
  "redFlags": [
    {
      "type": "UPI_COLLECT_REQUEST",
      "description": "UPI collect request disguised as money received...",
      "severity": "CRITICAL",
      "evidence": "upi://pay?pa=scammer@upi&am=50000"
    }
  ],
  "explanation": "This is a classic UPI collect request scam...",
  "immediateActions": [
    "DO NOT click the UPI link",
    "Delete this message immediately",
    "Report on Chakshu portal...",
    "Call 1930 if you accidentally approved"
  ],
  "reportingInfo": {
    "showReporting": true,
    "cybercrimeHelpline": "1930",
    "chakshuPortal": "https://sancharsaathi.gov.in/chakshu/",
    "additionalInfo": "Report the UPI ID and phone number"
  },
  "confidence": 0.98
}
```

## 🛡 Security & Privacy

- **No data storage** - All analysis happens in-memory, nothing persisted
- **No auth required** - Works immediately, no accounts
- **Client-side compression** - Images compressed before upload
- **API key server-side only** - Never exposed to client
- **CORS/CSRF protected** - Next.js built-in protections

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