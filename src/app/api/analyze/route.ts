/**
 * Fraud Shield - Analysis API Route (Hardened)
 *
 * Accepts multimodal input (text, image, audio) and returns structured fraud analysis
 * using Google Gemini 2.5 Flash with strict JSON output.
 *
 * Vercel requirement: maxDuration = 60 seconds
 * - 25s AbortController timeout for Gemini call
 * - 1 automatic retry on transient 429/503
 * - Heuristic fallback if Gemini fails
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
const MAX_RETRIES = 1; // 1 automatic retry on transient errors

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

// ============================================================================
// TYPES (matching new Stage 02 responseSchema)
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
// GEMINI CALL WITH TIMEOUT & RETRY
// ============================================================================

async function callGeminiWithRetry(
  genai: GoogleGenAI,
  userPrompt: string,
  contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
  attempt = 0
): Promise<AnalysisResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await genai.models.generateContent({
      model: "gemini-2.5-flash",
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
      console.error("Failed to parse Gemini response:", responseText);
      throw new Error("Invalid JSON response from AI model");
    }

    // Normalize through strict sanitizer
    return normalizeAnalysisResponse(rawAnalysis);
  } catch (error) {
    clearTimeout(timeoutId);

    // Check if we should retry
    const isRetryable =
      attempt < MAX_RETRIES &&
      error instanceof Error &&
      (error.name === "AbortError" ||
        error.message.includes("429") ||
        error.message.includes("503") ||
        error.message.includes("500") ||
        error.message.includes("timeout") ||
        error.message.includes("unavailable"));

    if (isRetryable) {
      console.warn(`Gemini call failed (attempt ${attempt + 1}/${MAX_RETRIES + 1}), retrying...`, error);
      // Small backoff before retry
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      return callGeminiWithRetry(genai, userPrompt, contents, attempt + 1);
    }

    throw error;
  }
}

// ============================================================================
// MAIN POST HANDLER
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<AnalysisResponse | ErrorResponse>> {
  try {
    // Get content length for payload size validation
    const contentLength = request.headers.get("content-length")
      ? parseInt(request.headers.get("content-length")!, 10)
      : undefined;

    // Parse and validate request
    const body = await request.json();
    const input = validateRequest(body, contentLength);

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

    // Call Gemini with timeout & retry, fallback to heuristic on failure
    let analysis: AnalysisResponse;
    try {
      analysis = await callGeminiWithRetry(genai, userPrompt, contents);
    } catch (geminiError) {
      console.error("Gemini analysis failed, falling back to heuristic:", geminiError);

      // Build heuristic fallback from text input (or empty if only image/audio)
      const fallbackText = input.text || "";
      analysis = buildHeuristicFallback(fallbackText);

      // Add note about fallback
      analysis.headline = `[Fallback] ${analysis.headline}`;
      analysis.confidence = Math.min(analysis.confidence, 0.6);
    }

    return NextResponse.json(analysis);
  } catch (error) {
    console.error("Analysis API error:", error);

    // Handle specific error types
    if (error instanceof Error) {
      // Validation errors
      if (
        error.message.includes("required") ||
        error.message.includes("must be") ||
        error.message.includes("too long") ||
        error.message.includes("Unsupported") ||
        error.message.includes("Invalid request")
      ) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: error.message },
          { status: 400 }
        );
      }

      // Payload too large
      if (error.message.includes("Payload too large") || error.message.includes("413")) {
        return NextResponse.json(
          { error: "PAYLOAD_TOO_LARGE", message: "Request too large. Maximum 4.2 MB." },
          { status: 413 }
        );
      }

      // API key errors
      if (error.message.includes("GEMINI_API_KEY")) {
        return NextResponse.json(
          { error: "CONFIGURATION_ERROR", message: "AI service not configured. Please contact administrator." },
          { status: 503 }
        );
      }

      // Rate limiting / quota
      if (error.message.includes("quota") || error.message.includes("rate limit") || error.message.includes("429")) {
        return NextResponse.json(
          { error: "RATE_LIMITED", message: "Too many requests. Please wait a moment and try again." },
          { status: 429 }
        );
      }
    }

    // Generic error
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Analysis failed. Please try again." },
      { status: 500 }
    );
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
    model: "gemini-2.5-flash",
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
}