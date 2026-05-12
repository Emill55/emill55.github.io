"""Tests for new guardian-approval booking flow and lunch sessions/faculty flow."""
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from conftest import auth_headers, BASE_URL


# ---- Shared fixtures/logins for new features ----
def _login(api_client, email, password):
    r = api_client.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def demo(api_client):
    return _login(api_client, "demo@lincoln.edu", "demo1234")


@pytest.fixture(scope="module")
def alex(api_client):
    return _login(api_client, "alex@lincoln.edu", "password123")


@pytest.fixture(scope="module")
def jamie(api_client):
    return _login(api_client, "jamie@lincoln.edu", "password123")


@pytest.fixture(scope="module")
def taylor(api_client):
    return _login(api_client, "taylor@lincoln.edu", "password123")


@pytest.fixture(scope="module")
def faculty(api_client):
    return _login(api_client, "faculty@lincoln.edu", "faculty123")


# ---------- Faculty login ----------
class TestFacultyAuth:
    def test_faculty_login_role(self, faculty):
        assert faculty["user"]["role"] == "faculty"
        assert faculty["user"]["verified"] is True


# ---------- Guardian approval booking flow ----------
class TestGuardianApproval:
    def test_demo_has_contact_and_verified(self, demo):
        assert demo["user"]["verified"] is True
        assert len(demo["user"].get("emergency_contacts", [])) >= 1

    def test_book_creates_pending_guardian_with_token(self, api_client, demo, alex):
        # alex creates ride, demo books
        future = (datetime.now(timezone.utc) + timedelta(days=4)).isoformat()
        ride_payload = {
            "pickup_name": "TEST_P", "pickup_address": "TEST_P",
            "pickup_lat": 0, "pickup_lng": 0,
            "dropoff_name": "TEST_D", "dropoff_address": "TEST_D",
            "dropoff_lat": 1, "dropoff_lng": 1,
            "departure_time": future, "available_seats": 2,
        }
        r = api_client.post(f"{BASE_URL}/api/rides", json=ride_payload,
                            headers=auth_headers(alex["token"]))
        assert r.status_code == 200, r.text
        rid = r.json()["id"]

        # Book as demo
        r2 = api_client.post(f"{BASE_URL}/api/bookings",
                             json={"ride_id": rid},
                             headers=auth_headers(demo["token"]))
        assert r2.status_code == 200, r2.text
        booking = r2.json()
        assert booking["status"] == "pending_guardian"
        assert booking.get("guardian_approval_status") == "pending"
        token = booking.get("guardian_approval_token")
        assert token and len(token) >= 16

        # PUBLIC: GET /api/approve/{token} works without auth
        plain = requests.Session()
        r3 = plain.get(f"{BASE_URL}/api/approve/{token}")
        assert r3.status_code == 200, r3.text
        data = r3.json()
        assert data["passenger"]["name"]
        assert data["driver"]["name"]
        assert data["ride"]["pickup_name"] == "TEST_P"
        assert data["guardian_approval_status"] == "pending"

        # PUBLIC: POST approve
        r4 = plain.post(f"{BASE_URL}/api/approve/{token}",
                        json={"action": "approve", "guardian_name": "Robin Lee"})
        assert r4.status_code == 200, r4.text
        assert r4.json()["result"] == "approved"

        # Verify booking now confirmed
        r5 = api_client.get(f"{BASE_URL}/api/bookings/my",
                            headers=auth_headers(demo["token"]))
        assert r5.status_code == 200
        b = next((x for x in r5.json() if x["id"] == booking["id"]), None)
        assert b is not None
        assert b["status"] == "confirmed"
        assert b["guardian_approval_status"] == "approved"

        # Double approval should now fail with 400
        r6 = plain.post(f"{BASE_URL}/api/approve/{token}", json={"action": "approve"})
        assert r6.status_code == 400

        # Cleanup
        api_client.delete(f"{BASE_URL}/api/bookings/{booking['id']}",
                          headers=auth_headers(demo["token"]))
        api_client.delete(f"{BASE_URL}/api/rides/{rid}",
                          headers=auth_headers(alex["token"]))

    def test_deny_flow(self, api_client, demo, alex):
        future = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
        r = api_client.post(f"{BASE_URL}/api/rides", json={
            "pickup_name": "TEST_P", "pickup_address": "TEST_P",
            "pickup_lat": 0, "pickup_lng": 0,
            "dropoff_name": "TEST_D", "dropoff_address": "TEST_D",
            "dropoff_lat": 1, "dropoff_lng": 1,
            "departure_time": future, "available_seats": 1,
        }, headers=auth_headers(alex["token"]))
        rid = r.json()["id"]

        r2 = api_client.post(f"{BASE_URL}/api/bookings", json={"ride_id": rid},
                             headers=auth_headers(demo["token"]))
        assert r2.status_code == 200
        token = r2.json()["guardian_approval_token"]
        bid = r2.json()["id"]

        plain = requests.Session()
        r3 = plain.post(f"{BASE_URL}/api/approve/{token}", json={"action": "deny"})
        assert r3.status_code == 200
        assert r3.json()["result"] == "denied"

        r4 = api_client.get(f"{BASE_URL}/api/bookings/my",
                            headers=auth_headers(demo["token"]))
        b = next((x for x in r4.json() if x["id"] == bid), None)
        assert b["status"] == "denied"

        api_client.delete(f"{BASE_URL}/api/rides/{rid}",
                          headers=auth_headers(alex["token"]))

    def test_invalid_token_returns_404(self):
        plain = requests.Session()
        r = plain.get(f"{BASE_URL}/api/approve/not-a-real-token-xxxx")
        assert r.status_code == 404

    def test_booking_requires_emergency_contact(self, api_client, alex):
        # Register fresh verified user with NO contacts
        email = f"TEST_noec_{uuid.uuid4().hex[:6]}@lincoln.edu"
        reg = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": email, "password": "testpass123", "name": "NoEC"
        }).json()
        tok = reg["token"]
        # Force verified via student_id_image upload (legacy path)
        api_client.put(f"{BASE_URL}/api/profile",
                       json={"student_id_image": "data:image/png;base64,iVBORw0KGg=="},
                       headers=auth_headers(tok))
        # Create ride as alex
        future = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
        r = api_client.post(f"{BASE_URL}/api/rides", json={
            "pickup_name": "P", "pickup_address": "P",
            "pickup_lat": 0, "pickup_lng": 0,
            "dropoff_name": "D", "dropoff_address": "D",
            "dropoff_lat": 1, "dropoff_lng": 1,
            "departure_time": future, "available_seats": 2,
        }, headers=auth_headers(alex["token"]))
        rid = r.json()["id"]
        r2 = api_client.post(f"{BASE_URL}/api/bookings", json={"ride_id": rid},
                             headers=auth_headers(tok))
        assert r2.status_code == 400
        assert "emergency" in r2.json()["detail"].lower()
        api_client.delete(f"{BASE_URL}/api/rides/{rid}",
                          headers=auth_headers(alex["token"]))


# ---------- Lunch sessions ----------
class TestLunchSessions:
    def test_list_mentors(self, api_client, demo):
        r = api_client.get(f"{BASE_URL}/api/lunch/mentors",
                           headers=auth_headers(demo["token"]))
        assert r.status_code == 200
        mentors = r.json()
        assert isinstance(mentors, list)
        # Should include alex(12), jamie(11), taylor(12) - all verified
        grades = {m["grade"] for m in mentors}
        assert grades.issubset({"11", "12"})
        names = [m["name"] for m in mentors]
        assert "Demo Student" not in names and "Demo Student-" not in names
        for m in mentors:
            assert m["verified"] is True

    def test_admin_endpoint_forbidden_for_students(self, api_client, demo):
        r = api_client.get(f"{BASE_URL}/api/lunch/sessions/admin",
                           headers=auth_headers(demo["token"]))
        assert r.status_code == 403

    def test_full_lunch_flow(self, api_client, demo, alex, faculty):
        # 1. demo creates session with alex (grade 12 verified)
        mentors = api_client.get(f"{BASE_URL}/api/lunch/mentors",
                                 headers=auth_headers(demo["token"])).json()
        alex_mentor = next((m for m in mentors if m["name"].startswith("Alex")), mentors[0])
        lunch_date = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        r = api_client.post(f"{BASE_URL}/api/lunch/sessions",
                            json={"mentor_id": alex_mentor["id"], "lunch_date": lunch_date,
                                  "notes": "TEST_LUNCH"},
                            headers=auth_headers(demo["token"]))
        assert r.status_code == 200, r.text
        sid = r.json()["id"]
        assert r.json()["status"] == "pending_faculty"
        assert r.json()["mentor"]["id"] == alex_mentor["id"]

        # 2. student sees in /my
        r2 = api_client.get(f"{BASE_URL}/api/lunch/sessions/my",
                            headers=auth_headers(demo["token"]))
        assert r2.status_code == 200
        assert any(s["id"] == sid for s in r2.json())

        # 3. faculty sees in admin
        r3 = api_client.get(f"{BASE_URL}/api/lunch/sessions/admin",
                            headers=auth_headers(faculty["token"]))
        assert r3.status_code == 200
        admin = r3.json()
        assert any(s["id"] == sid for s in admin)

        # 4. checkout before approve -> 400
        r4 = api_client.post(f"{BASE_URL}/api/lunch/sessions/{sid}/checkout",
                             headers=auth_headers(demo["token"]))
        assert r4.status_code == 400

        # 5. faculty approves
        r5 = api_client.post(f"{BASE_URL}/api/lunch/sessions/{sid}/approve",
                             headers=auth_headers(faculty["token"]))
        assert r5.status_code == 200, r5.text
        assert r5.json()["status"] == "approved"
        assert r5.json()["approved_by"]  # faculty name present

        # 6. non-faculty approve -> 403
        r6 = api_client.post(f"{BASE_URL}/api/lunch/sessions/{sid}/approve",
                             headers=auth_headers(demo["token"]))
        assert r6.status_code == 403

        # 7. checkout
        r7 = api_client.post(f"{BASE_URL}/api/lunch/sessions/{sid}/checkout",
                             headers=auth_headers(demo["token"]))
        assert r7.status_code == 200
        assert r7.json()["status"] == "checked_out"
        assert r7.json()["checked_out_at"]

        # 8. checkin
        r8 = api_client.post(f"{BASE_URL}/api/lunch/sessions/{sid}/checkin",
                             headers=auth_headers(demo["token"]))
        assert r8.status_code == 200
        assert r8.json()["status"] == "checked_in"
        assert r8.json()["checked_in_at"]

    def test_mentor_must_be_g11_or_g12(self, api_client, demo):
        # Create a fresh G10 verified user and try to use as mentor
        email = f"TEST_g10_{uuid.uuid4().hex[:6]}@lincoln.edu"
        reg = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": email, "password": "testpass123", "name": "G10", "grade": "10"
        }).json()
        tok = reg["token"]
        api_client.put(f"{BASE_URL}/api/profile",
                       json={"student_id_image": "data:image/png;base64,iVBORw0KGg=="},
                       headers=auth_headers(tok))
        me = api_client.get(f"{BASE_URL}/api/auth/me", headers=auth_headers(tok)).json()
        lunch_date = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        r = api_client.post(f"{BASE_URL}/api/lunch/sessions",
                            json={"mentor_id": me["id"], "lunch_date": lunch_date},
                            headers=auth_headers(demo["token"]))
        assert r.status_code == 400

    def test_faculty_cannot_request_lunch(self, api_client, faculty, alex):
        lunch_date = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        r = api_client.post(f"{BASE_URL}/api/lunch/sessions",
                            json={"mentor_id": alex["user"]["id"], "lunch_date": lunch_date},
                            headers=auth_headers(faculty["token"]))
        assert r.status_code == 400
