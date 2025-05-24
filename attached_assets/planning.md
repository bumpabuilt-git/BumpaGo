# MVP Planning Document for Bumpa Built Scavenger Hunt App

## Overview
The MVP is a web-based application that allows users to participate in a collectible scavenger hunt. Participants visit physical locations, scan QR codes, and collect mini figurines. The app supports multiple user profiles, photo submission and moderation, hunt completion tracking, basic leaderboard functionality, social media sharing, and admin-managed raffles.

---

## User Types
- **Participant**: Registers, creates profiles, collects items.
- **Moderator**: Reviews and approves/rejects submitted photos.
- **Admin**: Manages users, assigns roles, oversees the system, runs raffles.

---

## Data Collections
### `users`
- `userId`, `email`, `firstName`, `lastName`, `zipCode`, `status`, `roles`, `notificationPreferences`, `lastUpdated`, `minProfileIntervalMinutes`, `maxProfiles`

### `profiles`
- `profileId`, `linkedToUserId`, `firstName`, `lastName`, `isSelf`, `avatarUrl`, `displaySetting`, `pseudonym`, `lastUpdated`

### `hunts`
- `huntId`, `name`, `startDate`, `endDate`, `huntImageUrl`, `completionBadge`, `completionBanner`, `moderators`, `lastUpdated`

### `locations`
- `locationId`, `name`, `address`, `lat`, `lng`, `huntIds`, `owners`, `locationImageUrl`, `logoUrl`, `facebookHandle`, `instagramHandle`, `lastUpdated`

### `items`
- `itemId`, `huntId`, `locationId`, `collectibleType`, `name`, `description`, `colorImageUrl`, `grayscaleImageUrl`, `qrCodeId`, `isExclusive`, `quantityAvailable`, `status`, `lastUpdated`

### `collections`
- `collectionId`, `profileId`, `itemId`, `locationId`, `photoUrl`, `photoPrivacy`, `photoStatus`, `photoModeratedBy`, `photoModeratedAt`, `timestamp`, `sharedToSocial`, `lastUpdated`

### `hunt_completions`
- `userId`, `profileId`, `huntId`, `completedAt`, `rewardCode`, `rewardUrl`, `rewardClaimed`

### `raffle_results`
- `huntId`, `drawnAt`, `winnerUserId`, `winnerProfileId`, `totalEntries`, `drawMethod`

---

## Core Workflows

### Registration
- User registers with name, email, and ZIP code.
- Asked whether hunt is for themselves or someone else.
- First profile is created accordingly.

### Profile Management
- Users can create multiple profiles (max 5).
- Minimum 1 minute between profile creations.
- Profile selection screen allows switching.

### Map & Item Display
- Map shows all locations for active hunt.
- Grid view of items: grayscale if uncollected, color if collected.
- Exclusive items marked with a gold star.

### Collecting an Item
- QR code opens collection screen for specific item.
- User selects profile and optionally uploads a photo.
- Collection logged in `collections` with status `pending`.
- Option to share the collection event on Facebook or Instagram.
- If shared, `sharedToSocial: true` is recorded for bonus raffle entry.

### Photo Moderation
- Moderators see queue of pending photos.
- Can approve/reject; rejection allows reupload.
- Reuploaded photos re-enter moderation.

### Hunt Completion
- App detects when all items are collected for a hunt.
- Badge and banner displayed.
- Completion email sent with Shopify reward URL.
- Reward tracked via `hunt_completions` to ensure one per user.
- Bonus entries into raffle calculated from `sharedToSocial` flags.

### Raffle Drawing (Admin)
- Admin selects hunt and runs a raffle draw.
- Pulls eligible entries from `hunt_completions` and `collections.sharedToSocial`
- Stores result in `raffle_results`
- Allows optional export of entry pool

### Leaderboard
- Displays top 10 profiles for a hunt (respecting display settings).
- Displays item collection counts per location.

### Notification Emails
- Welcome/registration confirmation
- Item collected confirmation
- Hunt completion
- Exclusive item launch (if used)

### Printable Map
- Generated using Google Static Maps API
- Includes all hunt locations
- Presented in print-friendly format with legend

---

## UI Components
- Registration & login screen
- Profile selector & creator
- Hunt dashboard: map + item grid
- Item collection screen with upload & share options
- Leaderboard view
- Photo moderation dashboard (admin/moderator only)
- Admin tools for managing users, hunts, and running raffles
- Printable hunt map screen

---

## Integrations
- **Firebase Authentication**: Login and user management
- **Firestore**: Real-time data storage
- **Firebase Functions**: Business logic (rate limiting, reward issuance, raffle drawing)
- **SendGrid**: Email notifications
- **Google Maps API**: Interactive and static map generation
- **Shopify (manual reward list)**: Reward redemption via customer eligibility
