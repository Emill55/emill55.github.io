# HighRide — Product Requirements Document

## Overview
Mobile rideshare app for high school students to find and offer rides to after-school events (games, dances, clubs, study sessions). Built with Expo + React Native, FastAPI, MongoDB.

## Target Users
High school students (16–18) who need rides to/from after-school events from peers at their school.

## Core Features (Implemented)

### Authentication
- JWT-based email/password auth (Bearer tokens, AsyncStorage)
- Sign up with name, email, password, phone, school, grade
- 30-day session

### Profile & Safety
- Profile management (name, phone, school, grade, Venmo)
- Student ID verification (image upload, auto-verifies for demo)
- Emergency contacts (name, phone, relationship) — multiple
- Verified badge shown across the app

### Events
- Browse all events with category badges (game, dance, club, other)
- Create new events (name, location, date, address, lat/lng, category)
- Event detail screen with linked rides

### Rides
- Browse all available rides with map preview, driver info, seats left
- Live auto-refresh every 15 seconds
- Create ride: pickup, dropoff, time, seats, recurring (daily/weekly), suggested cash contribution, optional event link
- Ride detail screen with full Leaflet/OpenStreetMap route view, driver card, route, details, contact buttons (call/text)
- Cancel ride (driver) / Cancel booking (passenger)
- Verification gate: unverified users prompted to verify before booking

### Bookings & Payments
- Book with one tap (seat reservation)
- My Rides tab — Booked / Driving sub-tabs
- Payment status tracking (Pending → Paid via Venmo)
- Drivers can mark passenger payment as paid

## Tech Stack
- Frontend: Expo SDK 54, React Native, Expo Router (file-based), react-native-webview (Leaflet maps), expo-image-picker, expo-location, AsyncStorage, axios
- Backend: FastAPI, Motor (async MongoDB), bcrypt, PyJWT
- Database: MongoDB
- Maps: Leaflet + OpenStreetMap inside WebView (iframe fallback for web)

## Test Credentials
See `/app/memory/test_credentials.md`. Demo user: `demo@lincoln.edu` / `demo1234` (unverified). Verified drivers: alex / jamie / taylor @lincoln.edu / `password123`.

## Future Enhancements
- Real-time notifications (push)
- In-app chat between driver/passenger
- Driver/passenger ratings
- School email domain verification
- Live GPS tracking during ride
- Group rides (split with friends)
- School admin dashboard
