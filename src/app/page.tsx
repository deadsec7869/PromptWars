"use client";

/**
 * Fraud Shield - Main Page Component (Stage 02: The Hook)
 *
 * Minimal off-white / grey / black UI for fraud detection.
 * Single-page responsive UI for "Digital Arrest", Fake Police/CBI,
 * and High-Pressure Coercion scam detection.
 * Designed for scared, rushed, non-tech-savvy Indian users.
 */

import { useState, useCallback, useRef, useEffect, Suspense } from "react";
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  FileText,
  ImageIcon as Image,
  Mic,
  Loader2,
  Send,
  Trash2,
  Copy,
  ExternalLink,
  AlertCircle,
  Phone,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
} from "@/lib/icons";
import { SAMPLES, SamplePayload } from "@/lib/samples";
import { compressImage, CompressedImage, isSupportedImage, formatFileSize } from "@/lib/compressImage";

// ============================================================================
// TYPES - Stage 02 Hook Response Schema (flat JSON as specified)
// ============================================================================

interface HookTactic {
  tactic: string;
  evidence: string;
  explanation: string;
}

interface AnalysisResult {
  verdict: "SCAM_HOOK" | "SUSPICIOUS" | "SAFE";
  riskScore: number;
  headline: string;
  summary: string;
  hookTacticsDetected: HookTactic[];
  immediateSteps: string[];
  familyAlertMessage: string;
  source: "gemini" | "heuristic";
}

type InputMode = "text" | "image" | "audio";

// ============================================================================
// COMPONENTS
// ============================================================================

function DemoChip({ sample, onClick }: { sample: SamplePayload; onClick: () => void }) {
  const isFraud = sample.category === "fraud";

  return (
    <button
      onClick={onClick}
      className={`group flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-150 ${
        isFraud
          ? "border-[var(--scam)]/30 bg-[var(--scam)]/5 hover:bg-[var(--scam)]/10"
          : "border-[var(--safe)]/30 bg-[var(--safe)]/5 hover:bg-[var(--safe)]/10"
      }`}
      aria-label={`Try sample: ${sample.title}`}
    >
      <span className="text-lg" aria-hidden="true">{isFraud ? "⚠" : "✓"}</span>
      <span className="font-medium text-sm text-[var(--ink)]">{sample.title}</span>
      <ChevronRight className="w-4 h-4 text-[var(--muted)] group-hover:text-[var(--ink)] transition-colors ml-auto" />
    </button>
  );
}

function InputTabs({ activeMode, onChange }: { activeMode: InputMode; onChange: (mode: InputMode) => void }) {
  const tabs: Array<{ id: InputMode; label: string; icon: React.ReactNode }> = [
    { id: "text", label: "Text / Link", icon: <FileText className="w-4 h-4" /> },
    { id: "image", label: "Screenshot", icon: <Image className="w-4 h-4" /> },
    { id: "audio", label: "Voice Note", icon: <Mic className="w-4 h-4" /> },
  ];

  return (
    <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--surface)" }} role="tablist" aria-label="Input mode">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          role="tab"
          aria-selected={activeMode === tab.id}
          className={`tab-btn`}
          disabled={false}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  onSubmit,
  disabled,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  disabled: boolean;
  placeholder: string;
}) {
  return (
    <div className="space-y-3">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSubmit();
          }
        }}
        disabled={disabled}
        placeholder={placeholder}
        rows={5}
        className="input-field"
        aria-label="Paste suspicious message, WhatsApp forward, SMS, email, URL, or describe a call..."
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--muted)]">
          {value.length} / 50,000 characters
        </span>
        <button
          onClick={onSubmit}
          disabled={disabled || !value.trim()}
          className="btn-primary flex items-center gap-2"
        >
          <Send className="w-4 h-4" />
          Analyze Now
        </button>
      </div>
    </div>
  );
}

function ImageInput({
  onImageSelect,
  onRemove,
  compressedImage,
  disabled,
}: {
  onImageSelect: (file: File) => void;
  onRemove: () => void;
  compressedImage: CompressedImage | null;
  disabled: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    if (!disabled) fileInputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!isSupportedImage(file)) {
        alert("Unsupported image format. Please use JPEG, PNG, WebP, or HEIC.");
        return;
      }
      onImageSelect(file);
    }
  };

  if (compressedImage) {
    return (
      <div className="space-y-3">
        <div className="relative aspect-video rounded-xl overflow-hidden border" style={{ borderColor: "var(--border)" }}>
          <img
            src={`data:image/jpeg;base64,${compressedImage.base64}`}
            alt="Compressed preview"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
            <button
              onClick={onRemove}
              disabled={disabled}
              className="p-3 rounded-full hover:bg-white/10 transition-colors disabled:opacity-50"
              aria-label="Remove image"
              style={{ background: "rgba(255,255,255,0.1)", backdropFilter: "blur(8px)" }}
            >
              <Trash2 className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm text-[var(--muted)]">
          <span>
            {formatFileSize(compressedImage.originalSize)} → {formatFileSize(compressedImage.compressedSize)} ({compressedImage.width}×{compressedImage.height})
          </span>
          <button
            onClick={handleClick}
            disabled={disabled}
            className="btn-ghost text-sm"
          >
            Change image
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleChange}
          className="hidden"
          disabled={disabled}
          aria-label="Upload screenshot"
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        onClick={handleClick}
        disabled={disabled}
        className="drop-zone"
        aria-label="Upload screenshot for analysis"
      >
        <Image className="w-12 h-12" />
        <div className="text-center">
          <p className="font-medium">Click or drag to upload screenshot</p>
          <p className="text-sm">JPEG, PNG, WebP, HEIC • Auto-compressed to 1024px max</p>
        </div>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleChange}
        className="hidden"
        disabled={disabled}
        aria-label="Upload screenshot"
      />
    </div>
  );
}

function AudioInput({
  onAudioSelect,
  onRemove,
  audioFile,
  audioPreview,
  disabled,
}: {
  onAudioSelect: (file: File) => void;
  onRemove: () => void;
  audioFile: File | null;
  audioPreview: string | null;
  disabled: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    if (!disabled) fileInputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("audio/")) {
        alert("Please select an audio file.");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        alert("Audio file too large. Maximum 10MB.");
        return;
      }
      onAudioSelect(file);
    }
  };

  if (audioFile && audioPreview) {
    return (
      <div className="space-y-3">
        <div className="card p-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl" style={{ background: "var(--surface)" }}>
              <Mic className="w-6 h-6" style={{ color: "var(--ink)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{audioFile.name}</p>
              <p className="text-sm text-[var(--muted)]">
                {formatFileSize(audioFile.size)} • {audioFile.type}
              </p>
            </div>
            <button
              onClick={onRemove}
              disabled={disabled}
              className="p-2 text-[var(--muted)] hover:text-[var(--scam)] transition-colors disabled:opacity-50"
              aria-label="Remove audio"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
          <audio controls src={audioPreview} className="w-full mt-3" />
        </div>
        <button
          onClick={handleClick}
          disabled={disabled}
          className="btn-ghost text-sm"
        >
          Change audio
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleChange}
          className="hidden"
          disabled={disabled}
          aria-label="Upload voice note"
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        onClick={handleClick}
        disabled={disabled}
        className="drop-zone py-12"
        aria-label="Upload voice note for analysis"
      >
        <Mic className="w-12 h-12" />
        <div className="text-center">
          <p className="font-medium">Click or drag to upload voice note</p>
          <p className="text-sm">MP3, WAV, M4A, OGG • Max 10MB</p>
        </div>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleChange}
        className="hidden"
        disabled={disabled}
        aria-label="Upload voice note"
      />
    </div>
  );
}

function TacticRow({ tactic, index }: { tactic: HookTactic; index: number }) {
  return (
    <div className="tactic-row animate-fade-in-up stagger-{index + 1}" style={{ animationDelay: `${(index + 1) * 40}ms` }}>
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "var(--scam)" }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="font-medium text-sm">{tactic.tactic.replace(/_/g, " ")}</span>
            <span className="px-2 py-0.5 text-xs font-medium rounded-full" style={{ background: "var(--scam)", color: "white" }}>
              HOOK TACTIC
            </span>
          </div>
          <p className="text-sm text-[var(--muted)] mb-2">Evidence: <span className="font-mono px-1.5 py-0.5 rounded" style={{ background: "var(--surface)", color: "var(--scam)" }}>"{tactic.evidence}"</span></p>
          <p className="text-sm text-[var(--ink)]" style={{ background: "var(--surface)", padding: "12px", borderRadius: "8px", border: "1px solid var(--border)" }}>
            {tactic.explanation}
          </p>
        </div>
      </div>
    </div>
  );
}

function StepRow({ step, index }: { step: string; index: number }) {
  return (
    <div className="step-row animate-fade-in-up" style={{ animationDelay: `${(index + 1) * 40}ms` }}>
      <span className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-lg font-bold" style={{ background: "var(--ink)", color: "var(--canvas)" }}>
        {index + 1}
      </span>
      <p className="text-base text-[var(--ink)]">{step}</p>
    </div>
  );
}

function FamilyAlertCard({ message, onCopy, copied }: { message: string; onCopy: () => void; copied: boolean }) {
  if (!message) return null;

  return (
    <div className="card-strong p-5 animate-fade-in-up" style={{ animationDelay: "40ms", borderColor: "var(--ink)" }}>
      <div className="flex items-start gap-3 mb-4">
        <MessageSquare className="w-6 h-6 flex-shrink-0 mt-0.5" style={{ color: "var(--ink)" }} />
        <div>
          <h4 className="font-semibold">Break the Isolation — Send to Family</h4>
          <p className="text-sm text-[var(--muted)]">
            Scammers demand secrecy. Sending this to a trusted person breaks their control.
          </p>
        </div>
      </div>
      <div className="p-4 mb-3 rounded-xl" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <p className="text-base font-medium whitespace-pre-wrap">{message}</p>
      </div>
      <button
        onClick={onCopy}
        className="w-full px-6 py-3 btn-primary flex items-center justify-center gap-2"
      >
        <Copy className="w-4 h-4" />
        {copied ? "Copied ✓" : "Copy Family Alert"}
      </button>
    </div>
  );
}

function ReportingCard() {
  return (
    <div className="card p-5 animate-fade-in-up" style={{ animationDelay: "80ms" }}>
      <div className="flex items-start gap-3 mb-4">
        <AlertTriangle className="w-6 h-6 flex-shrink-0 mt-0.5" style={{ color: "var(--scam)" }} />
        <div>
          <h4 className="font-semibold">Report This Scam</h4>
          <p className="text-sm text-[var(--muted)]">
            Help protect others by reporting to Indian authorities
          </p>
        </div>
      </div>
      <div className="space-y-3">
        <a
          href="tel:1930"
          className="flex items-center gap-3 px-4 py-3 card rounded-xl hover:bg-[var(--surface)] transition-colors"
        >
          <Phone className="w-5 h-5" style={{ color: "var(--ink)" }} />
          <div>
            <p className="font-medium">Call National Cybercrime Helpline</p>
            <p className="text-sm text-[var(--muted)]">1930 (24/7 toll-free)</p>
          </div>
        </a>
        <a
          href="https://sancharsaathi.gov.in/chakshu/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 px-4 py-3 card rounded-xl hover:bg-[var(--surface)] transition-colors"
        >
          <ExternalLink className="w-5 h-5" style={{ color: "var(--ink)" }} />
          <div>
            <p className="font-medium">Report on Chakshu Portal</p>
            <p className="text-sm text-[var(--muted)]">sancharsaathi.gov.in/chakshu</p>
          </div>
        </a>
      </div>
    </div>
  );
}

function ResultsDashboard({ result, onNewAnalysis, onCopyFamilyAlert, copied }: {
  result: AnalysisResult;
  onNewAnalysis: () => void;
  onCopyFamilyAlert: () => void;
  copied: boolean;
}) {
  const isScam = result.verdict === "SCAM_HOOK";
  const isSuspicious = result.verdict === "SUSPICIOUS";
  const isSafe = result.verdict === "SAFE";

  const verdictDotClass = isScam ? "verdict-dot-scam" : isSuspicious ? "verdict-dot-suspicious" : "verdict-dot-safe";
  const verdictPillClass = isScam ? "verdict-pill-scam" : isSuspicious ? "verdict-pill-suspicious" : "verdict-pill-safe";
  const verdictLabel = isScam ? "SCAM HOOK" : isSuspicious ? "SUSPICIOUS" : "SAFE";
  const riskBarFillClass = isScam ? "risk-bar-fill-scam" : isSuspicious ? "risk-bar-fill-suspicious" : "risk-bar-fill-safe";

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* 01. Verdict & Score */}
      <div className="card-strong p-6">
        <div className="flex items-center gap-4 mb-4">
          <div className={`verdict-dot ${verdictDotClass}`}>
            <span className="sr-only">{verdictLabel}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              <span className={verdictPillClass}>{verdictLabel}</span>
              <span className="text-lg font-medium">{result.headline}</span>
            </div>
            <p className="text-sm text-[var(--muted)]">Risk Score: {result.riskScore}/100 • Source: {result.source}</p>
          </div>
        </div>

        <div className="risk-bar">
          <div className={`risk-bar-fill ${riskBarFillClass}`} style={{ width: `${result.riskScore}%` }} />
        </div>

        <p className="mt-4 text-base text-[var(--ink)] leading-relaxed">{result.summary}</p>
      </div>

      {/* 02. Why It Flagged (Hook Tactics) */}
      {result.hookTacticsDetected.length > 0 && (
        <div className="space-y-3" key="tactics">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" style={{ color: "var(--scam)" }} />
            Why It Flagged (Hook Tactics)
          </h3>
          <div className="space-y-3">
            {result.hookTacticsDetected.map((tactic, i) => (
              <TacticRow key={i} tactic={tactic} index={i} />
            ))}
          </div>
        </div>
      )}

      {/* 03. What To Do Right Now */}
      <div className="space-y-4" key="steps">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Shield className="w-5 h-5" style={{ color: "var(--ink)" }} />
          What To Do Right Now
        </h3>
        <div className="space-y-2">
          {result.immediateSteps.map((step, i) => (
            <StepRow key={i} step={step} index={i} />
          ))}
        </div>
      </div>

      {/* Family Alert */}
      <FamilyAlertCard message={result.familyAlertMessage} onCopy={onCopyFamilyAlert} copied={copied} />

      {/* Reporting for SCAM_HOOK/SUSPICIOUS */}
      {(isScam || isSuspicious) && <ReportingCard key="reporting-card" />}

      {/* New Analysis Button */}
      <button
        onClick={onNewAnalysis}
        className="w-full px-6 py-3 btn-secondary flex items-center justify-center gap-2"
      >
        <ChevronLeft className="w-4 h-4" />
        Analyze Another
      </button>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-center gap-4 p-8">
        <Loader2 className="w-10 h-10 animate-spin" style={{ color: "var(--ink)" }} />
        <div>
          <p className="text-lg font-medium">Analyzing for Hook scam tactics...</p>
          <p className="text-sm text-[var(--muted)]">Checking for Digital Arrest, fake authority, coercion patterns</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="card p-4">
          <p className="text-2xl font-bold">—</p>
          <p className="text-xs text-[var(--muted)]">Risk Score</p>
        </div>
        <div className="card p-4">
          <p className="text-2xl font-bold">—</p>
          <p className="text-xs text-[var(--muted)]">Verdict</p>
        </div>
        <div className="card p-4">
          <p className="text-2xl font-bold">—</p>
          <p className="text-xs text-[var(--muted)]">Source</p>
        </div>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="space-y-4 animate-fade-in-up">
      <div className="card-strong p-6" style={{ borderColor: "var(--scam)", background: "#FFF5F5" }}>
        <div className="flex items-center gap-3">
          <AlertCircle className="w-6 h-6" style={{ color: "var(--scam)" }} />
          <div>
            <h3 className="font-semibold" style={{ color: "var(--scam)" }}>Analysis Failed</h3>
            <p className="text-sm text-[var(--muted)]">{message}</p>
          </div>
        </div>
      </div>
      <button
        onClick={onRetry}
        className="w-full px-6 py-3 btn-primary"
      >
        Try Again
      </button>
    </div>
  );
}

function ReadyState() {
  return (
    <div className="card text-center py-12 animate-fade-in-up">
      <Shield className="w-16 h-16 mx-auto mb-4" style={{ color: "var(--muted)" }} />
      <h3 className="text-lg font-medium mb-2">Ready to Analyze</h3>
      <p className="text-[var(--muted)]">
        Select a demo above or paste your own suspicious content to get started
      </p>
    </div>
  );
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function HomePage() {
  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [textInput, setTextInput] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [compressedImage, setCompressedImage] = useState<CompressedImage | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Handle image compression
  const handleImageSelect = useCallback(async (file: File) => {
    setImageFile(file);
    try {
      const compressed = await compressImage(file);
      setCompressedImage(compressed);
    } catch (err) {
      console.error("Compression failed:", err);
      setError("Failed to compress image. Please try a different file.");
    }
  }, []);

  const handleImageRemove = useCallback(() => {
    setImageFile(null);
    setCompressedImage(null);
  }, []);

  // Handle audio selection
  const handleAudioSelect = useCallback((file: File) => {
    setAudioFile(file);
    setAudioPreview(URL.createObjectURL(file));
  }, []);

  const handleAudioRemove = useCallback(() => {
    setAudioFile(null);
    if (audioPreview) URL.revokeObjectURL(audioPreview);
    setAudioPreview(null);
  }, [audioPreview]);

  // Submit analysis
  const handleSubmit = useCallback(async () => {
    let payload: Record<string, unknown> = {};

    if (inputMode === "text") {
      if (!textInput.trim()) return;
      payload.text = textInput;
    } else if (inputMode === "image") {
      if (!compressedImage) return;
      payload.imageBase64 = compressedImage.base64;
      payload.imageMimeType = compressedImage.mimeType;
    } else if (inputMode === "audio") {
      if (!audioFile) return;
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(audioFile);
      });
      payload.audioBase64 = base64;
      payload.audioMimeType = audioFile.type;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);
    setCopied(false);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        const serverMessage = data?.message || data?.error || "Analysis failed";
        throw new Error(serverMessage);
      }

      // Map API response to flat JSON shape expected by UI
      const verdict = data.verdict as "SCAM_HOOK" | "SUSPICIOUS" | "SAFE";
      const tactics = Array.isArray(data.hookTacticsDetected) ? data.hookTacticsDetected : [];

      setResult({
        verdict,
        riskScore: typeof data.riskScore === "number" ? data.riskScore : 0,
        headline: data.headline || "Analysis complete",
        summary: data.summary || "",
        hookTacticsDetected: tactics.map((t: unknown) => {
          const tt = t as Record<string, unknown>;
          return {
            tactic: (tt.tactic as string) || "UNKNOWN",
            evidence: (tt.evidence as string) || "",
            explanation: (tt.whyItsFake as string) || (tt.explanation as string) || "",
          };
        }),
        immediateSteps: Array.isArray(data.immediateSteps) ? data.immediateSteps : [],
        familyAlertMessage: data.familyAlertMessage || "",
        source: data.source || "gemini",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error occurred");
    } finally {
      setIsLoading(false);
    }
  }, [inputMode, textInput, compressedImage, audioFile]);

  // Handle sample click
  const handleSampleClick = useCallback((sample: SamplePayload) => {
    setInputMode("text");
    setTextInput(sample.input.text || "");
    setResult(null);
    setError(null);
    setCopied(false);
    document.getElementById("input-area")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Copy family alert to clipboard
  const handleCopyFamilyAlert = useCallback(() => {
    if (result?.familyAlertMessage) {
      navigator.clipboard.writeText(result.familyAlertMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [result]);

  // Reset for new analysis
  const handleNewAnalysis = useCallback(() => {
    setResult(null);
    setTextInput("");
    setImageFile(null);
    setCompressedImage(null);
    setAudioFile(null);
    if (audioPreview) URL.revokeObjectURL(audioPreview);
    setAudioPreview(null);
    setError(null);
    setCopied(false);
    setInputMode("text");
    document.getElementById("input-area")?.scrollIntoView({ behavior: "smooth" });
  }, [audioPreview]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioPreview) URL.revokeObjectURL(audioPreview);
    };
  }, [audioPreview]);

  return (
    <div className="min-h-screen" style={{ background: "var(--canvas)" }}>
      {/* Top Bar */}
      <header className="border-b sticky top-0 z-50" style={{ borderColor: "var(--border)", background: "rgba(247,247,245,0.9)", backdropFilter: "blur(8px)" }}>
        <div className="container-main py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <Shield className="w-6 h-6" style={{ color: "var(--ink)" }} />
              <span className="font-semibold text-base">Fraud Shield</span>
              <span className="text-xs text-[var(--muted)]">— Stage 02: The Hook</span>
            </div>
            <a
              href="tel:1930"
              className="btn-ghost text-sm whitespace-nowrap"
            >
              <Phone className="w-4 h-4" />
              Call 1930
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container-main py-8 sm:py-12">
        {/* Demo Chips */}
        <section className="mb-8" aria-labelledby="samples-heading">
          <div className="flex items-center justify-between mb-4">
            <h2 id="samples-heading" className="text-xl font-semibold">Try Instant Demos</h2>
            <p className="text-sm text-[var(--muted)]">One-click test cases</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            {SAMPLES.map((sample) => (
              <DemoChip
                key={sample.id}
                sample={sample}
                onClick={() => handleSampleClick(sample)}
              />
            ))}
            {/* Check if arrest notice image exists for 4th chip */}
            <DemoChip
              sample={{
                id: "arrest-notice-image",
                title: "Arrest Notice Image",
                description: "Upload the fake arrest notice screenshot to analyze visual evidence",
                category: "fraud",
                riskLevel: "SCAM_HOOK",
                input: {},
                expectedOutput: { verdict: "SCAM_HOOK", minRiskScore: 80, maxRiskScore: 100, keyHookTactics: [] },
              }}
              onClick={() => {
                setInputMode("image");
                setResult(null);
                setError(null);
                setCopied(false);
                document.getElementById("input-area")?.scrollIntoView({ behavior: "smooth" });
              }}
            />
          </div>
        </section>

        {/* Input Area */}
        <section id="input-area" className="mb-8" aria-labelledby="input-heading">
          <h2 id="input-heading" className="text-xl font-semibold mb-6">Analyze Suspicious Content</h2>

          <div className="card-strong p-5 sm:p-6">
            {/* Input Tabs */}
            <InputTabs activeMode={inputMode} onChange={setInputMode} />

            {/* Input Content */}
            <div className="mt-5" role="region" aria-label={`${inputMode} input`}>
              {inputMode === "text" && (
                <TextInput
                  value={textInput}
                  onChange={setTextInput}
                  onSubmit={handleSubmit}
                  disabled={isLoading}
                  placeholder="Paste WhatsApp forward, SMS, email, call transcript, or describe the video call..."
                />
              )}
              {inputMode === "image" && (
                <ImageInput
                  onImageSelect={handleImageSelect}
                  onRemove={handleImageRemove}
                  compressedImage={compressedImage}
                  disabled={isLoading}
                />
              )}
              {inputMode === "audio" && (
                <AudioInput
                  onAudioSelect={handleAudioSelect}
                  onRemove={handleAudioRemove}
                  audioFile={audioFile}
                  audioPreview={audioPreview}
                  disabled={isLoading}
                />
              )}
            </div>

            {/* Error Display */}
            {error && (
              <div className="mt-4 p-4 rounded-xl" style={{ background: "#FFF5F5", border: "1px solid var(--scam)", color: "var(--scam)" }}>
                <p className="text-sm">{error}</p>
              </div>
            )}

            {/* Analyze Button (for non-text modes) */}
            {(inputMode === "image" || inputMode === "audio") && (
              <div className="mt-4">
                <button
                  onClick={handleSubmit}
                  disabled={isLoading || (inputMode === "image" && !compressedImage) || (inputMode === "audio" && !audioFile)}
                  className="w-full btn-primary flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Analyze Now
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Privacy line */}
            <p className="mt-4 text-center text-xs text-[var(--muted)]">
              No sign-up needed · Private check · Built for stressful moments
            </p>
          </div>
        </section>

        {/* Results Area */}
        <section aria-labelledby="results-heading" className="min-h-[200px]">
          <h2 id="results-heading" className="sr-only">Analysis Results</h2>

          <Suspense fallback={<LoadingState />}>
            {isLoading && <LoadingState />}
            {!isLoading && result && (
              <ResultsDashboard
                result={result}
                onNewAnalysis={handleNewAnalysis}
                onCopyFamilyAlert={handleCopyFamilyAlert}
                copied={copied}
              />
            )}
            {!isLoading && !result && <ReadyState />}
          </Suspense>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 border-t" style={{ borderColor: "var(--border)" }}>
        <div className="container-main text-center text-sm text-[var(--muted)] space-y-2">
          <p>Built for <strong>PromptWars x Quad Hackathon</strong> — Stage 02: The Hook Focus</p>
          <p>
            Not a substitute for official verification. Always confirm with your bank or official sources.
            <a href="https://sancharsaathi.gov.in/chakshu/" target="_blank" rel="noopener noreferrer" className="text-[var(--ink)] hover:underline ml-1">
              Report fraud →
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}