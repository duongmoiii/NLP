import { useMemo } from "react";
import { Copy, Eraser, Loader2, SearchCheck, AlertTriangle, Check } from "lucide-react";
import type { CheckResponse, HealthResponse, IssueItem, ModelChoice, SampleCase } from "../types/api";
import { ERROR_STYLE_META } from "./ErrorListPanel";

interface TextCheckerProps {
  text: string;
  onTextChange: (value: string) => void;
  model: ModelChoice;
  onModelChange: (model: ModelChoice) => void;
  allowFallback: boolean;
  onAllowFallbackChange: (value: boolean) => void;
  result: CheckResponse | null;
  visibleIssues: IssueItem[];
  selectedId: string | null;
  onSelectIssue: (id: string) => void;
  onCheck: () => void;
  onClear: () => void;
  onCopyClean: () => void;
  copied: boolean;
  loading: boolean;
  errorMsg: string | null;
  samples: SampleCase[];
  onPickSample: (sampleText: string) => void;
  health: HealthResponse | null;
}

export function TextChecker({
  text,
  onTextChange,
  model,
  onModelChange,
  allowFallback,
  onAllowFallbackChange,
  result,
  visibleIssues,
  selectedId,
  onSelectIssue,
  onCheck,
  onClear,
  onCopyClean,
  copied,
  loading,
  errorMsg,
  samples,
  onPickSample,
  health,
}: TextCheckerProps) {
  const transformerReady = Boolean(health?.models?.transformer?.available);
  const wordCount = useMemo(() => (text.trim() ? text.trim().split(/\s+/).length : 0), [text]);

  const highlightedSegments = useMemo(() => {
    if (!result || result.original_text !== text || visibleIssues.length === 0) {
      return null;
    }
    const sorted = [...visibleIssues].sort((a, b) => a.start - b.start);
    const parts: Array<{ key: string; content: string; issue?: IssueItem }> = [];
    let cursor = 0;

    for (const issue of sorted) {
      if (issue.start < cursor) continue;
      if (issue.start > cursor) {
        parts.push({ key: `t-${cursor}`, content: result.original_text.slice(cursor, issue.start) });
      }
      parts.push({
        key: issue.id,
        content: result.original_text.slice(issue.start, issue.end),
        issue,
      });
      cursor = issue.end;
    }
    if (cursor < result.original_text.length) {
      parts.push({ key: `t-${cursor}`, content: result.original_text.slice(cursor) });
    }
    return parts;
  }, [result, text, visibleIssues]);

  return (
    <section className="checker-column">
      <div className="card editor-card">
        <div className="toolbar">
          <div className="model-switcher" role="radiogroup" aria-label="Chọn mô hình NLP">
            <button
              type="button"
              role="radio"
              aria-checked={model === "baseline"}
              className={`seg-btn ${model === "baseline" ? "active" : ""}`}
              onClick={() => onModelChange("baseline")}
            >
              Baseline (N-gram)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={model === "transformer"}
              className={`seg-btn ${model === "transformer" ? "active" : ""}`}
              onClick={() => onModelChange("transformer")}
            >
              Transformer (BARTpho)
              {!transformerReady && <span className="dot-warn" title="Chưa nạp model Colab" />}
            </button>
          </div>

          <label className="fallback-toggle">
            <input
              type="checkbox"
              checked={allowFallback}
              onChange={(e) => onAllowFallbackChange(e.target.checked)}
            />
            <span>Tự fallback sang Baseline</span>
          </label>
        </div>

        <label htmlFor="vn-input" className="sr-only">
          Văn bản tiếng Việt cần kiểm tra
        </label>
        <textarea
          id="vn-input"
          className="editor-textarea"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="Nhập hoặc dán đoạn văn tiếng Việt cần kiểm tra chính tả, dấu thanh, phụ âm đầu hoặc cách dùng từ..."
          rows={6}
        />

        <div className="editor-footer">
          <div className="editor-meta">
            <span>{wordCount} từ</span>
            <span>·</span>
            <span>{text.length} ký tự</span>
            {result && (
              <>
                <span>·</span>
                <span className="mono-metric">{result.latency_ms.toFixed(1)} ms</span>
                <span>·</span>
                <span className="used-tag">
                  Dùng: {result.model_used === "transformer" ? "BARTpho" : "Baseline"}
                </span>
              </>
            )}
          </div>
          <div className="editor-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClear} disabled={!text}>
              <Eraser size={15} />
              Xóa
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onCheck}
              disabled={loading || !text.trim()}
            >
              {loading ? <Loader2 size={16} className="spin" /> : <SearchCheck size={16} />}
              {loading ? "Đang phân tích..." : "Kiểm tra ngay"}
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="alert alert-error" role="alert">
          <AlertTriangle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {result?.fallback_notice && (
        <div className="alert alert-warn" role="status">
          <AlertTriangle size={16} />
          <span>{result.fallback_notice}</span>
        </div>
      )}

      {result && result.original_text === text && (
        <div className="card preview-card">
          <div className="preview-header">
            <h3 className="panel-title">Xem trực tiếp vị trí lỗi</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCopyClean}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Đã sao chép" : "Sao chép bản sạch"}
            </button>
          </div>

          <div className="highlight-surface">
            {highlightedSegments
              ? highlightedSegments.map((seg) =>
                  seg.issue ? (
                    <button
                      key={seg.key}
                      type="button"
                      className={`inline-mark ${ERROR_STYLE_META[seg.issue.error_type].markClass} ${
                        selectedId === seg.issue.id ? "selected" : ""
                      }`}
                      onClick={() => onSelectIssue(seg.issue!.id)}
                      title={`${seg.issue.label_vi}: → ${seg.issue.suggestion}`}
                    >
                      {seg.content}
                    </button>
                  ) : (
                    <span key={seg.key}>{seg.content}</span>
                  )
                )
              : result.original_text}
          </div>

          {result.corrected_text !== result.original_text && (
            <div className="clean-box">
              <span className="clean-label">Gợi ý toàn câu:</span>
              <p className="clean-text">{result.corrected_text}</p>
            </div>
          )}
        </div>
      )}

      <div className="samples-section">
        <span className="samples-label">Câu mẫu thử nhanh:</span>
        <div className="samples-row">
          {samples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="sample-chip"
              onClick={() => onPickSample(sample.text)}
              title={sample.text}
            >
              {sample.title}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
