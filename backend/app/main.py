"""FastAPI server cho ứng dụng kiểm tra chính tả & từ vựng tiếng Việt."""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.schemas import CheckRequest, CheckResponse, HealthResponse, MetricsResponse, SampleCase
from app.services.model_manager import ModelManager

app = FastAPI(
    title="VN VocabTest API",
    description="API kiểm tra chính tả & từ vựng tiếng Việt theo ngữ cảnh (Baseline N-gram & BARTpho Colab).",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

manager = ModelManager()


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return manager.health()


@app.get("/api/samples", response_model=list[SampleCase])
def samples() -> list[SampleCase]:
    return [SampleCase(**item) for item in manager.get_samples()]


@app.get("/api/metrics", response_model=MetricsResponse)
def metrics() -> MetricsResponse:
    return MetricsResponse(**manager.get_metrics())


@app.post("/api/check", response_model=CheckResponse)
def check_text(payload: CheckRequest) -> CheckResponse:
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Văn bản kiểm tra không được để trống.")
    try:
        return manager.check(
            text=payload.text,
            model=payload.model,
            allow_fallback=payload.allow_fallback,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
