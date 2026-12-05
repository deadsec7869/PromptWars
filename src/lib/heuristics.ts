/**
 * Fraud Shield - Stage 02: The Hook Heuristics Engine
 *
 * Zero-dependency deterministic signal detector for Indian "Digital Arrest" /
 * Fake Authority / Coercion scams. Provides:
 * - extractHookSignals(text): injects deterministic context into Gemini
 * - buildHeuristicFallback(text): returns exact typed JSON response shape
 *   if Gemini fails or hits rate limits, guaranteeing the live app never crashes.
 */

// ============================================================================
// TYPE DEFINITIONS (flat JSON shape as specified)
// ============================================================================

export type Verdict = "SCAM_HOOK" | "SUSPICIOUS" | "SAFE";

export interface HookTactic {
  tactic: string;
  evidence: string;
  explanation: string;
}

export interface AnalysisResponse {
  verdict: Verdict;
  riskScore: number;
  headline: string;
  summary: string;
  hookTacticsDetected: HookTactic[];
  immediateSteps: string[];
  familyAlertMessage: string;
  source: "gemini" | "heuristic";
}

// ============================================================================
// PATTERN LIBRARIES - Indian Context Keywords & Regex
// ============================================================================

// Fake Authority / Digital Arrest Claims
const FAKE_AUTHORITY_PATTERNS = [
  // Agency names
  /\b(CBI|ED|Narcotics|Cyber\s*Crime|TRAI|RBI|Customs|Income\s*Tax|GST|Police|Law\s*Enforcement)\b/gi,
  // Digital arrest / surveillance
  /\b(digital\s*arrest|under\s*surveillance|arrest\s*warrant|virtual\s*arrest|online\s*arrest)\b/gi,
  // Official sounding
  /\b(FIR\s*(No|Number)?|Case\s*(No|Number)?|Warrant\s*(No|Number)?|Section\s*\d+|IPC|CrPC)\b/gi,
  // Officer titles
  /\b(Inspector|DCP|ACP|Commissioner|Superintendent|Officer|Agent)\s+[A-Z][a-z]+/gi,
  // Badge numbers
  /\b(Badge|ID|Number)\s*[:#]?\s*[A-Z0-9]{4,}/gi,
];

// Isolation & Secrecy Coercion
const ISOLATION_PATTERNS = [
  /\b(do\s*not\s*disconnect|stay\s*on\s*(the\s*)?(video\s*)?call|keep\s*this\s*(secret|confidential)|do\s*not\s*inform\s*(family|anyone|relatives|parents)|do\s*not\s*share\s*(?:this|it)?\s*(?:with\s*)?(?:anyone|family|relatives))\b/gi,
  /\b(confidential|court\s*order|secrecy|national\s*security|classified|don\'t\s*tell)\b/gi,
  /\b(speak\s*only\s*to\s*me|talk\s*only\s*to\s*me|communicate\s*only\s*with\s*me|secure\s*procedure)\b/gi,
];

// KYC/SIM Suspension Threats (high-pressure fake KYC scams)
const KYC_THREAT_PATTERNS = [
  /\bKYC\b.{0,20}?(expired|expir|frozen|blocked|suspend|pending|update\s*required|due)\b/gi,
  /\bSIM\b.{0,10}?(blocked|suspend|deactivat|expired|frozen)\b/gi,
  /\bAadhaar\b.{0,10}?(suspend|blocked|deactivat|linked|misuse)\b/gi,
  /\b(account|card)\b.{0,15}?(frozen|blocked|suspend|restricted)\b.{0,10}?(in|within)\s*\d+\s*(hour|minute|hr|min)/gi,
];

// Job / Work-From-Home / Advance-Fee Scams
const JOB_SCAM_PATTERNS = [
  // High salary for low-skill work
  /\b(earn|make|salary|income|₹?\s*\d{2,3},?\d{3})\s*(?:per\s*)?(?:month|weekly|daily)\b/gi,
  // Work from home / data entry / form filling
  /\b(work\s*from\s*home|data\s*entry|form\s*filling|typing|copy\s*paste|online\s*job)\b/gi,
  // No experience / immediate joining
  /\b(no\s*experience|immediate\s*joining|start\s*(today|now|immediately))\b/gi,
  // Registration / training / security fee
  /\b(registration\s*fee|training\s*fee|security\s*deposit|processing\s*fee|advance\s*payment)\b/gi,
  // WhatsApp/Telegram contact for job
  /\b(whatsapp|telegram)\s*(?:me|us|number|contact)\b/gi,
  // "Limited slots" / "Hurry" / "Urgency"
  /\b(limited\s*slots?|hurry|urgent|offer\s*ends|last\s*chance)\b/gi,
];

// Financial & Remote-Access Traps
const FINANCIAL_TRAP_PATTERNS = [
  // UPI / payment for verification
  /\b(UPI|transfer|deposit)\s*(for|to)\s*(verify|verification|clear|settle|release|refund|security)\b/gi,
  /\b(refundable\s*(security\s*)?deposit|penalty|fine|settlement\s*fee|clearance\s*fee)\b/gi,
  // "pay X to clear/settle/release" but NOT "pay at [official domain]"
  /\bpay\s+(?:₹?\d+|money|amount|penalty|fine|fee)\s+(?:to|for)\s*(?:clear|settle|release|verify|refund|security)\b/gi,
  // Remote access tools
  /\b(AnyDesk|TeamViewer|RustDesk|UltraViewer|Chrome\s*Remote\s*Desktop|QuickSupport|AirDroid|Screen\s*Share|screen\s*sharing)\b/gi,
  // APK / app download
  /\b(download|install)\s*(the\s*)?(app|application|APK|software)\b/gi,
  // OTP sharing
  /\b(share|send|give|tell)\s*(me\s*)?(the\s*)?(OTP|O\.T\.P|one\s*time\s*password|verification\s*code)\b/gi,
];

// Legitimate Safety Indicators (should push toward SAFE)
const LEGITIMATE_SAFETY_PATTERNS = [
  // Official bank toll-free
  /\b1800\s*[-]?\s*\d{3,4}\s*[-]?\s*\d{3,4}\b/g,
  // Bank names with official context
  /\b(HDFC|SBI|ICICI|Axis|Kotak|PNB|BOB|Canara|Union|Indian\s*Bank|Yes\s*Bank|IDFC|RBL|Federal|IndusInd)\b.*\b(bank|official|toll.free|customer\s*care)\b/gi,
  // "Never shares OTP" / "Never asks for"
  /\b(never\s*(asks?|shares?|requests?)\s*(for\s*)?(OTP|password|PIN|CVV|pin|otp))\b/gi,
  /\b(do\s*not\s*(share|give|tell)\s*(your\s*)?(OTP|password|PIN|CVV|pin|otp))\b/gi,
  // Standard delivery OTP without payment
  /\b(delivery|OTP)\b.*\b(for\s*(delivery|verification|pickup|collection))\b/gi,
  // Courier tracking legitimate
  /\b(AWB|tracking|consignment|docket)\s*(number|no|id)?\s*[:#]?\s*[A-Z0-9]{8,}/gi,
  /\b(Blue\s*Dart|Delhivery|Ecom\s*Express|Xpressbees|DTDC|India\s*Post|Speed\s*Post)\b/gi,
  // Government e-challan / official
  /\b(e[\s-]?challan|parivahan|vahan|sarathi|official\s*government|gov\.in|nic\.in)\b/gi,
];

// Urgency / Countdown patterns (amplifies risk)
const URGENCY_PATTERNS = [
  /\b(\d+\s*(hour|minute|hr|min|minute)s?\s*(left|remaining|only|deadline|ultimatum))\b/gi,
  /\b(immediately|right\s*now|urgent|last\s*chance|final\s*notice|act\s*now)\b/gi,
  /\b(in\s*\d+\s*(minute|min|hr|hour)s?)\b/gi,
  /\b(within\s*\d+\s*(minute|min|hr|hour)s?)\b/gi,
];

// ============================================================================
// ENTITY & LINK FORENSICS (Scamwise-inspired)
// ============================================================================

// Suspicious URL patterns: shortened links, .apk downloads, suspicious TLDs
const SUSPICIOUS_URL_PATTERNS = [
  // Shortened URLs
  /\b(bit\.ly|tinyurl\.com|t\.co|wa\.me|cutt\.ly|rebrand\.ly|shorturl\.at|rb\.gy|is\.gd|v\.gd|tiny\.cc)\b/gi,
  // .apk download links
  /\bhttps?:\/\/[^\s]+\.apk\b/gi,
  // Suspicious URL patterns with urgency/verification keywords
  /\bhttps?:\/\/[^\s]*(?:verify|kyc|update|security|login|refund|prize|reward|lottery)[^\s]*\b/gi,
  // Generic URL detection for further analysis
  /\bhttps?:\/\/[^\s/]+\.[^\s/]{2,}(?:\/[^\s]*)?\b/gi,
];

// Look-alike bank/government domains (non-official domains impersonating official entities)
const LOOKALIKE_DOMAIN_PATTERNS = [
  // CBI / Police / Law enforcement impersonation
  /\b(?:cbi|police|cybercrime|ed|narcotics|narcoticscontrol|ncb|fbi|interpol)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
  // RBI / Banking impersonation
  /\b(?:rbi|reservebank|sbi|hdfc|icici|axis|kotak|pnb|bob|canara|unionbank|indianbank|yesbank|idfc|rbl|federal|indusind|bandhan|au|equitas)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
  // TRAI / Telecom impersonation
  /\b(?:trai|telecom|telecomregulatory|traiindia)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
  // EPFO / PF impersonation
  /\b(?:epfo|epfindia|providentfund|pf)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
  // Parivahan / Transport impersonation
  /\b(?:parivahan|vahan|sarathi|mparivahan|transport)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
  // Income Tax / GST impersonation
  /\b(?:incometax|incometaxindia|gst|gstindia|gstn)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
  // Aadhaar / UIDAI impersonation
  /\b(?:aadhaar|uidai|uid)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
  // Government / Official impersonation
  /\b(?:govt|government|india|official|ministry|department|authority)[\w-]*\.(?:com|in|net|org|xyz|top|site|online|click|live)\b/gi,
];

// UPI handles / VPAs (Virtual Payment Addresses)
const UPI_HANDLE_PATTERNS = [
  // Common UPI suffixes with suspicious prefixes
  /\b[\w.-]+@(?:ybl|oksbi|okhdfc|okaxis|okicici|paytm|phonepe|gpay|amazonpay|mobikwik|freecharge|bharatpe|navi|slice|jupiter|fi|nivi|kotak|yesbank|idfc|rbl|federal|indusind|bandhan|au|equitas|pnb|bob|canara|union|indian|yes|idfc|rbl|federal|indusind|bandhan)\b/gi,
  // Generic UPI pattern
  /\b[\w.-]+@(?:upi|icici|hdfc|sbi|axis|paytm|phonepe|gpay|bharatpe|ybl|oksbi|okhdfc|okaxis|okicici|amazonpay|mobikwik|freecharge|navi|slice|jupiter|fi|nivi|kotak|yesbank|idfc|rbl|federal|indusind|bandhan|au|equitas|pnb|bob|canara|union|indian)\b/gi,
];

// Official domains whitelist (to avoid false positives)
const OFFICIAL_DOMAINS = new Set([
  "gov.in", "nic.in", "govt.in", "india.gov.in",
  "rbi.org.in", "rbi.gov.in",
  "sbi.co.in", "hdfcbank.com", "icicibank.com", "axisbank.com", "kotak.com", "pnbindia.in",
  "bankofbaroda.co.in", "canarabank.com", "unionbankofindia.co.in", "indianbank.in",
  "yesbank.in", "idfcfirstbank.com", "rblbank.com", "federalbank.co.in", "indusind.com",
  "bandhanbank.com", "aubank.in", "equitasbank.com", "punjabnationalbank.in",
  "trai.gov.in", "trairegulator.gov.in",
  "epfo.gov.in", "epfindia.gov.in",
  "parivahan.gov.in", "vahan.parivahan.gov.in", "sarathi.parivahan.gov.in",
  "incometax.gov.in", "incometaxindia.gov.in", "gst.gov.in", "gstn.org",
  "uidai.gov.in", "aadhaar.gov.in",
  "cbi.gov.in", "ncb.gov.in", "ed.gov.in",
  "cybercrime.gov.in", "cybercrime.gov.in",
]);

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function findMatches(text: string, patterns: RegExp[]): string[] {
  const matches: string[] = [];
  for (const pattern of patterns) {
    const found = text.match(pattern);
    if (found) {
      matches.push(...found.map((m) => m.trim()));
    }
  }
  return [...new Set(matches)]; // deduplicate
}

function countPatternHits(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const pattern of patterns) {
    const found = text.match(pattern);
    if (found) count += found.length;
  }
  return count;
}

function clampScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

// ============================================================================
// MAIN EXPORT: extractHookSignals
// ============================================================================

export interface HookSignals {
  fakeAuthority: string[];
  digitalArrest: string[];
  isolationSecrecy: string[];
  financialTraps: string[];
  urgency: string[];
  legitimateIndicators: string[];
  kycThreats: string[];
  jobScams: string[];
  // Entity & Link Forensics
  suspiciousUrls: string[];
  shortenedUrls: string[];
  apkLinks: string[];
  lookalikeDomains: string[];
  upiHandles: string[];
  riskFactors: number; // 0-10 raw count
  safetyFactors: number; // 0-10 raw count
}

export function extractHookSignals(text: string): HookSignals {
  const normalizedText = text.toLowerCase();

  const fakeAuthority = findMatches(text, FAKE_AUTHORITY_PATTERNS);
  const isolationSecrecy = findMatches(text, ISOLATION_PATTERNS);
  const financialTraps = findMatches(text, FINANCIAL_TRAP_PATTERNS);
  const urgency = findMatches(text, URGENCY_PATTERNS);
  const legitimateIndicators = findMatches(text, LEGITIMATE_SAFETY_PATTERNS);
  let kycThreats = findMatches(text, KYC_THREAT_PATTERNS);
  const jobScams = findMatches(text, JOB_SCAM_PATTERNS);

  // Entity & Link Forensics
  const allUrls = findMatches(text, SUSPICIOUS_URL_PATTERNS);
  const shortenedUrls = allUrls.filter(u => /bit\.ly|tinyurl\.com|t\.co|wa\.me|cutt\.ly|rebrand\.ly|shorturl\.at|rb\.gy|is\.gd|v\.gd|tiny\.cc/i.test(u));
  const apkLinks = allUrls.filter(u => /\.apk$/i.test(u));
  const suspiciousUrls = allUrls.filter(u =>
    !/bit\.ly|tinyurl\.com|t\.co|wa\.me|cutt\.ly|rebrand\.ly|shorturl\.at|rb\.gy|is\.gd|v\.gd|tiny\.cc/i.test(u) &&
    !/\.apk$/i.test(u)
  );
  const lookalikeDomains = findMatches(text, LOOKALIKE_DOMAIN_PATTERNS);
  const upiHandles = findMatches(text, UPI_HANDLE_PATTERNS);

  // Filter out legitimate KYC messages (future deadline + official toll-free + no urgency/threats)
  const hasFutureDeadline = /\b(?:by|until|before)\s+\d{1,2}[-/]\w{3}[-/]\d{2,4}\b/i.test(text);
  const hasOfficialTollFree = /\b1800\s*[-]?\s*\d{3,4}\s*[-]?\s*\d{3,4}\b/.test(text);
  const hasNoUrgency = /no\s*(immediate|urgent)\s*action/i.test(text);
  const hasBranchOrApp = /(visit\s*(?:nearest\s*)?branch|update\s*via\s*(?:app|imobile|ybank|mobile\s*app))/i.test(text);

  const isLegitimateKyc = hasFutureDeadline && (hasOfficialTollFree || hasNoUrgency || hasBranchOrApp);

  if (isLegitimateKyc) {
    kycThreats = [];
  }

  // Specific digital arrest sub-patterns
  const digitalArrest = fakeAuthority.filter((m) =>
    /digital\s*arrest|under\s*surveillance|arrest\s*warrant|virtual\s*arrest|online\s*arrest/i.test(m)
  );

  // Weighted risk/safety factor counts
  const riskFactors = Math.min(
    10,
    fakeAuthority.length * 1.5 +
      isolationSecrecy.length * 2 +
      financialTraps.length * 2 +
      urgency.length * 1 +
      kycThreats.length * 3 +  // KYC threats are high severity
      jobScams.length * 3 +    // Job scams are high severity
      shortenedUrls.length * 3 +  // Shortened URLs are high severity
      apkLinks.length * 3 +       // APK links are high severity
      lookalikeDomains.length * 3 +  // Lookalike domains are high severity
      upiHandles.length * 2       // UPI handles with urgency are medium-high severity
  );

  const safetyFactors = Math.min(
    10,
    legitimateIndicators.length * 2
  );

  return {
    fakeAuthority,
    digitalArrest,
    isolationSecrecy,
    financialTraps,
    urgency,
    legitimateIndicators,
    kycThreats,
    jobScams,
    // Entity & Link Forensics
    suspiciousUrls,
    shortenedUrls,
    apkLinks,
    lookalikeDomains,
    upiHandles,
    riskFactors: Math.round(riskFactors),
    safetyFactors: Math.round(safetyFactors),
  };
}

// ============================================================================
// FALLBACK BUILDER - Returns exact typed AnalysisResponse (flat shape)
// ============================================================================

const TACTIC_EXPLANATION: Record<string, string> = {
  FAKE_CBI_POLICE_AUTHORITY: "Real police/CBI never conduct arrests or demand money over video calls or messages",
  DIGITAL_ARREST_THREAT: "Digital arrest does not exist in Indian law — no one can be arrested over a video call",
  FAKE_COURIER_CUSTOMS_PARCEL: "Customs never informs suspects via WhatsApp/SMS about seized parcels with drugs or passports",
  ARTIFICIAL_COUNTDOWN_DEADLINE: "Fake deadlines create panic — real investigations take weeks, not hours",
  ISOLATION_SECRECY_DEMAND: "Scammers forbid contacting family to prevent exposure — real police encourage legal counsel",
  FAKE_KYC_SUSPENSION_THREAT: "Banks/TRAI never block SIMs or accounts via threats — KYC is done at branch or official app",
  VIDEO_CALL_IMPERSONATION: "Real officers never conduct investigations via personal WhatsApp/video calls",
  OFFICIAL_SOUNDING_CASE_NUMBERS: "Fake case/FIR numbers look official but cannot be verified on any government portal",
  THREAT_OF_ARREST_WARRANT: "Arrest warrants cannot be avoided by paying money — that is extortion",
  DEMAND_FOR_MONEY_TO_CLEAR_NAME: "Police/government agencies never accept UPI payments to clear criminal records",
  NO_VERIFICATION_ALLOWED: "Scammers block verification — real authorities want you to verify independently",
  FAKE_OFFICER_NAMES_BADGES: "Fake names and badge numbers cannot be verified — real officers provide verifiable credentials",
  REMOTE_ACCESS_REQUEST: "Installing remote access apps gives scammers full control of your device and banking apps",
  OTP_REQUEST: "Legitimate organizations never ask for your OTP — sharing it gives scammers access to your accounts",
  APK_DOWNLOAD_REQUEST: "Downloading unknown APKs installs malware that steals your data and money",
  UPI_VERIFICATION_PAYMENT: "UPI payments for 'verification' or 'refundable deposit' are always scams",
  JOB_WORK_FROM_HOME_SCAM: "Real employers never ask for registration/training fees — high pay for simple work is a classic advance-fee scam",
  // Entity & Link Forensics
  SHORTENED_URL: "Shortened links hide the real destination — scammers use them to hide phishing pages",
  APK_DOWNLOAD_LINK: "Direct .apk download links install malware — official apps are only on Play Store / App Store",
  LOOKALIKE_DOMAIN: "Domain looks like official site but isn't — real gov sites use .gov.in, banks use their official .com",
  UPI_HANDLE_MISUSE: "UPI handle used to collect money — real refunds/verifications never need you to pay via UPI handle",
  SUSPICIOUS_URL: "Link contains urgency/verification keywords — scammers use these to trick you into clicking",
};

function mapSignalsToTactics(signals: HookSignals): HookTactic[] {
  const tactics: HookTactic[] = [];

  // Map fake authority patterns
  if (signals.fakeAuthority.length > 0) {
    tactics.push({
      tactic: "FAKE_CBI_POLICE_AUTHORITY",
      evidence: signals.fakeAuthority.slice(0, 3).join("; "),
      explanation: TACTIC_EXPLANATION.FAKE_CBI_POLICE_AUTHORITY,
    });
  }

  // Map digital arrest specifically
  if (signals.digitalArrest.length > 0) {
    tactics.push({
      tactic: "DIGITAL_ARREST_THREAT",
      evidence: signals.digitalArrest.slice(0, 3).join("; "),
      explanation: TACTIC_EXPLANATION.DIGITAL_ARREST_THREAT,
    });
  }

  // Map isolation/secrecy
  if (signals.isolationSecrecy.length > 0) {
    tactics.push({
      tactic: "ISOLATION_SECRECY_DEMAND",
      evidence: signals.isolationSecrecy.slice(0, 3).join("; "),
      explanation: TACTIC_EXPLANATION.ISOLATION_SECRECY_DEMAND,
    });
  }

  // Map financial traps with sub-categorization
  if (signals.financialTraps.length > 0) {
    const financialText = signals.financialTraps.join(" ").toLowerCase();

    // UPI verification payment: must mention UPI or transfer for verification/clearance
    // BUT exclude legitimate payments at official .gov.in domains
    const hasUpiVerification = /upi|transfer.*verif|deposit.*verif|pay.*to\s*(clear|settle|verify)/i.test(financialText);
    const isLegitGovPayment = /gov\.in|nic\.in|parivahan|vahan|sarathi|official\s*portal/i.test(financialText);

    if (hasUpiVerification && !isLegitGovPayment) {
      tactics.push({
        tactic: "UPI_VERIFICATION_PAYMENT",
        evidence: signals.financialTraps.slice(0, 2).join("; "),
        explanation: TACTIC_EXPLANATION.UPI_VERIFICATION_PAYMENT,
      });
    }
    if (/anydesk|teamviewer|rustdesk|screen\s*share|remote\s*access/i.test(financialText)) {
      tactics.push({
        tactic: "REMOTE_ACCESS_REQUEST",
        evidence: signals.financialTraps.slice(0, 2).join("; "),
        explanation: TACTIC_EXPLANATION.REMOTE_ACCESS_REQUEST,
      });
    }
    if (/otp|one.time.password/i.test(financialText)) {
      tactics.push({
        tactic: "OTP_REQUEST",
        evidence: signals.financialTraps.slice(0, 2).join("; "),
        explanation: TACTIC_EXPLANATION.OTP_REQUEST,
      });
    }
    if (/download|install.*apk|unknown.app/i.test(financialText)) {
      tactics.push({
        tactic: "APK_DOWNLOAD_REQUEST",
        evidence: signals.financialTraps.slice(0, 2).join("; "),
        explanation: TACTIC_EXPLANATION.APK_DOWNLOAD_REQUEST,
      });
    }
  }

  // Map urgency
  if (signals.urgency.length > 0) {
    tactics.push({
      tactic: "ARTIFICIAL_COUNTDOWN_DEADLINE",
      evidence: signals.urgency.slice(0, 3).join("; "),
      explanation: TACTIC_EXPLANATION.ARTIFICIAL_COUNTDOWN_DEADLINE,
    });
  }

  // Map courier/parcel if present in fake authority
  if (signals.fakeAuthority.some((m) => /courier|customs|parcel|fedex|dhl|bluedart|passport|drugs|heroin|mdma/i.test(m))) {
    tactics.push({
      tactic: "FAKE_COURIER_CUSTOMS_PARCEL",
      evidence: signals.fakeAuthority.filter((m) => /courier|customs|parcel|fedex|dhl|bluedart|passport|drugs|heroin|mdma/i.test(m)).slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.FAKE_COURIER_CUSTOMS_PARCEL,
    });
  }

  // Map KYC/SIM if present - use dedicated kycThreats signal
  if (signals.kycThreats.length > 0) {
    tactics.push({
      tactic: "FAKE_KYC_SUSPENSION_THREAT",
      evidence: signals.kycThreats.slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.FAKE_KYC_SUSPENSION_THREAT,
    });
  }

  // Map official sounding case numbers
  if (signals.fakeAuthority.some((m) => /fir|case|warrant|section|ipc|crpc/i.test(m))) {
    tactics.push({
      tactic: "OFFICIAL_SOUNDING_CASE_NUMBERS",
      evidence: signals.fakeAuthority.filter((m) => /fir|case|warrant|section|ipc|crpc/i.test(m)).slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.OFFICIAL_SOUNDING_CASE_NUMBERS,
    });
  }

  // Map arrest warrant threat
  if (signals.fakeAuthority.some((m) => /arrest|warrant/i.test(m)) && signals.financialTraps.length > 0) {
    tactics.push({
      tactic: "THREAT_OF_ARREST_WARRANT",
      evidence: signals.fakeAuthority.filter((m) => /arrest|warrant/i.test(m)).slice(0, 1).join("; "),
      explanation: TACTIC_EXPLANATION.THREAT_OF_ARREST_WARRANT,
    });
  }

  // Map money to clear name - check both financialTraps and fakeAuthority for "penalty to clear"
  const clearNameEvidence = [
    ...signals.financialTraps.filter((m) => /clear|settle|release|refund|name|penalty/i.test(m)),
    ...signals.fakeAuthority.filter((m) => /penalty.*clear|clear.*penalty|deposit.*clear|clear.*name/i.test(m)),
  ];
  if (clearNameEvidence.length > 0) {
    tactics.push({
      tactic: "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
      evidence: clearNameEvidence.slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.DEMAND_FOR_MONEY_TO_CLEAR_NAME,
    });
  }

  // Map no verification allowed
  if (signals.isolationSecrecy.some((m) => /verif|confirm|check|court\s*order|confidential/i.test(m))) {
    tactics.push({
      tactic: "NO_VERIFICATION_ALLOWED",
      evidence: signals.isolationSecrecy.filter((m) => /verif|confirm|check|court\s*order|confidential/i.test(m)).slice(0, 1).join("; "),
      explanation: TACTIC_EXPLANATION.NO_VERIFICATION_ALLOWED,
    });
  }

  // Map fake officer names/badges
  if (signals.fakeAuthority.some((m) => /officer|inspector|dcp|acp|commissioner|badge|id\s*[:#]/i.test(m))) {
    tactics.push({
      tactic: "FAKE_OFFICER_NAMES_BADGES",
      evidence: signals.fakeAuthority.filter((m) => /officer|inspector|dcp|acp|commissioner|badge|id\s*[:#]/i.test(m)).slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.FAKE_OFFICER_NAMES_BADGES,
    });
  }

  // Map video call impersonation
  if (signals.isolationSecrecy.some((m) => /video\s*call|stay\s*on|disconnect/i.test(m))) {
    tactics.push({
      tactic: "VIDEO_CALL_IMPERSONATION",
      evidence: signals.isolationSecrecy.filter((m) => /video\s*call|stay\s*on|disconnect/i.test(m)).slice(0, 1).join("; "),
      explanation: TACTIC_EXPLANATION.VIDEO_CALL_IMPERSONATION,
    });
  }

  // Map job/work-from-home scams
  if (signals.jobScams.length > 0) {
    tactics.push({
      tactic: "JOB_WORK_FROM_HOME_SCAM",
      evidence: signals.jobScams.slice(0, 3).join("; "),
      explanation: TACTIC_EXPLANATION.JOB_WORK_FROM_HOME_SCAM,
    });
  }

  // Entity & Link Forensics - Shortened URLs
  if (signals.shortenedUrls.length > 0) {
    tactics.push({
      tactic: "SHORTENED_URL",
      evidence: signals.shortenedUrls.slice(0, 3).join("; "),
      explanation: TACTIC_EXPLANATION.SHORTENED_URL,
    });
  }

  // Entity & Link Forensics - APK Download Links
  if (signals.apkLinks.length > 0) {
    tactics.push({
      tactic: "APK_DOWNLOAD_LINK",
      evidence: signals.apkLinks.slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.APK_DOWNLOAD_LINK,
    });
  }

  // Entity & Link Forensics - Lookalike Domains
  if (signals.lookalikeDomains.length > 0) {
    tactics.push({
      tactic: "LOOKALIKE_DOMAIN",
      evidence: signals.lookalikeDomains.slice(0, 3).join("; "),
      explanation: TACTIC_EXPLANATION.LOOKALIKE_DOMAIN,
    });
  }

  // Entity & Link Forensics - UPI Handle Misuse
  if (signals.upiHandles.length > 0) {
    tactics.push({
      tactic: "UPI_HANDLE_MISUSE",
      evidence: signals.upiHandles.slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.UPI_HANDLE_MISUSE,
    });
  }

  // Entity & Link Forensics - Suspicious URLs (with urgency/verification keywords)
  if (signals.suspiciousUrls.length > 0) {
    tactics.push({
      tactic: "SUSPICIOUS_URL",
      evidence: signals.suspiciousUrls.slice(0, 2).join("; "),
      explanation: TACTIC_EXPLANATION.SUSPICIOUS_URL,
    });
  }

  return tactics;
}

function computeHeuristicScore(signals: HookSignals, tactics: HookTactic[]): number {
  let score = 0;

  // Base score from risk factors
  score += signals.riskFactors * 6; // up to 60

  // Boost for specific high-severity tactics
  const highSeverityTactics = [
    "DIGITAL_ARREST_THREAT",
    "UPI_VERIFICATION_PAYMENT",
    "REMOTE_ACCESS_REQUEST",
    "OTP_REQUEST",
    "THREAT_OF_ARREST_WARRANT",
    "DEMAND_FOR_MONEY_TO_CLEAR_NAME",
    "JOB_WORK_FROM_HOME_SCAM",
    "SHORTENED_URL",
    "APK_DOWNLOAD_LINK",
    "LOOKALIKE_DOMAIN",
    "UPI_HANDLE_MISUSE",
    "SUSPICIOUS_URL",
  ];

  for (const tactic of tactics) {
    if (highSeverityTactics.includes(tactic.tactic)) {
      score += 15;
    }
  }

  // Extra boost for dangerous combinations
  const tacticNames = tactics.map((t) => t.tactic);
  if (tacticNames.includes("REMOTE_ACCESS_REQUEST") && tacticNames.includes("FAKE_KYC_SUSPENSION_THREAT")) {
    score += 30; // KYC + Remote Access = extremely dangerous
  }
  if (tacticNames.includes("FAKE_CBI_POLICE_AUTHORITY") && tacticNames.includes("REMOTE_ACCESS_REQUEST")) {
    score += 20; // Fake authority + Remote Access
  }
  if (tacticNames.includes("DIGITAL_ARREST_THREAT") && tacticNames.includes("VIDEO_CALL_IMPERSONATION")) {
    score += 20; // Digital arrest + video call
  }

  // Penalty for legitimate indicators
  score -= signals.safetyFactors * 8; // up to -80

  // Minimum/maximum bounds
  return clampScore(score);
}

function determineVerdict(score: number): Verdict {
  if (score <= 25) return "SAFE";
  if (score <= 69) return "SUSPICIOUS";
  return "SCAM_HOOK";
}

function generateHeadline(verdict: Verdict, signals: HookSignals): string {
  switch (verdict) {
    case "SCAM_HOOK":
      if (signals.digitalArrest.length > 0) return "Hang up. Call family. This is fake.";
      if (signals.jobScams.length > 0) return "Do not pay fees. Real jobs don't ask for money.";
      if (signals.shortenedUrls.length > 0 || signals.apkLinks.length > 0 || signals.lookalikeDomains.length > 0) return "Do not click links. Fake site. Call 1930.";
      if (signals.upiHandles.length > 0) return "Do not pay via UPI handle. Call 1930. Tell family.";
      if (signals.financialTraps.some((m) => /upi|transfer|deposit/i.test(m))) return "Do not pay. Call 1930. Tell family.";
      if (signals.isolationSecrecy.length > 0) return "Break isolation. Call family now. Call 1930.";
      return "This is a scam. Call 1930. Tell family.";
    case "SUSPICIOUS":
      return "Verify independently. Do not rush. Call 1930 if unsure.";
    case "SAFE":
      return "Appears legitimate. No action needed.";
  }
}

function generateSummary(verdict: Verdict, signals: HookSignals): string {
  switch (verdict) {
    case "SCAM_HOOK":
      return "Multiple Hook-stage coercion tactics detected. This is a scam attempting to isolate and pressure you into compliance.";
    case "SUSPICIOUS":
      return "Some suspicious elements found but not definitive. Verify independently through official channels before acting.";
    case "SAFE":
      return "This message appears to be a genuine notification with no coercion tactics detected.";
  }
}

function generateImmediateSteps(verdict: Verdict, signals: HookSignals): string[] {
  switch (verdict) {
    case "SCAM_HOOK":
      return [
        "1. Hang up or delete message immediately — do not pay, do not share any details",
        "2. Call 1930 (National Cybercrime Helpline) and report on Chakshu portal (sancharsaathi.gov.in/chakshu)",
        "3. Send the family alert message below to a trusted person right now to break isolation",
      ];
    case "SUSPICIOUS":
      return [
        "1. Do not act urgently — verify independently through official channels",
        "2. Call the organization on their official number (from website/card, not the message)",
        "3. If still unsure, call 1930 or report on Chakshu portal",
      ];
    case "SAFE":
      return [
        "1. Verify the transaction or delivery in your official app or website",
        "2. No further action needed — this appears to be a genuine notification",
        "3. Contact official customer care only if you have questions",
      ];
  }
}

function generateFamilyAlertMessage(verdict: Verdict, signals: HookSignals): string {
  if (verdict === "SCAM_HOOK") {
    if (signals.digitalArrest.length > 0) {
      return "SCAM ALERT: Fake police/CBI video call claiming digital arrest. I'm safe. Do not panic. Call me.";
    }
    if (signals.jobScams.length > 0) {
      return "SCAM ALERT: Fake job offer asking for registration fee. I'm safe. Do not pay. Call me.";
    }
    if (signals.shortenedUrls.length > 0 || signals.apkLinks.length > 0 || signals.lookalikeDomains.length > 0) {
      return "SCAM ALERT: Fake link sent to me. Do not click. I'm safe. Call me.";
    }
    if (signals.upiHandles.length > 0) {
      return "SCAM ALERT: Fake UPI handle asking for money. I'm safe. Do not pay. Call me.";
    }
    if (signals.financialTraps.some((m) => /upi|transfer|deposit/i.test(m))) {
      return "SCAM ALERT: Fake authority demanding money via UPI. I'm safe. Do not pay anything. Call me.";
    }
    if (signals.fakeAuthority.some((m) => /tra|customs|parcel/i.test(m))) {
      return "SCAM ALERT: Fake TRAI/Customs message threatening arrest over parcel. I'm safe. Call me.";
    }
    return "SCAM ALERT: Someone pretending to be police/CBI is threatening me. I'm safe. Call me immediately.";
  }
  if (verdict === "SUSPICIOUS") {
    return "Suspicious message received. Verifying now. Will update you shortly.";
  }
  return "";
}

export function buildHeuristicFallback(text: string): AnalysisResponse {
  const signals = extractHookSignals(text);
  const tactics = mapSignalsToTactics(signals);
  const riskScore = computeHeuristicScore(signals, tactics);
  const verdict = determineVerdict(riskScore);
  const headline = generateHeadline(verdict, signals);
  const summary = generateSummary(verdict, signals);
  const immediateSteps = generateImmediateSteps(verdict, signals);
  const familyAlertMessage = generateFamilyAlertMessage(verdict, signals);

  return {
    verdict,
    riskScore,
    headline,
    summary,
    hookTacticsDetected: tactics,
    immediateSteps,
    familyAlertMessage,
    source: "heuristic",
  };
}