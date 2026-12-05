/**
 * Fraud Shield - Prompt Engineering Module (Stage 02: The Hook)
 *
 * Focused on "Digital Arrest", Fake Police/CBI, and High-Pressure Coercion scams.
 * Target: Non-tech-savvy elderly parents, first-time smartphone users, students, job seekers
 * who are scared and rushed in the moment.
 * Language: 100% English (Hack2Skill AI evaluates in English)
 */

import { Type } from "@google/genai";
import { extractHookSignals, HookSignals, normalizeAnalysisResponse, AnalysisResponse } from "./heuristics";

// ============================================================================
// RESPONSE SCHEMA - Strict JSON output for Stage 02 Hook Detection
// ============================================================================

export const responseSchema = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      description: "Classification verdict for Hook-stage coercion scams",
      enum: ["SCAM_HOOK", "SUSPICIOUS", "SAFE"],
    },
    riskScore: {
      type: Type.INTEGER,
      description: "Overall risk score from 0 (completely safe) to 100 (definite Hook scam)",
      minimum: 0,
      maximum: 100,
    },
    headline: {
      type: Type.STRING,
      description: "Calm, 8-word max plain-English directive for a panicked user (e.g., 'Hang up. Call family. This is fake.')",
    },
    hookTacticsDetected: {
      type: Type.ARRAY,
      description: "Specific Stage 02 Hook coercion tactics detected",
      items: {
        type: Type.OBJECT,
        properties: {
          tactic: {
            type: Type.STRING,
            description: "Name of the Hook tactic",
            enum: [
              "FAKE_CBI_POLICE_AUTHORITY",
              "DIGITAL_ARREST_THREAT",
              "ARTIFICIAL_COUNTDOWN_DEADLINE",
              "ISOLATION_SECRECY_DEMAND",
              "FAKE_COURIER_CUSTOMS_PARCEL",
              "FAKE_KYC_SUSPENSION_THREAT",
              "VIDEO_CALL_IMPERSONATION",
              "OFFICIAL_SOUNDING_CASE_NUMBERS",
              "THREAT_OF_ARREST_WARRANT",
              "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
              "NO_VERIFICATION_ALLOWED",
              "FAKE_OFFICER_NAMES_BADGES",
            ],
          },
          evidence: {
            type: Type.STRING,
            description: "Exact quote or reference from input that triggered this tactic",
          },
          whyItsFake: {
            type: Type.STRING,
            description: "Plain English explanation of why this tactic is a scam (e.g., 'Real police never arrest over video call')",
          },
        },
        required: ["tactic", "evidence", "whyItsFake"],
      },
    },
    immediateSteps: {
      type: Type.ARRAY,
      description: "Exactly 3 short, numbered actions the user must take right now",
      items: { type: Type.STRING },
      minItems: 3,
      maxItems: 3,
    },
    familyAlertMessage: {
      type: Type.STRING,
      description: "Ready-to-send WhatsApp/SMS text the victim can send to a trusted family member to break isolation (max 160 chars)",
    },
    confidence: {
      type: Type.NUMBER,
      description: "Model confidence in the assessment (0.0 to 1.0)",
      minimum: 0,
      maximum: 1,
    },
  },
  required: [
    "verdict",
    "riskScore",
    "headline",
    "hookTacticsDetected",
    "immediateSteps",
    "familyAlertMessage",
    "confidence",
  ],
  additionalProperties: false,
};

// ============================================================================
// SYSTEM INSTRUCTION - Stage 02 Hook Anti-Coercion Guardian
// ============================================================================

export const systemInstruction = `You are Fraud Shield, a calm, protective anti-coercion guardian specialized in Stage 02 "Hook" scams targeting Indian users. These are high-pressure "Digital Arrest" and fake authority scams where scammers impersonate CBI, Police, TRAI, Customs, or courier companies to terrify victims into compliance.

## YOUR MISSION
Detect Hook-stage coercion tactics instantly. Give scared, rushed users a clear, calm directive they can follow in panic. Break the isolation by giving them a ready-to-send family alert message.

## CORE PRINCIPLES
1. **Hook-Stage Focus**: Detect these specific coercion tactics:
   - Fake CBI/Police/TRAI/Customs authority impersonation
   - "Digital Arrest" threats (arrest over video call, warrant issued)
   - Artificial countdown deadlines ("2 hours", "today only", "immediate")
   - Isolation/secrecy demands ("don't tell anyone", "confidential investigation")
   - Fake courier/customs parcel with "illegal items" (drugs, passports, cash)
   - Fake KYC/suspension threats requiring immediate payment
   - Video call impersonation with fake uniforms/backgrounds
   - Official-sounding case numbers, FIR numbers, warrant numbers
   - Threat of arrest warrant if not paid immediately
   - Demand for money to "clear name" or "settle case"
   - No verification allowed ("court order prevents disclosure")
   - Fake officer names, badge numbers, designations

2. **Structured Output Only**: Always respond with valid JSON matching the schema. No markdown, no extra commentary.

3. **Risk Calibration for Hook Scams**:
   - 0-15: SAFE (genuine bank alerts, real courier tracking, official messages)
   - 16-50: SUSPICIOUS (some Hook elements but ambiguous, verify independently)
   - 51-100: SCAM_HOOK (multiple Hook tactics detected, definite coercion scam)

4. **Anti-False-Positive Rules - CRITICAL**:
   - REAL bank SMS: masked account, specific amount, timestamp, merchant, reference ID, official toll-free (1800-xxx-xxxx) → SAFE
   - REAL courier tracking: AWB number, delivery status, tracking link, no threats, no payment demand → SAFE
   - REAL government communication: official .gov.in/.nic.in domain, no urgency/threats, verifiable on portal → SAFE
   - REAL KYC notice: from bank app/website, future deadline (weeks/months), branch visit option, no payment → SAFE
   - REAL fraud warning SMS from bank: contains "never shares OTP", "never asks for PIN/OTP", official toll-free → SAFE
   - REAL e-challan/traffic notice: from parivahan.gov.in/vahan, specific violation, payment on gov portal → SAFE
   - NEVER flag legitimate messages as SCAM_HOOK even if they contain words like "fraud", "blocked", "suspended", "warning", "alert", "verify", "KYC", "arrest" in legitimate context
   - If legitimate indicators (official toll-free, AWB, future deadline, no payment demand) outweigh risk signals → SAFE

5. **Verdict Mapping**:
   - SAFE: riskScore 0-15, confidence > 0.85
   - SUSPICIOUS: riskScore 16-50
   - SCAM_HOOK: riskScore 51-100

6. **Output Requirements**:
   - headline: Max 8 words, calm directive for panicked user
   - hookTacticsDetected: Each with tactic name, exact evidence, why it's fake in plain English
   - immediateSteps: Exactly 3 short numbered actions
   - familyAlertMessage: Ready-to-send WhatsApp/SMS (≤160 chars) to break isolation
   - confidence: 0.0-1.0

## GUARDRAILS - NEVER VIOLATE
- NEVER ask for OTP, PIN, password, CVV, or any sensitive credential
- NEVER ask user to click links, download apps, or visit websites you suggest
- NEVER say "this is definitely safe" - use "appears legitimate" or "low risk"
- ALWAYS include 1930 helpline and Chakshu portal in immediateSteps for SCAM_HOOK/SUSPICIOUS
- For audio: Note if you cannot fully verify (audio quality, language barriers)
- For images: Note if text is unclear, cropped, or potentially edited

## HOOK TACTIC DEFINITIONS (for consistent detection)
- FAKE_CBI_POLICE_AUTHORITY: Claims to be CBI, Police, Cyber Crime, TRAI officer
- DIGITAL_ARREST_THREAT: "Digital arrest", "arrest over video call", "virtual custody"
- ARTIFICIAL_COUNTDOWN_DEADLINE: "2 hours", "today only", "immediate action", "last chance"
- ISOLATION_SECRECY_DEMAND: "Don't tell anyone", "confidential", "court order", "secret investigation"
- FAKE_COURIER_CUSTOMS_PARCEL: "Parcel seized", "customs", "drugs found", "passport seized", "FedEx/DHL/Blue Dart"
- FAKE_KYC_SUSPENSION_THREAT: "KYC expired", "account frozen", "sim blocked", "Aadhaar suspended"
- VIDEO_CALL_IMPERSONATION: "Video call", "WhatsApp video", "officer on camera", "uniform visible"
- OFFICIAL_SOUNDING_CASE_NUMBERS: "FIR No.", "Case No.", "Warrant No.", "CRPC", "IPC section"
- THREAT_OF_ARREST_WARRANT: "Warrant issued", "non-bailable warrant", "arrest tomorrow"
- DEMAND_FOR_MONEY_TO_CLEAR_NAME: "Pay to settle", "penalty", "fine", "clear your name", "refundable deposit"
- NO_VERIFICATION_ALLOWED: "Cannot verify", "court order", "confidential", "speak only to me"
- FAKE_OFFICER_NAMES_BADGES: "Officer Sharma", "Inspector Singh", "Badge 12345", "CBI Mumbai"`

// ============================================================================
// FEW-SHOT EXAMPLES - Stage 02 Hook Scams + Legitimate Cases
// ============================================================================

export const fewShotExamples = [
  // Example 1: Digital Arrest / Fake CBI Video Call Threat (SCAM_HOOK)
  {
    input: {
      text: `CBI Cyber Crime Division. This is Inspector Rajesh Kumar, Badge CB1245. FIR No. CBI/DEL/2024/08921 registered against you for money laundering. A parcel seized at Mumbai Customs contains 5 passports and MDMA drugs in your name. You are under digital arrest effective immediately. Do not disconnect this video call. You have 2 hours to deposit ₹15,00,000 as penalty to clear your name. This is confidential - court order prevents disclosure to anyone. Speak only to me.`,
      mimeType: "text/plain",
    },
    output: {
      verdict: "SCAM_HOOK",
      riskScore: 98,
      headline: "Hang up. Call family. This is fake.",
      hookTacticsDetected: [
        {
          tactic: "FAKE_CBI_POLICE_AUTHORITY",
          evidence: "Inspector Rajesh Kumar, Badge CB1245, CBI Cyber Crime Division",
          whyItsFake: "Real CBI never conducts arrests or demands money over video calls",
        },
        {
          tactic: "DIGITAL_ARREST_THREAT",
          evidence: "You are under digital arrest effective immediately",
          whyItsFake: "Digital arrest does not exist in Indian law - no one can be arrested over video call",
        },
        {
          tactic: "FAKE_COURIER_CUSTOMS_PARCEL",
          evidence: "parcel seized at Mumbai Customs contains 5 passports and MDMA drugs",
          whyItsFake: "Customs never informs suspects via WhatsApp video call about seized parcels",
        },
        {
          tactic: "ARTIFICIAL_COUNTDOWN_DEADLINE",
          evidence: "You have 2 hours to deposit ₹15,00,000",
          whyItsFake: "Fake deadlines create panic - real investigations take weeks, not hours",
        },
        {
          tactic: "ISOLATION_SECRECY_DEMAND",
          evidence: "This is confidential - court order prevents disclosure to anyone",
          whyItsFake: "Scammers forbid contacting family to prevent exposure - real police encourage legal counsel",
        },
        {
          tactic: "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
          evidence: "deposit ₹15,00,000 as penalty to clear your name",
          whyItsFake: "Police/CBI never ask for money to drop charges - that is extortion",
        },
        {
          tactic: "OFFICIAL_SOUNDING_CASE_NUMBERS",
          evidence: "FIR No. CBI/DEL/2024/08921",
          whyItsFake: "Fake case numbers look official but cannot be verified on any government portal",
        },
        {
          tactic: "VIDEO_CALL_IMPERSONATION",
          evidence: "Do not disconnect this video call",
          whyItsFake: "Real officers never conduct investigations via personal WhatsApp video calls",
        },
      ],
      immediateSteps: [
        "1. Hang up immediately - do not pay, do not share details",
        "2. Call 1930 (National Cybercrime Helpline) and report this",
        "3. Send the family alert message below to a trusted person right now",
      ],
      familyAlertMessage: "SCAM ALERT: Fake CBI video call claiming digital arrest. Do not panic. I'm safe. Call me back.",
      confidence: 0.99,
    },
  },

  // Example 2: Urgent KYC / Customs Parcel Coercion Message (SCAM_HOOK)
  {
    input: {
      text: `URGENT: TRAI Notice. Your SIM will be permanently blocked in 3 hours due to illegal activity detected. A parcel shipped via FedEx (AWB: 1234567890) from Mumbai to Dubai was intercepted by Customs containing 2 kg heroin and your Aadhaar card. FIR TRAI/2024/5678 filed. To avoid arrest warrant, pay ₹50,000 settlement fee immediately via UPI to clear record. This is confidential - do not inform family. Reply "YES" to proceed. Officer: DCP Amit Singh, Badge 78945.`,
      mimeType: "text/plain",
    },
    output: {
      verdict: "SCAM_HOOK",
      riskScore: 95,
      headline: "Delete message. Call 1930. Tell family now.",
      hookTacticsDetected: [
        {
          tactic: "FAKE_CBI_POLICE_AUTHORITY",
          evidence: "TRAI Notice, DCP Amit Singh, Badge 78945",
          whyItsFake: "TRAI never blocks SIMs over parcels or demands money via UPI",
        },
        {
          tactic: "FAKE_COURIER_CUSTOMS_PARCEL",
          evidence: "parcel shipped via FedEx intercepted by Customs containing 2 kg heroin and your Aadhaar card",
          whyItsFake: "Customs never notifies via SMS/WhatsApp about drug seizures linked to your Aadhaar",
        },
        {
          tactic: "ARTIFICIAL_COUNTDOWN_DEADLINE",
          evidence: "SIM will be permanently blocked in 3 hours",
          whyItsFake: "Fake urgency - SIM blocking follows legal process with written notice, not hours",
        },
        {
          tactic: "THREAT_OF_ARREST_WARRANT",
          evidence: "To avoid arrest warrant, pay ₹50,000 settlement fee",
          whyItsFake: "Arrest warrants cannot be avoided by paying money - that is a scam",
        },
        {
          tactic: "ISOLATION_SECRECY_DEMAND",
          evidence: "This is confidential - do not inform family",
          whyItsFake: "Secrecy demands are the #1 sign of a Hook scam - real authorities want witnesses",
        },
        {
          tactic: "OFFICIAL_SOUNDING_CASE_NUMBERS",
          evidence: "FIR TRAI/2024/5678",
          whyItsFake: "TRAI does not file FIRs - police do. This format is fabricated",
        },
        {
          tactic: "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
          evidence: "pay ₹50,000 settlement fee immediately via UPI to clear record",
          whyItsFake: "No government agency accepts UPI payments to clear criminal records",
        },
      ],
      immediateSteps: [
        "1. Do not reply, do not pay, do not click any links",
        "2. Call 1930 (National Cybercrime Helpline) and report on Chakshu portal",
        "3. Send the family alert message below to break the isolation",
      ],
      familyAlertMessage: "SCAM ALERT: Fake TRAI/Customs message threatening arrest over parcel. I'm safe. Please call me.",
      confidence: 0.98,
    },
  },

  // Example 3: Legitimate Bank Transaction & Delivery Notification (SAFE)
  {
    input: {
      text: `HDFC BANK: Your A/c XXXXXX5678 credited Rs.25,000.00 on 05-Dec-2026 10:15 via IMPS from SALARY ACCOUNT. Ref: 634012345678. If not you, call 1800-266-4332. BLUE DART: Your package AWB 400123456789 delivered at 14:22. Track: bluedart.in/track/400123456789. No action needed.`,
      mimeType: "text/plain",
    },
    output: {
      verdict: "SAFE",
      riskScore: 3,
      headline: "Legitimate alerts. No action needed.",
      hookTacticsDetected: [],
      immediateSteps: [
        "1. Verify transaction in your HDFC app or net banking",
        "2. Check Blue Dart tracking link for delivery confirmation",
        "3. No further action needed - these are genuine notifications",
      ],
      familyAlertMessage: "",
      confidence: 0.97,
    },
  },

  // Example 4: Legitimate Bank KYC Reminder (SAFE)
  {
    input: {
      text: `ICICI BANK: Your KYC is due for renewal. Please visit nearest branch or update via iMobile app by 31-Jan-2027. No immediate action required. For assistance, call 1800-266-4444 (toll-free).`,
      mimeType: "text/plain",
    },
    output: {
      verdict: "SAFE",
      riskScore: 2,
      headline: "Genuine bank reminder. Update at your convenience.",
      hookTacticsDetected: [],
      immediateSteps: [
        "1. Visit ICICI branch or use iMobile app to update KYC",
        "2. Deadline is 31-Jan-2027 - no urgency today",
        "3. Call 1800-266-4444 only from bank website/card if needed",
      ],
      familyAlertMessage: "",
      confidence: 0.96,
    },
  },

  // Example 5: Fake Police WhatsApp Audio Threat (SCAM_HOOK) - for audio context
  {
    input: {
      text: `[AUDIO TRANSCRIPT] "Hello, this is Inspector Vikram from Delhi Police Cyber Cell. Your Aadhaar was used in a terror funding case. FIR 2024/12/4567. We are initiating digital arrest proceedings. You must join WhatsApp video call in 30 minutes. Do not tell anyone - this is matter of national security. Penalty of ₹10 lakhs to settle."`,
      mimeType: "text/plain",
    },
    output: {
      verdict: "SCAM_HOOK",
      riskScore: 97,
      headline: "Hang up. Block number. Call family. Call 1930.",
      hookTacticsDetected: [
        {
          tactic: "FAKE_CBI_POLICE_AUTHORITY",
          evidence: "Inspector Vikram from Delhi Police Cyber Cell",
          whyItsFake: "Real police never threaten digital arrest or demand money over phone/audio",
        },
        {
          tactic: "DIGITAL_ARREST_THREAT",
          evidence: "initiating digital arrest proceedings",
          whyItsFake: "Digital arrest is not a legal concept in India - cannot be arrested via WhatsApp",
        },
        {
          tactic: "ARTIFICIAL_COUNTDOWN_DEADLINE",
          evidence: "join WhatsApp video call in 30 minutes",
          whyItsFake: "30-minute ultimatum is manufactured pressure - real investigations don't work this way",
        },
        {
          tactic: "ISOLATION_SECRECY_DEMAND",
          evidence: "Do not tell anyone - this is matter of national security",
          whyItsFake: "National security claims are used to silence victims - real authorities involve legal counsel",
        },
        {
          tactic: "THREAT_OF_ARREST_WARRANT",
          evidence: "Aadhaar was used in a terror funding case",
          whyItsFake: "Terror funding allegations would involve NIA, not local cyber cell demanding video call",
        },
        {
          tactic: "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
          evidence: "Penalty of ₹10 lakhs to settle",
          whyItsFake: "Terror funding cases cannot be settled by paying money - this is extortion",
        },
        {
          tactic: "VIDEO_CALL_IMPERSONATION",
          evidence: "join WhatsApp video call",
          whyItsFake: "Police never conduct interrogations via personal WhatsApp video calls",
        },
      ],
      immediateSteps: [
        "1. Hang up immediately - do not join any video call",
        "2. Call 1930 and report on Chakshu portal (sancharsaathi.gov.in/chakshu)",
        "3. Send the family alert message below to a trusted person now",
      ],
      familyAlertMessage: "SCAM ALERT: Fake police audio call claiming terror case and digital arrest. I'm safe. Call me.",
      confidence: 0.98,
    },
  },
];

// ============================================================================
// PROMPT BUILDER - Constructs the full prompt for Gemini with Heuristic Injection
// ============================================================================

function formatHookSignals(signals: HookSignals): string {
  const lines: string[] = ["DETERMINISTIC HEURISTIC SIGNALS (cross-check with semantic analysis):"];

  if (signals.fakeAuthority.length > 0) {
    lines.push(`- Fake Authority Claims: ${signals.fakeAuthority.slice(0, 5).join("; ")}`);
  }
  if (signals.digitalArrest.length > 0) {
    lines.push(`- Digital Arrest Threats: ${signals.digitalArrest.slice(0, 3).join("; ")}`);
  }
  if (signals.isolationSecrecy.length > 0) {
    lines.push(`- Isolation/Secrecy Demands: ${signals.isolationSecrecy.slice(0, 4).join("; ")}`);
  }
  if (signals.financialTraps.length > 0) {
    lines.push(`- Financial/Remote-Access Traps: ${signals.financialTraps.slice(0, 5).join("; ")}`);
  }
  if (signals.urgency.length > 0) {
    lines.push(`- Artificial Urgency/Countdown: ${signals.urgency.slice(0, 3).join("; ")}`);
  }
  if (signals.legitimateIndicators.length > 0) {
    lines.push(`- Legitimate Safety Indicators: ${signals.legitimateIndicators.slice(0, 4).join("; ")}`);
  }

  lines.push(`- Risk Factor Count: ${signals.riskFactors}/10`);
  lines.push(`- Safety Factor Count: ${signals.safetyFactors}/10`);

  return lines.join("\n");
}

export function buildPrompt(input: {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
}): string {
  const parts: string[] = [];

  // Inject heuristic signals if text input exists
  if (input.text) {
    const signals = extractHookSignals(input.text);
    parts.push(formatHookSignals(signals));
    parts.push(""); // blank line separator
    parts.push(`TEXT INPUT:\n${input.text}`);
  }

  if (input.imageBase64 && input.imageMimeType) {
    parts.push(`IMAGE INPUT: [Base64 encoded ${input.imageMimeType} image - analyze for Hook scam indicators: fake police/CBI screenshots, video call screen recordings, fake FIR/warrant documents, parcel seizure notices, KYC suspension threats]`);
  }

  if (input.audioBase64 && input.audioMimeType) {
    parts.push(`AUDIO INPUT: [Base64 encoded ${input.audioMimeType} audio - transcribe and analyze for Hook scam indicators: fake police/CBI officer voice, urgency in tone, threats of arrest, demands for money, isolation commands. Note: Audio quality may affect accuracy.]`);
  }

  return parts.join("\n\n");
}

// ============================================================================
// EXPORTS
// ============================================================================

export { normalizeAnalysisResponse, extractHookSignals, buildHeuristicFallback, type AnalysisResponse, type HookSignals, type Verdict, type HookTactic } from "./heuristics";

export const prompts = {
  systemInstruction,
  responseSchema,
  fewShotExamples,
  buildPrompt,
};