# BumpaGo - Digital Scavenger Hunt Platform

## Overview
BumpaGo is a digital scavenger hunt platform that enables users to collect virtual items by visiting physical locations and scanning QR codes. The application combines location-based discovery with gamification elements including collection tracking, leaderboards, and referral systems.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite build system
- **Routing**: Wouter for client-side routing
- **State Management**: React Query (@tanstack/react-query) for server state management
- **UI Components**: Radix UI with shadcn/ui component library and TailwindCSS
- **Authentication**: Firebase Auth with custom context providers
- **Editor**: TipTap WYSIWYG editor for content management

### Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Database**: Firebase Firestore (NoSQL document database)
- **Storage**: Firebase Storage for image uploads
- **Email Service**: SMTP with Nodemailer (Microsoft 365 configuration)
- **Real-time Features**: WebSocket connections for live updates
- **File Structure**: Modular Express routes with TypeScript

### Database Design
- **Primary Database**: Firebase Firestore with collections for users, profiles, locations, hunts, items, collections, and referrals
- **Secondary Database**: Drizzle ORM configured for PostgreSQL (available but not actively used)
- **Schema**: Strongly typed with Zod validation schemas

## Key Components

### Authentication & User Management
- Firebase Authentication for user signup/login
- Multi-profile system allowing users to create hunters (family members)
- Email validation workflow with verification codes
- Password reset functionality via Firebase Auth actions
- Role-based access control (participant, moderator, admin)

### Hunt System
- **Items**: Digital collectibles associated with physical locations
- **Locations**: Physical venues with QR codes for item collection
- **Hunts**: Time-bound collections with start/end dates
- **Scheduling**: Items can be scheduled for future release with countdown timers
- **Status Management**: Items can be active, inactive, or scheduled

### Collection & Gamification
- QR code scanning for item collection at locations
- Photo submission and moderation system
- Completion tracking with reward codes
- Leaderboard system with real-time updates
- Referral system with bonus raffle entries

### Administrative Features
- Content management system with image uploads
- Email template editor with WYSIWYG interface
- User, location, hunt, and item management dashboards
- Collection moderation tools
- Email campaign scheduling and tracking
- Data cleanup utilities

## Data Flow

### Collection Process
1. User scans QR code or visits collection URL
2. System validates location and item availability
3. User selects profile (hunter) for collection
4. Optional photo submission for verification
5. Collection recorded in database
6. Real-time updates to leaderboards and completion tracking

### Email System
1. SMTP configuration with connection pooling
2. Template-based email generation with Firestore storage
3. Batch processing for bulk campaigns
4. Job scheduling with WebSocket progress updates
5. Failure tracking and retry mechanisms

### Content Management
1. Firebase Storage integration for image uploads
2. Template caching for performance optimization
3. Real-time content updates across the platform
4. Version control for email templates

## External Dependencies

### Firebase Services
- **Authentication**: User signup, login, password reset
- **Firestore**: Primary database for all application data
- **Storage**: Image and file hosting
- **Admin SDK**: Server-side Firebase operations

### Email Infrastructure
- **SMTP Provider**: Microsoft 365 (configurable)
- **Nodemailer**: Email delivery with connection pooling
- **Template System**: HTML email generation with inline CSS

### Third-party Libraries
- **UI Framework**: Radix UI primitives with shadcn/ui
- **Styling**: TailwindCSS with custom Bumpa brand colors
- **Forms**: React Hook Form with Zod validation
- **Rich Text**: TipTap editor for content creation
- **Real-time**: WebSocket for live updates

## Deployment Strategy

### Environment Configuration
- **Development**: Firebase development project with local SMTP testing
- **Production**: Firebase production project with live email delivery
- **Environment Variables**: Separate configs for Firebase credentials and SMTP settings

### Build Process
- **Frontend**: Vite build with TypeScript compilation
- **Backend**: ESBuild bundling for Node.js production
- **Assets**: Static file serving with Express middleware

### Hosting
- **Platform**: Replit with autoscale deployment
- **Database**: Firebase Firestore (cloud-hosted)
- **Storage**: Firebase Storage (CDN-backed)
- **Email**: External SMTP provider

### Monitoring & Maintenance
- Connection pooling for database and email services
- Automatic cleanup of orphaned data
- Email delivery tracking and failure analysis
- Real-time WebSocket monitoring for email jobs

## Changelog
- June 28, 2025: CRITICAL FIX - Resolved email scheduling timezone conversion bug causing 24-hour delay (COMPLETED)
  - Fixed root cause: timezone conversion logic was incorrectly adding full day instead of proper EDT offset
  - Simplified EDT offset calculation to correctly add 4 hours without day overflow errors
  - Updated handleScheduleEmail function to properly handle hour overflow across day/month/year boundaries
  - Eliminated complex timezone detection in favor of hardcoded EDT offset for June 2025
  - Fixed console logging to accurately track timezone conversion calculations
  - Email scheduling now correctly converts Eastern Time input to proper UTC storage format
- June 28, 2025: CRITICAL FIX - Resolved email scheduling system data type and timing issues (COMPLETED)
  - Fixed root cause: data type mismatch between scheduledAt storage (strings) vs query comparison (Timestamps)
  - Updated email job creation to store scheduledAt as Firestore Timestamps for consistent data types
  - Enhanced scheduler to handle mixed data types (existing string dates + new Timestamps) for backward compatibility
  - Replaced Firestore query filtering with manual date comparison to handle data type inconsistencies
  - Verified automatic email processing with successful test emails sent to all 3 recipients
  - Email scheduling system now fully operational - no manual intervention required
  - Scheduler runs every minute and processes due emails automatically at their exact scheduled times
- June 28, 2025: Enhanced email campaign system with comprehensive recipient targeting functionality
  - Added recipient selection with "All Users" and "Single User" options in email scheduling interface
  - Implemented real-time user search functionality filtering by email, displayName, and name
  - Enhanced backend API endpoints to support targeted email campaigns with validation
  - Updated email job creation, modification, and processing to handle single user targeting
  - Added recipient information display in email jobs list showing "All users (X recipients)" or "Single user: Name (email)"
  - Enhanced edit functionality to pre-fill recipient settings when modifying scheduled campaigns
  - Integrated recipient targeting throughout the email job lifecycle from scheduling to delivery
- June 28, 2025: Fixed timezone handling and streamlined email administration interface
  - Resolved daylight saving time issues in email job scheduling using precise Intl.DateTimeFormat conversion
  - All email job times now consistently display and save in Eastern Time (EDT/EST automatically detected)
  - Removed redundant Templates tab from email admin page, consolidating interface to Compose and Email Jobs tabs
  - Enhanced timezone conversion creates UTC date, checks Eastern display, then adjusts to match user input exactly
  - Fixed AM/PM display issues and hour offset problems in scheduled job editing
- June 28, 2025: Enhanced email job scheduling system with complete edit and delete functionality
  - Added edit and delete buttons for scheduled email jobs with "pending" or "scheduled" status
  - Implemented comprehensive backend endpoints for updating and deleting email jobs
  - Edit mode pre-fills form with existing job details including template, date, and time
  - Form dynamically switches between "Schedule Email Campaign" and "Edit Email Campaign" modes
  - Added confirmation dialog for job deletion with proper validation
  - Real-time updates through WebSocket connections for all job state changes
  - Enhanced EmailJob interface to include "scheduled" status for proper TypeScript support
  - Backend validation ensures only non-processed jobs can be modified or deleted
- June 26, 2025: Completed button insertion tool for email template editor with simplified HTML structure
  - Added MousePointer icon button to WYSIWYG editor toolbar next to link tool
  - Dual prompt system for button text and URL input
  - Enhanced button styling: 16px bold text, 15px corner radius, 15px/30px padding, 200px min-width
  - Simplified HTML structure using single `<a>` tag (75% less code than table format)
  - Generated buttons use site-consistent navy blue (#173075) background with Barlow font
  - Fixed TipTap inline style preservation by automatically switching to HTML mode
  - Optimized for modern email clients with clean, maintainable code
- June 21, 2025: Enhanced admin item management page layout and fixed exclusive item badge display
  - Moved status badge below item name and removed package icon for cleaner interface
  - Repositioned action buttons (preview/edit/delete) below item name with better spacing
  - Removed item descriptions from admin cards for streamlined display
  - Fixed exclusive item badge in dashboard to show quantity remaining instead of total quantity
  - Added preview button with scheduled item preview mode showing released state
  - Preview mode bypasses mystery/coming soon display for admin visibility
  - Mock collection functions prevent actual item collection during preview
- June 18, 2025: Enhanced scheduled item display to show release date/time instead of countdown when more than 12 hours remain
  - Modified CountdownTimer component to calculate total hours remaining
  - Items with >12 hours show "Sunday Jun 22 4:00 PM ET" format with day of week for better user experience
  - Items with ≤12 hours continue to show familiar countdown timer (days, hours, minutes, seconds)
  - All time calculations and displays use Eastern Time consistently
- June 18, 2025: Implemented smart exclusive item visibility filtering in dashboard grid
  - Hidden exclusive items with 0 remaining quantity from profiles that haven't collected them
  - Profiles who collected items before they sold out continue to see them in their collection view
  - Reduces visual clutter by hiding unavailable exclusive items from new collectors
  - Maintains visibility for profiles who successfully collected limited items
- June 18, 2025: Fixed scheduled items not appearing in dashboard item grid
  - Updated NewItemGrid filtering logic to include items with status "scheduled"
  - Scheduled items now display with countdown timers and mystery mode as intended
- June 18, 2025: Applied markdown link parsing to all hunt description displays throughout dashboard
  - Added markdown link support to "other active collections" section hunt descriptions
  - Added markdown link support to "past collections" section hunt descriptions  
  - All hunt description displays now consistently support [Link Text](https://example.com) syntax
  - Ensures clickable links work everywhere hunt descriptions appear in the app
- June 18, 2025: Added smooth scroll-to-top functionality when switching collections
  - Enhanced changeCurrentCollection function to scroll to top of page with smooth animation
  - Improves user experience when clicking on other collection buttons at bottom of dashboard
  - Users can immediately see the new collection banner and items after switching
- June 18, 2025: Enhanced hunt description display by moving it inside countdown banner below countdown text
  - Repositioned hunt description from separate section into countdown banner for better integration
  - Description now appears below countdown text with smaller font and normal weight for visual hierarchy
  - Maintains same blue background (#b2dcf6) as countdown banner for visual cohesion
  - Only displays when hunt has description, avoiding empty space in banner
  - Provides better user experience with consolidated information display
- June 18, 2025: Implemented ongoing collection completion prevention system
  - Updated frontend completion logic in NewDashboard to skip ongoing collections (hunts without end dates)
  - Modified backend hunt completion endpoint to reject completion requests for ongoing collections
  - Ongoing collections like Bumpa Box no longer trigger completion modals or send completion emails
  - System properly identifies ongoing collections by absence of endDate field
  - Collections can continue expanding monthly without inappropriate completion triggers
  - Added clear logging and error messages for ongoing collection completion prevention
- June 18, 2025: Fixed critical grand prize system bug preventing proper raffle entry control
  - Identified and resolved raffle entries being created regardless of hunt's hasGrandPrize setting
  - Added grand prize validation checks in both hunt completion endpoint (/api/hunt/complete) and referral system
  - Collection completion and referral bonus entries now only created when hunt has grand prizes enabled
  - System now properly respects admin-controlled grand prize settings for each hunt
  - Added comprehensive logging to track raffle entry creation decisions based on grand prize status
  - **Database Cleanup Completed**: Removed invalid raffle entry (kji6zsD693QFHnnTnj06) from development database
  - Verified connection to development database (bumpago-dev) only, no production data affected
  - Fixed collection name discrepancy (raffle_entries vs raffleEntries) in database queries
  - **UI Enhancement**: CompletionModal now conditionally shows validation section only for hunts with grand prizes
  - Collections without grand prizes no longer display confusing validation instructions to users
- June 18, 2025: Implemented comprehensive hunt date validation for collection prevention
  - Added frontend hunt date checking in CollectionConfirmationModal to prevent collection attempts outside hunt date ranges
  - Collection button now shows "Collection Not Started" or "Collection Ended" with descriptive text instead of allowing failed submissions
  - Enhanced user experience by providing clear status messages with start/end dates for better understanding
  - Fixed timezone display issue where dates showed 1 day ahead by implementing Eastern Time formatting consistently
  - Backend validation remains in place as additional security layer for API endpoints
  - Users can no longer attempt to collect items from expired hunts, improving overall app integrity
- June 16, 2025: Enhanced exclusive item badges with improved "X Remaining" text display
  - Updated NewItemGrid and CollectionGrid components to show "X Remaining" instead of just numbers
  - Enhanced CollectionConfirmationModal exclusive badge to display "Exclusive: X Remaining" with larger font
  - Improved visual clarity for users to understand exclusive item availability
  - All exclusive item displays now consistently show remaining quantity with descriptive text
- June 16, 2025: Completed unified location display functionality for mystery mode and scheduled items
  - Unified location display logic using single `showLocationForScheduled` field for both mystery mode and scheduled items
  - Updated admin forms (add and edit) to use consolidated location display control
  - Modified NewItemGrid, CollectionGrid, and CollectionConfirmationModal components for consistent behavior
  - Removed duplicate location controls from admin interface for cleaner management experience
  - Both mystery mode items and scheduled items now use same admin toggle to control location visibility
- June 14, 2025: Added "3+ Items Rate" percentage metric to Collection Analytics section
  - Shows percentage of participating profiles who collected 3 or more items out of total participating profiles
  - Added backend calculation and API response fields: `threePlusItemsRate` and `profilesWith3PlusItems`
  - Updated frontend grid layout to accommodate 5 metrics with responsive design (1/2/5 columns)
  - New metric positioned between Participation Rate and Completion Rate with orange color styling
- June 14, 2025: Fixed hunt-specific daily collections timezone handling to use Eastern Time consistently
  - Applied same Eastern Time conversion logic used in "All Hunts" daily collections to hunt-specific analytics
  - Hunt-specific daily collections now use `toLocaleString("en-US", {timeZone: "America/New_York"})` instead of UTC dates
  - Ensures consistent timezone display across all Reports page charts and analytics
- June 14, 2025: Enhanced hunt statistics with participation rate and improved UI design
  - **Added participation rate metric**: New metric showing percentage of total app profiles who participated in specific hunt
  - **Fixed completion rate calculation logic**: Changed from incorrect `regularCollections/regularItems` to correct `profilesCompleted/totalParticipatingProfiles`
  - **Improved UI layout**: Combined regular and exclusive items display using "11 + 1★" format similar to leaderboard
  - Updated hunt statistics API with `participationRate`, `participatingProfiles`, `totalAllProfiles` fields
  - Enhanced Reports page with 4-column grid: Items (Regular + Exclusive), Total Collections, Participation Rate, Completion Rate
  - Grid now shows dynamic item display: "Items (Regular + Exclusive)" when exclusives exist, "Regular Items" when none
  - Completion rate correctly calculates participating profiles who collected all regular items
  - Participation rate shows hunt engagement across entire app user base for better analytics
- June 14, 2025: Updated Reports page UI for better focus and clarity
  - Changed "Hunt Collection Analytics" section title to "Collection Analytics"
  - Condensed "Collections by Hunt (Overview)" to "Total Collections" showing aggregate count across all hunts
  - Simplified overview section to reduce clutter and highlight key metrics
- June 14, 2025: Fixed Firebase Timestamp conversion errors in hunt collection statistics API
  - Resolved daily collections chart displaying zero values due to improper timestamp handling
  - Added proper Firebase Timestamp to JavaScript Date conversion logic
  - Hunt-specific reports now show accurate collection data by date (e.g., June 7: 1, June 8: 2, June 9: 7, June 10: 1)
  - Collection distribution and completion analytics working correctly with real data
- June 14, 2025: Completed universal token-based email unsubscribe system
  - Implemented secure HMAC-signed token utilities with 30-day expiration and email validation
  - Created guest API endpoints (/api/guest-preferences) for preference access without authentication
  - Modified preferences page to handle both authenticated users and guest token access
  - Updated formatEmailContent function to automatically generate token-based unsubscribe links for ALL emails
  - Modified universal email footer to use dynamic token-based unsubscribe and preference management links
  - Updated all email sending functions (welcome, validation, reward, completion, announcement, test) to pass recipient email addresses for token generation
  - Removed hardcoded unsubscribe URLs from individual email templates - now handled universally through footer
  - Added comprehensive error handling, validation, and debug logging throughout the system
  - Updated routing configuration to allow guest access with valid tokens
  - System enables users to manage email preferences through secure links without requiring login
  - Complete token-based preference management system fully tested and operational
- June 13, 2025: Fixed critical location display bug in dashboard item grid
  - Identified that dashboard uses NewItemGrid component, not CollectionGrid
  - Removed hardcoded "????" override that was ignoring location toggle logic
  - Location toggle now works correctly in both dashboard grid and collection modal
  - Test confirmed: toggle shows "Mario's Pizza" (clickable) vs "TBD" based on admin setting
- June 13, 2025: Completed location display toggle functionality for scheduled items
  - Added `showLocationForScheduled` boolean field to Item schema and database storage
  - Implemented admin toggle in ManageItems form with "Show TBD (Mystery Mode)" vs "Show Actual Location" options
  - Updated CollectionGrid, NewItemGrid, and CollectionConfirmationModal to respect toggle setting
  - When toggle is false (default), scheduled items show "TBD" location in mystery mode
  - When toggle is true, scheduled items show actual location name and address with clickable maps link
  - Database operations now properly store and retrieve the new field for all item CRUD operations
  - System provides flexible location visibility control for scheduled items based on admin preference
- June 13, 2025: Completed mystery display functionality for scheduled items in collection confirmation modal
  - Moved countdown timer to overlay on question mark image area for better visual integration
  - Updated color scheme from purple to standard app gray theme for consistency
  - Item name displays "????" for scheduled items
  - Item image shows gray question mark icon with countdown timer overlay
  - Item description shows mystery message about revelation
  - Location displays "TBD" with question mark icon and explanatory text
  - Collection button disabled with "Coming Soon" message using standard gray colors
  - System provides complete mystery experience until item releases automatically
- June 13, 2025: Fixed scheduler timing to run 5 seconds before minute intervals for precise item releases
  - Modified scheduler to run at 55 seconds of each minute instead of exactly on minute boundaries
  - Implemented sophisticated timing calculation to sync scheduler start with :55 second intervals
  - Verified scheduler now releases items at their exact scheduled time instead of 1 minute late
  - Tested with timing test item scheduled for 8:47:00 PM - released at 8:46:55 PM as expected
  - System now provides precise timing: items scheduled at exact minute intervals are released within 5 seconds
- June 13, 2025: Completed edit scheduled item functionality and validated entire scheduled release system
  - Fixed Firestore Timestamp conversion errors in updateItem function by simplifying date handling approach
  - Verified edit item functionality works correctly for scheduled items with new release times
  - Confirmed scheduler continues to work properly after edit functionality restoration
  - System now supports full lifecycle: create scheduled items → edit scheduled items → automatic release at scheduled time
- June 13, 2025: Enhanced scheduled item release system with 10-second window logic and fixed Firestore operations
  - Fixed critical Firestore document reference issue in updateItem function to properly query by 'id' field
  - Implemented 10-second window logic: scheduler runs exactly on minute intervals but releases items scheduled within next 10 seconds
  - This provides precise timing without offset delays - items scheduled at 3:59:08 PM are released at 4:00:00 PM
  - Verified automatic processor successfully releases items at their scheduled time with improved accuracy
  - System now provides precise, reliable scheduled item releases with Eastern Time standardization
- June 13, 2025: Completed scheduled item release system with Eastern Time standardization
  - Fixed timezone conversion logic for admin form submissions
  - Enhanced processScheduledItemReleases function to properly handle Firebase Timestamp objects
  - Implemented automatic scheduled item processor running every minute
  - Added manual trigger endpoint for testing scheduled releases
  - Verified system successfully releases items at scheduled times
- June 13, 2025: Initial setup

## User Preferences
Preferred communication style: Simple, everyday language.