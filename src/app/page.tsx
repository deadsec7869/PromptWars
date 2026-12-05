"use client";

/**
 * Fraud Shield - Main Page Component (Stage 02: The Hook)
 *
 * 3D Spatial UI with Three.js Shield Scene and frosted-glass cards.
 * Single-page responsive UI for "Digital Arrest", Fake Police/CBI,
 * and High-Pressure Coercion scam detection.
 * Designed for scared, rushed, non-tech-savvy Indian users.
 */

import { useState, useCallback, useRef, useEffect, Suspense } from "react";
import dynamic from "next/dynamic";
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  FileText,
  Image,
  Mic,
  Loader2,
  Send,
  Trash2,
  Copy,
  ExternalLink,
  AlertCircle,
  Star,
  Zap,
  Phone,
  MessageSquare,
  ChevronLeft,
} from "lucide-react";
import { SAMPLES, SamplePayload, sampleDisplayInfo } from "@/lib/samples";
import { compressImage, CompressedImage, isSupportedImage, formatFileSize } from "@/lib/compressImage";

// ============================================================================
// DYNAMIC IMPORTS FOR 3D COMPONENTS (SSR disabled)
// ============================================================================

const ShieldScene3D = dynamic(() => import("@/components/ShieldScene3D"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 -z-10" aria-hidden="true" />,
});

const TiltGlassCard = dynamic(() => import("@/components/TiltGlassCard"), {
  ssr: false,
  loading: () => (
    <div className="glass-card p-5 animate-pulse" style={{ minHeight: "120px" }} />
  ),
});

// ============================================================================
// TYPES - Stage 02 Hook Response Schema
// ============================================================================

interface HookTactic {
  tactic: string;
  evidence: string;
  whyItsFake: string;
}

interface AnalysisResult {
  verdict: "SCAM_HOOK" | "SUSPICIOUS" | "SAFE";
  riskScore: number;
  headline: string;
  hookTacticsDetected: HookTactic[];
  immediateSteps: string[];
  familyAlertMessage: string;
  confidence: number;
}

type InputMode = "text" | "image" | "audio";

// ============================================================================
// COMPONENTS
// ============================================================================

function SampleCard({ sample, onClick }: { sample: SamplePayload; onClick: () => void }) {
  const info = sampleDisplayInfo[sample.id as keyof typeof sampleDisplayInfo];
  const isFraud = sample.category === "fraud";

  return (
    <TiltGlassCard
      intensity={0.4}
      borderIntensity={0.5}
      onClick={onClick}
      aria-label={`Try sample: ${sample.title}`}
      className={`p-5 ${isFraud ? "border-red-500/30" : "border-emerald-500/30"} group`}
    >
      <div className="flex items-start gap-4">
        <div className={`p-3 rounded-xl flex-shrink-0 ${isFraud ? "bg-red-500/20" : "bg-emerald-500/20"}`}>
          <span className="text-2xl" aria-hidden="true">{info.icon}</span>
        </div>
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-slate-100">{sample.title}</h3>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${isFraud ? "bg-red-500/30 text-red-300" : "bg-emerald-500/30 text-emerald-300"}`}>
              {info.badge}
            </span>
          </div>
          <p className="text-sm text-slate-400 line-clamp-2">{sample.description}</p>
        </div>
        <Zap className="w-5 h-5 text-slate-500 group-hover:text-cyan-400 transition-colors" />
      </div>
    </TiltGlassCard>
  );
}

function InputTabs({ activeMode, onChange }: { activeMode: InputMode; onChange: (mode: InputMode) => void }) {
  const tabs: Array<{ id: InputMode; label: string; icon: React.ReactNode }> = [
    { id: "text", label: "Text/Chat", icon: <FileText className="w-4 h-4" /> },
    { id: "image", label: "Screenshot", icon: <Image className="w-4 h-4" /> },
    { id: "audio", label: "Voice Note", icon: <Mic className="w-4 h-4" /> },
  ];

  return (
    <div className="flex gap-1 p-1 bg-slate-900/50 rounded-xl border border-slate-700/50">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
            activeMode === tab.id
              ? "bg-slate-800/80 text-cyan-400 shadow-lg"
              : "text-slate-400 hover:text-slate-100"
          }`}
          aria-selected={activeMode === tab.id}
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
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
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
        <span className="text-xs text-slate-500">
          {value.length} / 50,000 characters
        </span>
        <button
          onClick={onSubmit}
          disabled={disabled || !value.trim()}
          className="btn-primary flex items-center gap-2"
        >
          <Send className="w-4 h-4" />
          Analyze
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
        <div className="relative aspect-video rounded-xl overflow-hidden glass-card border-slate-700/50">
          <img
            src={`data:image/jpeg;base64,${compressedImage.base64}`}
            alt="Compressed preview"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
            <button
              onClick={onRemove}
              disabled={disabled}
              className="p-3 glass-card rounded-full hover:bg-white/10 transition-colors disabled:opacity-50"
              aria-label="Remove image"
            >
              <Trash2 className="w-5 h-5 text-red-400" />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm text-slate-400">
          <span>
            {formatFileSize(compressedImage.originalSize)} → {formatFileSize(compressedImage.compressedSize)} ({compressedImage.width}×{compressedImage.height})
          </span>
          <button
            onClick={handleClick}
            disabled={disabled}
            className="text-cyan-400 hover:underline text-sm font-medium"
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
        className="w-full aspect-video border-2 border-dashed border-slate-700/50 rounded-xl glass-card flex flex-col items-center justify-center gap-3 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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
        <div className="glass-card p-4 border-slate-700/50">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-cyan-500/10 rounded-xl">
              <Mic className="w-6 h-6 text-cyan-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-100 truncate">{audioFile.name}</p>
              <p className="text-sm text-slate-500">
                {formatFileSize(audioFile.size)} • {audioFile.type}
              </p>
            </div>
            <button
              onClick={onRemove}
              disabled={disabled}
              className="p-2 text-slate-500 hover:text-red-400 transition-colors disabled:opacity-50"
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
          className="text-cyan-400 hover:underline text-sm font-medium"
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
        className="w-full py-8 border-2 border-dashed border-slate-700/50 rounded-xl glass-card flex flex-col items-center justify-center gap-3 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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

function HookTacticCard({ tactic, index }: { tactic: HookTactic; index: number }) {
  return (
    <TiltGlassCard
      intensity={0.3}
      borderIntensity={0.4}
      className="hook-tactic-card p-4 stagger-{index + 1}"
      key={index}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center">
          <AlertTriangle className="w-4 h-4 text-red-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-medium text-slate-100">{tactic.tactic.replace(/_/g, " ")}</span>
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-red-500/30 text-red-300">
              HOOK TACTIC
            </span>
          </div>
          <p className="text-sm text-slate-300 mb-2">Evidence: <span className="font-mono bg-slate-900/50 px-1.5 py-0.5 rounded text-red-300">"{tactic.evidence}"</span></p>
          <p className="text-sm text-slate-400 bg-slate-900/30 p-3 rounded-lg border border-slate-700/50">
            Why it's fake: {tactic.whyItsFake}
          </p>
        </div>
      </div>
    </TiltGlassCard>
  );
}

function ActionStep({ step, index }: { step: string; index: number }) {
  return (
    <div className="action-step-card glass-card stagger-{index + 1}" key={index}>
      <span className="flex-shrink-0 w-8 h-8 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-lg font-bold">
        {index + 1}
      </span>
      <p className="text-slate-100 text-base">{step}</p>
    </div>
  );
}

function FamilyAlertCard({ message, onCopy, copied }: { message: string; onCopy: () => void; copied: boolean }) {
  if (!message) return null;

  return (
    <div className="family-alert-card stagger-1" key="family-alert">
      <div className="flex items-start gap-3 mb-4">
        <MessageSquare className="w-6 h-6 text-cyan-400 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-slate-100">Break the Isolation — Send to Family</h4>
          <p className="text-sm text-slate-400">
            Scammers demand secrecy. Sending this to a trusted person breaks their control.
          </p>
        </div>
      </div>
      <div className="glass-card p-4 rounded-xl mb-3 border-cyan-500/30">
        <p className="text-slate-100 text-base font-medium whitespace-pre-wrap">{message}</p>
      </div>
      <button
        onClick={onCopy}
        className="w-full px-6 py-3 bg-cyan-500 text-slate-950 rounded-xl font-medium hover:bg-cyan-400 transition-colors flex items-center justify-center gap-2"
      >
        <Copy className="w-4 h-4" />
        {copied ? "Copied!" : "Copy Alert to Send to Family"}
      </button>
    </div>
  );
}

function ReportingCard() {
  return (
    <div className="reporting-card stagger-1" key="reporting">
      <div className="flex items-start gap-3 mb-4">
        <AlertTriangle className="w-6 h-6 text-red-400 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-slate-100">Report This Scam</h4>
          <p className="text-sm text-slate-400">
            Help protect others by reporting to Indian authorities
          </p>
        </div>
      </div>
      <div className="space-y-3">
        <a
          href="tel:1930"
          className="flex items-center gap-3 px-4 py-3 glass-card rounded-xl border-slate-700/50 hover:border-cyan-500/50 transition-colors"
        >
          <Phone className="w-5 h-5 text-cyan-400" />
          <div>
            <p className="font-medium text-slate-100">Call National Cybercrime Helpline</p>
            <p className="text-sm text-slate-400">1930 (24/7 toll-free)</p>
          </div>
        </a>
        <a
          href="https://sancharsaathi.gov.in/chakshu/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 px-4 py-3 glass-card rounded-xl border-slate-700/50 hover:border-cyan-500/50 transition-colors"
        >
          <ExternalLink className="w-5 h-5 text-cyan-400" />
          <div>
            <p className="font-medium text-slate-100">Report on Chakshu Portal</p>
            <p className="text-sm text-slate-400">sancharsaathi.gov.in/chakshu</p>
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

  const verdictClasses = {
    SCAM_HOOK: "verdict-scam-hook",
    SUSPICIOUS: "verdict-suspicious",
    SAFE: "verdict-safe",
  };

  const verdictLabels = {
    SCAM_HOOK: "SCAM HOOK",
    SUSPICIOUS: "SUSPICIOUS",
    SAFE: "SAFE",
  };

  const verdictIcons = {
    SCAM_HOOK: <XCircle className="w-6 h-6" />,
    SUSPICIOUS: <AlertCircle className="w-6 h-6" />,
    SAFE: <CheckCircle className="w-6 h-6" />,
  };

  const verdictColors = {
    SCAM_HOOK: "text-red-400",
    SUSPICIOUS: "text-amber-400",
    SAFE: "text-emerald-400",
  };

  const verdictBg = {
    SCAM_HOOK: "bg-red-500/10 border-red-500/30",
    SUSPICIOUS: "bg-amber-500/10 border-amber-500/30",
    SAFE: "bg-emerald-500/10 border-emerald-500/30",
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Verdict Header - Impossible to misread */}
      <div className={`glass-card-strong p-6 ${verdictBg[result.verdict]} stagger-1`}>
        <div className="flex items-center gap-4">
          <div className={`p-4 rounded-2xl ${verdictBg[result.verdict]}`}>
            {verdictIcons[result.verdict]}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              <span className={verdictClasses[result.verdict]}>{verdictLabels[result.verdict]}</span>
              <span className={`text-lg font-medium ${verdictColors[result.verdict]}`}>{result.headline}</span>
            </div>
            <p className="text-slate-400 text-sm">Risk Score: {result.riskScore}/100 • Confidence: {Math.round(result.confidence * 100)}%</p>
          </div>
        </div>
      </div>

      {/* Hook Tactics Detected */}
      {result.hookTacticsDetected.length > 0 && (
        <div className="space-y-4 stagger-2" key="tactics">
          <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            Hook Tactics Detected ({result.hookTacticsDetected.length})
          </h3>
          <div className="space-y-3">
            {result.hookTacticsDetected.map((tactic, i) => (
              <HookTacticCard key={i} tactic={tactic} index={i} />
            ))}
          </div>
        </div>
      )}

      {/* Immediate Steps - Exactly 3 */}
      <div className="space-y-4 stagger-3" key="steps">
        <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
          <Zap className="w-5 h-5 text-cyan-400" />
          What To Do Right Now
        </h3>
        <div className="space-y-2">
          {result.immediateSteps.map((step, i) => (
            <ActionStep key={i} step={step} index={i} />
          ))}
        </div>
      </div>

      {/* Family Alert - One-click copy */}
      <FamilyAlertCard message={result.familyAlertMessage} onCopy={onCopyFamilyAlert} copied={copied} />

      {/* Reporting */}
      {(isScam || isSuspicious) && <ReportingCard key="reporting-card" />}

      {/* New Analysis Button */}
      <button
        onClick={onNewAnalysis}
        className="w-full px-6 py-3 glass-card rounded-xl font-medium hover:bg-slate-800/50 transition-colors flex items-center justify-center gap-2 stagger-4"
      >
        <ChevronLeft className="w-4 h-4" />
        Analyze Another
      </button>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-6 animate-fade-in stagger-1">
      <div className="flex items-center justify-center gap-4 p-8">
        <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
        <div>
          <p className="text-lg font-medium text-slate-100">Analyzing for Hook scam tactics...</p>
          <p className="text-sm text-slate-500">Checking for Digital Arrest, fake authority, coercion patterns</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="glass-card p-4">
          <p className="text-2xl font-bold text-slate-100">—</p>
          <p className="text-xs text-slate-500">Risk Score</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-2xl font-bold text-slate-100">—</p>
          <p className="text-xs text-slate-500">Verdict</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-2xl font-bold text-slate-100">—</p>
          <p className="text-xs text-slate-500">Confidence</p>
        </div>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="space-y-4 animate-fade-in stagger-1">
      <div className="glass-card-strong p-6 bg-red-500/10 border-red-500/30">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-6 h-6 text-red-400" />
          <div>
            <h3 className="font-semibold text-red-300">Analysis Failed</h3>
            <p className="text-sm text-red-400">{message}</p>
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
    <div className="text-center py-16 glass-card stagger-1">
      <Shield className="w-16 h-16 text-slate-600 mx-auto mb-4" />
      <h3 className="text-lg font-medium text-slate-100 mb-2">Ready to Analyze</h3>
      <p className="text-slate-500">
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
  const [shieldStatus, setShieldStatus] = useState<"idle" | "analyzing" | "SCAM_HOOK" | "SUSPICIOUS" | "SAFE">("idle");

  // Sync shield status with analysis state
  useEffect(() => {
    if (isLoading) {
      setShieldStatus("analyzing");
    } else if (result) {
      setShieldStatus(result.verdict);
    } else {
      setShieldStatus("idle");
    }
  }, [isLoading, result]);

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
        // Display server's error message instead of generic string
        const serverMessage = data?.message || data?.error || "Analysis failed";
        throw new Error(serverMessage);
      }

      // Safe parsing with optional chaining and defaults
      setResult({
        verdict: data?.verdict ?? "SAFE",
        riskScore: data?.riskScore ?? 0,
        headline: data?.headline ?? "Analysis complete",
        hookTacticsDetected: Array.isArray(data?.hookTacticsDetected) ? data.hookTacticsDetected : [],
        immediateSteps: Array.isArray(data?.immediateSteps) ? data.immediateSteps : [],
        familyAlertMessage: data?.familyAlertMessage ?? "",
        confidence: data?.confidence ?? 0.5,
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
    <div className="min-h-screen relative bg-slate-950 text-slate-100 overflow-x-hidden">
      {/* 3D Shield Scene - Full viewport background */}
      <ShieldScene3D status={shieldStatus} />

      {/* Subtle vignette overlay for text contrast */}
      <div className="fixed inset-0 -z-10 bg-gradient-to-b from-slate-950/80 via-transparent to-slate-950/60" aria-hidden="true" />

      {/* Hero Section - Stage 02 Focus */}
      <header className="relative z-10 px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-32">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl stagger-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card border-cyan-500/30 mb-6 stagger-2">
              <Shield className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-medium text-slate-200">PromptWars x Quad Hackathon</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight mb-4 stagger-3">
              Fraud Shield
            </h1>
            <p className="text-xl sm:text-2xl text-cyan-300 mb-4 max-w-2xl leading-relaxed stagger-4">
              Stage 02: The Hook — Digital Arrest &amp; Coercion Shield
            </p>
            <p className="text-lg text-slate-300 mb-8 max-w-2xl stagger-5">
              Scared? Rushed? Pressured by "CBI", "Police", or "Customs"? Paste the message, screenshot, or audio. Get calm, clear steps in seconds.
            </p>
            <div className="flex flex-wrap items-center gap-3 stagger-6">
              <span className="px-4 py-2 glass-card border-cyan-500/30 text-sm font-medium">
                <Star className="w-4 h-4 inline mr-1 text-cyan-400" /> Multimodal: Text + Screenshot + Voice
              </span>
              <span className="px-4 py-2 glass-card border-emerald-500/30 text-sm font-medium">
                <Shield className="w-4 h-4 inline mr-1 text-emerald-400" /> 1930 &amp; Chakshu Ready
              </span>
              <span className="px-4 py-2 glass-card border-cyan-500/30 text-sm font-medium">
                <MessageSquare className="w-4 h-4 inline mr-1 text-cyan-400" /> One-Copy Family Alert
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24">
        {/* Sample Cards - Prominent above fold */}
        <section className="mb-12" aria-labelledby="samples-heading">
          <div className="flex items-center justify-between mb-6 stagger-1">
            <h2 id="samples-heading" className="text-2xl font-bold text-slate-100">
              Try Instant Demos
            </h2>
            <p className="text-sm text-slate-500">One-click test cases for judges</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger-2">
            {SAMPLES.map((sample, index) => (
              <SampleCard
                key={sample.id}
                sample={sample}
                onClick={() => handleSampleClick(sample)}
              />
            ))}
          </div>
        </section>

        {/* Input Area */}
        <section id="input-area" className="mb-12" aria-labelledby="input-heading">
          <h2 id="input-heading" className="text-2xl font-bold text-slate-100 mb-6 stagger-1">
            Analyze Suspicious Content
          </h2>

          <div className="glass-card-strong p-6 sm:p-8 stagger-2">
            {/* Input Tabs */}
            <InputTabs activeMode={inputMode} onChange={setInputMode} />

            {/* Input Content */}
            <div className="mt-6" role="region" aria-label={`${inputMode} input`}>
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
              <div className="mt-4 glass-card p-4 bg-red-500/10 border-red-500/30">
                <p className="text-red-300 text-sm">{error}</p>
              </div>
            )}
          </div>
        </section>

        {/* Results Area */}
        <section aria-labelledby="results-heading" className="min-h-[300px]">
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
      <footer className="relative z-10 py-8 px-4 border-t border-slate-800">
        <div className="max-w-7xl mx-auto text-center text-sm text-slate-500 space-y-2">
          <p>Built for <strong>PromptWars x Quad Hackathon</strong> — Stage 02: The Hook Focus</p>
          <p>
            Not a substitute for official verification. Always confirm with your bank or official sources.
            <a href="https://sancharsaathi.gov.in/chakshu/" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline ml-1">
              Report fraud →
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}