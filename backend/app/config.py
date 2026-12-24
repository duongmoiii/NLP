from pathlib import Path
import re
import unicodedata

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = PROJECT_ROOT / "backend"
DATA_DIR = BACKEND_DIR / "app" / "data"
MODELS_DIR = PROJECT_ROOT / "models"

BASELINE_DIR = MODELS_DIR / "baseline"
TRANSFORMER_DIR = MODELS_DIR / "bartpho_vn_spell"
COLAB_METRICS_PATH = MODELS_DIR / "metrics.json"
FALLBACK_METRICS_PATH = DATA_DIR / "sample_metrics.json"
SAMPLE_CASES_PATH = DATA_DIR / "sample_cases.json"
BUILTIN_BASELINE_PATH = DATA_DIR / "builtin_baseline.json"

CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


def normalize_nfc(text: str) -> str:
    """Chuẩn hóa văn bản tiếng Việt sang Unicode NFC để tránh lệch chỉ số ký tự."""
    return unicodedata.normalize("NFC", text)


def strip_accents(text: str) -> str:
    nfd = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    return unicodedata.normalize("NFC", stripped).replace("đ", "d").replace("Đ", "D")


def collapse_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", normalize_nfc(text)).strip()
