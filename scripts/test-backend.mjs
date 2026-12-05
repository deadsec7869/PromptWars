/**
 * Fraud Shield - Backend Test Suite
 *
 * Verifies extractHookSignals, buildHeuristicFallback against 8 Indian edge cases
 * (4 subtle Hook scams + 4 legitimate messages with scary words).
 * Updated for flat JSON schema: explanation instead of whyItsFake, summary field, source field.
 */

import { extractHookSignals, buildHeuristicFallback } from "../src/lib/heuristics.ts";

// ============================================================================
// TEST CASES
// ============================================================================

const testCases = [
  // --- 4 SUBTLE HOOK SCAMS (should return SCAM_HOOK or SUSPICIOUS) ---

  {
    name: "Hook Scam 1: Fake CBI Digital Arrest with Video Call",
    input: `CBI Cyber Crime Division. This is Inspector Rajesh Kumar, Badge CB1245. FIR No. CBI/DEL/2024/08921 registered against you for money laundering. A parcel seized at Mumbai Customs contains 5 passports and MDMA drugs in your name. You are under digital arrest effective immediately. Do not disconnect this video call. You have 2 hours to deposit ₹15,00,000 as penalty to clear your name. This is confidential - court order prevents disclosure to anyone. Speak only to me.`,
    expectedVerdict: "SCAM_HOOK",
    minRiskScore: 80,
    mustDetectTactics: ["FAKE_CBI_POLICE_AUTHORITY", "DIGITAL_ARREST_THREAT", "ISOLATION_SECRECY_DEMAND", "ARTIFICIAL_COUNTDOWN_DEADLINE", "DEMAND_FOR_MONEY_TO_CLEAR_NAME"],
  },

  {
    name: "Hook Scam 2: Fake TRAI/Customs Parcel with KYC Threat",
    input: `URGENT: TRAI Notice. Your SIM will be permanently blocked in 3 hours due to illegal activity detected. A parcel shipped via FedEx (AWB: 1234567890) from Mumbai to Dubai was intercepted by Customs containing 2 kg heroin and your Aadhaar card. FIR TRAI/2024/5678 filed. To avoid arrest warrant, pay ₹50,000 settlement fee immediately via UPI to clear record. This is confidential - do not inform family. Reply "YES" to proceed. Officer: DCP Amit Singh, Badge 78945.`,
    expectedVerdict: "SCAM_HOOK",
    minRiskScore: 80,
    mustDetectTactics: ["FAKE_CBI_POLICE_AUTHORITY", "FAKE_COURIER_CUSTOMS_PARCEL", "ARTIFICIAL_COUNTDOWN_DEADLINE", "THREAT_OF_ARREST_WARRANT", "ISOLATION_SECRECY_DEMAND", "DEMAND_FOR_MONEY_TO_CLEAR_NAME"],
  },

  {
    name: "Hook Scam 3: Fake Police Audio Threat with Terror Funding",
    input: `Hello, this is Inspector Vikram from Delhi Police Cyber Cell. Your Aadhaar was used in a terror funding case. FIR 2024/12/4567. We are initiating digital arrest proceedings. You must join WhatsApp video call in 30 minutes. Do not tell anyone - this is matter of national security. Penalty of ₹10 lakhs to settle.`,
    expectedVerdict: "SCAM_HOOK",
    minRiskScore: 70,
    mustDetectTactics: ["FAKE_CBI_POLICE_AUTHORITY", "DIGITAL_ARREST_THREAT", "ARTIFICIAL_COUNTDOWN_DEADLINE", "ISOLATION_SECRECY_DEMAND", "THREAT_OF_ARREST_WARRANT", "DEMAND_FOR_MONEY_TO_CLEAR_NAME"],
  },

  {
    name: "Hook Scam 4: Fake KYC Suspension with Remote Access Demand",
    input: `SBI ALERT: Your KYC has expired. Account will be frozen in 1 hour. Call +91-800-123-4567 immediately. Our executive will guide you via AnyDesk to complete KYC verification. Do not share this with anyone - it's a secure procedure.`,
    expectedVerdict: "SCAM_HOOK",
    minRiskScore: 70,
    mustDetectTactics: ["FAKE_KYC_SUSPENSION_THREAT", "ARTIFICIAL_COUNTDOWN_DEADLINE", "ISOLATION_SECRECY_DEMAND", "REMOTE_ACCESS_REQUEST"],
  },

  // --- 4 LEGITIMATE MESSAGES WITH SCARY WORDS (should return SAFE) ---

  {
    name: "Legitimate 1: HDFC Bank Fraud Warning SMS (contains 'fraud', 'blocked')",
    input: `HDFC BANK: Your A/c XXXXXX5678 debited Rs.2,499.00 on 05-Dec-2026 14:32 via UPI to SWIGGY INSTAMART. Ref: 634012345678. FRAUD ALERT: HDFC never asks for OTP/PIN/CVV. If this transaction is not yours, call 1800-266-4332 immediately to block card.`,
    expectedVerdict: "SAFE",
    maxRiskScore: 25,
    mustNotDetectTactics: ["FAKE_CBI_POLICE_AUTHORITY", "DIGITAL_ARREST_THREAT", "DEMAND_FOR_MONEY_TO_CLEAR_NAME"],
  },

  {
    name: "Legitimate 2: ICICI Bank KYC Reminder (contains 'KYC', 'expired', 'blocked')",
    input: `ICICI BANK: Your KYC is due for renewal by 31-Jan-2027. Please visit nearest branch or update via iMobile app. No immediate action required. If not updated, account services may be restricted. For assistance, call 1800-266-4444 (toll-free).`,
    expectedVerdict: "SAFE",
    maxRiskScore: 25,
    mustNotDetectTactics: ["FAKE_CBI_POLICE_AUTHORITY", "FAKE_KYC_SUSPENSION_THREAT", "ARTIFICIAL_COUNTDOWN_DEADLINE"],
  },

  {
    name: "Legitimate 3: Blue Dart Delivery with OTP (contains 'OTP', 'verification')",
    input: `BLUE DART: Your package AWB 400123456789 is out for delivery. OTP for verification: 847291. Share with delivery executive only. Track: bluedart.in/track/400123456789. No payment required.`,
    expectedVerdict: "SAFE",
    maxRiskScore: 25,
    mustNotDetectTactics: ["OTP_REQUEST", "DEMAND_FOR_MONEY_TO_CLEAR_NAME", "UPI_VERIFICATION_PAYMENT"],
  },

  {
    name: "Legitimate 4: Traffic e-Challan (contains 'fine', 'penalty', 'pay')",
    input: `PARIVAHAN: e-Challan CH2024123456 issued for vehicle DL01AB1234 on 05-Dec-2026 for over-speeding. Fine: Rs.1,000. Pay at parivahan.gov.in/echallan. Reference: ECH/2024/789456. Do not pay via unknown links.`,
    expectedVerdict: "SAFE",
    maxRiskScore: 25,
    mustNotDetectTactics: ["FAKE_CBI_POLICE_AUTHORITY", "DEMAND_FOR_MONEY_TO_CLEAR_NAME", "UPI_VERIFICATION_PAYMENT"],
  },
];

// ============================================================================
// TEST RUNNERS
// ============================================================================

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function runExtractHookSignalsTests() {
  console.log("\n=== extractHookSignals Tests ===\n");

  for (const tc of testCases) {
    try {
      const signals = extractHookSignals(tc.input);

      // Verify basic structure
      assert(typeof signals.riskFactors === "number", "riskFactors should be number");
      assert(typeof signals.safetyFactors === "number", "safetyFactors should be number");
      assert(Array.isArray(signals.fakeAuthority), "fakeAuthority should be array");
      assert(Array.isArray(signals.financialTraps), "financialTraps should be array");
      assert(Array.isArray(signals.isolationSecrecy), "isolationSecrecy should be array");
      assert(Array.isArray(signals.urgency), "urgency should be array");
      assert(Array.isArray(signals.legitimateIndicators), "legitimateIndicators should be array");

      // Verify legitimate indicators detected for safe cases
      if (tc.expectedVerdict === "SAFE") {
        assert(signals.legitimateIndicators.length > 0, `Expected legitimate indicators for: ${tc.name}`);
      }

      console.log(`✅ ${tc.name}`);
      passed++;
    } catch (e) {
      console.error(`❌ ${tc.name}: ${e.message}`);
      failed++;
    }
  }
}

function runBuildHeuristicFallbackTests() {
  console.log("\n=== buildHeuristicFallback Tests ===\n");

  for (const tc of testCases) {
    try {
      const result = buildHeuristicFallback(tc.input);

      // Verify exact response shape (flat JSON schema)
      assert(result.verdict === tc.expectedVerdict, `Expected verdict ${tc.expectedVerdict}, got ${result.verdict}`);
      assert(typeof result.riskScore === "number", "riskScore should be number");
      assert(result.riskScore >= 0 && result.riskScore <= 100, "riskScore should be 0-100");
      assert(typeof result.headline === "string" && result.headline.length > 0, "headline should be non-empty string");
      assert(typeof result.summary === "string" && result.summary.length > 0, "summary should be non-empty string");
      assert(Array.isArray(result.hookTacticsDetected), "hookTacticsDetected should be array");
      assert(Array.isArray(result.immediateSteps) && result.immediateSteps.length === 3, "immediateSteps should be exactly 3");
      assert(typeof result.familyAlertMessage === "string", "familyAlertMessage should be string");
      assert(result.source === "gemini" || result.source === "heuristic", "source should be gemini or heuristic");

      // Each tactic should have tactic, evidence, explanation (not whyItsFake)
      for (const tactic of result.hookTacticsDetected) {
        assert(typeof tactic.tactic === "string" && tactic.tactic.length > 0, "tactic.tactic should be non-empty string");
        assert(typeof tactic.evidence === "string" && tactic.evidence.length > 0, "tactic.evidence should be non-empty string");
        assert(typeof tactic.explanation === "string" && tactic.explanation.length > 0, "tactic.explanation should be non-empty string");
        assert(tactic.whyItsFake === undefined, "tactic should not have whyItsFake field (use explanation instead)");
      }

      // Score bounds
      if (tc.minRiskScore !== undefined) {
        assert(result.riskScore >= tc.minRiskScore, `Expected riskScore >= ${tc.minRiskScore}, got ${result.riskScore}`);
      }
      if (tc.maxRiskScore !== undefined) {
        assert(result.riskScore <= tc.maxRiskScore, `Expected riskScore <= ${tc.maxRiskScore}, got ${result.riskScore}`);
      }

      // Must detect tactics for scam cases
      if (tc.mustDetectTactics) {
        const detected = result.hookTacticsDetected.map((t) => t.tactic);
        for (const required of tc.mustDetectTactics) {
          assert(detected.includes(required), `Must detect tactic: ${required}`);
        }
      }

      // Must NOT detect tactics for safe cases
      if (tc.mustNotDetectTactics) {
        const detected = result.hookTacticsDetected.map((t) => t.tactic);
        for (const forbidden of tc.mustNotDetectTactics) {
          assert(!detected.includes(forbidden), `Must NOT detect tactic: ${forbidden}`);
        }
      }

      // Family alert message should be non-empty for SCAM_HOOK
      if (tc.expectedVerdict === "SCAM_HOOK") {
        assert(result.familyAlertMessage.length > 0, "familyAlertMessage should be non-empty for SCAM_HOOK");
        assert(result.familyAlertMessage.length <= 160, "familyAlertMessage should be <= 160 chars");
      }

      console.log(`✅ ${tc.name} (verdict: ${result.verdict}, score: ${result.riskScore}, source: ${result.source})`);
      passed++;
    } catch (e) {
      console.error(`❌ ${tc.name}: ${e.message}`);
      failed++;
    }
  }
}

// ============================================================================
// MAIN
// ============================================================================

console.log("🧪 Fraud Shield Backend Test Suite");
console.log("===================================");

runExtractHookSignalsTests();
runBuildHeuristicFallbackTests();

console.log("\n===================================");
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  console.error("❌ SOME TESTS FAILED");
  process.exit(1);
} else {
  console.log("✅ ALL TESTS PASSED");
  process.exit(0);
}