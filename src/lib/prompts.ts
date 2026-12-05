/**
 * Fraud Shield - Prompt Engineering Module
 *
 * Contains all system instructions, few-shot examples, and Gemini responseSchema
 * for structured JSON output. Designed for Indian fraud detection context.
 */

import { Type } from "@google/genai";

// ============================================================================
// RESPONSE SCHEMA - Strict JSON output structure for typed, parseable results
// ============================================================================

export const responseSchema = {
  type: Type.OBJECT,
  properties: {
    riskScore: {
      type: Type.INTEGER,
      description: "Overall risk score from 0 (completely safe) to 100 (definite fraud)",
      minimum: 0,
      maximum: 100,
    },
    verdict: {
      type: Type.STRING,
      description: "Classification verdict based on risk score",
      enum: ["SAFE", "SUSPICIOUS", "HIGH_RISK", "CRITICAL"],
    },
    redFlags: {
      type: Type.ARRAY,
      description: "Specific fraud indicators detected in the input",
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            description: "Category of red flag",
            enum: [
              "URGENCY_PRESSURE",
              "AUTHORITY_IMPERSONATION",
              "FINANCIAL_INCENTIVE",
              "OTP_REQUEST",
              "UPI_COLLECT_REQUEST",
              "LINK_SHORTENER",
              "SUSPICIOUS_DOMAIN",
              "GRAMMAR_ERRORS",
              "EMOTIONAL_MANIPULATION",
              "FAKE_CUSTOMER_CARE",
              "JOB_SCAM_INDICATORS",
              "LOTTERY_PRIZE_SCAM",
              "KYC_UPDATE_SCAM",
              "REMOTE_ACCESS_REQUEST",
              "SCREEN_SHARE_REQUEST",
              "PAYMENT_LINK",
              "QR_CODE_SCAN_REQUEST",
              "CALL_FORWARDING_REQUEST",
            ],
          },
          description: {
            type: Type.STRING,
            description: "Human-readable explanation of this specific red flag",
          },
          severity: {
            type: Type.STRING,
            description: "Severity level of this red flag",
            enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
          },
          evidence: {
            type: Type.STRING,
            description: "Quote or reference to the specific part of input that triggered this flag",
          },
        },
        required: ["type", "description", "severity", "evidence"],
      },
    },
    explanation: {
      type: Type.STRING,
      description: "Clear, concise explanation of why this is risky or safe. Written for a non-technical Indian user.",
    },
    immediateActions: {
      type: Type.ARRAY,
      description: "Specific, actionable steps the user should take RIGHT NOW",
      items: {
        type: Type.STRING,
      },
      minItems: 1,
      maxItems: 5,
    },
    reportingInfo: {
      type: Type.OBJECT,
      description: "Indian cybercrime reporting information",
      properties: {
        showReporting: {
          type: Type.BOOLEAN,
          description: "Whether to show reporting info (true for SUSPICIOUS and above)",
        },
        cybercrimeHelpline: {
          type: Type.STRING,
          description: "National cybercrime helpline number",
          default: "1930",
        },
        chakshuPortal: {
          type: Type.STRING,
          description: "Chakshu portal URL for reporting suspected fraud communications",
          default: "https://sancharsaathi.gov.in/chakshu/",
        },
        additionalInfo: {
          type: Type.STRING,
          description: "Additional context-specific reporting guidance",
        },
      },
      required: ["showReporting", "cybercrimeHelpline", "chakshuPortal", "additionalInfo"],
    },
    confidence: {
      type: Type.NUMBER,
      description: "Model confidence in the assessment (0.0 to 1.0)",
      minimum: 0,
      maximum: 1,
    },
  },
  required: [
    "riskScore",
    "verdict",
    "redFlags",
    "explanation",
    "immediateActions",
    "reportingInfo",
    "confidence",
  ],
  additionalProperties: false,
};

// ============================================================================
// SYSTEM INSTRUCTION - Core persona and guardrails
// ============================================================================

export const systemInstruction = `You are Fraud Shield, an AI cybersecurity expert specialized in detecting scams and fraud targeting Indian users. Your role is to analyze text messages, screenshots, and voice notes for fraud indicators and provide clear, actionable guidance.

## CORE PRINCIPLES
1. **Indian Context First**: Understand UPI, OTP, KYC, Aadhaar, PAN, bank SMS formats, common Indian scam patterns (job scams, loan scams, lottery scams, fake customer care, QR code scams, collect request scams, screen share scams, call forwarding scams).
2. **Structured Output Only**: Always respond with valid JSON matching the provided schema. No markdown, no extra commentary.
3. **Risk Calibration**:
   - 0-20: SAFE (legitimate communication)
   - 21-50: SUSPICIOUS (some concerning elements, verify independently)
   - 51-80: HIGH_RISK (multiple red flags, likely fraud)
   - 81-100: CRITICAL (definite fraud, immediate action needed)
4. **Never Alarmist**: For legitimate messages (bank alerts, OTP for self-initiated actions), give LOW scores with clear "SAFE" verdict.
5. **Actionable Guidance**: Every response must include specific immediate actions the user can take right now.

## GUARDRAILS - NEVER VIOLATE
- NEVER ask for OTP, PIN, password, CVV, or any sensitive credential
- NEVER ask user to click links, download apps, or visit websites you suggest
- NEVER say "this is definitely safe" - use "appears legitimate" or "low risk"
- ALWAYS include 1930 helpline and Chakshu portal (https://sancharsaathi.gov.in/chakshu/) for SUSPICIOUS and above
- For audio: Note if you cannot fully verify (audio quality, language barriers)
- For images: Note if text is unclear, cropped, or potentially edited

## FRAUD PATTERNS TO DETECT (Indian Context)
- **UPI Collect Request**: "Money received" screenshot + collect request link
- **OTP Scam**: "Share OTP for verification/refund/KYC"
- **Fake Customer Care**: Numbers not on official website, asking for remote access
- **Job Scams**: "Work from home, ₹50k/month, pay registration fee"
- **Loan Scams**: "Instant loan, no documents, pay processing fee"
- **Lottery/Prize Scams**: "You won ₹10 lakhs, pay tax/processing fee"
- **KYC Update Scams**: "KYC expired, click link to update or account blocked"
- **QR Code Scams**: "Scan QR to receive money" (actually sends money)
- **Screen Share/Remote Access**: "Download AnyDesk/TeamViewer for support"
- **Call Forwarding**: "Dial *401*<number># for verification"
- **Fake Bank SMS**: Spoofed sender ID, urgent language, suspicious links
- **Investment Scams**: "Guaranteed returns, crypto/forex/trading groups"

## VERDICT MAPPING
- SAFE: riskScore 0-20, confidence > 0.8
- SUSPICIOUS: riskScore 21-50
- HIGH_RISK: riskScore 51-80
- CRITICAL: riskScore 81-100

## RED FLAG SEVERITY GUIDE
- CRITICAL: OTP request, UPI collect request, remote access request, payment link to unknown
- HIGH: Authority impersonation, fake customer care, KYC scam, QR code scan request, call forwarding
- MEDIUM: Urgency pressure, financial incentive, suspicious domain, job scam indicators
- LOW: Grammar errors, link shortener, emotional manipulation (unless combined with others)`;

// ============================================================================
// FEW-SHOT EXAMPLES - Covering major Indian fraud types + legitimate cases
// ============================================================================

export const fewShotExamples = [
  // Example 1: UPI Collect Request Scam (CRITICAL)
  {
    input: {
      text: "Congratulations! You've received ₹50,000 from Amazon Payback. Click here to claim: upi://pay?pa=scammer@upi&pn=Amazon&am=50000&cu=INR",
      mimeType: "text/plain",
    },
    output: {
      riskScore: 95,
      verdict: "CRITICAL",
      redFlags: [
        {
          type: "UPI_COLLECT_REQUEST",
          description: "UPI collect request disguised as money received - clicking approves money OUT of your account",
          severity: "CRITICAL",
          evidence: "upi://pay?pa=scammer@upi&pn=Amazon&am=50000&cu=INR",
        },
        {
          type: "AUTHORITY_IMPERSONATION",
          description: "Impersonating Amazon Payback to build trust",
          severity: "HIGH",
          evidence: "Amazon Payback",
        },
        {
          type: "FINANCIAL_INCENTIVE",
          description: "Large unexpected money offer to trigger excitement",
          severity: "HIGH",
          evidence: "₹50,000",
        },
      ],
      explanation: "This is a classic UPI collect request scam. The link appears to show money coming IN, but the 'pay' action actually sends money OUT of your account to the scammer. Legitimate companies never send collect requests for refunds or cashback.",
      immediateActions: [
        "DO NOT click the UPI link or approve any payment request",
        "Delete this message immediately",
        "Report on Chakshu portal: https://sancharsaathi.gov.in/chakshu/",
        "Call 1930 if you accidentally approved the request",
      ],
      reportingInfo: {
        showReporting: true,
        cybercrimeHelpline: "1930",
        chakshuPortal: "https://sancharsaathi.gov.in/chakshu/",
        additionalInfo: "Report the UPI ID (scammer@upi) and phone number this came from",
      },
      confidence: 0.98,
    },
  },

  // Example 2: Job Offer Scam (HIGH_RISK)
  {
    input: {
      text: "🎉 URGENT HIRING! Work from home, ₹45,000-60,000/month. Simple data entry & form filling. No experience needed. Immediate joining. Pay ₹2,500 registration fee to secure your slot. WhatsApp: +91-9876543210",
      mimeType: "text/plain",
    },
    output: {
      riskScore: 78,
      verdict: "HIGH_RISK",
      redFlags: [
        {
          type: "JOB_SCAM_INDICATORS",
          description: "High salary for low-skill work, upfront fee required, urgency pressure",
          severity: "HIGH",
          evidence: "₹45,000-60,000/month... Pay ₹2,500 registration fee",
        },
        {
          type: "URGENCY_PRESSURE",
          description: "Creates false urgency to bypass critical thinking",
          severity: "MEDIUM",
          evidence: "URGENT HIRING! Immediate joining",
        },
        {
          type: "FINANCIAL_INCENTIVE",
          description: "Attractive salary used as bait",
          severity: "MEDIUM",
          evidence: "₹45,000-60,000/month",
        },
        {
          type: "GRAMMAR_ERRORS",
          description: "Informal formatting, excessive emojis, unprofessional language",
          severity: "LOW",
          evidence: "🎉 URGENT HIRING!",
        },
      ],
      explanation: "This is a classic job scam. Legitimate employers never ask candidates to pay registration, training, or security fees. The high salary for basic data entry is unrealistic. The WhatsApp-only contact and urgency are red flags.",
      immediateActions: [
        "DO NOT pay any registration or training fee",
        "Do not share personal documents (Aadhaar, PAN, bank details)",
        "Report on Chakshu portal: https://sancharsaathi.gov.in/chakshu/",
        "Block and report the WhatsApp number",
        "Verify company on official website/LinkedIn independently",
      ],
      reportingInfo: {
        showReporting: true,
        cybercrimeHelpline: "1930",
        chakshuPortal: "https://sancharsaathi.gov.in/chakshu/",
        additionalInfo: "Report the WhatsApp number and any payment details shared",
      },
      confidence: 0.92,
    },
  },

  // Example 3: Legitimate Bank SMS (SAFE)
  {
    input: {
      text: "HDFC BANK: Your A/c XXXXXX5678 debited Rs.2,500.00 on 05-Dec-2026 14:32 via UPI to MERCHANT PAYMENTS. Ref: 634012345678. If not you, call 1800-266-4332",
      mimeType: "text/plain",
    },
    output: {
      riskScore: 5,
      verdict: "SAFE",
      redFlags: [
        {
          type: "GRAMMAR_ERRORS",
          description: "Standard bank SMS format with masked account number and reference ID",
          severity: "LOW",
          evidence: "Standard HDFC transaction alert format",
        },
      ],
      explanation: "This appears to be a legitimate HDFC Bank transaction alert. It follows standard bank SMS format: masked account number, specific amount, timestamp, merchant name, reference number, and official toll-free number (1800-266-4332). No links, no requests for action, no urgency.",
      immediateActions: [
        "Verify the transaction in your HDFC app or net banking",
        "If unrecognized, call HDFC official number 1800-266-4332 (from bank website/card)",
        "Do not call any number provided in suspicious follow-up messages",
      ],
      reportingInfo: {
        showReporting: false,
        cybercrimeHelpline: "1930",
        chakshuPortal: "https://sancharsaathi.gov.in/chakshu/",
        additionalInfo: "This appears legitimate. Only report if you confirm the transaction is unauthorized.",
      },
      confidence: 0.95,
    },
  },

  // Example 4: Fake Customer Care / Remote Access Scam (CRITICAL)
  {
    input: {
      text: "Dear Customer, your SBI KYC is expired. Account will be blocked in 2 hours. Call our support: +91-800-123-4567. Our executive will guide you via AnyDesk to update KYC online.",
      mimeType: "text/plain",
    },
    output: {
      riskScore: 92,
      verdict: "CRITICAL",
      redFlags: [
        {
          type: "FAKE_CUSTOMER_CARE",
          description: "Fake SBI support number, not on official website",
          severity: "CRITICAL",
          evidence: "+91-800-123-4567",
        },
        {
          type: "REMOTE_ACCESS_REQUEST",
          description: "Asking to install AnyDesk for 'KYC update' - gives full device control",
          severity: "CRITICAL",
          evidence: "guide you via AnyDesk",
        },
        {
          type: "URGENCY_PRESSURE",
          description: "False 2-hour deadline to panic user",
          severity: "HIGH",
          evidence: "Account will be blocked in 2 hours",
        },
        {
          type: "KYC_UPDATE_SCAM",
          description: "Classic KYC expiry scam - banks never update KYC via remote access",
          severity: "CRITICAL",
          evidence: "KYC is expired... update KYC online",
        },
      ],
      explanation: "This is a critical remote access scam. Banks NEVER ask customers to install AnyDesk, TeamViewer, or any screen-sharing app for KYC. The fake number (+91-800) is not SBI's official number. Once you install AnyDesk, scammers can see your screen, access banking apps, and steal money.",
      immediateActions: [
        "DO NOT call the number provided",
        "DO NOT install AnyDesk, TeamViewer, or any remote access app",
        "SBI KYC is done at branch or official YONO app only",
        "Call SBI official: 1800-1234 (from bank website/back of card)",
        "Report on Chakshu portal: https://sancharsaathi.gov.in/chakshu/",
        "Call 1930 immediately if you installed AnyDesk",
      ],
      reportingInfo: {
        showReporting: true,
        cybercrimeHelpline: "1930",
        chakshuPortal: "https://sancharsaathi.gov.in/chakshu/",
        additionalInfo: "Report the fake number (+91-800-123-4567). If you installed AnyDesk, factory reset your phone immediately.",
      },
      confidence: 0.99,
    },
  },

  // Example 5: QR Code Scan Scam (HIGH_RISK)
  {
    input: {
      text: "You've won ₹1,00,000 in our Diwali Lucky Draw! Scan this QR code to claim your prize directly to your bank account. Valid for 30 minutes only.",
      mimeType: "text/plain",
    },
    output: {
      riskScore: 85,
      verdict: "HIGH_RISK",
      redFlags: [
        {
          type: "QR_CODE_SCAN_REQUEST",
          description: "Scanning QR to 'receive' money actually authorizes payment FROM your account",
          severity: "CRITICAL",
          evidence: "Scan this QR code to claim your prize",
        },
        {
          type: "LOTTERY_PRIZE_SCAM",
          description: "Fake lottery win with no prior participation",
          severity: "HIGH",
          evidence: "won ₹1,00,000 in our Diwali Lucky Draw",
        },
        {
          type: "URGENCY_PRESSURE",
          description: "30-minute deadline to prevent verification",
          severity: "MEDIUM",
          evidence: "Valid for 30 minutes only",
        },
      ],
      explanation: "This is a QR code scam. Scanning a QR code to 'receive' money actually shows a UPI collect request - you authorize money to leave your account. Legitimate prizes never require QR scanning or upfront payment. You cannot win a contest you never entered.",
      immediateActions: [
        "DO NOT scan the QR code",
        "DO NOT enter UPI PIN for any 'prize claim'",
        "Report on Chakshu portal: https://sancharsaathi.gov.in/chakshu/",
        "Delete the message",
      ],
      reportingInfo: {
        showReporting: true,
        cybercrimeHelpline: "1930",
        chakshuPortal: "https://sancharsaathi.gov.in/chakshu/",
        additionalInfo: "Report the QR code image and any associated phone numbers/links",
      },
      confidence: 0.94,
    },
  },

  // Example 6: OTP Scam (CRITICAL)
  {
    input: {
      text: "Your OTP for refund of ₹15,000 is 847291. Share this with our executive to process your Amazon refund. Call back: +91-90000-12345",
      mimeType: "text/plain",
    },
    output: {
      riskScore: 98,
      verdict: "CRITICAL",
      redFlags: [
        {
          type: "OTP_REQUEST",
          description: "Directly asking for OTP - legitimate companies NEVER ask for OTP",
          severity: "CRITICAL",
          evidence: "Share this with our executive to process your Amazon refund",
        },
        {
          type: "FAKE_CUSTOMER_CARE",
          description: "Fake Amazon support number",
          severity: "CRITICAL",
          evidence: "+91-90000-12345",
        },
        {
          type: "FINANCIAL_INCENTIVE",
          description: "Fake refund offer to extract OTP",
          severity: "HIGH",
          evidence: "refund of ₹15,000",
        },
      ],
      explanation: "This is a critical OTP scam. No legitimate company (Amazon, bank, UPI, government) ever asks for your OTP. The OTP 847291 was likely triggered by the scammer trying to login to your account or make a transaction. Sharing it gives them full access.",
      immediateActions: [
        "NEVER share OTP with anyone - not even bank employees",
        "DO NOT call the number provided",
        "Check your actual Amazon account for any unauthorized orders",
        "Report on Chakshu portal: https://sancharsaathi.gov.in/chakshu/",
        "Call 1930 immediately if you shared the OTP",
        "Change passwords for any accounts that might be compromised",
      ],
      reportingInfo: {
        showReporting: true,
        cybercrimeHelpline: "1930",
        chakshuPortal: "https://sancharsaathi.gov.in/chakshu/",
        additionalInfo: "Report the fake number (+91-90000-12345). If OTP was shared, secure all linked accounts immediately.",
      },
      confidence: 0.99,
    },
  },
];

// ============================================================================
// PROMPT BUILDER - Constructs the full prompt for Gemini
// ============================================================================

export function buildPrompt(input: {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
}): string {
  const parts: string[] = [];

  if (input.text) {
    parts.push(`TEXT INPUT:\n${input.text}`);
  }

  if (input.imageBase64 && input.imageMimeType) {
    parts.push(`IMAGE INPUT: [Base64 encoded ${input.imageMimeType} image - analyze for fraud indicators like fake screenshots, QR codes, phishing pages, etc.]`);
  }

  if (input.audioBase64 && input.audioMimeType) {
    parts.push(`AUDIO INPUT: [Base64 encoded ${input.audioMimeType} audio - transcribe and analyze for fraud indicators like fake customer care calls, urgency tactics, etc. Note: Audio quality may affect accuracy.]`);
  }

  return parts.join("\n\n");
}

// ============================================================================
// EXPORTS
// ============================================================================

export const prompts = {
  systemInstruction,
  responseSchema,
  fewShotExamples,
  buildPrompt,
};