/**
 * Fraud Shield - Prompt Engineering Module (Stage 02: The Hook)
 *
 * Re-exports heuristic functions for backward compatibility.
 * The API route now uses inline prompt building with standard fetch.
 */

export {
  extractHookSignals,
  buildHeuristicFallback,
  type HookSignals,
  type Verdict,
  type HookTactic,
  type AnalysisResponse,
} from "./heuristics";