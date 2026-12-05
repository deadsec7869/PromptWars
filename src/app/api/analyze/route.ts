/**
 * Fraud Shield - Analysis API Route
 *
 * Accepts multimodal input (text, image, audio) and returns structured fraud analysis
 * using Google Gemini 2.5 Flash with strict JSON output.
 *
 * Vercel requirement: maxDuration = 60 seconds
 */

import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { prompts } from "@/lib/prompts";

// ============================================================================
// VERCEL CONFIGURATION
// ============================================================================

export const maxDuration = 60; // Required for Vercel serverless functions

// ============================================================================
// TYPES
// ============================================================================

interface AnalyzeRequest {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
}

interface AnalysisResponse {
  riskScore: number;
  verdict: "SAFE" | "SUSPICIOUS" | "HIGH_RISK" | "CRITICAL";
  redFlags: Array<{
    type: string;
    description: string;
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    evidence: string;
  }>;
  explanation: string;
  immediateActions: string[];
  reportingInfo: {
    showReporting: boolean;
    cybercrimeHelpline: string;
    chakshuPortal: string;
    additionalInfo: string;
  };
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
// REQUEST VALIDATION
// ============================================================================

function validateRequest(body: unknown): AnalyzeRequest {
  if (!body || typeof body !== "object") {
    throw new Error("Invalid request body");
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

  // Validate audio
  if (audioBase64 && typeof audioBase64 !== "string") {
    throw new Error("Audio must be base64 string");
  }
  if (audioBase64 && (!audioMimeType || typeof audioMimeType !== "string")) {
    throw new Error("Audio mimeType is required when audio is provided");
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
// MAIN HANDLER
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<AnalysisResponse | ErrorResponse>> {
  try {
    // Parse and validate request
    const body = await request.json();
    const input = validateRequest(body);

    // Initialize Gemini
    const genai = getGeminiClient();

    // Build the prompt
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

    // Call Gemini with structured output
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
        temperature: 0.1, // Low temperature for consistent, deterministic output
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 8192,
      },
    });

    // Parse response
    const responseText = response.text;
    if (!responseText) {
      throw new Error("Empty response from Gemini");
    }

    let analysis: AnalysisResponse;
    try {
      analysis = JSON.parse(responseText) as AnalysisResponse;
    } catch (parseError) {
      console.error("Failed to parse Gemini response:", responseText);
      throw new Error("Invalid JSON response from AI model");
    }

    // Validate response structure
    if (!analysis || typeof analysis.riskScore !== "number" || !analysis.verdict) {
      throw new Error("Invalid response structure from AI model");
    }

    // Ensure risk score is within bounds
    analysis.riskScore = Math.max(0, Math.min(100, analysis.riskScore));

    // Ensure verdict matches risk score (safety net)
    const expectedVerdict = getVerdictFromScore(analysis.riskScore);
    if (analysis.verdict !== expectedVerdict) {
      console.warn(`Verdict mismatch: score ${analysis.riskScore} -> ${expectedVerdict}, model gave ${analysis.verdict}`);
      analysis.verdict = expectedVerdict;
    }

    // Ensure reporting info is shown for suspicious and above
    if (analysis.verdict !== "SAFE" && !analysis.reportingInfo?.showReporting) {
      analysis.reportingInfo = {
        ...analysis.reportingInfo,
        showReporting: true,
      };
    }

    return NextResponse.json(analysis);
  } catch (error) {
    console.error("Analysis API error:", error);

    // Handle specific error types
    if (error instanceof Error) {
      // Validation errors
      if (error.message.includes("required") || error.message.includes("must be") || error.message.includes("too long")) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: error.message },
          { status: 400 }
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
// HELPER FUNCTIONS
// ============================================================================

function getVerdictFromScore(score: number): "SAFE" | "SUSPICIOUS" | "HIGH_RISK" | "CRITICAL" {
  if (score <= 20) return "SAFE";
  if (score <= 50) return "SUSPICIOUS";
  if (score <= 80) return "HIGH_RISK";
  return "CRITICAL";
}

// ============================================================================
// HEALTH CHECK (GET)
// ============================================================================

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: "ok",
    service: "Fraud Shield Analysis API",
    version: "1.0.0",
    model: "gemini-2.5-flash",
  });
}