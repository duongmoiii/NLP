"""Baseline checker: Từ điển tần suất + luật nhầm tiếng Việt + Levenshtein + Bigram LM."""

from __future__ import annotations

from collections import defaultdict
import json
import math
from pathlib import Path
import re

from app.config import BASELINE_DIR, BUILTIN_BASELINE_PATH, normalize_nfc, strip_accents
from app.services.diff_analyzer import CONSONANT_SWAPS, edit_distance_le2

TOKEN_RE = re.compile(r"[0-9A-Za-zÀ-ỹđĐ]+|[^\w\s]", re.UNICODE)


def _is_word(tok: str) -> bool:
    return bool(re.match(r"^[A-Za-zÀ-ỹđĐ]+$", tok))


def _apply_case(template: str, word: str) -> str:
    if not template or not word:
        return word
    if template.isupper() and len(template) > 1:
        return word.upper()
    if template[0].isupper():
        return word[0].upper() + word[1:]
    return word


def _join_tokens(tokens: list[str]) -> str:
    result = ""
    for tok in tokens:
        if not result:
            result = tok
        elif re.match(r'^[.,!?;:%\])"”’]+$', tok):
            result += tok
        elif result.endswith(("(", "[", '"', "“", "‘")):
            result += tok
        else:
            result += " " + tok
    return result


class BaselineChecker:
    def __init__(self, colab_dir: Path = BASELINE_DIR, builtin_path: Path = BUILTIN_BASELINE_PATH):
        self.colab_dir = colab_dir
        self.builtin_path = builtin_path
        self.source = "builtin_demo"
        self.unigram: dict[str, int] = {}
        self.bigram: dict[str, int] = {}
        self.shortcut_map: dict[str, str] = {}
        self.phrase_rules: list[tuple[str, str]] = []
        self.ascii_index: dict[str, list[str]] = defaultdict(list)
        self.total_tokens = 1
        self.vocab_size = 1
        self._load()

    def _load(self) -> None:
        # Luôn nạp shortcut_map & phrase_rules tích hợp để bắt lỗi gõ tắt / cụm từ phổ biến
        if self.builtin_path.exists():
            data = json.loads(self.builtin_path.read_text(encoding="utf-8"))
            self.shortcut_map = {k.lower(): v for k, v in data.get("shortcut_map", {}).items()}
            self.phrase_rules = [
                (normalize_nfc(src), normalize_nfc(dst))
                for src, dst in data.get("phrase_rules", [])
                if src.lower() != dst.lower()
            ]
            builtin_vocab = {k.lower(): int(v) for k, v in data.get("vocab_freq", {}).items() if " " not in k and "_" not in k}
        else:
            builtin_vocab = {}

        vocab_path = self.colab_dir / "vn_vocab.json"
        bigram_path = self.colab_dir / "bigram_counts.json"
        if vocab_path.exists() and bigram_path.exists():
            self.unigram = {k.lower(): int(v) for k, v in json.loads(vocab_path.read_text(encoding="utf-8")).items()}
            self.bigram = {k.lower(): int(v) for k, v in json.loads(bigram_path.read_text(encoding="utf-8")).items()}
            self.source = "colab_trained"
        else:
            self.unigram = builtin_vocab
            self.bigram = {}
            self.source = "builtin_demo"

        self.total_tokens = max(sum(self.unigram.values()), 1)
        self.vocab_size = max(len(self.unigram), 1)
        self.ascii_index = defaultdict(list)
        for word in self.unigram:
            self.ascii_index[strip_accents(word)].append(word)

    def _log_bigram(self, prev_w: str, cur_w: str) -> float:
        bi = self.bigram.get(f"{prev_w}|{cur_w}", 0)
        uni = self.unigram.get(prev_w, 0)
        p_bi = (bi + 0.25) / (uni + 0.25 * self.vocab_size)
        p_uni = (self.unigram.get(cur_w, 0) + 1.0) / (self.total_tokens + self.vocab_size)
        return math.log(0.75 * p_bi + 0.25 * p_uni)

    def get_candidates(self, word: str) -> list[str]:
        low = word.lower()
        cands: set[str] = set()

        if low in self.shortcut_map:
            cands.add(self.shortcut_map[low])

        for w in self.ascii_index.get(strip_accents(low), []):
            if w != low:
                cands.add(w)

        for p1, p2 in CONSONANT_SWAPS:
            if low.startswith(p1):
                swapped = p2 + low[len(p1):]
                for w in self.ascii_index.get(strip_accents(swapped), []):
                    if w != low:
                        cands.add(w)

        if low not in self.unigram and len(cands) < 3:
            base = strip_accents(low)
            for key, words in self.ascii_index.items():
                if edit_distance_le2(base, key) <= 1:
                    cands.update(words[:4])

        ranked = sorted(
            cands,
            key=lambda w: (self.unigram.get(w, 0), -edit_distance_le2(low, w)),
            reverse=True,
        )
        return [_apply_case(word, c) for c in ranked[:8]]

    def _apply_phrase_rules(self, text: str) -> str:
        updated = text
        # Ưu tiên cụm dài trước
        for src, dst in sorted(self.phrase_rules, key=lambda pair: len(pair[0]), reverse=True):
            pattern = re.compile(rf"(?<!\w){re.escape(src)}(?!\w)", re.IGNORECASE | re.UNICODE)

            def _repl(match: re.Match[str]) -> str:
                return _apply_case(match.group(0), dst)

            updated = pattern.sub(_repl, updated)
        return updated

    def correct(self, text: str) -> str:
        text_nfc = normalize_nfc(text)
        # Bước 1: Áp dụng quy tắc cụm từ lỗi tiếng Việt phổ biến (bổ trợ ngữ cảnh ngắn)
        stage1 = self._apply_phrase_rules(text_nfc)
        if self.source == "builtin_demo":
            # Trong chế độ builtin_demo (chưa tải Bigram Colab), sửa chính xác các từ gõ tắt/rõ ràng
            toks = TOKEN_RE.findall(stage1)
            out_toks = list(toks)
            for idx, tok in enumerate(toks):
                if not _is_word(tok):
                    continue
                low = tok.lower()
                if low in self.shortcut_map:
                    mapped = self.shortcut_map[low]
                    if mapped.lower() != low:
                        out_toks[idx] = mapped if mapped[0].isupper() else _apply_case(tok, mapped)
            return _join_tokens(out_toks)

        # Bước 2: Suy luận bằng Bigram LM đã huấn luyện trên Colab
        toks = TOKEN_RE.findall(stage1)
        word_positions = [i for i, t in enumerate(toks) if _is_word(t)]
        lower_words = [toks[i].lower() for i in word_positions]
        corrected_words = list(lower_words)

        for idx, low in enumerate(lower_words):
            if low in self.shortcut_map and self.shortcut_map[low].lower() != low:
                corrected_words[idx] = self.shortcut_map[low].lower()
                continue

            prev_w = corrected_words[idx - 1] if idx > 0 else "<s>"
            next_w = lower_words[idx + 1] if idx + 1 < len(lower_words) else "</s>"
            in_vocab = self.unigram.get(low, 0)

            best_w = low
            cur_score = self._log_bigram(prev_w, low) + self._log_bigram(low, next_w)
            if in_vocab >= 5:
                cur_score += 2.2

            for cand_raw in self.get_candidates(low):
                cand = cand_raw.lower()
                if cand == low or self.unigram.get(cand, 0) < 2:
                    continue
                dist = edit_distance_le2(low, cand)
                score = self._log_bigram(prev_w, cand) + self._log_bigram(cand, next_w) - 0.7 * dist
                if score > cur_score:
                    cur_score = score
                    best_w = cand
            corrected_words[idx] = best_w

        out_toks = list(toks)
        for pos, new_w in zip(word_positions, corrected_words):
            orig = toks[pos]
            out_toks[pos] = _apply_case(orig, new_w)
        return _join_tokens(out_toks)
