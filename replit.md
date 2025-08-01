# BumpaGo - Digital Scavenger Hunt Platform

## Overview
BumpaGo is a digital scavenger hunt platform that enables users to collect virtual items by visiting physical locations and scanning QR codes. The application gamifies location-based discovery with features like collection tracking, leaderboards, and a referral system. Its business vision is to provide an engaging and interactive way for users to explore their surroundings while offering businesses a unique marketing and engagement tool.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React with TypeScript (Vite build)
- **Routing**: Wouter
- **State Management**: React Query
- **UI Components**: Radix UI, shadcn/ui, TailwindCSS
- **Authentication**: Firebase Auth with custom context
- **Editor**: TipTap WYSIWYG editor

### Backend
- **Runtime**: Node.js with Express.js
- **Database**: Firebase Firestore (primary), PostgreSQL (via Drizzle ORM, available but not active)
- **Storage**: Firebase Storage
- **Email Service**: SMTP with Nodemailer
- **Real-time**: WebSocket connections
- **Schema Validation**: Zod

### Core Features
- **User Management**: Firebase Authentication, multi-profile system, email validation, role-based access control (participant, moderator, admin).
- **Hunt System**: Digital collectibles linked to physical locations via QR codes. Hunts are time-bound, with items having scheduled release times.
- **Gamification**: QR code scanning, photo submission/moderation, completion rewards, leaderboards, referral system with bonus entries.
- **Administration**: CMS, email template editor, dashboards for managing users, locations, hunts, and items; collection moderation, email campaign scheduling.
- **Data Flow**: Streamlined collection process with validation and real-time updates. Email system uses templates and batch processing. Content management integrates Firebase Storage and caching.
- **UI/UX Decisions**: Consistent use of Radix UI, shadcn/ui, and TailwindCSS for a modern and responsive design. Emphasis on clear visual hierarchy and intuitive user flows.

## External Dependencies

### Firebase Services
- **Authentication**: User authentication and management.
- **Firestore**: Primary NoSQL database for all application data.
- **Storage**: Cloud storage for images and files.
- **Admin SDK**: Server-side interaction with Firebase.

### Email Infrastructure
- **SMTP Provider**: Microsoft 365 (configurable).
- **Nodemailer**: Email delivery library.

### Third-party Libraries & Services
- **UI/Styling**: Radix UI, shadcn/ui, TailwindCSS.
- **Forms**: React Hook Form with Zod.
- **Rich Text**: TipTap editor.
- **Real-time**: WebSocket.
- **Shopify**: Full integration including user sync, product display, and discount code generation with permission validation.

## Recent Changes (August 2025)
- **Shopify Discount System**: Implemented comprehensive discount code generation feature allowing admins to create 5% off single-use codes for specific users. Includes automatic Shopify customer creation/mapping, permission validation (write_price_rules/write_discounts), and real-time status indicators. Successfully tested and confirmed working with proper API permissions.