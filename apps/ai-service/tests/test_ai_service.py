import os
from fastapi.testclient import TestClient

os.environ["LLM_PROVIDER"] = "none"
os.environ["OCR_PROVIDER"] = "none"
os.environ["AI_SERVICE_INTERNAL_SECRET"] = "test-internal-secret"

from main import app  # noqa: E402

client = TestClient(app)
HEADERS = {"X-Internal-Secret": "test-internal-secret"}


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["service"] == "ai-service"
    assert body["providers"]["llm"]["configured"] is False
    assert body["providers"]["ocr"]["configured"] is False


def test_internal_auth_required():
    resp = client.post("/internal/v1/symptom-navigation", json={"symptoms": ["headache"]})
    assert resp.status_code == 401


def test_symptom_navigation_english_and_hinglish():
    resp = client.post(
        "/internal/v1/symptom-navigation",
        headers=HEADERS,
        json={"symptoms": ["frequent headache", "sir dard"]},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    specialties = [s["specialty"] for s in data["suggestedSpecialties"]]
    assert "Neurologist" in specialties
    assert data["safetyLevel"] == "NORMAL"


def test_emergency_detection_bypasses_llm():
    resp = client.post(
        "/internal/v1/chat",
        headers=HEADERS,
        json={"message": "I am having severe chest pain and difficulty breathing"},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["safetyMetadata"]["level"] == "EMERGENCY"
    assert "108" in data["answer"]


def test_chat_returns_503_when_llm_unconfigured():
    resp = client.post(
        "/internal/v1/chat",
        headers=HEADERS,
        json={"message": "What does an MRI scan generally show?"},
    )
    assert resp.status_code == 503


def test_bill_analysis_arithmetic_and_duplicate_detection():
    resp = client.post(
        "/internal/v1/bills/analyze",
        headers=HEADERS,
        json={
            "items": [
                {
                    "id": "1",
                    "originalDescription": "CBC Blood Test",
                    "quantity": 1,
                    "unitPrice": 500,
                    "totalAmount": 500,
                    "pageNumber": 1,
                    "extractionConfidence": 0.95,
                },
                {
                    "id": "2",
                    "originalDescription": "CBC Blood Test",
                    "quantity": 1,
                    "unitPrice": 500,
                    "totalAmount": 500,
                    "pageNumber": 1,
                    "extractionConfidence": 0.94,
                },
                {
                    "id": "3",
                    "originalDescription": "Room Charge Deluxe",
                    "quantity": 2,
                    "unitPrice": 4000,
                    "totalAmount": 9000,
                    "pageNumber": 2,
                    "extractionConfidence": 0.92,
                },
            ],
            "printedSubtotal": 10000,
            "printedTax": 0,
            "printedDiscount": 0,
            "printedTotal": 10500,
            "amountPaid": 5000,
            "printedOutstanding": 5500,
        },
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["arithmeticValidation"]["status"] == "DISCREPANCY"
    types = [f["findingType"] for f in data["findings"]]
    assert "POSSIBLE_DUPLICATE" in types
    assert "ARITHMETIC_MISMATCH" in types
    # Never declare fraud
    for f in data["findings"]:
        assert "fraud" not in f["description"].lower()
        assert "fraud" not in f["reason"].lower()
