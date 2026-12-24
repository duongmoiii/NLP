"""Quản lý thống nhất Baseline & Transformer checker + Metrics JSON."""

from __future__ import annotations

import json
import time
from typing import Any

from app.config import (
    COLAB_METRICS_PATH,
    FALLBACK_METRICS_PATH,
    SAMPLE_CASES_PATH,
    normalize_nfc,
)
from app.schemas import CheckResponse, HealthResponse, ModelChoice, ModelStatus
from app.services.baseline_checker import BaselineChecker
from app.services.diff_analyzer import analyze_diff
from app.services.transformer_checker import TransformerChecker


class ModelManager:
    def __init__(self) -> None:
        self.baseline = BaselineChecker()
        self.transformer = TransformerChecker()

    def get_metrics(self) -> dict[str, Any]:
        if COLAB_METRICS_PATH.exists():
            return json.loads(COLAB_METRICS_PATH.read_text(encoding="utf-8"))
        return json.loads(FALLBACK_METRICS_PATH.read_text(encoding="utf-8"))

    def get_samples(self) -> list[dict[str, str]]:
        return json.loads(SAMPLE_CASES_PATH.read_text(encoding="utf-8"))

    def health(self) -> HealthResponse:
        tf_ok, tf_source, tf_detail = self.transformer.status()
        metrics_source = "google_colab" if COLAB_METRICS_PATH.exists() else "demo_placeholder"
        return HealthResponse(
            status="ok",
            device=self.transformer.get_device(),
            models={
                "baseline": ModelStatus(
                    available=True,
                    source=self.baseline.source,
                    detail=(
                        "Đang dùng bảng từ điển & Bigram LM huấn luyện từ Colab."
                        if self.baseline.source == "colab_trained"
                        else "Đang dùng từ điển tiếng Việt tích hợp sẵn (chế độ chạy ngay trước khi tải model Colab)."
                    ),
                ),
                "transformer": ModelStatus(
                    available=tf_ok,
                    source=tf_source,
                    detail=tf_detail,
                ),
            },
            metrics_source=metrics_source,
        )

    def check(self, text: str, model: ModelChoice = "baseline", allow_fallback: bool = False) -> CheckResponse:
        orig_nfc = normalize_nfc(text)
        t0 = time.perf_counter()
        model_used: ModelChoice = model
        fallback_notice: str | None = None

        if model == "transformer":
            tf_ok, _, tf_detail = self.transformer.status()
            if not tf_ok:
                if not allow_fallback:
                    raise RuntimeError(tf_detail)
                model_used = "baseline"
                fallback_notice = f"Transformer chưa sẵn sàng nên hệ thống tạm dùng Baseline. ({tf_detail})"
                corrected = self.baseline.correct(orig_nfc)
                conf_base = 0.84
            else:
                corrected = self.transformer.correct(orig_nfc)
                conf_base = 0.92
        else:
            corrected = self.baseline.correct(orig_nfc)
            conf_base = 0.84

        issues = analyze_diff(
            original_text=orig_nfc,
            corrected_text=corrected,
            candidate_fn=self.baseline.get_candidates,
            confidence_base=conf_base,
        )
        latency_ms = round((time.perf_counter() - t0) * 1000, 2)

        return CheckResponse(
            original_text=orig_nfc,
            corrected_text=corrected,
            model_requested=model,
            model_used=model_used,
            fallback_notice=fallback_notice,
            latency_ms=latency_ms,
            word_count=len(orig_nfc.split()),
            issue_count=len(issues),
            issues=issues,
        )
