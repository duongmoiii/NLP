import { BookOpenCheck, BarChart3, CheckCircle2, FileSearch, AlertCircle } from "lucide-react";
import type { HealthResponse } from "../types/api";

interface HeaderProps {
  activeTab: "checker" | "metrics";
  onTabChange: (tab: "checker" | "metrics") => void;
  health: HealthResponse | null;
  healthError: string | null;
}

export function Header({ activeTab, onTabChange, health, healthError }: HeaderProps) {
  const transformerReady = Boolean(health?.models?.transformer?.available);
  const baselineSource = health?.models?.baseline?.source;

  return (
    <header className="app-header">
      <div className="container header-inner">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <BookOpenCheck size={20} strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="brand-title">VN VocabTest</h1>
            <p className="brand-subtitle">Kiểm tra từ vựng &amp; chính tả tiếng Việt theo ngữ cảnh</p>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Điều hướng chính">
          <button
            type="button"
            className={`nav-tab ${activeTab === "checker" ? "active" : ""}`}
            onClick={() => onTabChange("checker")}
          >
            <FileSearch size={16} />
            <span>Kiểm tra văn bản</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === "metrics" ? "active" : ""}`}
            onClick={() => onTabChange("metrics")}
          >
            <BarChart3 size={16} />
            <span>Kết quả Colab</span>
          </button>
        </nav>

        <div className="status-area">
          {healthError ? (
            <span className="status-pill status-error" title={healthError}>
              <AlertCircle size={14} />
              Mất kết nối API
            </span>
          ) : health ? (
            <span
              className={`status-pill ${transformerReady ? "status-ready" : "status-baseline"}`}
              title={
                transformerReady
                  ? "Cả Baseline và BARTpho Transformer đã sẵn sàng."
                  : health.models.transformer?.detail
              }
            >
              <CheckCircle2 size={14} />
              {transformerReady
                ? "BARTpho sẵn sàng"
                : baselineSource === "colab_trained"
                  ? "Baseline Colab"
                  : "Baseline tích hợp"}
            </span>
          ) : (
            <span className="status-pill status-neutral">Đang kết nối...</span>
          )}
        </div>
      </div>
    </header>
  );
}
