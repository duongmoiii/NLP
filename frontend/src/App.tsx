import { useCallback, useEffect, useState } from "react";
import { checkVietnameseText, fetchHealth, fetchMetrics, fetchSamples } from "./api/client";
import { ErrorListPanel } from "./components/ErrorListPanel";
import { Header } from "./components/Header";
import { MetricsDashboard } from "./components/MetricsDashboard";
import { TextChecker } from "./components/TextChecker";
import type {
  CheckResponse,
  HealthResponse,
  IssueItem,
  MetricsResponse,
  ModelChoice,
  SampleCase,
} from "./types/api";

export default function App() {
  const [activeTab, setActiveTab] = useState<"checker" | "metrics">("checker");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [samples, setSamples] = useState<SampleCase[]>([]);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const [text, setText] = useState(
    "Hôm nay tôi đi hc ở trương đại hoc và ko kịp làm bài tập môn xử lí ngôn ngữ tự nhiên."
  );
  const [model, setModel] = useState<ModelChoice>("baseline");
  const [allowFallback, setAllowFallback] = useState(true);
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [ignoredIds, setIgnoredIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h);
        setHealthError(null);
      })
      .catch((err: Error) => setHealthError(err.message));

    fetchSamples()
      .then(setSamples)
      .catch(() => setSamples([]));

    fetchMetrics()
      .then((m) => {
        setMetrics(m);
        setMetricsError(null);
      })
      .catch((err: Error) => setMetricsError(err.message));
  }, []);

  const visibleIssues =
    result && result.original_text === text
      ? result.issues.filter((issue) => !ignoredIds.has(issue.id))
      : [];

  const handleCheck = useCallback(async () => {
    if (!text.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setIgnoredIds(new Set());
    setSelectedId(null);
    try {
      const data = await checkVietnameseText(text, model, allowFallback);
      // Đồng bộ NFC nếu server chuẩn hóa từ NFD
      setText(data.original_text);
      setResult(data);
      if (data.issues.length > 0) {
        setSelectedId(data.issues[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể kiểm tra văn bản.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [text, model, allowFallback]);

  const handleApplyOne = useCallback(
    (issue: IssueItem, chosen?: string) => {
      if (!result) return;
      const replacement = chosen ?? issue.suggestion;
      const base = text;
      const updated = base.slice(0, issue.start) + replacement + base.slice(issue.end);
      const delta = replacement.length - (issue.end - issue.start);

      const remainingIssues = result.issues
        .filter((it) => it.id !== issue.id)
        .map((it) =>
          it.start >= issue.end
            ? { ...it, start: it.start + delta, end: it.end + delta }
            : it
        );

      setText(updated);
      setResult({
        ...result,
        original_text: updated,
        issue_count: remainingIssues.length,
        issues: remainingIssues,
      });
      setSelectedId(remainingIssues[0]?.id ?? null);
    },
    [result, text]
  );

  const handleApplyAll = useCallback(() => {
    if (!result) return;
    const sortedDesc = [...visibleIssues].sort((a, b) => b.start - a.start);
    let updated = text;
    for (const issue of sortedDesc) {
      updated = updated.slice(0, issue.start) + issue.suggestion + updated.slice(issue.end);
    }
    setText(updated);
    setResult({
      ...result,
      original_text: updated,
      corrected_text: updated,
      issue_count: 0,
      issues: [],
    });
    setIgnoredIds(new Set());
    setSelectedId(null);
  }, [result, visibleIssues, text]);

  const handleIgnoreOne = useCallback((id: string) => {
    setIgnoredIds((prev) => new Set(prev).add(id));
    setSelectedId((cur) => (cur === id ? null : cur));
  }, []);

  const handlePickSample = useCallback((sampleText: string) => {
    setText(sampleText);
    setResult(null);
    setErrorMsg(null);
    setIgnoredIds(new Set());
    setSelectedId(null);
  }, []);

  const handleClear = useCallback(() => {
    setText("");
    setResult(null);
    setErrorMsg(null);
    setIgnoredIds(new Set());
    setSelectedId(null);
  }, []);

  const handleCopyClean = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.corrected_text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }, [result]);

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        health={health}
        healthError={healthError}
      />

      <main className="container main-content">
        {activeTab === "checker" ? (
          <div className="workspace-grid">
            <TextChecker
              text={text}
              onTextChange={(val) => {
                setText(val);
                if (result && val !== result.original_text) {
                  setResult(null);
                  setIgnoredIds(new Set());
                  setSelectedId(null);
                }
              }}
              model={model}
              onModelChange={setModel}
              allowFallback={allowFallback}
              onAllowFallbackChange={setAllowFallback}
              result={result}
              visibleIssues={visibleIssues}
              selectedId={selectedId}
              onSelectIssue={setSelectedId}
              onCheck={handleCheck}
              onClear={handleClear}
              onCopyClean={handleCopyClean}
              copied={copied}
              loading={loading}
              errorMsg={errorMsg}
              samples={samples}
              onPickSample={handlePickSample}
              health={health}
            />
            <ErrorListPanel
              issues={visibleIssues}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onApplyOne={handleApplyOne}
              onIgnoreOne={handleIgnoreOne}
              onApplyAll={handleApplyAll}
              hasChecked={Boolean(result && result.original_text === text)}
            />
          </div>
        ) : (
          <MetricsDashboard metrics={metrics} errorMsg={metricsError} />
        )}
      </main>
    </div>
  );
}
