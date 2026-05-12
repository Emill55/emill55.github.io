from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, status
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os
import logging
import uuid
import bcrypt
import jwt as pyjwt
import hashlib
import json
import re
import base64 as b64lib
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

# ---------- Setup ----------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get("JWT_SECRET", "rideshare-dev-secret-change-in-prod-12345")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30  # mobile-friendly long sessions
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = FastAPI(title="HighSchool Rideshare API")
api_router = APIRouter(prefix="/api")

# ---------- Helpers ----------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS),
        "type": "access",
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def serialize_user(u: dict) -> dict:
    return {
        "id": str(u["_id"]),
        "email": u["email"],
        "name": u.get("name", ""),
        "phone": u.get("phone", ""),
        "school": u.get("school", ""),
        "grade": u.get("grade", ""),
        "venmo": u.get("venmo", ""),
        "profile_image": u.get("profile_image", ""),
        "student_id_image": u.get("student_id_image", ""),
        "verified": u.get("verified", False),
        "emergency_contacts": u.get("emergency_contacts", []),
        "role": u.get("role", "student"),
        "created_at": u.get("created_at", datetime.now(timezone.utc)).isoformat() if isinstance(u.get("created_at"), datetime) else u.get("created_at"),
    }

async def get_current_user(request: Request) -> dict:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = auth_header[7:]
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ---------- Models ----------
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1, max_length=100)
    phone: Optional[str] = ""
    school: Optional[str] = ""
    grade: Optional[str] = ""

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class EmergencyContact(BaseModel):
    name: str
    phone: str
    relationship: str

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    school: Optional[str] = None
    grade: Optional[str] = None
    venmo: Optional[str] = None
    profile_image: Optional[str] = None  # base64
    student_id_image: Optional[str] = None  # base64
    emergency_contacts: Optional[List[EmergencyContact]] = None

class EventCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    location_name: str
    location_address: str
    latitude: float
    longitude: float
    event_date: str  # ISO datetime string
    category: Optional[str] = "other"  # game, dance, club, etc.
    image_url: Optional[str] = ""

class RideCreate(BaseModel):
    event_id: Optional[str] = None
    pickup_name: str
    pickup_address: str
    pickup_lat: float
    pickup_lng: float
    dropoff_name: str
    dropoff_address: str
    dropoff_lat: float
    dropoff_lng: float
    departure_time: str  # ISO datetime
    available_seats: int = Field(ge=1, le=8)
    notes: Optional[str] = ""
    is_recurring: bool = False
    recurrence_pattern: Optional[str] = None  # 'daily','weekly'
    suggested_contribution: Optional[float] = 0.0  # cash contribution

class BookingRequest(BaseModel):
    ride_id: str
    guardian_contact_name: Optional[str] = None  # which emergency contact to notify

class PaymentUpdate(BaseModel):
    paid: bool

class GuardianApprovalAction(BaseModel):
    action: Literal["approve", "deny"]
    guardian_name: Optional[str] = None  # who is approving (for record)

# ---------- Lunch Models ----------
class LunchSessionCreate(BaseModel):
    mentor_id: str
    lunch_date: str  # ISO date or datetime
    notes: Optional[str] = ""

class LunchActionRequest(BaseModel):
    note: Optional[str] = ""

# ---------- Auth Endpoints ----------
@api_router.post("/auth/register")
async def register(req: RegisterRequest):
    email = req.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_doc = {
        "email": email,
        "password_hash": hash_password(req.password),
        "name": req.name,
        "phone": req.phone or "",
        "school": req.school or "",
        "grade": req.grade or "",
        "venmo": "",
        "profile_image": "",
        "student_id_image": "",
        "verified": False,
        "emergency_contacts": [],
        "role": "student",
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.users.insert_one(user_doc)
    user_doc["_id"] = result.inserted_id
    token = create_access_token(str(result.inserted_id), email)
    return {"token": token, "user": serialize_user(user_doc)}

@api_router.post("/auth/login")
async def login(req: LoginRequest):
    email = req.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(str(user["_id"]), email)
    return {"token": token, "user": serialize_user(user)}

@api_router.get("/auth/me")
async def me(current_user: dict = Depends(get_current_user)):
    return serialize_user(current_user)

# ---------- Profile Endpoints ----------
@api_router.put("/profile")
async def update_profile(update: ProfileUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in update.dict(exclude_unset=True).items() if v is not None}
    if "emergency_contacts" in update_data:
        update_data["emergency_contacts"] = [c.dict() if hasattr(c, "dict") else c for c in update_data["emergency_contacts"]]
    # student_id_image must go through /profile/verify-id endpoint, ignore here
    update_data.pop("student_id_image", None)
    if update_data:
        await db.users.update_one({"_id": current_user["_id"]}, {"$set": update_data})
    user = await db.users.find_one({"_id": current_user["_id"]})
    return serialize_user(user)


# ---------- ID Verification ----------
class VerifyIdRequest(BaseModel):
    image_base64: str  # data URI or raw base64

def _strip_data_uri(s: str) -> str:
    if s.startswith("data:"):
        comma = s.find(",")
        if comma != -1:
            return s[comma + 1:]
    return s

def _compute_image_hash(image_b64: str) -> str:
    raw = _strip_data_uri(image_b64)
    try:
        bytes_data = b64lib.b64decode(raw, validate=False)
    except Exception:
        bytes_data = raw.encode("utf-8")
    return hashlib.sha256(bytes_data).hexdigest()

async def _ai_check_student_id(image_b64: str) -> dict:
    """Use Gemini 2.5 Flash to determine if image looks like a real student ID."""
    if not EMERGENT_LLM_KEY:
        return {"is_valid": True, "confidence": 0.5, "reason": "AI check skipped (no key)", "ai_skipped": True}
    raw_b64 = _strip_data_uri(image_b64)
    system = (
        "You are an ID verification expert. You analyze images and determine if they show a real, "
        "legitimate high school student ID card. Respond ONLY with valid JSON in this exact shape:\n"
        '{"is_valid_student_id": true|false, "confidence": 0.0-1.0, "reason": "short explanation", '
        '"detected_school_name": "name or empty", "detected_name": "name or empty"}\n\n'
        "Reject as INVALID (is_valid_student_id=false): random selfies, blank/solid color images, "
        "screenshots of websites, drawings, memes, animals, food, generic photos, blurry/illegible "
        "images, photos with no visible card, government IDs of adults, or anything that is not "
        "clearly a school-issued student identification card.\n"
        "Accept as VALID (is_valid_student_id=true): a clear photo of a card-shaped ID with a school "
        "name, student name, and/or photo of a student visible. Even partially obscured ID cards count "
        "if the school context is recognizable.\n"
        "Be strict but fair. Always return JSON only, no markdown."
    )
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"id-verify-{uuid.uuid4()}",
            system_message=system,
        ).with_model("gemini", "gemini-2.5-flash")
        msg = UserMessage(
            text="Analyze this image and respond with the JSON verdict only.",
            file_contents=[ImageContent(image_base64=raw_b64)],
        )
        response = await chat.send_message(msg)
        # Parse JSON out of response (strip markdown if any)
        text = (response or "").strip()
        m = re.search(r"\{.*\}", text, re.DOTALL)
        if m:
            data = json.loads(m.group(0))
        else:
            data = json.loads(text)
        return {
            "is_valid": bool(data.get("is_valid_student_id", False)),
            "confidence": float(data.get("confidence", 0.0)),
            "reason": str(data.get("reason", ""))[:200],
            "school": str(data.get("detected_school_name", ""))[:120],
            "name": str(data.get("detected_name", ""))[:120],
        }
    except Exception as e:
        logger.exception("AI ID check failed")
        # Fail closed: reject if we can't verify
        return {"is_valid": False, "confidence": 0.0, "reason": "Could not analyze image. Please upload a clear JPEG/PNG photo of your student ID.", "ai_error": True}

@api_router.post("/profile/verify-id")
async def verify_student_id(req: VerifyIdRequest, current_user: dict = Depends(get_current_user)):
    if not req.image_base64 or len(req.image_base64) < 100:
        raise HTTPException(status_code=400, detail="Image is required")

    image_hash = _compute_image_hash(req.image_base64)

    # 1) Duplicate detection: check if any OTHER user is already using this exact image
    duplicate = await db.users.find_one({
        "student_id_hash": image_hash,
        "_id": {"$ne": current_user["_id"]},
    })
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail="This student ID has already been used by another account. Each ID can only verify one user.",
        )

    # 2) AI-based validation that this looks like a real student ID
    ai = await _ai_check_student_id(req.image_base64)
    if not ai.get("is_valid"):
        raise HTTPException(
            status_code=400,
            detail=f"This doesn't look like a valid student ID. {ai.get('reason') or 'Please upload a clear photo of your school-issued ID card.'}",
        )

    # 3) Save: image, hash, verified=true, AI metadata
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {
            "student_id_image": req.image_base64,
            "student_id_hash": image_hash,
            "verified": True,
            "verification_meta": {
                "verified_at": datetime.now(timezone.utc).isoformat(),
                "ai_confidence": ai.get("confidence"),
                "ai_reason": ai.get("reason"),
                "ai_school": ai.get("school", ""),
                "ai_name": ai.get("name", ""),
            },
        }},
    )
    user = await db.users.find_one({"_id": current_user["_id"]})
    return {
        "user": serialize_user(user),
        "verification": {
            "ok": True,
            "confidence": ai.get("confidence"),
            "reason": ai.get("reason", ""),
            "detected_school": ai.get("school", ""),
            "detected_name": ai.get("name", ""),
        },
    }


@api_router.get("/users/{user_id}")
async def get_user_public(user_id: str, current_user: dict = Depends(get_current_user)):
    try:
        user = await db.users.find_one({"_id": ObjectId(user_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="User not found")
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    # Public-safe data
    return {
        "id": str(user["_id"]),
        "name": user.get("name", ""),
        "school": user.get("school", ""),
        "grade": user.get("grade", ""),
        "verified": user.get("verified", False),
        "venmo": user.get("venmo", ""),
        "profile_image": user.get("profile_image", ""),
        "phone": user.get("phone", ""),
    }

# ---------- Events Endpoints ----------
def serialize_event(e: dict) -> dict:
    return {
        "id": str(e["_id"]),
        "name": e["name"],
        "description": e.get("description", ""),
        "location_name": e["location_name"],
        "location_address": e["location_address"],
        "latitude": e["latitude"],
        "longitude": e["longitude"],
        "event_date": e["event_date"],
        "category": e.get("category", "other"),
        "image_url": e.get("image_url", ""),
        "created_by": str(e["created_by"]),
        "created_at": e["created_at"].isoformat() if isinstance(e.get("created_at"), datetime) else e.get("created_at"),
    }

@api_router.post("/events")
async def create_event(req: EventCreate, current_user: dict = Depends(get_current_user)):
    doc = req.dict()
    doc["created_by"] = current_user["_id"]
    doc["created_at"] = datetime.now(timezone.utc)
    res = await db.events.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_event(doc)

@api_router.get("/events")
async def list_events(current_user: dict = Depends(get_current_user)):
    events = await db.events.find().sort("event_date", 1).to_list(200)
    return [serialize_event(e) for e in events]

@api_router.get("/events/{event_id}")
async def get_event(event_id: str, current_user: dict = Depends(get_current_user)):
    try:
        e = await db.events.find_one({"_id": ObjectId(event_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Event not found")
    if not e:
        raise HTTPException(status_code=404, detail="Event not found")
    return serialize_event(e)

# ---------- Rides Endpoints ----------
async def serialize_ride(r: dict) -> dict:
    driver = await db.users.find_one({"_id": r["driver_id"]})
    event = None
    if r.get("event_id"):
        try:
            event = await db.events.find_one({"_id": ObjectId(r["event_id"])})
        except Exception:
            event = None
    bookings = await db.bookings.find({"ride_id": r["_id"]}).to_list(50)
    booked_count = sum(1 for b in bookings if b.get("status") in ["confirmed", "pending_guardian"])
    return {
        "id": str(r["_id"]),
        "driver": {
            "id": str(driver["_id"]),
            "name": driver.get("name", ""),
            "school": driver.get("school", ""),
            "verified": driver.get("verified", False),
            "venmo": driver.get("venmo", ""),
            "profile_image": driver.get("profile_image", ""),
            "phone": driver.get("phone", ""),
        } if driver else None,
        "event_id": r.get("event_id"),
        "event": serialize_event(event) if event else None,
        "pickup_name": r["pickup_name"],
        "pickup_address": r["pickup_address"],
        "pickup_lat": r["pickup_lat"],
        "pickup_lng": r["pickup_lng"],
        "dropoff_name": r["dropoff_name"],
        "dropoff_address": r["dropoff_address"],
        "dropoff_lat": r["dropoff_lat"],
        "dropoff_lng": r["dropoff_lng"],
        "departure_time": r["departure_time"],
        "available_seats": r["available_seats"],
        "booked_seats": booked_count,
        "notes": r.get("notes", ""),
        "is_recurring": r.get("is_recurring", False),
        "recurrence_pattern": r.get("recurrence_pattern"),
        "suggested_contribution": r.get("suggested_contribution", 0.0),
        "status": r.get("status", "active"),
        "created_at": r["created_at"].isoformat() if isinstance(r.get("created_at"), datetime) else r.get("created_at"),
    }

@api_router.post("/rides")
async def create_ride(req: RideCreate, current_user: dict = Depends(get_current_user)):
    doc = req.dict()
    doc["driver_id"] = current_user["_id"]
    doc["status"] = "active"
    doc["created_at"] = datetime.now(timezone.utc)
    res = await db.rides.insert_one(doc)
    doc["_id"] = res.inserted_id
    return await serialize_ride(doc)

@api_router.get("/rides")
async def list_rides(
    event_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    q = {"status": "active"}
    if event_id:
        q["event_id"] = event_id
    rides = await db.rides.find(q).sort("departure_time", 1).to_list(200)
    return [await serialize_ride(r) for r in rides]

@api_router.get("/rides/{ride_id}")
async def get_ride(ride_id: str, current_user: dict = Depends(get_current_user)):
    try:
        r = await db.rides.find_one({"_id": ObjectId(ride_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Ride not found")
    if not r:
        raise HTTPException(status_code=404, detail="Ride not found")
    return await serialize_ride(r)

@api_router.delete("/rides/{ride_id}")
async def cancel_ride(ride_id: str, current_user: dict = Depends(get_current_user)):
    try:
        r = await db.rides.find_one({"_id": ObjectId(ride_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Ride not found")
    if not r:
        raise HTTPException(status_code=404, detail="Ride not found")
    if r["driver_id"] != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.rides.update_one({"_id": ObjectId(ride_id)}, {"$set": {"status": "cancelled"}})
    return {"ok": True}

# ---------- Bookings Endpoints ----------
ACTIVE_BOOKING_STATUSES = ["confirmed", "pending_guardian"]

async def serialize_booking(b: dict) -> dict:
    ride = await db.rides.find_one({"_id": b["ride_id"]})
    passenger = await db.users.find_one({"_id": b["passenger_id"]})
    return {
        "id": str(b["_id"]),
        "ride_id": str(b["ride_id"]),
        "ride": await serialize_ride(ride) if ride else None,
        "passenger": {
            "id": str(passenger["_id"]),
            "name": passenger.get("name", ""),
            "phone": passenger.get("phone", ""),
            "verified": passenger.get("verified", False),
            "profile_image": passenger.get("profile_image", ""),
        } if passenger else None,
        "status": b.get("status", "pending_guardian"),
        "payment_status": b.get("payment_status", "pending"),
        "guardian_contact_name": b.get("guardian_contact_name"),
        "guardian_approval_status": b.get("guardian_approval_status"),
        "guardian_approval_token": b.get("guardian_approval_token"),
        "guardian_approved_at": (b["guardian_approved_at"].isoformat() if isinstance(b.get("guardian_approved_at"), datetime) else b.get("guardian_approved_at")),
        "guardian_approved_by": b.get("guardian_approved_by"),
        "created_at": b["created_at"].isoformat() if isinstance(b.get("created_at"), datetime) else b.get("created_at"),
    }

@api_router.post("/bookings")
async def book_ride(req: BookingRequest, current_user: dict = Depends(get_current_user)):
    try:
        ride = await db.rides.find_one({"_id": ObjectId(req.ride_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Ride not found")
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if ride["driver_id"] == current_user["_id"]:
        raise HTTPException(status_code=400, detail="Cannot book your own ride")
    if ride.get("status") != "active":
        raise HTTPException(status_code=400, detail="Ride is not available")
    # Verified students only
    if not current_user.get("verified", False):
        raise HTTPException(status_code=400, detail="Please verify your student ID before booking a ride")
    # Need at least one emergency contact for guardian approval
    contacts = current_user.get("emergency_contacts", []) or []
    if not contacts:
        raise HTTPException(status_code=400, detail="Add at least one emergency contact (parent/guardian) before booking. Go to Profile → Emergency Contacts.")
    # Determine which guardian to notify
    guardian_name = req.guardian_contact_name or contacts[0].get("name", "")
    guardian_phone = ""
    for c in contacts:
        if c.get("name") == guardian_name:
            guardian_phone = c.get("phone", "")
            break
    # Check existing booking
    existing = await db.bookings.find_one({
        "ride_id": ObjectId(req.ride_id),
        "passenger_id": current_user["_id"],
        "status": {"$in": ACTIVE_BOOKING_STATUSES},
    })
    if existing:
        raise HTTPException(status_code=400, detail="You already booked this ride")
    # Check seats (count active = confirmed + pending_guardian)
    active_count = await db.bookings.count_documents({
        "ride_id": ObjectId(req.ride_id),
        "status": {"$in": ACTIVE_BOOKING_STATUSES},
    })
    if active_count >= ride["available_seats"]:
        raise HTTPException(status_code=400, detail="Ride is full")
    booking = {
        "ride_id": ObjectId(req.ride_id),
        "passenger_id": current_user["_id"],
        "driver_id": ride["driver_id"],
        "status": "pending_guardian",
        "payment_status": "pending",
        "guardian_contact_name": guardian_name,
        "guardian_contact_phone": guardian_phone,
        "guardian_approval_status": "pending",
        "guardian_approval_token": uuid.uuid4().hex,
        "guardian_approved_at": None,
        "guardian_approved_by": None,
        "created_at": datetime.now(timezone.utc),
    }
    res = await db.bookings.insert_one(booking)
    booking["_id"] = res.inserted_id
    return await serialize_booking(booking)

# ---------- Guardian Approval (PUBLIC, no auth) ----------
def _safe_booking_summary(b: dict, ride: dict, passenger: dict, driver: dict) -> dict:
    dt = ride.get("departure_time")
    return {
        "booking_id": str(b["_id"]),
        "guardian_contact_name": b.get("guardian_contact_name", ""),
        "guardian_approval_status": b.get("guardian_approval_status", "pending"),
        "passenger": {
            "name": passenger.get("name", ""),
            "school": passenger.get("school", ""),
            "grade": passenger.get("grade", ""),
        } if passenger else {},
        "driver": {
            "name": driver.get("name", ""),
            "school": driver.get("school", ""),
            "verified": driver.get("verified", False),
            "phone": driver.get("phone", ""),
        } if driver else {},
        "ride": {
            "pickup_name": ride.get("pickup_name", ""),
            "pickup_address": ride.get("pickup_address", ""),
            "dropoff_name": ride.get("dropoff_name", ""),
            "dropoff_address": ride.get("dropoff_address", ""),
            "departure_time": dt,
            "suggested_contribution": ride.get("suggested_contribution", 0),
            "notes": ride.get("notes", ""),
        } if ride else {},
    }

@api_router.get("/approve/{token}")
async def get_approval(token: str):
    """Public endpoint for guardian to view booking details before approving."""
    b = await db.bookings.find_one({"guardian_approval_token": token})
    if not b:
        raise HTTPException(status_code=404, detail="Invalid or expired approval link")
    ride = await db.rides.find_one({"_id": b["ride_id"]})
    passenger = await db.users.find_one({"_id": b["passenger_id"]})
    driver = await db.users.find_one({"_id": b["driver_id"]})
    return _safe_booking_summary(b, ride, passenger, driver)

@api_router.post("/approve/{token}")
async def submit_approval(token: str, req: GuardianApprovalAction):
    """Public endpoint for guardian to approve or deny."""
    b = await db.bookings.find_one({"guardian_approval_token": token})
    if not b:
        raise HTTPException(status_code=404, detail="Invalid or expired approval link")
    if b.get("guardian_approval_status") != "pending":
        raise HTTPException(status_code=400, detail=f"This booking has already been {b.get('guardian_approval_status')}")
    if req.action == "approve":
        await db.bookings.update_one(
            {"_id": b["_id"]},
            {"$set": {
                "status": "confirmed",
                "guardian_approval_status": "approved",
                "guardian_approved_at": datetime.now(timezone.utc),
                "guardian_approved_by": (req.guardian_name or b.get("guardian_contact_name", ""))[:120],
            }},
        )
        return {"ok": True, "result": "approved"}
    else:
        await db.bookings.update_one(
            {"_id": b["_id"]},
            {"$set": {
                "status": "denied",
                "guardian_approval_status": "denied",
                "guardian_approved_at": datetime.now(timezone.utc),
                "guardian_approved_by": (req.guardian_name or b.get("guardian_contact_name", ""))[:120],
            }},
        )
        return {"ok": True, "result": "denied"}

@api_router.get("/bookings/my")
async def my_bookings(current_user: dict = Depends(get_current_user)):
    bookings = await db.bookings.find({"passenger_id": current_user["_id"]}).sort("created_at", -1).to_list(100)
    return [await serialize_booking(b) for b in bookings]

@api_router.get("/rides/my/driver")
async def my_rides_as_driver(current_user: dict = Depends(get_current_user)):
    rides = await db.rides.find({"driver_id": current_user["_id"]}).sort("departure_time", -1).to_list(100)
    out = []
    for r in rides:
        ride_data = await serialize_ride(r)
        bookings = await db.bookings.find({"ride_id": r["_id"]}).to_list(50)
        ride_data["passengers"] = [await serialize_booking(b) for b in bookings]
        out.append(ride_data)
    return out

@api_router.put("/bookings/{booking_id}/payment")
async def update_payment(booking_id: str, req: PaymentUpdate, current_user: dict = Depends(get_current_user)):
    try:
        booking = await db.bookings.find_one({"_id": ObjectId(booking_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Booking not found")
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    # Either passenger or driver can mark; typically driver
    if booking["driver_id"] != current_user["_id"] and booking["passenger_id"] != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    new_status = "paid" if req.paid else "pending"
    await db.bookings.update_one({"_id": ObjectId(booking_id)}, {"$set": {"payment_status": new_status}})
    booking["payment_status"] = new_status
    return await serialize_booking(booking)

@api_router.delete("/bookings/{booking_id}")
async def cancel_booking(booking_id: str, current_user: dict = Depends(get_current_user)):
    try:
        booking = await db.bookings.find_one({"_id": ObjectId(booking_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Booking not found")
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking["passenger_id"] != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.bookings.update_one({"_id": ObjectId(booking_id)}, {"$set": {"status": "cancelled"}})
    return {"ok": True}

# ---------- Lunch Sessions ----------
async def serialize_lunch(s: dict) -> dict:
    student = await db.users.find_one({"_id": s["student_id"]})
    mentor = await db.users.find_one({"_id": s["mentor_id"]})
    faculty = None
    if s.get("approved_by_faculty_id"):
        faculty = await db.users.find_one({"_id": s["approved_by_faculty_id"]})
    return {
        "id": str(s["_id"]),
        "student": {
            "id": str(student["_id"]),
            "name": student.get("name", ""),
            "grade": student.get("grade", ""),
            "school": student.get("school", ""),
            "profile_image": student.get("profile_image", ""),
        } if student else None,
        "mentor": {
            "id": str(mentor["_id"]),
            "name": mentor.get("name", ""),
            "grade": mentor.get("grade", ""),
            "school": mentor.get("school", ""),
            "profile_image": mentor.get("profile_image", ""),
            "verified": mentor.get("verified", False),
        } if mentor else None,
        "lunch_date": s.get("lunch_date"),
        "status": s.get("status", "pending_faculty"),
        "notes": s.get("notes", ""),
        "approved_by": faculty.get("name") if faculty else None,
        "checked_out_at": s["checked_out_at"].isoformat() if isinstance(s.get("checked_out_at"), datetime) else s.get("checked_out_at"),
        "checked_in_at": s["checked_in_at"].isoformat() if isinstance(s.get("checked_in_at"), datetime) else s.get("checked_in_at"),
        "created_at": s["created_at"].isoformat() if isinstance(s.get("created_at"), datetime) else s.get("created_at"),
    }

@api_router.get("/lunch/mentors")
async def list_mentors(current_user: dict = Depends(get_current_user)):
    """List verified students in grade 11 or 12 (excluding self)."""
    cursor = db.users.find({
        "verified": True,
        "grade": {"$in": ["11", "12"]},
        "role": {"$ne": "faculty"},
        "_id": {"$ne": current_user["_id"]},
    })
    out = []
    async for u in cursor:
        out.append({
            "id": str(u["_id"]),
            "name": u.get("name", ""),
            "grade": u.get("grade", ""),
            "school": u.get("school", ""),
            "profile_image": u.get("profile_image", ""),
            "verified": True,
        })
    return out

@api_router.post("/lunch/sessions")
async def create_lunch_session(req: LunchSessionCreate, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") == "faculty":
        raise HTTPException(status_code=400, detail="Faculty cannot request lunch sessions")
    if not current_user.get("verified", False):
        raise HTTPException(status_code=400, detail="Verify your student ID first")
    try:
        mentor = await db.users.find_one({"_id": ObjectId(req.mentor_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Mentor not found")
    if not mentor:
        raise HTTPException(status_code=404, detail="Mentor not found")
    if mentor.get("grade") not in ["11", "12"]:
        raise HTTPException(status_code=400, detail="Mentor must be a Grade 11 or 12 student")
    if not mentor.get("verified", False):
        raise HTTPException(status_code=400, detail="Mentor must be a verified student")
    if mentor["_id"] == current_user["_id"]:
        raise HTTPException(status_code=400, detail="You cannot mentor yourself")
    doc = {
        "student_id": current_user["_id"],
        "mentor_id": mentor["_id"],
        "lunch_date": req.lunch_date,
        "notes": req.notes or "",
        "status": "pending_faculty",
        "approved_by_faculty_id": None,
        "checked_out_at": None,
        "checked_in_at": None,
        "created_at": datetime.now(timezone.utc),
    }
    res = await db.lunch_sessions.insert_one(doc)
    doc["_id"] = res.inserted_id
    return await serialize_lunch(doc)

@api_router.get("/lunch/sessions/my")
async def my_lunch_sessions(current_user: dict = Depends(get_current_user)):
    cursor = db.lunch_sessions.find({
        "$or": [
            {"student_id": current_user["_id"]},
            {"mentor_id": current_user["_id"]},
        ]
    }).sort("created_at", -1)
    out = []
    async for s in cursor:
        out.append(await serialize_lunch(s))
    return out

@api_router.get("/lunch/sessions/admin")
async def admin_lunch_sessions(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=403, detail="Faculty only")
    cursor = db.lunch_sessions.find({}).sort("created_at", -1)
    out = []
    async for s in cursor:
        out.append(await serialize_lunch(s))
    return out

@api_router.post("/lunch/sessions/{sid}/approve")
async def approve_lunch(sid: str, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=403, detail="Faculty only")
    try:
        s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    except Exception:
        raise HTTPException(status_code=404, detail="Session not found")
    if not s:
        raise HTTPException(status_code=404, detail="Session not found")
    if s.get("status") != "pending_faculty":
        raise HTTPException(status_code=400, detail=f"Cannot approve a {s.get('status')} session")
    await db.lunch_sessions.update_one(
        {"_id": ObjectId(sid)},
        {"$set": {"status": "approved", "approved_by_faculty_id": current_user["_id"]}},
    )
    s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    return await serialize_lunch(s)

@api_router.post("/lunch/sessions/{sid}/deny")
async def deny_lunch(sid: str, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "faculty":
        raise HTTPException(status_code=403, detail="Faculty only")
    try:
        s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    except Exception:
        raise HTTPException(status_code=404, detail="Session not found")
    if not s:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.lunch_sessions.update_one(
        {"_id": ObjectId(sid)},
        {"$set": {"status": "denied", "approved_by_faculty_id": current_user["_id"]}},
    )
    s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    return await serialize_lunch(s)

@api_router.post("/lunch/sessions/{sid}/checkout")
async def checkout_lunch(sid: str, current_user: dict = Depends(get_current_user)):
    try:
        s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    except Exception:
        raise HTTPException(status_code=404, detail="Session not found")
    if not s:
        raise HTTPException(status_code=404, detail="Session not found")
    if current_user["_id"] not in [s["student_id"], s["mentor_id"]]:
        raise HTTPException(status_code=403, detail="Not authorized")
    if s.get("status") != "approved":
        raise HTTPException(status_code=400, detail="Session must be approved before checkout")
    await db.lunch_sessions.update_one(
        {"_id": ObjectId(sid)},
        {"$set": {"status": "checked_out", "checked_out_at": datetime.now(timezone.utc)}},
    )
    s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    return await serialize_lunch(s)

@api_router.post("/lunch/sessions/{sid}/checkin")
async def checkin_lunch(sid: str, current_user: dict = Depends(get_current_user)):
    try:
        s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    except Exception:
        raise HTTPException(status_code=404, detail="Session not found")
    if not s:
        raise HTTPException(status_code=404, detail="Session not found")
    if current_user["_id"] not in [s["student_id"], s["mentor_id"]]:
        raise HTTPException(status_code=403, detail="Not authorized")
    if s.get("status") != "checked_out":
        raise HTTPException(status_code=400, detail="Session must be checked out before check-in")
    await db.lunch_sessions.update_one(
        {"_id": ObjectId(sid)},
        {"$set": {"status": "checked_in", "checked_in_at": datetime.now(timezone.utc)}},
    )
    s = await db.lunch_sessions.find_one({"_id": ObjectId(sid)})
    return await serialize_lunch(s)

# ---------- Health ----------
@api_router.get("/")
async def root():
    return {"message": "HighSchool Rideshare API", "ok": True}

# ---------- Seeding ----------
async def seed_demo_data():
    """Seed demo users, events, and rides if database is empty."""
    user_count = await db.users.count_documents({})
    if user_count > 0:
        logger.info("Demo data already exists, skipping seed.")
        return

    logger.info("Seeding demo data...")
    # Demo users (Lincoln High students)
    demo_users = [
        {
            "email": "alex@lincoln.edu",
            "password_hash": hash_password("password123"),
            "name": "Alex Rivera",
            "phone": "555-0101",
            "school": "Lincoln High School",
            "grade": "12",
            "venmo": "@alex-rivera",
            "profile_image": "https://images.unsplash.com/photo-1716674992609-1e673170d0dc?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1ODh8MHwxfHNlYXJjaHwzfHxoaWdoJTIwc2Nob29sJTIwc3R1ZGVudHMlMjBzbWlsaW5nJTIwZnJpZW5kc3xlbnwwfHx8fDE3Nzc0MDQ1NTB8MA&ixlib=rb-4.1.0&q=85",
            "student_id_image": "verified",
            "verified": True,
            "emergency_contacts": [{"name": "Maria Rivera", "phone": "555-0199", "relationship": "Mom"}],
            "created_at": datetime.now(timezone.utc),
        },
        {
            "email": "jamie@lincoln.edu",
            "password_hash": hash_password("password123"),
            "name": "Jamie Chen",
            "phone": "555-0102",
            "school": "Lincoln High School",
            "grade": "11",
            "venmo": "@jamie-c",
            "profile_image": "https://images.unsplash.com/photo-1549057446-9f5c6ac91a04?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1ODh8MHwxfHNlYXJjaHwyfHxoaWdoJTIwc2Nob29sJTIwc3R1ZGVudHMlMjBzbWlsaW5nJTIwZnJpZW5kc3xlbnwwfHx8fDE3Nzc0MDQ1NTB8MA&ixlib=rb-4.1.0&q=85",
            "student_id_image": "verified",
            "verified": True,
            "emergency_contacts": [{"name": "David Chen", "phone": "555-0188", "relationship": "Dad"}],
            "created_at": datetime.now(timezone.utc),
        },
        {
            "email": "taylor@lincoln.edu",
            "password_hash": hash_password("password123"),
            "name": "Taylor Brooks",
            "phone": "555-0103",
            "school": "Lincoln High School",
            "grade": "12",
            "venmo": "@taylor-b",
            "profile_image": "https://images.unsplash.com/photo-1624731557197-9c76e46ef18b?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1ODh8MHwxfHNlYXJjaHwxfHxoaWdoJTIwc2Nob29sJTIwc3R1ZGVudHMlMjBzbWlsaW5nJTIwZnJpZW5kc3xlbnwwfHx8fDE3Nzc0MDQ1NTB8MA&ixlib=rb-4.1.0&q=85",
            "student_id_image": "verified",
            "verified": True,
            "emergency_contacts": [{"name": "Sarah Brooks", "phone": "555-0177", "relationship": "Mom"}],
            "created_at": datetime.now(timezone.utc),
        },
        {
            "email": "demo@lincoln.edu",
            "password_hash": hash_password("demo1234"),
            "name": "Demo Student",
            "phone": "555-0100",
            "school": "Lincoln High School",
            "grade": "11",
            "venmo": "@demo-student",
            "profile_image": "",
            "student_id_image": "",
            "verified": True,
            "emergency_contacts": [{"name": "Robin Lee", "phone": "555-0099", "relationship": "Mom"}],
            "role": "student",
            "created_at": datetime.now(timezone.utc),
        },
        {
            "email": "faculty@lincoln.edu",
            "password_hash": hash_password("faculty123"),
            "name": "Ms. Patel (Faculty)",
            "phone": "555-0900",
            "school": "Lincoln High School",
            "grade": "",
            "venmo": "",
            "profile_image": "",
            "student_id_image": "",
            "verified": True,
            "emergency_contacts": [],
            "role": "faculty",
            "created_at": datetime.now(timezone.utc),
        },
    ]
    user_ids = []
    for u in demo_users:
        res = await db.users.insert_one(u)
        user_ids.append(res.inserted_id)

    # Demo Events (around Lincoln High area - using SF coords as example)
    base_lat, base_lng = 37.7749, -122.4194
    now = datetime.now(timezone.utc)
    demo_events = [
        {
            "name": "Friday Night Football Game",
            "description": "Lincoln Lions vs Roosevelt Eagles. Be there to cheer!",
            "location_name": "Lincoln High Stadium",
            "location_address": "2162 24th Ave, San Francisco, CA",
            "latitude": base_lat + 0.02,
            "longitude": base_lng + 0.01,
            "event_date": (now + timedelta(days=2, hours=19)).isoformat(),
            "category": "game",
            "image_url": "https://images.unsplash.com/photo-1726015000252-218b0a837ae0?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2NDJ8MHwxfHNlYXJjaHwyfHxoaWdoJTIwc2Nob29sJTIwZm9vdGJhbGwlMjBnYW1lJTIwc3RhZGl1bXxlbnwwfHx8fDE3Nzc0MDQ1NTB8MA&ixlib=rb-4.1.0&q=85",
            "created_by": user_ids[0],
            "created_at": now,
        },
        {
            "name": "Winter Formal Dance",
            "description": "Annual winter formal at the school gym. Dress to impress!",
            "location_name": "Lincoln High Gymnasium",
            "location_address": "2162 24th Ave, San Francisco, CA",
            "latitude": base_lat + 0.02,
            "longitude": base_lng + 0.01,
            "event_date": (now + timedelta(days=7, hours=20)).isoformat(),
            "category": "dance",
            "image_url": "https://images.pexels.com/photos/13345799/pexels-photo-13345799.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
            "created_by": user_ids[1],
            "created_at": now,
        },
        {
            "name": "Math Club Study Session",
            "description": "Prep for the AP Calculus exam at the public library.",
            "location_name": "SF Public Library - Sunset Branch",
            "location_address": "1305 18th Ave, San Francisco, CA",
            "latitude": base_lat + 0.01,
            "longitude": base_lng + 0.02,
            "event_date": (now + timedelta(days=1, hours=16)).isoformat(),
            "category": "club",
            "image_url": "",
            "created_by": user_ids[2],
            "created_at": now,
        },
        {
            "name": "Drama Club Rehearsal",
            "description": "Rehearsal for the spring musical at Hamilton Theatre.",
            "location_name": "Hamilton Community Theatre",
            "location_address": "1900 Geary Blvd, San Francisco, CA",
            "latitude": base_lat + 0.015,
            "longitude": base_lng - 0.02,
            "event_date": (now + timedelta(days=3, hours=17)).isoformat(),
            "category": "club",
            "image_url": "",
            "created_by": user_ids[1],
            "created_at": now,
        },
    ]
    event_ids = []
    for e in demo_events:
        res = await db.events.insert_one(e)
        event_ids.append(res.inserted_id)

    # Demo Rides
    demo_rides = [
        {
            "driver_id": user_ids[0],
            "event_id": str(event_ids[0]),
            "pickup_name": "Sunset District",
            "pickup_address": "Irving St & 19th Ave, SF",
            "pickup_lat": base_lat - 0.005,
            "pickup_lng": base_lng + 0.005,
            "dropoff_name": "Lincoln High Stadium",
            "dropoff_address": "2162 24th Ave, San Francisco, CA",
            "dropoff_lat": base_lat + 0.02,
            "dropoff_lng": base_lng + 0.01,
            "departure_time": (now + timedelta(days=2, hours=18, minutes=30)).isoformat(),
            "available_seats": 3,
            "notes": "I drive a blue Honda Civic. Be ready 5 min early!",
            "is_recurring": False,
            "recurrence_pattern": None,
            "suggested_contribution": 5.0,
            "status": "active",
            "created_at": now,
        },
        {
            "driver_id": user_ids[1],
            "event_id": str(event_ids[1]),
            "pickup_name": "Inner Richmond",
            "pickup_address": "Clement St & 6th Ave, SF",
            "pickup_lat": base_lat + 0.01,
            "pickup_lng": base_lng - 0.01,
            "dropoff_name": "Lincoln High Gymnasium",
            "dropoff_address": "2162 24th Ave, San Francisco, CA",
            "dropoff_lat": base_lat + 0.02,
            "dropoff_lng": base_lng + 0.01,
            "departure_time": (now + timedelta(days=7, hours=19, minutes=30)).isoformat(),
            "available_seats": 2,
            "notes": "Silver Toyota Camry. Group ride home after dance!",
            "is_recurring": False,
            "recurrence_pattern": None,
            "suggested_contribution": 7.0,
            "status": "active",
            "created_at": now,
        },
        {
            "driver_id": user_ids[2],
            "event_id": str(event_ids[2]),
            "pickup_name": "Outer Sunset",
            "pickup_address": "Judah St & 30th Ave, SF",
            "pickup_lat": base_lat - 0.01,
            "pickup_lng": base_lng + 0.015,
            "dropoff_name": "SF Public Library - Sunset",
            "dropoff_address": "1305 18th Ave, San Francisco, CA",
            "dropoff_lat": base_lat + 0.01,
            "dropoff_lng": base_lng + 0.02,
            "departure_time": (now + timedelta(days=1, hours=15, minutes=30)).isoformat(),
            "available_seats": 4,
            "notes": "Daily ride to study session. Recurring weekly.",
            "is_recurring": True,
            "recurrence_pattern": "weekly",
            "suggested_contribution": 3.0,
            "status": "active",
            "created_at": now,
        },
        {
            "driver_id": user_ids[0],
            "event_id": str(event_ids[3]),
            "pickup_name": "Castro/Upper Market",
            "pickup_address": "Castro St & Market St, SF",
            "pickup_lat": base_lat + 0.005,
            "pickup_lng": base_lng - 0.01,
            "dropoff_name": "Hamilton Community Theatre",
            "dropoff_address": "1900 Geary Blvd, San Francisco, CA",
            "dropoff_lat": base_lat + 0.015,
            "dropoff_lng": base_lng - 0.02,
            "departure_time": (now + timedelta(days=3, hours=16, minutes=30)).isoformat(),
            "available_seats": 3,
            "notes": "Blue Honda Civic. Carpool to drama practice.",
            "is_recurring": False,
            "recurrence_pattern": None,
            "suggested_contribution": 4.0,
            "status": "active",
            "created_at": now,
        },
    ]
    for r in demo_rides:
        await db.rides.insert_one(r)

    logger.info(f"Seeded {len(demo_users)} users, {len(demo_events)} events, {len(demo_rides)} rides.")

# ---------- App Setup ----------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    await db.users.create_index("email", unique=True)
    await seed_demo_data()
    logger.info("Server started.")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
