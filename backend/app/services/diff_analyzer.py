"""Phân tích khác biệt giữa câu gốc và câu đã sửa để tạo danh sách lỗi chính xác theo ký tự."""

from __future__ import annotations

from difflib import SequenceMatcher
import re
from typing import Callable

from app.config import normalize_nfc, strip_accents
from app.schemas import ErrorType, IssueItem

TOKEN_SPAN_RE = re.compile(r"[0-9A-Za-zÀ-ỹđĐ]+|[^\w\s]", re.UNICODE)

CONSONANT_SWAPS: list[tuple[str, str]] = [
    ("tr", "ch"), ("ch", "tr"),
    ("s", "x"), ("x", "s"),
    ("l", "n"), ("n", "l"),
    ("gi", "d"), ("d", "gi"),
    ("r", "d"), ("d", "r"),
    ("r", "gi"), ("gi", "r"),
]

ERROR_LABELS_VI: dict[ErrorType, str] = {
    "diacritic": "Sai dấu thanh / thiếu dấu",
    "consonant_confusion": "Nhầm phụ âm đầu",
    "typo": "Gõ sai / gõ tắt",
    "context": "Lỗi từ vựng / ngữ cảnh",
}


def edit_distance_le2(a: str, b: str) -> int:
    if abs(len(a) - len(b)) > 2:
        return 3
    if a == b:
        return 0
    dp = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev = dp[0]
        dp[0] = i
        row_min = dp[0]
        for j, cb in enumerate(b, 1):
            cur = dp[j]
            cost = 0 if ca == cb else 1
            dp[j] = min(dp[j] + 1, dp[j - 1] + 1, prev + cost)
            prev = cur
            if dp[j] < row_min:
                row_min = dp[j]
        if row_min > 2:
            return 3
    return dp[-1]


def classify_error(original: str, suggestion: str) -> tuple[ErrorType, str]:
    orig_l = original.lower().strip()
    sugg_l = suggestion.lower().strip()

    if strip_accents(orig_l) == strip_accents(sugg_l) and orig_l != sugg_l:
        return "diacritic", f"Từ \"{original}\" khác dấu thanh so với \"{suggestion}\"."

    for p1, p2 in CONSONANT_SWAPS:
        if orig_l.startswith(p1) and sugg_l.startswith(p2):
            if strip_accents(orig_l[len(p1):]) == strip_accents(sugg_l[len(p2):]):
                return (
                    "consonant_confusion",
                    f"Cặp phụ âm đầu \"{p1}/{p2}\" dễ bị nhầm trong tiếng Việt.",
                )

    if edit_distance_le2(orig_l, sugg_l) <= 2 or len(orig_l) <= 2 and len(sugg_l) >= 3:
        return "typo", f"Có thể là lỗi gõ phím hoặc gõ tắt của \"{suggestion}\"."

    return "context", f"Từ \"{suggestion}\" phù hợp hơn với ngữ cảnh của câu."


def tokenize_with_spans(text: str) -> list[tuple[str, int, int]]:
    return [(m.group(0), m.start(), m.end()) for m in TOKEN_SPAN_RE.finditer(text)]


def analyze_diff(
    original_text: str,
    corrected_text: str,
    candidate_fn: Callable[[str], list[str]] | None = None,
    confidence_base: float = 0.88,
) -> list[IssueItem]:
    """Đối chiếu nguyên bản Unicode NFC và trả về IssueItem có vị trí start/end chính xác."""
    orig_nfc = normalize_nfc(original_text)
    corr_nfc = normalize_nfc(corrected_text)

    if orig_nfc == corr_nfc:
        return []

    orig_spans = tokenize_with_spans(orig_nfc)
    corr_spans = tokenize_with_spans(corr_nfc)
    orig_toks = [t[0] for t in orig_spans]
    corr_toks = [t[0] for t in corr_spans]

    matcher = SequenceMatcher(None, orig_toks, corr_toks)
    issues: list[IssueItem] = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue
        if i1 == i2:
            # Bỏ qua chèn mới thuần túy không gắn với token gốc
            continue

        start_char = orig_spans[i1][1]
        end_char = orig_spans[i2 - 1][2]
        orig_chunk = orig_nfc[start_char:end_char]

        if j1 == j2:
            sugg_chunk = ""
        else:
            sugg_start = corr_spans[j1][1]
            sugg_end = corr_spans[j2 - 1][2]
            sugg_chunk = corr_nfc[sugg_start:sugg_end]

        if orig_chunk == sugg_chunk or not sugg_chunk:
            continue

        err_type, reason_vi = classify_error(orig_chunk, sugg_chunk)
        extra_cands: list[str] = []
        if candidate_fn is not None and " " not in orig_chunk:
            extra_cands = [c for c in candidate_fn(orig_chunk) if c.lower() != sugg_chunk.lower()]

        candidates = [sugg_chunk]
        for c in extra_cands:
            if len(candidates) >= 4:
                break
            if c not in candidates:
                candidates.append(c)

        # Độ tin cậy heuristic theo loại lỗi
        conf_adjust = {
            "diacritic": 0.05,
            "consonant_confusion": 0.03,
            "typo": 0.02,
            "context": -0.04,
        }[err_type]
        confidence = round(max(0.55, min(0.99, confidence_base + conf_adjust)), 2)

        issues.append(
            IssueItem(
                id=f"err-{len(issues)}",
                start=start_char,
                end=end_char,
                original=orig_chunk,
                suggestion=sugg_chunk,
                candidates=candidates,
                error_type=err_type,
                label_vi=ERROR_LABELS_VI[err_type],
                reason_vi=reason_vi,
                confidence=confidence,
            )
        )

    return issues
