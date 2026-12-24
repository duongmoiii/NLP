# VN VocabTest — Kiểm tra từ vựng & chính tả tiếng Việt theo ngữ cảnh

Đồ án môn **Xử lý ngôn ngữ tự nhiên (NLP)** gồm:
1. **1 file Google Colab duy nhất** (`colab/VN_SpellCheck_Colab.ipynb`): EDA → tiền xử lý Unicode NFC & sinh lỗi tiếng Việt → huấn luyện **Baseline (Từ điển + Levenshtein + Bigram LM)** → Fine-tune **Transformer (`vinai/bartpho-syllable`)** → đánh giá & xuất `vn_spellcheck_artifacts.zip`.
2. **Backend local FastAPI** (`backend/`): phục vụ cả `Baseline` và `Transformer`, tự đối chiếu lỗi theo vị trí ký tự (Unicode NFC) và phân loại lỗi tiếng Việt (`Sai dấu thanh`, `Nhầm phụ âm đầu`, `Gõ sai / gõ tắt`, `Lỗi từ vựng / ngữ cảnh`).
3. **Frontend local React + Vite + TypeScript** (`frontend/`): giao diện kiểm tra trực quan (highlight inline, chọn gợi ý, sửa tất cả, so sánh trực tiếp 2 mô hình) + tab **Kết quả Colab** vẽ biểu đồ từ `metrics.json`.

---

## Cấu trúc thư mục

```text
VN_vocabtest/
├── colab/
│   └── VN_SpellCheck_Colab.ipynb   # Notebook gộp đủ 7 mục chạy trên Google Colab (T4 GPU)
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI endpoints (/api/health, /api/check, /api/metrics, /api/samples)
│   │   ├── schemas.py              # Pydantic schemas
│   │   ├── config.py               # Đường dẫn model & chuẩn hoá Unicode NFC
│   │   ├── services/               # baseline_checker, transformer_checker, diff_analyzer, model_manager
│   │   └── data/                   # builtin_baseline.json, sample_cases.json, sample_metrics.json
│   ├── tests/test_api.py           # Kiểm thử API bằng pytest
│   ├── requirements.txt            # Thư viện FastAPI cơ bản
│   └── requirements-ml.txt         # PyTorch & Transformers (cài khi chạy model BARTpho local)
├── frontend/                       # React + Vite + TypeScript + Recharts
├── models/                         # Nơi giải nén vn_spellcheck_artifacts.zip tải từ Colab
└── README.md
```

---

## Hướng dẫn chạy nhanh ở local

### 1. Chạy Backend (FastAPI)

> Lưu ý: Dùng **Python 3.11 hoặc 3.12** (tránh Python 3.14 vì `torch`/`transformers` chưa hỗ trợ ổn định).

```bash
cd backend
uv venv --python 3.12 .venv
source .venv/bin/activate
uv pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Kiểm tra nhanh tại: `http://127.0.0.1:8000/api/health` (hoặc Swagger UI: `http://127.0.0.1:8000/docs`).

*(Mặc định backend chạy ngay được ở chế độ **Baseline tích hợp** trước khi bạn tải model từ Colab).*

### 2. Chạy Frontend (React + Vite)

Mở một terminal mới:

```bash
cd frontend
npm install
npm run dev
```

Truy cập: `http://localhost:5173`.

---

## Hướng dẫn huấn luyện trên Google Colab & nạp model về local

1. Mở [Google Colab](https://colab.research.google.com/), tải lên file `colab/VN_SpellCheck_Colab.ipynb`.
2. Chọn `Runtime → Change runtime type → T4 GPU`.
3. Chạy lần lượt 7 mục trong notebook (có thể bật/tắt `RUN_BASELINE`, `RUN_TRANSFORMER`, `USE_DRIVE` ở mục 1).
4. Tải file `vn_spellcheck_artifacts.zip` từ Google Drive và giải nén **trực tiếp vào thư mục `models/`**:
   - `models/baseline/vn_vocab.json`
   - `models/baseline/bigram_counts.json`
   - `models/bartpho_vn_spell/` (`config.json`, `model.safetensors`, tokenizer files)
   - `models/metrics.json`
5. Cài thư viện chạy Transformer trên local (chỉ cần làm 1 lần):
   ```bash
   cd backend
   source .venv/bin/activate
   uv pip install -r requirements-ml.txt
   ```
6. Khởi động lại FastAPI. Giao diện web sẽ tự động hiển thị trạng thái **BARTpho sẵn sàng** và tab **Kết quả Colab** sẽ hiển thị số liệu huấn luyện thật từ `models/metrics.json`.

---

## Kiểm thử (Tests)

```bash
# Backend
cd backend && .venv/bin/pytest -v

# Frontend production build
cd frontend && npm run build
```
