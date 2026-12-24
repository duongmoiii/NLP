"""Lazy loader cho mô hình Transformer (BARTpho-syllable) fine-tuned trên Google Colab."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any

from app.config import TRANSFORMER_DIR, normalize_nfc


class TransformerChecker:
    def __init__(self, model_dir: Path = TRANSFORMER_DIR):
        self.model_dir = model_dir
        self._tokenizer: Any = None
        self._model: Any = None
        self._device: str = "cpu"
        self._loaded = False

    def has_artifacts(self) -> bool:
        if not self.model_dir.exists():
            return False
        has_config = (self.model_dir / "config.json").exists()
        has_weights = (
            (self.model_dir / "model.safetensors").exists()
            or (self.model_dir / "pytorch_model.bin").exists()
        )
        return has_config and has_weights

    def has_ml_packages(self) -> bool:
        return (
            importlib.util.find_spec("torch") is not None
            and importlib.util.find_spec("transformers") is not None
        )

    def status(self) -> tuple[bool, str, str]:
        if not self.has_artifacts():
            return (
                False,
                "not_found",
                f"Chưa tìm thấy trọng số model trong '{self.model_dir}'. Hãy chạy Colab và giải nén vào models/bartpho_vn_spell/.",
            )
        if not self.has_ml_packages():
            return (
                False,
                "missing_deps",
                "Đã tìm thấy model nhưng chưa cài PyTorch/Transformers. Chạy: pip install -r backend/requirements-ml.txt",
            )
        return (
            True,
            "colab_trained",
            f"Đã sẵn sàng nạp mô hình fine-tuned từ '{self.model_dir.name}'.",
        )

    def get_device(self) -> str:
        if self._loaded:
            return self._device
        if importlib.util.find_spec("torch") is None:
            return "cpu"
        import torch

        if torch.cuda.is_available():
            return "cuda"
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
        return "cpu"

    def _ensure_loaded(self) -> None:
        if self._loaded:
            return
        available, _, detail = self.status()
        if not available:
            raise RuntimeError(detail)

        import torch
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        self._device = self.get_device()
        self._tokenizer = AutoTokenizer.from_pretrained(str(self.model_dir))
        self._model = AutoModelForSeq2SeqLM.from_pretrained(str(self.model_dir))
        self._model.to(self._device)
        self._model.eval()
        self._loaded = True

    def correct(self, text: str, max_length: int = 160, num_beams: int = 4) -> str:
        self._ensure_loaded()
        import torch

        text_nfc = normalize_nfc(text)
        inputs = self._tokenizer(
            text_nfc,
            return_tensors="pt",
            truncation=True,
            max_length=max_length,
        ).to(self._device)

        with torch.no_grad():
            outputs = self._model.generate(
                **inputs,
                max_length=max_length,
                num_beams=num_beams,
            )
        decoded = self._tokenizer.decode(outputs[0], skip_special_tokens=True)
        return normalize_nfc(decoded.strip())
