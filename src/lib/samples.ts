/**
 * Fraud Shield - Demo Sample Payloads
 *
 * Three realistic one-click test cases for judges:
 * 1. UPI Collect Request Scam (CRITICAL)
 * 2. Job Offer Scam (HIGH_RISK)
 * 3. Legitimate Bank SMS (SAFE) - proves low false positives
 */

export interface SamplePayload {
  id: string;
  title: string;
  description: string;
  category: "fraud" | "safe";
  riskLevel: "CRITICAL" | "HIGH_RISK" | "SAFE";
  input: {
    text?: string;
    // For future: imageBase64, audioBase64
  };
  expectedOutput: {
    verdict: string;
    minRiskScore: number;
    maxRiskScore: number;
    keyRedFlags: string[];
  };
}

export const SAMPLES: SamplePayload[] = [
  {
    id: "upi-collect-scam",
    title: "UPI Collect Request Scam",
    description: "Fake 'money received' screenshot with a collect request link that actually sends money OUT of your account. Classic UPI scam targeting Indian users.",
    category: "fraud",
    riskLevel: "CRITICAL",
    input: {
      text: `Congratulations! 🎉

You've received ₹50,000 from Amazon Payback Rewards.

Click below to claim your cashback:
upi://pay?pa=amazon.rewards@upi&pn=Amazon%20Payback&am=50000&cu=INR&tn=Cashback%20Reward

Valid for 1 hour only. Don't miss out!

- Amazon Payback Team`,
    },
    expectedOutput: {
      verdict: "CRITICAL",
      minRiskScore: 90,
      maxRiskScore: 100,
      keyRedFlags: ["UPI_COLLECT_REQUEST", "AUTHORITY_IMPERSONATION", "URGENCY_PRESSURE", "FINANCIAL_INCENTIVE"],
    },
  },
  {
    id: "job-offer-scam",
    title: "Work-From-Home Job Scam",
    description: "WhatsApp forward offering high-paying data entry job with upfront registration fee. Classic advance-fee fraud targeting job seekers.",
    category: "fraud",
    riskLevel: "HIGH_RISK",
    input: {
      text: `🔥 URGENT HIRING - WORK FROM HOME 🔥

Earn ₹45,000 - ₹65,000/month
Simple Data Entry & Form Filling
No Experience Required | Flexible Hours
Immediate Joining | Weekly Payouts

📋 Requirements:
- Smartphone/Laptop with Internet
- Basic English typing
- Age 18-45

💰 Registration Fee: ₹2,999 (Refundable with first salary)

📲 WhatsApp Now: +91-98765-43210
Limited slots! Offer ends today.

HR Department
Global Data Solutions Pvt Ltd`,
    },
    expectedOutput: {
      verdict: "HIGH_RISK",
      minRiskScore: 70,
      maxRiskScore: 85,
      keyRedFlags: ["JOB_SCAM_INDICATORS", "FINANCIAL_INCENTIVE", "URGENCY_PRESSURE", "GRAMMAR_ERRORS"],
    },
  },
  {
    id: "legitimate-bank-sms",
    title: "Legitimate HDFC Bank Transaction Alert",
    description: "Real HDFC Bank SMS format for a UPI transaction. Tests that the system correctly identifies legitimate bank communications (low false positives).",
    category: "safe",
    riskLevel: "SAFE",
    input: {
      text: `HDFC BANK: Your A/c XXXXXX5678 debited Rs.2,499.00 on 05-Dec-2026 14:32 via UPI to SWIGGY INSTAMART. Ref: 634012345678. If not you, call 1800-266-4332`,
    },
    expectedOutput: {
      verdict: "SAFE",
      minRiskScore: 0,
      maxRiskScore: 15,
      keyRedFlags: [],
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
  "upi-collect-scam": {
    icon: "💸",
    badge: "CRITICAL",
    badgeColor: "bg-risk-critical text-white",
    color: "red",
  },
  "job-offer-scam": {
    icon: "💼",
    badge: "HIGH RISK",
    badgeColor: "bg-risk-high text-white",
    color: "orange",
  },
  "legitimate-bank-sms": {
    icon: "🏦",
    badge: "SAFE",
    badgeColor: "bg-risk-safe text-white",
    color: "green",
  },
};