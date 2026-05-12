import os
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

# Load frontend env to get public backend URL
load_dotenv(Path(__file__).parent.parent.parent / "frontend" / ".env")

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
assert BASE_URL, "EXPO_PUBLIC_BACKEND_URL must be set"


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def _login(api_client, email, password):
    r = api_client.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, f"Login failed for {email}: {r.status_code} {r.text}"
    return r.json()


@pytest.fixture(scope="session")
def demo_auth(api_client):
    """Unverified user."""
    return _login(api_client, "demo@lincoln.edu", "demo1234")


@pytest.fixture(scope="session")
def alex_auth(api_client):
    """Verified driver."""
    return _login(api_client, "alex@lincoln.edu", "password123")


@pytest.fixture(scope="session")
def jamie_auth(api_client):
    """Verified driver."""
    return _login(api_client, "jamie@lincoln.edu", "password123")


def auth_headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
