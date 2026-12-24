import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Info, CheckCircle2, Cpu, Gauge, Target, Layers } from "lucide-react";
import type { MetricsResponse } from "../types/api";

interface MetricsDashboardProps {
  metrics: MetricsResponse | null;
  errorMsg: string | null;
}

export function MetricsDashboard({ metrics, errorMsg }: MetricsDashboardProps) {
  if (errorMsg) {
    return (
      <div className="card dashboard-empty">
        <p>{errorMsg}</p>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="card dashboard-empty">
        <p>Đang tải dữ liệu đánh giá từ server...</p>
      </div>
    );
  }

  const baseline = metrics.models.baseline;
  const transformer = metrics.models.transformer;
  const isPlaceholder = metrics.source !== "google_colab";
  const featured = transformer ?? baseline;

  const comparisonData = [
    {
      metric: "Detection F1",
      Baseline: baseline ? Number((baseline.detection.f1 * 100).toFixed(1)) : 0,
      Transformer: transformer ? Number((transformer.detection.f1 * 100).toFixed(1)) : 0,
    },
    {
      metric: "Correction F1",
      Baseline: baseline ? Number((baseline.correction.f1 * 100).toFixed(1)) : 0,
      Transformer: transformer ? Number((transformer.correction.f1 * 100).toFixed(1)) : 0,
    },
    {
      metric: "Exact Match",
      Baseline: baseline ? Number((baseline.exact_match * 100).toFixed(1)) : 0,
      Transformer: transformer ? Number((transformer.exact_match * 100).toFixed(1)) : 0,
    },
  ];

  const errorTypeData = (baseline?.error_breakdown ?? []).map((bItem) => {
    const tItem = transformer?.error_breakdown.find((x) => x.error_type === bItem.error_type);
    return {
      category: bItem.label_vi,
      Baseline: Number((bItem.fix_rate * 100).toFixed(1)),
      Transformer: tItem ? Number((tItem.fix_rate * 100).toFixed(1)) : 0,
    };
  });

  return (
    <div className="dashboard-grid">
      <div className={`alert ${isPlaceholder ? "alert-warn" : "alert-success"}`}>
        {isPlaceholder ? <Info size={16} /> : <CheckCircle2 size={16} />}
        <span>
          {isPlaceholder
            ? metrics.note ??
              "Đang hiển thị số liệu mẫu. Hãy chạy colab/VN_SpellCheck_Colab.ipynb và chép metrics.json vào thư mục models/."
            : `Đang hiển thị kết quả huấn luyện thật từ Google Colab trên tập ${metrics.dataset} (${metrics.test_samples} câu test).`}
        </span>
      </div>

      {featured && (
        <div className="kpi-grid">
          <div className="card kpi-card">
            <div className="kpi-head">
              <Target size={16} />
              <span>Correction F1</span>
            </div>
            <div className="kpi-value">{(featured.correction.f1 * 100).toFixed(1)}%</div>
            <div className="kpi-sub">{featured.name}</div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-head">
              <CheckCircle2 size={16} />
              <span>Exact Match</span>
            </div>
            <div className="kpi-value">{(featured.exact_match * 100).toFixed(1)}%</div>
            <div className="kpi-sub">Sửa đúng hoàn toàn cả câu</div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-head">
              <Layers size={16} />
              <span>CER / WER</span>
            </div>
            <div className="kpi-value">
              {(featured.cer * 100).toFixed(1)}% / {(featured.wer * 100).toFixed(1)}%
            </div>
            <div className="kpi-sub">Càng thấp càng tốt</div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-head">
              <Gauge size={16} />
              <span>Tốc độ suy luận</span>
            </div>
            <div className="kpi-value">{featured.latency_ms.toFixed(1)} ms</div>
            <div className="kpi-sub">Trung bình mỗi câu ({featured.model_size_mb} MB)</div>
          </div>
        </div>
      )}

      <div className="charts-two-col">
        <div className="card chart-card">
          <h3 className="panel-title">So sánh Baseline vs Transformer (%)</h3>
          <p className="panel-caption">Đánh giá trên cùng tập test VSEC</p>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={comparisonData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fill: "#475569", fontSize: 12 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fill: "#475569", fontSize: 12 }} />
                <Tooltip formatter={(val: number) => [`${val}%`, ""]} />
                <Legend />
                <Bar dataKey="Baseline" fill="#64748b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Transformer" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card chart-card">
          <h3 className="panel-title">Tỷ lệ sửa đúng theo nhóm lỗi (%)</h3>
          <p className="panel-caption">Phân tách lỗi đặc thù tiếng Việt</p>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={errorTypeData}
                layout="vertical"
                margin={{ top: 12, right: 20, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fill: "#475569", fontSize: 12 }} />
                <YAxis type="category" dataKey="category" width={145} tick={{ fill: "#334155", fontSize: 11.5 }} />
                <Tooltip formatter={(val: number) => [`${val}%`, ""]} />
                <Legend />
                <Bar dataKey="Baseline" fill="#94a3b8" radius={[0, 6, 6, 0]} />
                <Bar dataKey="Transformer" fill="#0f766e" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card table-card">
        <div className="table-head-row">
          <Cpu size={16} />
          <h3 className="panel-title">Thông số huấn luyện (Google Colab)</h3>
        </div>
        <div className="hp-grid">
          {Object.entries(metrics.hyperparameters).map(([k, v]) => (
            <div key={k} className="hp-item">
              <span className="hp-key">{k}</span>
              <span className="hp-val">{String(v)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
