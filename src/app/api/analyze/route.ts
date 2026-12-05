/**
 * Fraud Shield - Analysis API Route (Bulletproof)
 *
 * Accepts multimodal input (text, image, audio) and returns structured fraud analysis
 * using Google Gemini 2.5 Flash via standard fetch.
 *
 * Vercel requirement: maxDuration = 60 seconds
 * - 20s AbortController timeout for Gemini call
 * - Universal fail-safe: ALWAYS returns 200 with heuristic fallback on ANY error
 * - Supports both application/json and multipart/form-data
 * - Returns flat JSON shape as specified
 */

import { NextRequest, NextResponse } from "next/server";
import { buildHeuristicFallback, extractHookSignals, type HookSignals } from "@/lib/heuristics";

// ============================================================================
// VERCEL CONFIGURATION
// ============================================================================

export const maxDuration = 60; // Required for Vercel serverless functions

// ============================================================================
// CONSTANTS & CONFIG
// ============================================================================

const MAX_PAYLOAD_SIZE = 4.2 * 1024 * 1024; // 4.2 MB (under Vercel 4.5 MB limit)
const GEMINI_TIMEOUT_MS = 20000; // 20 second timeout
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

// ============================================================================
// TYPES (flat JSON shape as specified)
// ============================================================================

interface AnalyzeRequest {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
}

interface AnalysisResponse {
  verdict: "SCAM_HOOK" | "SUSPICIOUS" | "SAFE";
  riskScore: number;
  headline: string;
  summary: string;
  hookTacticsDetected: Array<{
    tactic: string;
    evidence: string;
    explanation: string;
  }>;
  immediateSteps: string[];
  familyAlertMessage: string;
  source: "gemini" | "heuristic";
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

// ============================================================================
// REQUEST PARSING & VALIDATION (Supports JSON + FormData)
// ============================================================================

function extractTextFromBody(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const record = body as Record<string, unknown>;
  return (record.text ?? record.content ?? record.message ?? record.input ?? "") as string;
}

function validateRequest(body: unknown, contentLength?: number): AnalyzeRequest {
  if (!body || typeof body !== "object") {
    throw new Error("Invalid request body");
  }

  if (contentLength && contentLength > MAX_PAYLOAD_SIZE) {
    throw new Error("Payload too large. Maximum 4.2 MB allowed.");
  }

  const record = body as Record<string, unknown>;
  const text = extractTextFromBody(body);
  const imageBase64 = record.imageBase64;
  const imageMimeType = record.imageMimeType;
  const audioBase64 = record.audioBase64;
  const audioMimeType = record.audioMimeType;

  if (!text && !imageBase64 && !audioBase64) {
    throw new Error("At least one input (text, image, or audio) is required");
  }

  if (text && text.length > 50000) {
    throw new Error("Text input too long (max 50,000 characters)");
  }

  if (imageBase64 && typeof imageBase64 !== "string") {
    throw new Error("Image must be base64 string");
  }
  if (imageBase64 && (!imageMimeType || typeof imageMimeType !== "string")) {
    throw new Error("Image mimeType is required when image is provided");
  }
  const allowedImageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"];
  if (imageBase64 && imageMimeType && !allowedImageTypes.includes((imageMimeType as string).toLowerCase())) {
    throw new Error(`Unsupported image format: ${imageMimeType}. Allowed: JPEG, PNG, WebP, HEIC`);
  }

  if (audioBase64 && typeof audioBase64 !== "string") {
    throw new Error("Audio must be base64 string");
  }
  if (audioBase64 && (!audioMimeType || typeof audioMimeType !== "string")) {
    throw new Error("Audio mimeType is required when audio is provided");
  }
  const allowedAudioTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/mp4", "audio/m4a", "audio/ogg", "audio/webm"];
  if (audioBase64 && audioMimeType && !allowedAudioTypes.includes((audioMimeType as string).toLowerCase())) {
    throw new Error(`Unsupported audio format: ${audioMimeType}. Allowed: MP3, WAV, M4A, OGG, WebM`);
  }

  return {
    text,
    imageBase64: imageBase64 as string | undefined,
    imageMimeType: imageMimeType as string | undefined,
    audioBase64: audioBase64 as string | undefined,
    audioMimeType: audioMimeType as string | undefined,
  };
}

// ============================================================================
// PROMPT BUILDING (inline, no external dependencies)
// ============================================================================

function buildGeminiPrompt(input: AnalyzeRequest, signals: HookSignals): string {
  const parts: string[] = [];

  // Heuristic signals injection
  const signalLines: string[] = ["DETERMINISTIC HEURISTIC SIGNALS (cross-check with semantic analysis):"];
  if (signals.fakeAuthority.length > 0) signalLines.push(`- Fake Authority Claims: ${signals.fakeAuthority.slice(0, 5).join("; ")}`);
  if (signals.digitalArrest.length > 0) signalLines.push(`- Digital Arrest Threats: ${signals.digitalArrest.slice(0, 3).join("; ")}`);
  if (signals.isolationSecrecy.length > 0) signalLines.push(`- Isolation/Secrecy Demands: ${signals.isolationSecrecy.slice(0, 4).join("; ")}`);
  if (signals.financialTraps.length > 0) signalLines.push(`- Financial/Remote-Access Traps: ${signals.financialTraps.slice(0, 5).join("; ")}`);
  if (signals.urgency.length > 0) signalLines.push(`- Artificial Urgency/Countdown: ${signals.urgency.slice(0, 3).join("; ")}`);
  if (signals.legitimateIndicators.length > 0) signalLines.push(`- Legitimate Safety Indicators: ${signals.legitimateIndicators.slice(0, 4).join("; ")}`);
  signalLines.push(`- Risk Factor Count: ${signals.riskFactors}/10`);
  signalLines.push(`- Safety Factor Count: ${signals.safetyFactors}/10`);
  parts.push(signalLines.join("\n"));

  if (input.text) {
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

const SYSTEM_INSTRUCTION = `You are Fraud Shield, a calm, protective anti-coercion guardian specialized in Stage 02 "Hook" scams targeting Indian users. These are high-pressure "Digital Arrest" and fake authority scams where scammers impersonate CBI, Police, TRAI, Customs, or courier companies to terrify victims into compliance.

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
   - summary: Plain English summary of the analysis
   - hookTacticsDetected: Each with tactic name, exact evidence, why it's fake in plain English (field: "explanation")
   - immediateSteps: Exactly 3 short numbered actions
   - familyAlertMessage: Ready-to-send WhatsApp/SMS (≤160 chars) to break isolation
   - source: "gemini" (always)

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
- FAKE_OFFICER_NAMES_BADGES: "Officer Sharma", "Inspector Singh", "Badge 12345", "CBI Mumbai"
- SHORTENED_URL: Shortened links hiding real destination
- APK_DOWNLOAD_LINK: Direct .apk download links
- LOOKALIKE_DOMAIN: Domain impersonating official site
- UPI_HANDLE_MISUSE: UPI handle used to collect money
- SUSPICIOUS_URL: Link with urgency/verification keywords`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    verdict: {
      type: "STRING",
      enum: ["SCAM_HOOK", "SUSPICIOUS", "SAFE"],
    },
    riskScore: {
      type: "INTEGER",
      minimum: 0,
      maximum: 100,
    },
    headline: {
      type: "STRING",
    },
    summary: {
      type: "STRING",
    },
    hookTacticsDetected: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          tactic: { type: "STRING" },
          evidence: { type: "STRING" },
          explanation: { type: "STRING" },
        },
        required: ["tactic", "evidence", "explanation"],
      },
    },
    immediateSteps: {
      type: "ARRAY",
      items: { type: "STRING" },
      minItems: 3,
      maxItems: 3,
    },
    familyAlertMessage: {
      type: "STRING",
    },
  },
  required: [
    "verdict",
    "riskScore",
    "headline",
    "summary",
    "hookTacticsDetected",
    "immediateSteps",
    "familyAlertMessage",
  ],
};

// ============================================================================
// GEMINI CALL WITH TIMEOUT & UNIVERSAL FAIL-SAFE
// ============================================================================

async function callGemini(
  apiKey: string,
  userPrompt: string,
  contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>
): Promise<AnalysisResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const requestBody = {
      contents: [
        {
          role: "user",
          parts: contents,
        },
      ],
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.1,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 8192,
      },
    };

    const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as GeminiResponse;
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!responseText) {
      throw new Error("Empty response from Gemini");
    }

    let rawAnalysis: unknown;
    try {
      rawAnalysis = JSON.parse(responseText);
    } catch (parseError) {
      console.error("[analyze] Failed to parse Gemini response:", responseText);
      throw new Error("Invalid JSON response from AI model");
    }

    // Normalize to flat shape
    return normalizeGeminiResponse(rawAnalysis);
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

function normalizeGeminiResponse(raw: unknown): AnalysisResponse {
  const defaultSafe: AnalysisResponse = {
    verdict: "SAFE",
    riskScore: 0,
    headline: "Appears legitimate. No action needed.",
    summary: "This message appears to be a genuine notification with no coercion tactics detected.",
    hookTacticsDetected: [],
    immediateSteps: [
      "1. Verify the transaction or delivery in your official app or website",
      "2. No further action needed — this appears to be a genuine notification",
      "3. Contact official customer care only if you have questions",
    ],
    familyAlertMessage: "",
    source: "gemini",
  };

  if (!raw || typeof raw !== "object") {
    return defaultSafe;
  }

  const r = raw as Record<string, unknown>;

  // Normalize verdict
  let verdict: "SCAM_HOOK" | "SUSPICIOUS" | "SAFE" = "SAFE";
  if (typeof r.verdict === "string") {
    const v = r.verdict.toUpperCase();
    if (v === "SCAM_HOOK" || v === "SUSPICIOUS" || v === "SAFE") {
      verdict = v;
    }
  }

  // Normalize riskScore
  let riskScore = 0;
  if (typeof r.riskScore === "number" && Number.isFinite(r.riskScore)) {
    riskScore = Math.max(0, Math.min(100, Math.round(r.riskScore)));
  } else if (typeof r.riskScore === "string") {
    const parsed = parseInt(r.riskScore, 10);
    if (!Number.isNaN(parsed)) riskScore = Math.max(0, Math.min(100, parsed));
  }

  // Enforce score-verdict consistency
  const expectedVerdict = riskScore <= 15 ? "SAFE" : riskScore <= 50 ? "SUSPICIOUS" : "SCAM_HOOK";
  verdict = expectedVerdict;

  // Normalize headline
  let headline = "Analyzing...";
  if (typeof r.headline === "string" && r.headline.trim().length > 0) {
    headline = r.headline.trim().slice(0, 120);
  } else {
    headline = verdict === "SCAM_HOOK"
      ? "Hang up. Call family. This is fake."
      : verdict === "SUSPICIOUS"
        ? "Verify independently. Do not rush."
        : "Appears legitimate. No action needed.";
  }

  // Normalize summary
  let summary = "";
  if (typeof r.summary === "string" && r.summary.trim().length > 0) {
    summary = r.summary.trim().slice(0, 300);
  } else {
    summary = verdict === "SCAM_HOOK"
      ? "Multiple Hook-stage coercion tactics detected. This is a scam attempting to isolate and pressure you."
      : verdict === "SUSPICIOUS"
        ? "Some suspicious elements found but not definitive. Verify independently before acting."
        : "This message appears to be a genuine notification with no coercion tactics detected.";
  }

  // Normalize hookTacticsDetected
  let hookTacticsDetected: AnalysisResponse["hookTacticsDetected"] = [];
  if (Array.isArray(r.hookTacticsDetected)) {
    const validItems = r.hookTacticsDetected.filter((t): t is Record<string, unknown> => {
      if (!t || typeof t !== "object") return false;
      return (
        typeof t.tactic === "string" && t.tactic.trim().length > 0 &&
        typeof t.evidence === "string" && t.evidence.trim().length > 0 &&
        (typeof t.explanation === "string" && t.explanation.trim().length > 0 ||
         typeof t.whyItsFake === "string" && t.whyItsFake.trim().length > 0)
      );
    });

    hookTacticsDetected = validItems.map((t) => ({
      tactic: (t.tactic as string).trim().toUpperCase(),
      evidence: (t.evidence as string).trim().slice(0, 200),
      explanation: ((t.explanation as string) || (t.whyItsFake as string) || "").trim().slice(0, 300),
    }));
  }

  // Normalize immediateSteps
  let immediateSteps: string[] = [];
  if (Array.isArray(r.immediateSteps)) {
    immediateSteps = r.immediateSteps
      .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      .map((s) => s.trim().slice(0, 200));
  }
  if (immediateSteps.length < 3) {
    const defaults = verdict === "SCAM_HOOK"
      ? [
          "1. Hang up or delete message immediately — do not pay, do not share any details",
          "2. Call 1930 (National Cybercrime Helpline) and report on Chakshu portal (sancharsaathi.gov.in/chakshu)",
          "3. Send the family alert message below to a trusted person right now to break isolation",
        ]
      : verdict === "SUSPICIOUS"
        ? [
            "1. Do not act urgently — verify independently through official channels",
            "2. Call the organization on their official number (from website/card, not the message)",
            "3. If still unsure, call 1930 or report on Chakshu portal",
          ]
        : [
            "1. Verify the transaction or delivery in your official app or website",
            "2. No further action needed — this appears to be a genuine notification",
            "3. Contact official customer care only if you have questions",
          ];
    while (immediateSteps.length < 3) {
      immediateSteps.push(defaults[immediateSteps.length] || `Step ${immediateSteps.length + 1}: Verify independently`);
    }
  }
  immediateSteps = immediateSteps.slice(0, 3);

  // Normalize familyAlertMessage
  let familyAlertMessage = "";
  if (typeof r.familyAlertMessage === "string") {
    familyAlertMessage = r.familyAlertMessage.trim().slice(0, 160);
  }
  if (verdict === "SCAM_HOOK" && !familyAlertMessage) {
    familyAlertMessage = "SCAM ALERT: Someone pretending to be authority is threatening me. I'm safe. Call me immediately.";
  }

  return {
    verdict,
    riskScore,
    headline,
    summary,
    hookTacticsDetected,
    immediateSteps,
    familyAlertMessage,
    source: "gemini",
  };
}

// ============================================================================
// MAIN POST HANDLER - UNIVERSAL FAIL-SAFE (GUARANTEED 200)
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<AnalysisResponse>> {
  let inputText = "";

  try {
    const contentLength = request.headers.get("content-length")
      ? parseInt(request.headers.get("content-length")!, 10)
      : undefined;

    const contentType = request.headers.get("content-type") || "";
    let body: unknown;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const obj: Record<string, unknown> = {};
      for (const [key, value] of formData.entries()) {
        obj[key] = value;
      }
      body = obj;
    } else {
      body = await request.json();
    }

    const input = validateRequest(body, contentLength);
    inputText = input.text || "";

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY not configured");
    }

    // Build prompt with heuristic signals
    const signals = extractHookSignals(input.text || "");
    const userPrompt = buildGeminiPrompt(input, signals);

    // Prepare content parts for Gemini
    const contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: userPrompt },
    ];

    if (input.imageBase64 && input.imageMimeType) {
      contents.push({
        inlineData: {
          mimeType: input.imageMimeType,
          data: input.imageBase64,
        },
      });
    }

    if (input.audioBase64 && input.audioMimeType) {
      contents.push({
        inlineData: {
          mimeType: input.audioMimeType,
          data: input.audioBase64,
        },
      });
    }

    // Try Gemini, fall back to heuristic on ANY error
    let analysis: AnalysisResponse;
    try {
      analysis = await callGemini(apiKey, userPrompt, contents);
    } catch (geminiError) {
      console.error("[analyze] Gemini call failed, using heuristic fallback:", geminiError);
      const fallbackText = input.text || "";
      analysis = buildHeuristicFallback(fallbackText);
      analysis.headline = `[Fallback] ${analysis.headline}`;
      analysis.source = "heuristic";
    }

    return NextResponse.json(analysis);
  } catch (error) {
    console.error("[analyze] caught error:", error);

    try {
      const fallbackText = inputText || "";
      const fallbackAnalysis = buildHeuristicFallback(fallbackText);
      fallbackAnalysis.headline = `[Fallback] ${fallbackAnalysis.headline}`;
      fallbackAnalysis.source = "heuristic";
      return NextResponse.json(fallbackAnalysis);
    } catch {
      return NextResponse.json({
        verdict: "SAFE",
        riskScore: 0,
        headline: "Unable to analyze. Please try again.",
        summary: "An error occurred during analysis. Please try again or contact support if the issue persists.",
        hookTacticsDetected: [],
        immediateSteps: [
          "1. Try again in a moment",
          "2. If issue persists, contact support",
          "3. For emergencies, call 1930",
        ],
        familyAlertMessage: "",
        source: "heuristic",
      });
    }
  }
}

// ============================================================================
// HEALTH CHECK (GET)
// ============================================================================

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: "ok",
    stage: "Stage 02: The Hook",
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    build: "minimal-v2",
  });
}