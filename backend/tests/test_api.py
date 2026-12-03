"""
Integration tests for BusinessPulse AI backend.
Uses a temporary file-based SQLite database — no external services required.
"""
import os
import io
import pytest

# Must be set before any app imports
_TEST_DB = "/tmp/businesspulse_test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB}"
os.environ["APP_SECRET_KEY"] = "test-secret-key"
os.environ["GEMINI_API_KEY"] = ""
os.environ["ADMIN_EMAIL"] = "admin@businesspulse.dev"
os.environ["ADMIN_PASSWORD"] = "ChangeMe123!"
os.environ["ADMIN_NAME"] = "Platform Admin"

# Clean up any old test DB
if os.path.exists(_TEST_DB):
    os.remove(_TEST_DB)

from fastapi.testclient import TestClient
from app.main import app
from app.db.base import Base, engine
from app.models import User, Dataset, Sale, AIInsight, Activity

# Create all tables before tests run
Base.metadata.create_all(bind=engine)

# Trigger admin bootstrap manually
from app.db.base import SessionLocal
from app.core.security import hash_password
from app.models.user import UserRole

def _bootstrap_admin_once():
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.email == os.environ["ADMIN_EMAIL"]).first()
        if not existing:
            admin = User(
                name=os.environ["ADMIN_NAME"],
                email=os.environ["ADMIN_EMAIL"],
                hashed_password=hash_password(os.environ["ADMIN_PASSWORD"]),
                role=UserRole.admin,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()

_bootstrap_admin_once()

client = TestClient(app)

# ──────────────────────────────────────────────
# Auth Tests
# ──────────────────────────────────────────────

def test_register_user():
    resp = client.post("/api/auth/register", json={
        "name": "Test User",
        "email": "testuser@example.com",
        "password": "TestPass123",
    })
    assert resp.status_code == 201, resp.text
    data = resp.json()
    assert "access_token" in data
    assert data["user"]["email"] == "testuser@example.com"
    assert data["user"]["role"] == "owner"


def test_duplicate_registration():
    # first registration
    client.post("/api/auth/register", json={
        "name": "Dupe User",
        "email": "dupe@example.com",
        "password": "TestPass123",
    })
    # second registration with same email
    resp = client.post("/api/auth/register", json={
        "name": "Dupe User 2",
        "email": "dupe@example.com",
        "password": "TestPass123",
    })
    assert resp.status_code == 400
    assert "already registered" in resp.json()["detail"].lower()


def test_login():
    client.post("/api/auth/register", json={
        "name": "Login User",
        "email": "login@example.com",
        "password": "TestPass123",
    })
    resp = client.post("/api/auth/login", json={
        "email": "login@example.com",
        "password": "TestPass123",
    })
    assert resp.status_code == 200
    assert "access_token" in resp.json()


def test_wrong_password():
    client.post("/api/auth/register", json={
        "name": "Wrong Pass",
        "email": "wrong@example.com",
        "password": "TestPass123",
    })
    resp = client.post("/api/auth/login", json={
        "email": "wrong@example.com",
        "password": "WrongPassword",
    })
    assert resp.status_code == 401


def test_protected_route_without_token():
    # 401 = no credentials supplied; 403 is reserved for authenticated-but-forbidden
    # (see test_non_admin_cannot_access_admin).
    resp = client.get("/api/auth/me")
    assert resp.status_code == 401


def _register_and_token(email: str = "test@example.com", password: str = "TestPass123") -> str:
    # Register (might already exist — login either way)
    client.post("/api/auth/register", json={"name": "Test", "email": email, "password": password})
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    return resp.json()["access_token"]


def test_me_endpoint():
    token = _register_and_token("me@example.com")
    resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["email"] == "me@example.com"


# ──────────────────────────────────────────────
# Upload Tests
# ──────────────────────────────────────────────

def _auth_headers(email: str = "uploader@example.com") -> dict:
    token = _register_and_token(email)
    return {"Authorization": f"Bearer {token}"}


def test_upload_csv():
    headers = _auth_headers("csvtest@example.com")
    csv_content = (
        "Order ID,Order Date,Product Name,Product Category,Quantity,Unit Price,Total Sales,Cost,Profit\n"
        "ORD-001,2024-01-15,Widget A,Electronics,2,49.99,99.98,40.00,59.98\n"
        "ORD-002,2024-02-20,Widget B,Electronics,1,29.99,29.99,12.00,17.99\n"
        "ORD-003,2024-03-10,Shirt,Clothing,3,24.99,74.97,30.00,44.97\n"
    )
    resp = client.post(
        "/api/uploads",
        headers=headers,
        files={"file": ("test_sales.csv", io.BytesIO(csv_content.encode()), "text/csv")},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    assert data["status"] == "completed"
    assert data["valid_rows"] == 3
    assert data["total_rows"] == 3


def test_upload_invalid_extension():
    headers = _auth_headers("ext@example.com")
    resp = client.post(
        "/api/uploads",
        headers=headers,
        files={"file": ("test.txt", io.BytesIO(b"not a valid file"), "text/plain")},
    )
    assert resp.status_code == 422


def test_upload_list():
    headers = _auth_headers("list@example.com")
    resp = client.get("/api/uploads", headers=headers)
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


def test_user_data_isolation():
    """User A cannot see User B's uploads."""
    headers_a = _auth_headers("user_a@example.com")
    headers_b = _auth_headers("user_b@example.com")

    csv_content = (
        "Order Date,Total Sales\n"
        "2024-01-01,100.00\n"
    )
    upload_resp = client.post(
        "/api/uploads",
        headers=headers_a,
        files={"file": ("a.csv", io.BytesIO(csv_content.encode()), "text/csv")},
    )
    dataset_id = upload_resp.json()["id"]

    # User B should NOT be able to access User A's dataset
    resp = client.get(f"/api/uploads/{dataset_id}", headers=headers_b)
    assert resp.status_code == 404


# ──────────────────────────────────────────────
# Dashboard / Analytics Tests
# ──────────────────────────────────────────────

def _upload_sample(headers: dict) -> int:
    csv_content = (
        "Order ID,Order Date,Product Name,Product Category,Quantity,Unit Price,Total Sales,Cost,Profit,Customer Name,Region\n"
        "ORD-001,2024-01-15,Widget A,Electronics,2,49.99,99.98,40.00,59.98,Alice,North\n"
        "ORD-002,2024-02-20,Widget B,Electronics,1,29.99,29.99,12.00,17.99,Bob,South\n"
        "ORD-003,2024-03-10,Shirt,Clothing,3,24.99,74.97,30.00,44.97,Carol,East\n"
        "ORD-004,2024-04-05,Mug,Home & Garden,2,14.99,29.98,10.00,19.98,Alice,North\n"
    )
    resp = client.post(
        "/api/uploads",
        headers=headers,
        files={"file": ("analytics.csv", io.BytesIO(csv_content.encode()), "text/csv")},
    )
    return resp.json()["id"]


def test_dashboard_summary():
    headers = _auth_headers("dash@example.com")
    _upload_sample(headers)
    resp = client.get("/api/dashboard/summary", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_orders"] > 0
    assert data["total_revenue"] is not None
    assert data["total_revenue"] > 0


def test_revenue_trend():
    headers = _auth_headers("trend@example.com")
    _upload_sample(headers)
    resp = client.get("/api/dashboard/revenue-trend", headers=headers)
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


def test_product_analytics():
    headers = _auth_headers("prod@example.com")
    _upload_sample(headers)
    resp = client.get("/api/analytics/products", headers=headers)
    assert resp.status_code == 200
    products = resp.json()
    assert len(products) > 0
    assert "product_name" in products[0]
    assert "revenue" in products[0]


def test_customer_analytics():
    headers = _auth_headers("cust@example.com")
    _upload_sample(headers)
    resp = client.get("/api/analytics/customers", headers=headers)
    assert resp.status_code == 200


# ──────────────────────────────────────────────
# AI Chat Tests (graceful fallback when no key)
# ──────────────────────────────────────────────

def test_ai_chat_no_key():
    headers = _auth_headers("ai@example.com")
    _upload_sample(headers)
    resp = client.post("/api/ai/chat", headers=headers, json={"question": "What is my best product?"})
    # Should succeed (200) and return a fallback message if key missing
    assert resp.status_code == 200
    assert "answer" in resp.json()


def test_ai_analyze_no_key():
    headers = _auth_headers("analyze@example.com")
    _upload_sample(headers)
    resp = client.post("/api/ai/analyze", headers=headers, json={"insight_type": "analysis"})
    assert resp.status_code == 200
    assert "content" in resp.json()


# ──────────────────────────────────────────────
# Admin Tests
# ──────────────────────────────────────────────

def _admin_headers() -> dict:
    resp = client.post("/api/auth/login", json={
        "email": "admin@businesspulse.dev",
        "password": "ChangeMe123!",
    })
    assert resp.status_code == 200, f"Admin login failed: {resp.text}"
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_admin_stats():
    headers = _admin_headers()
    resp = client.get("/api/admin/stats", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total_users" in data
    assert data["total_users"] >= 1


def test_non_admin_cannot_access_admin():
    headers = _auth_headers("notadmin@example.com")
    resp = client.get("/api/admin/stats", headers=headers)
    assert resp.status_code == 403


def test_admin_list_users():
    headers = _admin_headers()
    resp = client.get("/api/admin/users", headers=headers)
    assert resp.status_code == 200
    users = resp.json()
    assert len(users) >= 1


def test_pdf_report():
    """PDF route should return application/pdf when data exists."""
    headers = _auth_headers("pdf@example.com")
    _upload_sample(headers)
    resp = client.get("/api/reports/pdf", headers=headers)
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
