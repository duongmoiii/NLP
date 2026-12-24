export type ModelChoice = "baseline" | "transformer";
export type ErrorType = "diacritic" | "consonant_confusion" | "typo" | "context";

export interface IssueItem {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  candidates: string[];
  error_type: ErrorType;
  label_vi: string;
  reason_vi: string;
  confidence: number;
}

export interface CheckResponse {
  original_text: string;
  corrected_text: string;
  model_requested: ModelChoice;
  model_used: ModelChoice;
  fallback_notice: string | null;
  latency_ms: number;
  word_count: number;
  issue_count: number;
  issues: IssueItem[];
}

export interface ModelStatus {
  available: boolean;
  source: string;
  detail: string;
}

export interface HealthResponse {
  status: string;
  device: string;
  models: Record<string, ModelStatus>;
  metrics_source: string;
}

export interface SampleCase {
  id: string;
  title: string;
  category: string;
  text: string;
}

export interface ErrorBreakdownItem {
  error_type: ErrorType;
  label_vi: string;
  total: number;
  fixed: number;
  fix_rate: number;
}

export interface SingleModelMetrics {
  name: string;
  detection: { precision: number; recall: number; f1: number };
  correction: { precision: number; recall: number; f1: number };
  exact_match: number;
  cer: number;
  wer: number;
  latency_ms: number;
  model_size_mb: number;
  error_breakdown: ErrorBreakdownItem[];
}

export interface MetricsResponse {
  source: string;
  dataset: string;
  test_samples: number;
  note?: string | null;
  hyperparameters: Record<string, string | number>;
  models: Record<string, SingleModelMetrics>;
}
