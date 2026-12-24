# Thư mục `models/`

Sau khi chạy xong `colab/VN_SpellCheck_Colab.ipynb` trên Google Colab và tải về file `vn_spellcheck_artifacts.zip`, hãy giải nén vào đây để có cấu trúc:

```text
models/
├── baseline/
│   ├── vn_vocab.json
│   └── bigram_counts.json
├── bartpho_vn_spell/
│   ├── config.json
│   ├── model.safetensors (hoặc pytorch_model.bin)
│   ├── tokenizer_config.json
│   └── ...
└── metrics.json
```

> Lưu ý: Thư mục này được đưa vào `.gitignore` để không đẩy trọng số model nặng lên Git.
> Khi chưa có model từ Colab, backend vẫn tự chạy được bằng bộ từ điển baseline tích hợp sẵn trong `backend/app/data/`.
