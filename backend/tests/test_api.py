import unicodedata

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["models"]["baseline"]["available"] is True
    assert "transformer" in data["models"]


def test_samples_endpoint():
    resp = client.get("/api/samples")
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) >= 4
    assert {"id", "title", "category", "text"}.issubset(items[0].keys())


def test_metrics_endpoint():
    resp = client.get("/api/metrics")
    assert resp.status_code == 200
    data = resp.json()
    assert "models" in data
    assert "baseline" in data["models"]


def test_check_detects_vietnamese_errors_and_offsets_match():
    text = "Hôm nay tôi đi hc ở trương đại hoc và ko kịp làm bài."
    resp = client.post("/api/check", json={"text": text, "model": "baseline"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["issue_count"] >= 2
    assert data["model_used"] == "baseline"
    for issue in data["issues"]:
        assert data["original_text"][issue["start"]:issue["end"]] == issue["original"]
        assert issue["suggestion"] != issue["original"]
        assert len(issue["candidates"]) >= 1


def test_check_consonant_confusion_and_hoi_nga():
    text = "Chúng ta cần xắp sếp lịch kiểm cha và sữa lỗi chính tả."
    resp = client.post("/api/check", json={"text": text, "model": "baseline"})
    assert resp.status_code == 200
    data = resp.json()
    assert "sắp xếp" in data["corrected_text"]
    assert "kiểm tra" in data["corrected_text"]
    assert "sửa lỗi" in data["corrected_text"]


def test_check_nfd_unicode_normalized_to_nfc():
    nfd_text = unicodedata.normalize("NFD", "Hôm nay tôi đi hc.")
    resp = client.post("/api/check", json={"text": nfd_text, "model": "baseline"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["original_text"] == unicodedata.normalize("NFC", nfd_text)
    for issue in data["issues"]:
        assert data["original_text"][issue["start"]:issue["end"]] == issue["original"]


def test_check_clean_sentence_no_false_positives():
    text = "Hệ thống kiểm tra từ vựng tiếng Việt hoạt động ổn định."
    resp = client.post("/api/check", json={"text": text, "model": "baseline"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["issue_count"] == 0
    assert data["corrected_text"] == text


def test_transformer_unavailable_returns_503_or_fallback():
    resp = client.post("/api/check", json={"text": "Hôm nay đi hc.", "model": "transformer"})
    assert resp.status_code in (200, 503)
    if resp.status_code == 503:
        fb = client.post(
            "/api/check",
            json={"text": "Hôm nay đi hc.", "model": "transformer", "allow_fallback": True},
        )
        assert fb.status_code == 200
        fb_data = fb.json()
        assert fb_data["model_used"] == "baseline"
        assert fb_data["fallback_notice"] is not None
