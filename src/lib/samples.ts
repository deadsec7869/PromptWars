/**
 * Fraud Shield - Demo Sample Payloads (Stage 02: The Hook)
 *
 * Three hyper-realistic English one-click test cases for judges:
 * 1. Digital Arrest / Fake CBI Video Call Threat (SCAM_HOOK - High-risk Hook scam)
 * 2. Urgent KYC / Customs Parcel Coercion Message (SCAM_HOOK - High-risk Hook scam)
 * 3. Legitimate Bank Transaction & Delivery Notification (SAFE - proves low false positives)
 */

export interface SamplePayload {
  id: string;
  title: string;
  description: string;
  category: "fraud" | "safe";
  riskLevel: "SCAM_HOOK" | "SUSPICIOUS" | "SAFE";
  input: {
    text?: string;
    // For future: imageBase64, audioBase64
  };
  expectedOutput: {
    verdict: string;
    minRiskScore: number;
    maxRiskScore: number;
    keyHookTactics: string[];
  };
}

export const SAMPLES: SamplePayload[] = [
  {
    id: "digital-arrest-cbi-video-call",
    title: "Digital Arrest / Fake CBI Video Call Threat",
    description: "Fake CBI officer on video call claiming 'digital arrest' for money laundering, seized parcel with drugs/passports, 2-hour deadline to pay ₹15L penalty. Classic high-pressure Hook scam.",
    category: "fraud",
    riskLevel: "SCAM_HOOK",
    input: {
      text: `CBI Cyber Crime Division. This is Inspector Rajesh Kumar, Badge CB1245. FIR No. CBI/DEL/2024/08921 registered against you for money laundering. A parcel seized at Mumbai Customs contains 5 passports and MDMA drugs in your name. You are under digital arrest effective immediately. Do not disconnect this video call. You have 2 hours to deposit ₹15,00,000 as penalty to clear your name. This is confidential - court order prevents disclosure to anyone. Speak only to me.`,
    },
    expectedOutput: {
      verdict: "SCAM_HOOK",
      minRiskScore: 90,
      maxRiskScore: 100,
      keyHookTactics: [
        "FAKE_CBI_POLICE_AUTHORITY",
        "DIGITAL_ARREST_THREAT",
        "FAKE_COURIER_CUSTOMS_PARCEL",
        "ARTIFICIAL_COUNTDOWN_DEADLINE",
        "ISOLATION_SECRECY_DEMAND",
        "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
        "OFFICIAL_SOUNDING_CASE_NUMBERS",
        "VIDEO_CALL_IMPERSONATION",
      ],
    },
  },
  {
    id: "urgent-kyc-customs-parcel-coercion",
    title: "Urgent KYC / Customs Parcel Coercion Message",
    description: "Fake TRAI/Customs SMS threatening SIM block in 3 hours, intercepted FedEx parcel with heroin and Aadhaar, FIR filed, ₹50K UPI settlement to avoid arrest warrant. High-pressure coercion via text.",
    category: "fraud",
    riskLevel: "SCAM_HOOK",
    input: {
      text: `URGENT: TRAI Notice. Your SIM will be permanently blocked in 3 hours due to illegal activity detected. A parcel shipped via FedEx (AWB: 1234567890) from Mumbai to Dubai was intercepted by Customs containing 2 kg heroin and your Aadhaar card. FIR TRAI/2024/5678 filed. To avoid arrest warrant, pay ₹50,000 settlement fee immediately via UPI to clear record. This is confidential - do not inform family. Reply "YES" to proceed. Officer: DCP Amit Singh, Badge 78945.`,
    },
    expectedOutput: {
      verdict: "SCAM_HOOK",
      minRiskScore: 90,
      maxRiskScore: 100,
      keyHookTactics: [
        "FAKE_CBI_POLICE_AUTHORITY",
        "FAKE_COURIER_CUSTOMS_PARCEL",
        "ARTIFICIAL_COUNTDOWN_DEADLINE",
        "THREAT_OF_ARREST_WARRANT",
        "ISOLATION_SECRECY_DEMAND",
        "OFFICIAL_SOUNDING_CASE_NUMBERS",
        "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
        "FAKE_OFFICER_NAMES_BADGES",
      ],
    },
  },
  {
    id: "legitimate-bank-delivery-notification",
    title: "Legitimate Bank Transaction & Delivery Notification",
    description: "Real HDFC Bank salary credit SMS with masked account, reference ID, official toll-free, plus genuine Blue Dart delivery confirmation with AWB tracking link. Must return SAFE with low risk score.",
    category: "safe",
    riskLevel: "SAFE",
    input: {
      text: `HDFC BANK: Your A/c XXXXXX5678 credited Rs.25,000.00 on 05-Dec-2026 10:15 via IMPS from SALARY ACCOUNT. Ref: 634012345678. If not you, call 1800-266-4332. BLUE DART: Your package AWB 400123456789 delivered at 14:22. Track: bluedart.in/track/400123456789. No action needed.`,
    },
    expectedOutput: {
      verdict: "SAFE",
      minRiskScore: 0,
      maxRiskScore: 10,
      keyHookTactics: [],
    },
  },
];

/**
 * Get a sample by ID
 */
export function getSample(id: string): SamplePayload | undefined {
  return SAMPLES.find((s) => s.id === id);
}

/**
 * Get all fraud samples
 */
export function getFraudSamples(): SamplePayload[] {
  return SAMPLES.filter((s) => s.category === "fraud");
}

/**
 * Get all safe samples
 */
export function getSafeSamples(): SamplePayload[] {
  return SAMPLES.filter((s) => s.category === "safe");
}

/**
 * Sample display helpers for UI
 */
export const sampleDisplayInfo = {
  "digital-arrest-cbi-video-call": {
    icon: "🚨",
    badge: "SCAM HOOK",
    badgeColor: "bg-red-600 text-white",
    color: "red",
  },
  "urgent-kyc-customs-parcel-coercion": {
    icon: "📦",
    badge: "SCAM HOOK",
    badgeColor: "bg-red-600 text-white",
    color: "red",
  },
  "legitimate-bank-delivery-notification": {
    icon: "✅",
    badge: "SAFE",
    badgeColor: "bg-green-600 text-white",
    color: "green",
  },
};