from typing import Any, Literal
from pydantic import BaseModel, Field

ModelChoice = Literal["baseline", "transformer"]
ErrorType = Literal["diacritic", "consonant_confusion", "typo", "context"]


class CheckRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=3000, description="Văn bản tiếng Việt cần kiểm tra")
    model: ModelChoice = Field(default="baseline", description="Mô hình suy luận: baseline hoặc transformer")
    allow_fallback: bool = Field(
        default=False,
        description="Nếu transformer chưa sẵn sàng, tự chuyển về baseline thay vì trả lỗi 503",
    )


class IssueItem(BaseModel):
    id: str
    start: int
    end: int
    original: str
    suggestion: str
    candidates: list[str]
    error_type: ErrorType
    label_vi: str
    reason_vi: str
    confidence: float


class CheckResponse(BaseModel):
    original_text: str
    corrected_text: str
    model_requested: ModelChoice
    model_used: ModelChoice
    fallback_notice: str | None = None
    latency_ms: float
    word_count: int
    issue_count: int
    issues: list[IssueItem]


class ModelStatus(BaseModel):
    available: bool
    source: str
    detail: str


class HealthResponse(BaseModel):
    status: str
    device: str
    models: dict[str, ModelStatus]
    metrics_source: str


class SampleCase(BaseModel):
    id: str
    title: str
    category: str
    text: str


class MetricsResponse(BaseModel):
    source: str
    dataset: str
    test_samples: int
    note: str | None = None
    hyperparameters: dict[str, Any]
    models: dict[str, Any]
