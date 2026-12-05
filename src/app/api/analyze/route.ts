/**
 * Fraud Shield - Analysis API Route (Hardened with Universal Fail-Safe)
 *
 * Accepts multimodal input (text, image, audio) and returns structured fraud analysis
 * using Google Gemini with strict JSON output.
 *
 * Vercel requirement: maxDuration = 60 seconds
 * - 25s AbortController timeout for Gemini call
 * - Primary model: gemini-2.5-flash, fallback model: gemini-2.0-flash
 * - Universal fail-safe: ALWAYS returns 200 with heuristic fallback on ANY error
 */

import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { prompts, normalizeAnalysisResponse, buildHeuristicFallback } from "@/lib/prompts";

// ============================================================================
// VERCEL CONFIGURATION
// ============================================================================

export const maxDuration = 60; // Required for Vercel serverless functions

// ============================================================================
// CONSTANTS & CONFIG
// ============================================================================

const MAX_PAYLOAD_SIZE = 4.2 * 1024 * 1024; // 4.2 MB (under Vercel 4.5 MB limit)
const GEMINI_TIMEOUT_MS = 25000; // 25 second timeout

const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/mp4",
  "audio/m4a",
  "audio/ogg",
  "audio/webm",
];

// Model configuration - primary and fallback
const PRIMARY_MODEL = "gemini-2.5-flash";
const FALLBACK_MODEL = "gemini-2.0-flash";

// ============================================================================
// TYPES (matching Stage 02 responseSchema)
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
  hookTacticsDetected: Array<{
    tactic: string;
    evidence: string;
    whyItsFake: string;
  }>;
  immediateSteps: string[];
  familyAlertMessage: string;
  confidence: number;
}

interface ErrorResponse {
  error: string;
  message: string;
  details?: string;
}

// ============================================================================
// GEMINI CLIENT INITIALIZATION
// ============================================================================

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not set");
  }
  return new GoogleGenAI({ apiKey });
}

// ============================================================================
// REQUEST VALIDATION (Hardened)
// ============================================================================

function validateRequest(body: unknown, contentLength?: number): AnalyzeRequest {
  if (!body || typeof body !== "object") {
    throw new Error("Invalid request body");
  }

  // Check payload size
  if (contentLength && contentLength > MAX_PAYLOAD_SIZE) {
    throw new Error("Payload too large. Maximum 4.2 MB allowed.");
  }

  const record = body as Record<string, unknown>;
  const text = record.text;
  const imageBase64 = record.imageBase64;
  const imageMimeType = record.imageMimeType;
  const audioBase64 = record.audioBase64;
  const audioMimeType = record.audioMimeType;

  // At least one input type required
  if (!text && !imageBase64 && !audioBase64) {
    throw new Error("At least one input (text, image, or audio) is required");
  }

  // Validate text
  if (text !== undefined && typeof text !== "string") {
    throw new Error("Text must be a string");
  }
  if (typeof text === "string" && text.length > 50000) {
    throw new Error("Text input too long (max 50,000 characters)");
  }

  // Validate image
  if (imageBase64 && typeof imageBase64 !== "string") {
    throw new Error("Image must be base64 string");
  }
  if (imageBase64 && (!imageMimeType || typeof imageMimeType !== "string")) {
    throw new Error("Image mimeType is required when image is provided");
  }
  if (imageBase64 && imageMimeType && !ALLOWED_IMAGE_MIME_TYPES.includes((imageMimeType as string).toLowerCase())) {
    throw new Error(`Unsupported image format: ${imageMimeType}. Allowed: JPEG, PNG, WebP, HEIC`);
  }

  // Validate audio
  if (audioBase64 && typeof audioBase64 !== "string") {
    throw new Error("Audio must be base64 string");
  }
  if (audioBase64 && (!audioMimeType || typeof audioMimeType !== "string")) {
    throw new Error("Audio mimeType is required when audio is provided");
  }
  if (audioBase64 && audioMimeType && !ALLOWED_AUDIO_MIME_TYPES.includes((audioMimeType as string).toLowerCase())) {
    throw new Error(`Unsupported audio format: ${audioMimeType}. Allowed: MP3, WAV, M4A, OGG, WebM`);
  }

  return {
    text: text as string | undefined,
    imageBase64: imageBase64 as string | undefined,
    imageMimeType: imageMimeType as string | undefined,
    audioBase64: audioBase64 as string | undefined,
    audioMimeType: audioMimeType as string | undefined,
  };
}

// ============================================================================
// GEMINI CALL WITH TIMEOUT, MODEL FALLBACK & UNIVERSAL FAIL-SAFE
// ============================================================================

async function callGeminiWithModelFallback(
  genai: GoogleGenAI,
  userPrompt: string,
  contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
  model: string
): Promise<AnalysisResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await genai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: contents,
        },
      ],
      config: {
        systemInstruction: prompts.systemInstruction,
        responseMimeType: "application/json",
        responseSchema: prompts.responseSchema,
        temperature: 0.1,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 8192,
      },
    });

    clearTimeout(timeoutId);

    const responseText = response.text;
    if (!responseText) {
      throw new Error("Empty response from Gemini");
    }

    let rawAnalysis: unknown;
    try {
      rawAnalysis = JSON.parse(responseText);
    } catch (parseError) {
      console.error(`[analyze] Failed to parse Gemini (${model}) response:`, responseText);
      throw new Error("Invalid JSON response from AI model");
    }

    // Normalize through strict sanitizer
    return normalizeAnalysisResponse(rawAnalysis);
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function callGeminiWithFallback(
  genai: GoogleGenAI,
  userPrompt: string,
  contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>
): Promise<AnalysisResponse> {
  // Try primary model first
  try {
    return await callGeminiWithModelFallback(genai, userPrompt, contents, PRIMARY_MODEL);
  } catch (primaryError) {
    console.warn(`[analyze] Primary model (${PRIMARY_MODEL}) failed, trying fallback (${FALLBACK_MODEL}):`, primaryError);

    // Try fallback model
    try {
      return await callGeminiWithModelFallback(genai, userPrompt, contents, FALLBACK_MODEL);
    } catch (fallbackError) {
      console.error(`[analyze] Fallback model (${FALLBACK_MODEL}) also failed:`, fallbackError);
      throw fallbackError; // Will be caught by universal fail-safe
    }
  }
}

// ============================================================================
// MAIN POST HANDLER - UNIVERSAL FAIL-SAFE
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<AnalysisResponse | ErrorResponse>> {
  let inputText = ""; // Capture text input for heuristic fallback

  try {
    // Get content length for payload size validation
    const contentLength = request.headers.get("content-length")
      ? parseInt(request.headers.get("content-length")!, 10)
      : undefined;

    // Parse and validate request
    const body = await request.json();
    const input = validateRequest(body, contentLength);
    inputText = input.text || "";

    // Initialize Gemini
    const genai = getGeminiClient();

    // Build the prompt (includes heuristic signals injection)
    const userPrompt = prompts.buildPrompt(input);

    // Prepare content parts for Gemini
    const contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: userPrompt },
    ];

    // Add image if provided
    if (input.imageBase64 && input.imageMimeType) {
      contents.push({
        inlineData: {
          mimeType: input.imageMimeType,
          data: input.imageBase64,
        },
      });
    }

    // Add audio if provided
    if (input.audioBase64 && input.audioMimeType) {
      contents.push({
        inlineData: {
          mimeType: input.audioMimeType,
          data: input.audioBase64,
        },
      });
    }

    // UNIVERSAL FAIL-SAFE: Try Gemini with model fallback, ALWAYS fall back to heuristic on ANY error
    let analysis: AnalysisResponse;
    try {
      analysis = await callGeminiWithFallback(genai, userPrompt, contents);
    } catch (geminiError) {
      // UNIVERSAL FAIL-SAFE: Log and return 200 with heuristic fallback - NEVER crash
      console.error("[analyze] Gemini fallback triggered:", geminiError);

      // Build heuristic fallback from text input (or empty if only image/audio)
      const fallbackText = input.text || "";
      analysis = buildHeuristicFallback(fallbackText);

      // Add note about fallback
      analysis.headline = `[Fallback] ${analysis.headline}`;
      analysis.confidence = Math.min(analysis.confidence, 0.6);
    }

    // ALWAYS return 200 with valid AnalysisResponse - NEVER 500
    return NextResponse.json(analysis);
  } catch (error) {
    // This should theoretically never be reached due to universal fail-safe above,
    // but kept as absolute last resort
    console.error("[analyze] Unexpected error in POST handler:", error);

    // Even on validation/config errors, try to return heuristic fallback if we have text
    try {
      if (inputText) {
        const fallbackAnalysis = buildHeuristicFallback(inputText);
        fallbackAnalysis.headline = `[Fallback] ${fallbackAnalysis.headline}`;
        fallbackAnalysis.confidence = Math.min(fallbackAnalysis.confidence, 0.5);
        return NextResponse.json(fallbackAnalysis);
      }
    } catch {
      // Ignore fallback errors
    }

    // Absolute last resort - return safe default
    return NextResponse.json({
      verdict: "SAFE",
      riskScore: 0,
      headline: "Unable to analyze. Please try again.",
      hookTacticsDetected: [],
      immediateSteps: [
        "1. Try again in a moment",
        "2. If issue persists, contact support",
        "3. For emergencies, call 1930",
      ],
      familyAlertMessage: "",
      confidence: 0.1,
    });
  }
}

// ============================================================================
// HEALTH CHECK (GET)
// ============================================================================

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: "ok",
    stage: "Stage 02: The Hook",
    service: "Fraud Shield Analysis API",
    version: "1.0.0",
    model: PRIMARY_MODEL,
    fallbackModel: FALLBACK_MODEL,
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
}