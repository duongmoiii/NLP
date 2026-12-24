import { Check, Sparkles, X } from "lucide-react";
import type { ErrorType, IssueItem } from "../types/api";

export const ERROR_STYLE_META: Record<ErrorType, { label: string; badgeClass: string; markClass: string }> = {
  diacritic: {
    label: "Sai dấu thanh",
    badgeClass: "badge-diacritic",
    markClass: "mark-diacritic",
  },
  consonant_confusion: {
    label: "Nhầm phụ âm đầu",
    badgeClass: "badge-consonant",
    markClass: "mark-consonant",
  },
  typo: {
    label: "Gõ sai / gõ tắt",
    badgeClass: "badge-typo",
    markClass: "mark-typo",
  },
  context: {
    label: "Ngữ cảnh / dùng từ",
    badgeClass: "badge-context",
    markClass: "mark-context",
  },
};

interface ErrorListPanelProps {
  issues: IssueItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onApplyOne: (issue: IssueItem, chosen?: string) => void;
  onIgnoreOne: (id: string) => void;
  onApplyAll: () => void;
  hasChecked: boolean;
}

export function ErrorListPanel({
  issues,
  selectedId,
  onSelect,
  onApplyOne,
  onIgnoreOne,
  onApplyAll,
  hasChecked,
}: ErrorListPanelProps) {
  return (
    <aside className="card error-panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Danh sách gợi ý</h2>
          <p className="panel-caption">
            {!hasChecked
              ? "Bấm “Kiểm tra ngay” để phân tích văn bản"
              : issues.length === 0
                ? "Không phát hiện lỗi nào cần sửa"
                : `Phát hiện ${issues.length} vị trí nên xem lại`}
          </p>
        </div>
        {issues.length > 0 && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onApplyAll}>
            <Sparkles size={14} />
            Sửa tất cả
          </button>
        )}
      </div>

      <div className="legend-row" aria-label="Chú giải loại lỗi">
        {(Object.keys(ERROR_STYLE_META) as ErrorType[]).map((key) => (
          <span key={key} className={`legend-chip ${ERROR_STYLE_META[key].badgeClass}`}>
            {ERROR_STYLE_META[key].label}
          </span>
        ))}
      </div>

      <div className="issue-list">
        {!hasChecked ? (
          <div className="empty-state">
            Nhập đoạn văn tiếng Việt ở bên trái hoặc chọn một câu mẫu phía dưới để bắt đầu kiểm tra.
          </div>
        ) : issues.length === 0 ? (
          <div className="empty-state success-state">
            <Check size={22} />
            <span>Câu văn rõ ràng, không phát hiện lỗi chính tả theo mô hình hiện tại.</span>
          </div>
        ) : (
          issues.map((issue) => {
            const meta = ERROR_STYLE_META[issue.error_type];
            const isActive = issue.id === selectedId;
            return (
              <div
                key={issue.id}
                className={`issue-card ${isActive ? "active" : ""}`}
                onClick={() => onSelect(issue.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(issue.id);
                  }
                }}
              >
                <div className="issue-top">
                  <span className={`type-badge ${meta.badgeClass}`}>{issue.label_vi}</span>
                  <span className="confidence-text">{Math.round(issue.confidence * 100)}%</span>
                </div>
                <div className="issue-diff">
                  <span className="orig-word">{issue.original}</span>
                  <span className="diff-arrow" aria-hidden="true">→</span>
                  <span className="sugg-word">{issue.suggestion}</span>
                </div>
                <p className="issue-reason">{issue.reason_vi}</p>

                {issue.candidates.length > 1 && (
                  <div className="cand-row">
                    {issue.candidates.map((cand) => (
                      <button
                        key={cand}
                        type="button"
                        className="cand-chip"
                        onClick={(e) => {
                          e.stopPropagation();
                          onApplyOne(issue, cand);
                        }}
                      >
                        {cand}
                      </button>
                    ))}
                  </div>
                )}

                <div className="issue-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      onApplyOne(issue);
                    }}
                  >
                    <Check size={13} />
                    Chấp nhận
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      onIgnoreOne(issue.id);
                    }}
                  >
                    <X size={13} />
                    Bỏ qua
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
