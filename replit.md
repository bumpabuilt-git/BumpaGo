# BumpaGo - Digital Scavenger Hunt Platform

## Overview
BumpaGo is a digital scavenger hunt platform that gamifies location-based discovery. It allows users to collect virtual items by visiting physical locations and scanning QR codes. The platform integrates features like collection tracking, leaderboards, and referral systems, aiming to provide an engaging experience that combines real-world exploration with digital gamification. The vision is to tap into the growing market for interactive entertainment and community-driven experiences.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React with TypeScript (Vite build)
- **Routing**: Wouter
- **State Management**: React Query
- **UI Components**: Radix UI, shadcn/ui, TailwindCSS
- **Authentication**: Firebase Auth with custom context
- **Editor**: TipTap WYSIWYG for content management

### Backend
- **Runtime**: Node.js with Express.js
- **Database**: Firebase Firestore (primary), Drizzle ORM for PostgreSQL (secondary, not active)
- **Storage**: Firebase Storage
- **Email Service**: Klaviyo Events API for automated campaigns, SMTP with Nodemailer (Microsoft 365 configured) for legacy functions
- **Real-time Features**: WebSocket connections
- **Schema Validation**: Zod
- **Performance**: Targeted Firestore queries with batching, in-memory caching for scheduled tasks (5min TTL), optimized leaderboard calculations

### Core Features
- **Authentication & User Management**: Firebase Auth, multi-profile support, email validation, password reset, role-based access control.
- **Hunt System**: Digital collectibles linked to physical locations via QR codes, time-bound hunts with scheduling and status management (active, inactive, scheduled).
- **Collection & Gamification**: QR code scanning, photo submission/moderation, completion tracking, leaderboards, referral system with bonus entries.
- **Administrative Features**: CMS with image uploads, email template editor, dashboards for managing users, locations, hunts, and items; moderation tools, email campaign scheduling, data cleanup.
- **Data Flow**: Streamlined processes for collection (QR scan, validation, profile selection, recording), email delivery (template-based, batch processing, job scheduling), and content management (Firebase Storage, caching, real-time updates).
- **UI/UX**: Consistent design with TailwindCSS and custom branding, optimized for mobile (e.g., square aspect ratio for QR scanner), clear visual hierarchy in dashboards and user interfaces.
- **Email System**: Klaviyo-driven event-based automation with collection completion events ("bumpago_collection_complete" metric), universal token-based unsubscribe system, secure email update process.
- **Shopify Integration**: Syncs users as customers, fetches blog posts and product data, customer tagging system for organization and targeting.
- **Scheduled Item Release**: Precise item scheduling with mystery mode and location visibility controls.
- **Raffle & Grand Prize System**: Comprehensive management of raffle entries, grand prize selection with eligibility checks and animated UI.

## External Dependencies

### Firebase Services
- **Authentication**: For user management.
- **Firestore**: Primary NoSQL database.
- **Storage**: For image and file hosting.
- **Admin SDK**: For server-side operations.

### Email Infrastructure
- **Klaviyo Events API**: Primary system for automated email campaigns and user engagement tracking.
- **SMTP Provider**: Configurable, typically Microsoft 365 (legacy).
- **Nodemailer**: For email delivery (legacy).
- **HTML Email Generation**: Template-based system.

### Third-party Libraries
- **UI Framework**: Radix UI with shadcn/ui for components.
- **Styling**: TailwindCSS.
- **Forms**: React Hook Form with Zod.
- **Rich Text**: TipTap editor.
- **Real-time**: WebSockets.
- **Shopify API**: For e-commerce integration.
- **Klaviyo API**: For advanced email marketing, event tracking, and user engagement automation.