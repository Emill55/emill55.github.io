"""Backend API tests for HighSchool Rideshare app."""
import os
import time
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from conftest import auth_headers, BASE_URL


# ---------------- Health ----------------
class TestHealth:
    def test_root(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ---------------- Auth ----------------
class TestAuth:
    def test_login_demo(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "demo@lincoln.edu", "password": "demo1234"})
        assert r.status_code == 200
        body = r.json()
        assert "token" in body and "user" in body
        assert body["user"]["email"] == "demo@lincoln.edu"
        assert body["user"]["verified"] is False

    def test_login_verified_driver(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "alex@lincoln.edu", "password": "password123"})
        assert r.status_code == 200
        assert r.json()["user"]["verified"] is True

    def test_login_invalid(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "demo@lincoln.edu", "password": "WRONG"})
        assert r.status_code == 401

    def test_me_requires_token(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401

    def test_me_with_token(self, api_client, demo_auth):
        r = api_client.get(f"{BASE_URL}/api/auth/me",
                           headers=auth_headers(demo_auth["token"]))
        assert r.status_code == 200
        assert r.json()["email"] == "demo@lincoln.edu"

    def test_register_and_login(self, api_client):
        unique = f"TEST_user_{uuid.uuid4().hex[:8]}@lincoln.edu"
        payload = {
            "email": unique, "password": "testpass123", "name": "Test User",
            "phone": "555-9999", "school": "Lincoln High School", "grade": "10"
        }
        r = api_client.post(f"{BASE_URL}/api/auth/register", json=payload)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "token" in body
        assert body["user"]["email"] == unique.lower()
        assert body["user"]["verified"] is False

        # duplicate
        r2 = api_client.post(f"{BASE_URL}/api/auth/register", json=payload)
        assert r2.status_code == 400

        # login
        r3 = api_client.post(f"{BASE_URL}/api/auth/login",
                             json={"email": unique, "password": "testpass123"})
        assert r3.status_code == 200


# ---------------- Events ----------------
class TestEvents:
    def test_list_events_requires_auth(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/events")
        assert r.status_code == 401

    def test_list_events(self, api_client, demo_auth):
        r = api_client.get(f"{BASE_URL}/api/events", headers=auth_headers(demo_auth["token"]))
        assert r.status_code == 200
        events = r.json()
        assert isinstance(events, list)
        assert len(events) >= 4
        e0 = events[0]
        for f in ["id", "name", "location_name", "latitude", "longitude", "event_date", "category"]:
            assert f in e0

    def test_get_event_by_id(self, api_client, demo_auth):
        events = api_client.get(f"{BASE_URL}/api/events",
                                headers=auth_headers(demo_auth["token"])).json()
        eid = events[0]["id"]
        r = api_client.get(f"{BASE_URL}/api/events/{eid}",
                           headers=auth_headers(demo_auth["token"]))
        assert r.status_code == 200
        assert r.json()["id"] == eid

    def test_create_event_persistence(self, api_client, alex_auth):
        future = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
        payload = {
            "name": "TEST_Event_" + uuid.uuid4().hex[:6],
            "description": "test event",
            "location_name": "Test Loc", "location_address": "1 Test St",
            "latitude": 37.77, "longitude": -122.42,
            "event_date": future, "category": "club", "image_url": ""
        }
        r = api_client.post(f"{BASE_URL}/api/events", json=payload,
                            headers=auth_headers(alex_auth["token"]))
        assert r.status_code == 200, r.text
        eid = r.json()["id"]
        # Verify persisted
        r2 = api_client.get(f"{BASE_URL}/api/events/{eid}",
                            headers=auth_headers(alex_auth["token"]))
        assert r2.status_code == 200
        assert r2.json()["name"] == payload["name"]


# ---------------- Rides ----------------
class TestRides:
    def test_list_rides_requires_auth(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/rides")
        assert r.status_code == 401

    def test_list_rides(self, api_client, demo_auth):
        r = api_client.get(f"{BASE_URL}/api/rides", headers=auth_headers(demo_auth["token"]))
        assert r.status_code == 200
        rides = r.json()
        assert isinstance(rides, list)
        assert len(rides) >= 1
        r0 = rides[0]
        for f in ["id", "driver", "pickup_name", "dropoff_name", "departure_time",
                  "available_seats", "booked_seats", "suggested_contribution"]:
            assert f in r0
        assert r0["driver"] is not None
        assert "name" in r0["driver"]

    def test_list_rides_filter_by_event(self, api_client, demo_auth):
        events = api_client.get(f"{BASE_URL}/api/events",
                                headers=auth_headers(demo_auth["token"])).json()
        # pick event that has a ride
        for e in events:
            r = api_client.get(f"{BASE_URL}/api/rides?event_id={e['id']}",
                               headers=auth_headers(demo_auth["token"]))
            assert r.status_code == 200
            for ride in r.json():
                assert ride.get("event_id") == e["id"]

    def test_get_ride_by_id(self, api_client, demo_auth):
        rides = api_client.get(f"{BASE_URL}/api/rides",
                               headers=auth_headers(demo_auth["token"])).json()
        rid = rides[0]["id"]
        r = api_client.get(f"{BASE_URL}/api/rides/{rid}",
                           headers=auth_headers(demo_auth["token"]))
        assert r.status_code == 200
        assert r.json()["id"] == rid

    def test_create_ride_and_my_driver(self, api_client, alex_auth):
        future = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
        payload = {
            "pickup_name": "TEST Pickup", "pickup_address": "1 A St",
            "pickup_lat": 37.77, "pickup_lng": -122.42,
            "dropoff_name": "TEST Dropoff", "dropoff_address": "2 B St",
            "dropoff_lat": 37.78, "dropoff_lng": -122.43,
            "departure_time": future, "available_seats": 3,
            "notes": "TEST_RIDE", "is_recurring": False,
            "suggested_contribution": 5.0
        }
        r = api_client.post(f"{BASE_URL}/api/rides", json=payload,
                            headers=auth_headers(alex_auth["token"]))
        assert r.status_code == 200, r.text
        rid = r.json()["id"]
        assert r.json()["available_seats"] == 3

        # Driver list
        r2 = api_client.get(f"{BASE_URL}/api/rides/my/driver",
                            headers=auth_headers(alex_auth["token"]))
        assert r2.status_code == 200
        ids = [x["id"] for x in r2.json()]
        assert rid in ids

        # Cancel as driver
        r3 = api_client.delete(f"{BASE_URL}/api/rides/{rid}",
                               headers=auth_headers(alex_auth["token"]))
        assert r3.status_code == 200

    def test_cancel_ride_unauthorized(self, api_client, alex_auth, jamie_auth):
        # Create ride as alex, try to cancel as jamie
        future = (datetime.now(timezone.utc) + timedelta(days=6)).isoformat()
        payload = {
            "pickup_name": "X", "pickup_address": "X",
            "pickup_lat": 0, "pickup_lng": 0,
            "dropoff_name": "Y", "dropoff_address": "Y",
            "dropoff_lat": 1, "dropoff_lng": 1,
            "departure_time": future, "available_seats": 2,
            "is_recurring": False,
        }
        r = api_client.post(f"{BASE_URL}/api/rides", json=payload,
                            headers=auth_headers(alex_auth["token"]))
        rid = r.json()["id"]
        r2 = api_client.delete(f"{BASE_URL}/api/rides/{rid}",
                               headers=auth_headers(jamie_auth["token"]))
        assert r2.status_code == 403
        # cleanup
        api_client.delete(f"{BASE_URL}/api/rides/{rid}",
                          headers=auth_headers(alex_auth["token"]))


# ---------------- Bookings ----------------
class TestBookings:
    def test_book_and_payment_flow(self, api_client, alex_auth, jamie_auth):
        # alex creates ride, jamie books
        future = (datetime.now(timezone.utc) + timedelta(days=4)).isoformat()
        payload = {
            "pickup_name": "TEST", "pickup_address": "TEST",
            "pickup_lat": 0, "pickup_lng": 0,
            "dropoff_name": "TEST", "dropoff_address": "TEST",
            "dropoff_lat": 1, "dropoff_lng": 1,
            "departure_time": future, "available_seats": 1,
        }
        r = api_client.post(f"{BASE_URL}/api/rides", json=payload,
                            headers=auth_headers(alex_auth["token"]))
        rid = r.json()["id"]

        # alex cannot book own ride
        r2 = api_client.post(f"{BASE_URL}/api/bookings", json={"ride_id": rid},
                             headers=auth_headers(alex_auth["token"]))
        assert r2.status_code == 400

        # jamie books
        r3 = api_client.post(f"{BASE_URL}/api/bookings", json={"ride_id": rid},
                             headers=auth_headers(jamie_auth["token"]))
        assert r3.status_code == 200, r3.text
        bid = r3.json()["id"]
        assert r3.json()["status"] == "confirmed"
        assert r3.json()["payment_status"] == "pending"

        # jamie sees in my bookings
        r4 = api_client.get(f"{BASE_URL}/api/bookings/my",
                            headers=auth_headers(jamie_auth["token"]))
        assert r4.status_code == 200
        assert any(b["id"] == bid for b in r4.json())

        # cannot double-book
        r5 = api_client.post(f"{BASE_URL}/api/bookings", json={"ride_id": rid},
                             headers=auth_headers(jamie_auth["token"]))
        assert r5.status_code == 400

        # ride is full now (1 seat)
        # mark paid
        r6 = api_client.put(f"{BASE_URL}/api/bookings/{bid}/payment",
                            json={"paid": True},
                            headers=auth_headers(alex_auth["token"]))
        assert r6.status_code == 200
        assert r6.json()["payment_status"] == "paid"

        # driver sees passengers
        r7 = api_client.get(f"{BASE_URL}/api/rides/my/driver",
                            headers=auth_headers(alex_auth["token"]))
        my_ride = next((x for x in r7.json() if x["id"] == rid), None)
        assert my_ride is not None
        assert "passengers" in my_ride
        assert len(my_ride["passengers"]) >= 1

        # cancel booking as passenger
        r8 = api_client.delete(f"{BASE_URL}/api/bookings/{bid}",
                               headers=auth_headers(jamie_auth["token"]))
        assert r8.status_code == 200

        # cleanup ride
        api_client.delete(f"{BASE_URL}/api/rides/{rid}",
                          headers=auth_headers(alex_auth["token"]))


# ---------------- Profile ----------------
class TestProfile:
    def test_update_profile_fields(self, api_client):
        # use a fresh user so we don't pollute demo
        unique = f"TEST_prof_{uuid.uuid4().hex[:8]}@lincoln.edu"
        reg = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique, "password": "testpass123", "name": "Prof Test"
        }).json()
        token = reg["token"]

        # update name/phone/venmo
        r = api_client.put(f"{BASE_URL}/api/profile", json={
            "name": "Updated Name", "phone": "555-1212", "venmo": "@updated"
        }, headers=auth_headers(token))
        assert r.status_code == 200
        body = r.json()
        assert body["name"] == "Updated Name"
        assert body["phone"] == "555-1212"
        assert body["venmo"] == "@updated"
        assert body["verified"] is False  # no student id yet

    def test_student_id_auto_verifies(self, api_client):
        unique = f"TEST_verify_{uuid.uuid4().hex[:8]}@lincoln.edu"
        reg = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique, "password": "testpass123", "name": "V Test"
        }).json()
        token = reg["token"]
        assert reg["user"]["verified"] is False

        # upload student id - small base64
        fake_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=="
        r = api_client.put(f"{BASE_URL}/api/profile",
                           json={"student_id_image": fake_b64},
                           headers=auth_headers(token))
        assert r.status_code == 200
        assert r.json()["verified"] is True

        # confirm via /me
        me = api_client.get(f"{BASE_URL}/api/auth/me", headers=auth_headers(token)).json()
        assert me["verified"] is True

    def test_emergency_contacts_crud(self, api_client):
        unique = f"TEST_ec_{uuid.uuid4().hex[:8]}@lincoln.edu"
        reg = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique, "password": "testpass123", "name": "EC"
        }).json()
        token = reg["token"]
        contacts = [
            {"name": "Mom", "phone": "555-0001", "relationship": "Mother"},
            {"name": "Dad", "phone": "555-0002", "relationship": "Father"},
        ]
        r = api_client.put(f"{BASE_URL}/api/profile",
                           json={"emergency_contacts": contacts},
                           headers=auth_headers(token))
        assert r.status_code == 200
        ec = r.json()["emergency_contacts"]
        assert len(ec) == 2
        assert ec[0]["name"] == "Mom"
