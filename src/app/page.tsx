"use client";

/**
 * Fraud Shield - Main Page Component (Stage 02: The Hook)
 *
 * Single-page responsive UI for "Digital Arrest", Fake Police/CBI,
 * and High-Pressure Coercion scam detection.
 * Designed for scared, rushed, non-tech-savvy Indian users.
 */

import { useState, useCallback, useRef, useEffect } from "react";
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
// TYPES - Updated for Stage 02 Hook Response Schema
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

interface VerdictConfig {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ReactNode;
}

const VERDICT_CONFIG: Record<string, VerdictConfig> = {
  SAFE: {
    label: "SAFE",
    color: "text-green-700 dark:text-green-300",
    bgColor: "bg-green-50 dark:bg-green-900/20",
    borderColor: "border-green-300 dark:border-green-800",
    icon: <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />,
  },
  SUSPICIOUS: {
    label: "SUSPICIOUS",
    color: "text-yellow-700 dark:text-yellow-300",
    bgColor: "bg-yellow-50 dark:bg-yellow-900/20",
    borderColor: "border-yellow-300 dark:border-yellow-800",
    icon: <AlertCircle className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />,
  },
  SCAM_HOOK: {
    label: "SCAM HOOK",
    color: "text-red-700 dark:text-red-300",
    bgColor: "bg-red-50 dark:bg-red-900/20",
    borderColor: "border-red-300 dark:border-red-800",
    icon: <XCircle className="w-6 h-6 text-red-600 dark:text-red-400" />,
  },
};

const TACTIC_SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: "bg-red-50 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800",
  HIGH: "bg-orange-50 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800",
  MEDIUM: "bg-yellow-50 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800",
  LOW: "bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-700",
};

// ============================================================================
// COMPONENTS
// ============================================================================

function SampleCard({ sample, onClick }: { sample: SamplePayload; onClick: () => void }) {
  const info = sampleDisplayInfo[sample.id as keyof typeof sampleDisplayInfo];

  return (
    <button
      onClick={onClick}
      className={`group relative p-5 rounded-2xl border-2 transition-all duration-200 hover:shadow-lg hover:-translate-y-1 ${
        sample.category === "fraud"
          ? "border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20"
          : "border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20"
      }`}
      aria-label={`Try sample: ${sample.title}`}
    >
      <div className="flex items-start gap-4">
        <div className={`p-3 rounded-xl ${info.badgeColor} flex-shrink-0`}>
          <span className="text-2xl" aria-hidden="true">{info.icon}</span>
        </div>
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">{sample.title}</h3>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${info.badgeColor}`}>
              {info.badge}
            </span>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">{sample.description}</p>
        </div>
        <Zap className="w-5 h-5 text-gray-400 group-hover:text-primary transition-colors" />
      </div>
    </button>
  );
}

function InputTabs({ activeMode, onChange }: { activeMode: InputMode; onChange: (mode: InputMode) => void }) {
  const tabs: Array<{ id: InputMode; label: string; icon: React.ReactNode }> = [
    { id: "text", label: "Text/Chat", icon: <FileText className="w-4 h-4" /> },
    { id: "image", label: "Screenshot", icon: <Image className="w-4 h-4" /> },
    { id: "audio", label: "Voice Note", icon: <Mic className="w-4 h-4" /> },
  ];

  return (
    <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
            activeMode === tab.id
              ? "bg-white dark:bg-gray-900 shadow-md text-primary"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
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
        className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-y transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Paste suspicious message, WhatsApp forward, SMS, email, URL, or describe a call..."
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {value.length} / 50,000 characters
        </span>
        <button
          onClick={onSubmit}
          disabled={disabled || !value.trim()}
          className="px-6 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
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
        <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
          <img
            src={`data:image/jpeg;base64,${compressedImage.base64}`}
            alt="Compressed preview"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
            <button
              onClick={onRemove}
              disabled={disabled}
              className="p-3 bg-white/90 dark:bg-gray-800/90 rounded-full hover:bg-white dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              aria-label="Remove image"
            >
              <Trash2 className="w-5 h-5 text-red-600" />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
          <span>
            {formatFileSize(compressedImage.originalSize)} → {formatFileSize(compressedImage.compressedSize)} ({compressedImage.width}×{compressedImage.height})
          </span>
          <button
            onClick={handleClick}
            disabled={disabled}
            className="text-primary hover:underline text-sm font-medium"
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
        className="w-full aspect-video border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-800/50 flex flex-col items-center justify-center gap-3 text-gray-600 dark:text-gray-400 hover:border-primary hover:text-primary hover:bg-primary/5 dark:hover:bg-primary/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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
        <div className="bg-gray-100 dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 dark:bg-primary/20 rounded-xl">
              <Mic className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 dark:text-gray-100 truncate">{audioFile.name}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {formatFileSize(audioFile.size)} • {audioFile.type}
              </p>
            </div>
            <button
              onClick={onRemove}
              disabled={disabled}
              className="p-2 text-gray-400 hover:text-red-600 transition-colors disabled:opacity-50"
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
          className="text-primary hover:underline text-sm font-medium"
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
        className="w-full py-8 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-800/50 flex flex-col items-center justify-center gap-3 text-gray-600 dark:text-gray-400 hover:border-primary hover:text-primary hover:bg-primary/5 dark:hover:bg-primary/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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

function HookTacticCard({ tactic }: { tactic: HookTactic }) {
  // All Hook tactics are treated as HIGH/CRITICAL severity for display
  return (
    <div className="flex items-start gap-3 p-4 rounded-xl border bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
      <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/50 flex items-center justify-center">
        <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className="font-medium text-gray-900 dark:text-gray-100">{tactic.tactic.replace(/_/g, " ")}</span>
          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300">
            HOOK TACTIC
          </span>
        </div>
        <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">Evidence: <span className="font-mono bg-white dark:bg-gray-800 px-1.5 py-0.5 rounded text-red-700 dark:text-red-300">"{tactic.evidence}"</span></p>
        <p className="text-sm text-gray-600 dark:text-gray-400 bg-white/50 dark:bg-gray-800/50 p-3 rounded-lg border border-gray-200 dark:border-gray-700">
          Why it's fake: {tactic.whyItsFake}
        </p>
      </div>
    </div>
  );
}

function ActionStep({ step, index }: { step: string; index: number }) {
  return (
    <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700">
      <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-lg font-bold">
        {index + 1}
      </span>
      <p className="text-gray-900 dark:text-gray-100 text-base">{step}</p>
    </div>
  );
}

function FamilyAlertCard({ message, onCopy }: { message: string; onCopy: () => void }) {
  if (!message) return null;

  return (
    <div className="p-5 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-200 dark:border-blue-800">
      <div className="flex items-start gap-3 mb-4">
        <MessageSquare className="w-6 h-6 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-gray-100">Break the Isolation — Send to Family</h4>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Scammers demand secrecy. Sending this to a trusted person breaks their control.
          </p>
        </div>
      </div>
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-blue-200 dark:border-blue-800 mb-3">
        <p className="text-gray-900 dark:text-gray-100 text-base font-medium whitespace-pre-wrap">{message}</p>
      </div>
      <button
        onClick={onCopy}
        className="w-full px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
      >
        <Copy className="w-4 h-4" />
        Copy Alert to Send to Family
      </button>
    </div>
  );
}

function ReportingCard() {
  return (
    <div className="p-5 bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20 rounded-2xl border border-red-200 dark:border-red-800">
      <div className="flex items-start gap-3 mb-4">
        <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-gray-100">Report This Scam</h4>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Help protect others by reporting to Indian authorities
          </p>
        </div>
      </div>
      <div className="space-y-3">
        <a
          href="tel:1930"
          className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-primary transition-colors"
        >
          <Phone className="w-5 h-5 text-primary" />
          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100">Call National Cybercrime Helpline</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">1930 (24/7 toll-free)</p>
          </div>
        </a>
        <a
          href="https://sancharsaathi.gov.in/chakshu/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-primary transition-colors"
        >
          <ExternalLink className="w-5 h-5 text-primary" />
          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100">Report on Chakshu Portal</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">sancharsaathi.gov.in/chakshu</p>
          </div>
        </a>
      </div>
    </div>
  );
}

function ResultsDashboard({ result, onNewAnalysis, onCopyFamilyAlert }: { result: AnalysisResult; onNewAnalysis: () => void; onCopyFamilyAlert: () => void }) {
  const config = VERDICT_CONFIG[result.verdict];
  const isScam = result.verdict === "SCAM_HOOK";
  const isSuspicious = result.verdict === "SUSPICIOUS";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Verdict Header - Impossible to misread */}
      <div className={`rounded-2xl border p-6 ${config.bgColor} ${config.borderColor}`}>
        <div className="flex items-center gap-4">
          <div className={`p-4 rounded-2xl ${config.bgColor} ${config.borderColor}`}>
            {config.icon}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className={`text-2xl sm:text-3xl font-bold ${config.color}`}>{config.label}</h2>
            <p className={`text-lg font-medium ${config.color} mt-1`}>{result.headline}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Risk Score: {result.riskScore}/100 • Confidence: {Math.round(result.confidence * 100)}%</p>
          </div>
        </div>
      </div>

      {/* Hook Tactics Detected */}
      {result.hookTacticsDetected.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            Hook Tactics Detected ({result.hookTacticsDetected.length})
          </h3>
          <div className="space-y-3">
            {result.hookTacticsDetected.map((tactic, i) => (
              <HookTacticCard key={i} tactic={tactic} />
            ))}
          </div>
        </div>
      )}

      {/* Immediate Steps - Exactly 3 */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          What To Do Right Now
        </h3>
        <div className="space-y-2">
          {result.immediateSteps.map((step, i) => (
            <ActionStep key={i} step={step} index={i} />
          ))}
        </div>
      </div>

      {/* Family Alert - One-click copy */}
      <FamilyAlertCard message={result.familyAlertMessage} onCopy={onCopyFamilyAlert} />

      {/* Reporting */}
      {(isScam || isSuspicious) && <ReportingCard />}

      {/* New Analysis Button */}
      <button
        onClick={onNewAnalysis}
        className="w-full px-6 py-3 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl font-medium hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex items-center justify-center gap-2"
      >
        <ChevronLeft className="w-4 h-4" />
        Analyze Another
      </button>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-center gap-4 p-8">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
        <div>
          <p className="text-lg font-medium text-gray-900 dark:text-gray-100">Analyzing for Hook scam tactics...</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Checking for Digital Arrest, fake authority, coercion patterns</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">—</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Risk Score</p>
        </div>
        <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">—</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Verdict</p>
        </div>
        <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">—</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Confidence</p>
        </div>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="space-y-4 animate-fade-in">
      <div className="p-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-6 h-6 text-red-600" />
          <div>
            <h3 className="font-semibold text-red-800 dark:text-red-200">Analysis Failed</h3>
            <p className="text-sm text-red-700 dark:text-red-300">{message}</p>
          </div>
        </div>
      </div>
      <button
        onClick={onRetry}
        className="w-full px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
      >
        Try Again
      </button>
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
      // Convert audio to base64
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
        throw new Error(data.message || "Analysis failed");
      }

      setResult(data);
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
    // Scroll to input area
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
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Hero Section - Stage 02 Focus */}
      <header className="relative overflow-hidden bg-gradient-to-br from-red-600 via-red-700 to-red-900 text-white">
        <div className="absolute inset-0 bg-[url(&#39;data:image/svg+xml,%3Csvg width=%2760%27 height=%2760%27 viewBox=%270 0 60 60%27 xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cg fill=%27none%27 fill-rule=%27evenodd%27%3E%3Cg fill=%27%2523ffffff%27 fill-opacity=%270.03%27%3E%3Cpath d=%27M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z%27/%3E%3C/g%3E%3C/g%3E%3C/svg%27&#39;)] opacity-50" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-6">
              <Shield className="w-4 h-4" />
              <span className="text-sm font-medium">PromptWars x Quad Hackathon</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight mb-4">
              Fraud Shield
            </h1>
            <p className="text-xl sm:text-2xl text-white/90 mb-4 max-w-2xl leading-relaxed">
              Stage 02: The Hook — Digital Arrest & Coercion Shield
            </p>
            <p className="text-lg text-white/80 mb-8 max-w-2xl">
              Scared? Rushed? Pressured by "CBI", "Police", or "Customs"? Paste the message, screenshot, or audio. Get calm, clear steps in seconds.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-4 py-2 bg-white/10 backdrop-blur-sm rounded-xl border border-white/20 text-sm font-medium">
                <Star className="w-4 h-4 inline mr-1" /> Multimodal: Text + Screenshot + Voice
              </span>
              <span className="px-4 py-2 bg-white/10 backdrop-blur-sm rounded-xl border border-white/20 text-sm font-medium">
                <Shield className="w-4 h-4 inline mr-1" /> 1930 & Chakshu Ready
              </span>
              <span className="px-4 py-2 bg-white/10 backdrop-blur-sm rounded-xl border border-white/20 text-sm font-medium">
                <MessageSquare className="w-4 h-4 inline mr-1" /> One-Copy Family Alert
              </span>
            </div>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-gray-50 dark:from-gray-900 to-transparent" />
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 -mt-16 relative z-10">
        {/* Sample Cards */}
        <section className="mb-12" aria-labelledby="samples-heading">
          <div className="flex items-center justify-between mb-6">
            <h2 id="samples-heading" className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              Try Instant Demos
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">One-click test cases for judges</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SAMPLES.map((sample) => (
              <SampleCard key={sample.id} sample={sample} onClick={() => handleSampleClick(sample)} />
            ))}
          </div>
        </section>

        {/* Input Area */}
        <section id="input-area" className="mb-12" aria-labelledby="input-heading">
          <h2 id="input-heading" className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">
            Analyze Suspicious Content
          </h2>

          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 sm:p-8">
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
              <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
                <p className="text-red-800 dark:text-red-200 text-sm">{error}</p>
              </div>
            )}
          </div>
        </section>

        {/* Results Area */}
        <section aria-labelledby="results-heading" className="min-h-[300px]">
          <h2 id="results-heading" className="sr-only">Analysis Results</h2>

          {isLoading && <LoadingState />}
          {!isLoading && result && (
            <ResultsDashboard
              result={result}
              onNewAnalysis={handleNewAnalysis}
              onCopyFamilyAlert={handleCopyFamilyAlert}
            />
          )}
          {!isLoading && !result && (
            <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700">
              <Shield className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">Ready to Analyze</h3>
              <p className="text-gray-500 dark:text-gray-400">
                Select a demo above or paste your own suspicious content to get started
              </p>
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-gray-200 dark:border-gray-800 mt-16">
        <div className="max-w-7xl mx-auto text-center text-sm text-gray-500 dark:text-gray-400 space-y-2">
          <p>Built for <strong>PromptWars x Quad Hackathon</strong> — Stage 02: The Hook Focus</p>
          <p>
            Not a substitute for official verification. Always confirm with your bank or official sources.
            <a href="https://sancharsaathi.gov.in/chakshu/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline ml-1">
              Report fraud →
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}