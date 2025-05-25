# Bumpa Built MVP Planning Document (Comprehensive Spec)

## 1. Overview
This document outlines the minimum viable product (MVP) for the Bumpa Built scavenger hunt app. The experience includes visiting real-world ice cream shops, collecting 3D-printed figurines, uploading proof via QR code scans, and tracking progress toward completion.

## 2. Tech Stack
- **Frontend:** React (Vite), Tailwind CSS (mobile-first layout)
- **Backend:** Firebase
  - Authentication (email/password)
  - Firestore (data)
  - Storage (photo uploads)
  - Functions (backend logic)
- **Mapping:** Google Maps JS API and Static Maps API
- **Email Service:** SendGrid

## 3. Branding
- **Colors:** Navy (#173075), Light Blue (#82DCF6), Gold (#BEBA40), Copper (#E7A74F), White (#FFFFFF)
- **Fonts:** Barlow and Barlow Black
- **Logos:** Color + monochrome variants available in vector and PNG formats

## 4. User Roles
- **Participants:** Create profiles, collect items, track progress
- **Moderators:** Approve/reject photo submissions
- **Admins:** Manage users, hunts, items, photos, raffles
- **Location Owners (future):** Manage branding and view stats

## 5. Primary User Flows

### Entry Points
- **QR Scan:** Sends users to item-specific collection page. If not logged in, they're prompted to register/login first.
- **Landing Page:** Promotes the hunt and encourages registration. Displays teaser map with mystery item markers.

### Registration
- Email/password required
- Prompts: “Is this hunt for you or someone else?”
- Automatically creates a profile using registration info (or child’s name if not self)

### Dashboard
- Map view with tappable hunt locations
- Item collection grid: grayscale = uncollected, color = collected
- Leaderboards: by profile and by location
- Hunt badge and reward shown upon completion

### Collection
- Scan QR code
- Select profile (if multiple)
- Optionally upload photo
- Submit to log collection

### Sharing & Bonus
- Prompt to share on social media after submission
- If shared, `sharedToSocial: true` is recorded
- Earns bonus raffle entries

## 6. Admin Tools
- Full user and profile management
- Add/edit items and locations
- View collection logs and leaderboard stats
- Trigger and log raffle draw
- Export raffle data (base + bonus entries)

## 7. Moderation Tools
- Review photo submissions
- Approve/reject with optional comment
- Flag rejected photos for users
- Allow photo resubmission

## 8. Hunt Raffle System
- Raffle triggered manually by admin
- Single-draw enforcement per hunt
- Entry = completion + bonuses for shares
- Output written to `raffle_results`

## 9. Hunt Completion
- All items collected for a profile
- `hunt_completions` entry created
- Reward email sent
- Badge and banner shown in app
- Option to explore other hunts

## 10. Printable Map Support
- Static Google Map with markers and legend
- Print-friendly HTML page
- Available to all users

## 11. Features Deferred to Phase 2+
- In-app virtual passport
- Gallery of shared photos
- Out-of-stock/restock reporting for locations
- Region-based hunt filtering
- Location owner dashboard access

## 12. Data Security & Persistence
- Role-based access rules (see `firestore_rules.md`)
- Real-time Firestore sync
- Full moderation of public-facing content
- Auth state persists between sessions

## 13. Firestore Schema & Rules
- See `firestore_schema.md` for full structure
- See `firestore_rules.md` and `firestore_indexes.md` for permissions and indexing

## 14. Branding Integration
- All screens and emails follow Bumpa Built visual identity
- Color palette and typefaces used consistently
- Social content includes tags from associated businesses

## 15. Document Library
- `tasks.md`: Technical task breakdown
- `firestore_schema.md`: Schema with derived fields
- `routing.md`: Path-to-component map
- `components.md`: UI components guide
- `email_templates.md`: Prewritten branded emails
- `cloud_functions.md`: Functions and triggers
- `audit_log_events.md`: Tracked user/admin events

---

This MVP is fully scoped, brand aligned, and includes all core functionality to run monthly or region-specific hunts while scaling for future iterations.