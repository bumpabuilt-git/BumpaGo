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
- July 21, 2025: Completed comprehensive default email template system integration across entire application
  - Fixed first item collection email bug by correcting variable scope in collection creation endpoint
  - Updated all three user signup flows (regular, guest, admin-created) to use sendNewUserWelcomeEmail() with configurable default templates
  - Implemented first item collection email detection logic with priority system: hunt-specific templates override defaults
  - All three email scenarios now fully operational: new user signup, first item collection, collection completion
  - System uses configurable default templates with collection-specific overrides where specified
  - Email priority flow: hunt welcomeEmailTemplate → default template for scenario → graceful fallback
- July 21, 2025: Implemented comprehensive default email template system for multiple scenarios
  - Created default email template configuration system with three scenarios: new user signup, first item collection, and collection completion
  - Added API endpoints (/api/admin/email/defaults) for managing default email template settings
  - Enhanced EmailTest admin page with Default Email Template Configuration section allowing admins to select templates for each scenario
  - Implemented backend functions in emailService.ts: sendNewUserWelcomeEmail, sendFirstItemCollectionEmail, and enhanced collection completion emails
  - System now uses configurable default templates instead of hardcoded templates, providing flexibility for different email situations
  - Existing users can receive proper welcome emails when collecting first items from new collections
  - All three email scenarios (account creation, first collection, completion) now use admin-configurable default templates
- July 21, 2025: Implemented customizable email templates per collection for welcome emails
  - Added welcomeEmailTemplate field to Hunt schema and database structure  
  - Created API endpoint (/api/email-templates) to fetch available email templates for dropdown selection
  - Enhanced ManageHunts page with email template dropdown in both create and edit collection forms
  - Updated backend createHunt and updateHunt methods to handle welcomeEmailTemplate field
  - Collection admins can now select specific email templates for welcome emails sent when users collect their first item
  - System provides dropdown showing available templates with "Default welcome template" option
  - Email template selection is optional - collections without specific templates use default welcome email
- July 21, 2025: Fixed hunt-specific URL navigation to properly display selected collections
  - Fixed infinite reload loop where ?hunt=bumpa-box URLs caused endless browser redirects
  - Enhanced server-side rendering to preserve hunt parameters in user redirects (not just serve bots)
  - Added hunt name slug support to dashboard hunt selection logic for "bumpa-box" style URLs
  - Dashboard now properly switches to selected collection when visiting ?hunt=bumpa-box links
  - System supports both hunt IDs (?hunt=1750130299679) and hunt name slugs (?hunt=bumpa-box) in frontend routing
  - Social media bots continue to receive hunt-specific Open Graph meta tags while regular users see the correct collection
  - Added default collection banner support: when no hunt parameter is provided, social media bots get the default collection's banner image (or first active hunt with banner as fallback)
- July 20, 2025: Implemented hunt-specific banner images for social media link previews
  - Added server-side rendering middleware to handle social media bot requests
  - URLs with ?hunt=ID parameter now show hunt-specific banner images in link previews
  - System detects Facebook, Twitter, LinkedIn, WhatsApp, and other social media scrapers
  - Bot requests receive custom HTML with hunt-specific Open Graph meta tags
  - Regular users are redirected to main React app for normal functionality
  - Supports both hunt IDs (?hunt=1748181298726) and hunt name slugs (?hunt=may-mini-mania)
  - Shared hunt links now display correct banner images instead of default Scoop & Seek image
- July 20, 2025: Completed secret collection filtering system without schema modifications
  - Fixed secret collection filtering logic to work with existing collection schema (no huntId field)
  - Implemented cross-reference filtering that looks up item huntIds to determine hunt participation
  - Updated all three collection display sections: main hunt selection, "Other Collections", and "Past Collections"
  - Secret collections now properly appear in all sections after user collects at least one item from that hunt
  - Maintained database schema integrity by avoiding unnecessary huntId field addition to collections
  - Collections are filtered by checking if user profiles have collected any items belonging to the secret hunt
- July 16, 2025: Implemented smart Shopify sync to only sync missing users instead of all users
  - Enhanced bulk sync to first check which BumpaGo users are missing from Shopify
  - Modified sync process to only attempt syncing users who don't already exist in Shopify
  - Added comprehensive missing users check feature with expandable UI showing which users need syncing
  - Updated sync statistics to properly account for users already in Shopify vs newly created users
  - Improved efficiency by avoiding duplicate sync attempts and unnecessary API calls
  - Enhanced admin interface with sync coverage percentage and detailed missing users breakdown
- July 16, 2025: Fixed missing Shopify customer sync for guest users created through collection modal
  - Added automatic Shopify sync functionality to guest user creation endpoint (/api/collections/guest)
  - Guest users now properly sync to Shopify as customers when created without passwords
  - Maintains consistent Shopify integration across all user creation flows (regular signup and guest creation)
  - Guest users are set with acceptsMarketing: true and hasValidatedEmail: false by default
  - Error handling ensures guest user creation doesn't fail if Shopify sync encounters issues
- July 12, 2025: Fixed QR code scanner to work across all hunts instead of being restricted to current hunt
  - Modified NewDashboard.tsx QR processing to use API lookup instead of filtering by current hunt items
  - Updated QRCodeModal error messages to reflect cross-hunt capability
  - QR codes from any collection can now be scanned regardless of which collection is currently displayed
  - Backend QR lookup was already working correctly across all hunts - issue was frontend hunt filtering
  - Fixed minimum QR code validation length from 10 to 3 characters to support shorter test codes
  - **RESOLVED**: Fixed QR code extraction logic to properly handle URL parameter format (`?qr=QRGWGCCQNV0T`)
  - Added URL parameter extraction for QR codes in format `https://domain.com/?qr=CODE`
  - QR code scanner now successfully works across all hunts when scanning in-app
- July 12, 2025: Added default collection functionality for administrative control
  - Added isDefault field to hunt schema and database structure
  - Enhanced ManageHunts page with default collection toggle in both create and edit forms
  - Implemented backend logic to ensure only one collection can be marked as default at a time
  - Updated dashboard default hunt selection to prioritize collections marked as default
  - Added visual indicator in admin collection cards showing default status
  - Collection admins can now control which collection displays to all users by default
  - System automatically clears default status from other collections when setting a new default
- July 4, 2025: Implemented comprehensive email address change functionality for users
  - Added secure email update process requiring current password verification for security
  - Integrated Firebase Auth email updates with database synchronization
  - Enhanced preferences page with intuitive email editing interface
  - Added validation for email format and duplicate email checking
  - Implemented three-step email change process: reauthentication, Firebase Auth update, database update
  - Email changes are only available to authenticated users (not guest mode)
- July 4, 2025: Fixed critical production Shopify sync reliability issues
  - Replaced batch processing with sequential user sync to prevent network timeouts and connection failures
  - Implemented Server-Sent Events (SSE) for real-time progress tracking instead of simulated progress
  - Added proper error handling and recovery mechanisms for large dataset synchronization
  - Enhanced UI with current email being synced display and accurate progress percentage
  - Fixed heartbeat failures during sync by reducing server load through sequential processing
  - Production sync now processes users one-by-one with 200ms delays for maximum reliability
- July 4, 2025: Fixed countdown banner and collection modal timezone display to show correct start dates matching admin settings
  - Replaced createEasternDate function with proper date parsing logic used in ManageHunts page
  - Fixed double timezone conversion issue where ISO date strings were being processed incorrectly in both countdown banner and collection confirmation modal
  - Start dates now display correctly everywhere matching database values (e.g., July 8th shows as July 8th, not July 7th)
  - Applied consistent date parsing logic across countdown banner, collection modal, and both single start date and start/end date hunt scenarios
  - Collection confirmation modal now shows proper hunt start dates without timezone shift
- July 4, 2025: Fixed admin collections page timezone display for collection card start/end dates
  - Updated ManageHunts.tsx collection cards to use proper Eastern Time formatting for start and end dates
  - Enhanced date display to include "at 11:59 PM ET" for end dates to clarify exact collection end time
  - Improved date formatting to show month abbreviations (e.g., "Jul 31, 2025" instead of "7/31/2025")
  - Applied consistent timezone logic across all date displays in collection cards (start, end, created dates)
  - Fixed leaderboard sorting issue where user profiles not in top 10 were displayed in random order
  - User profiles below top 10 now properly sorted by actual ranking (11th, 12th, 13th, etc.)
- July 4, 2025: Enhanced blog posts with high-quality Shopify API featured images
  - Added getBlogPosts method to Shopify service to fetch blog articles directly from Shopify store
  - Updated fetchBlogPosts function to prioritize Shopify API over RSS feeds for better image quality
  - Shopify blog integration provides professional featured images instead of parsed HTML content images
  - Maintained RSS feed fallback for reliability when Shopify credentials unavailable
  - Blog posts now display consistent, high-quality featured images from bumpabuilt.com Shopify store
- July 4, 2025: Fixed new user signup flow to properly prompt collector creation modal
  - Identified issue where new users weren't getting prompted to create their first collector profile
  - Fixed React Query error handling for profile fetching to properly handle 404 responses from server
  - Enhanced profile check logic to correctly identify when users have zero profiles and trigger ManageHunters modal
  - Added intelligent state management to reset hasClosedManageHuntersModal flag when profiles are successfully created
  - Improved debugging output to track profile creation workflow for new users
  - New accounts now properly open the collector creation modal immediately after signup
- July 4, 2025: Enhanced email validation handling for existing users in Shopify integration
  - Added smart email validation bypass for existing users who have already opted into email preferences
  - System now analyzes user email preferences (collectionCompletion, newCollectionReleased, leaderboardUpdates, etc.) to determine validated email status
  - Users with any email preference enabled are treated as having validated emails (verified_email: true in Shopify)
  - Prevents duplicate email verification requirements for users who have already engaged with email communications
  - Maintains automatic email marketing subscription for all new users while respecting existing user preferences
  - Enhanced bulk sync functionality with intelligent email validation handling based on user engagement history
- July 4, 2025: Completed automatic email marketing subscription for new users with modern Shopify API integration
  - Updated Shopify service to use emailMarketingConsent structure instead of deprecated accepts_marketing field
  - Fixed Shopify API compatibility by implementing email_marketing_consent with state 'subscribed' and opt_in_level 'single_opt_in'
  - All new users automatically subscribe to email marketing when synced to Shopify (433945.myshopify.com)
  - Updated response mapping to correctly convert Shopify's consent structure to boolean acceptsMarketing field
  - Maintained backward compatibility while adopting Shopify API version 2024-01+ requirements
  - Verified functionality with successful test customer creation showing acceptsMarketing: true
- July 4, 2025: Successfully completed and tested comprehensive Shopify integration for user sync and product display
  - Built complete Shopify service layer with customer creation, collection fetching, and bulk user sync capabilities
  - Added Shopify schema definitions for products, collections, customers, and sync logs with proper TypeScript types
  - Created admin Shopify sync page with real-time progress tracking and detailed sync results display
  - Implemented automatic user sync to Shopify on new registration to prevent manual oversight
  - Added bulk sync functionality for existing users with duplicate prevention and error handling
  - Enhanced with single user sync dropdown for testing purposes alongside bulk sync option
  - Created admin navigation card for Shopify integration accessible at /admin/shopify
  - **TESTED AND WORKING**: Shopify API connection verified with shop name 433945.myshopify.com
  - Successfully created test customer in Shopify store with proper tagging and metadata
  - System syncs BumpaGo users as Shopify customers and displays selected product collections
  - Provides foundation for e-commerce integration between BumpaGo app and bumpabuilt.com store
- July 4, 2025: Fixed QR scanner mobile compatibility by implementing square aspect ratio container
  - Changed scanner container from fixed height (h-64) to aspect-square class for consistent square field of view across all devices
  - Added minHeight (300px) and maxHeight (400px) constraints for optimal visibility on mobile and desktop
  - Updated qrbox function to use 85% of container size for better scanning area calculation
  - Resolves wide/short field of view issues on mobile devices that made QR code scanning difficult
  - QR scanner now provides consistent square scanning experience on iPhones, Android phones, and desktop webcams
- July 4, 2025: Converted refer friends section to floating corner tab modal with book corner design
  - Created ReferralCornerTab component with triangular book corner fold effect using CSS borders
  - Added "TELL FRIENDS WIN MORE" text along diagonal fold matching reference design
  - Converted referral functionality to modal format with ReferralShareContent component
  - Removed old referral section from dashboard for cleaner layout
  - Fixed accessibility warning by adding DialogDescription to modal
  - Corner tab positioned at bottom-left with hover effects and opens full referral modal on click
- July 4, 2025: Enhanced blog post card UI design for cleaner, more focused presentation
  - Removed date and author metadata from individual blog post cards for streamlined design
  - Changed button text from "View All Posts" to "What Else is Happening?" for more engaging call-to-action
  - Cleaned up unused Calendar and User icon imports from BlogPosts component
  - Maintained professional styling with focus on titles, excerpts, and banner images
  - Blog posts section now provides cleaner visual hierarchy prioritizing content over metadata
- July 4, 2025: Completed automated blog post integration with RSS feed parsing from main business website
  - Added BlogPost schema with RSS feed parsing structure for bumpabuilt.com/blogs/news.atom
  - Created /api/blog-posts endpoint using xml2js to parse Atom feeds returning structured blog data
  - Built responsive BlogPosts component displaying 3 most recent posts as side-by-side tiles on desktop, vertical on mobile
  - Integrated banner/featured image extraction prioritizing summary images over content images for proper banner display
  - Added blog posts section at bottom of dashboard after SEO content with professional styling and hover effects
  - Posts open in new browser windows when clicked, maintaining seamless user experience
  - Graceful handling of posts without images through conditional rendering
  - Complete integration ties BumpaGo app into main Bumpa Built business presence and marketing
- July 4, 2025: Completed dynamic menu links system for hamburger menu with admin control
  - Removed hardcoded "Visit the Store" menu option from hamburger menu
  - Added public API endpoint `/api/menu-links` for all logged-in users to access active menu links
  - Menu links now appear dynamically in hamburger menu based on admin configuration
  - Only active menu links display to users, opening in new browser windows when clicked
  - Complete admin control over all external menu links through manage menu links interface
- July 2, 2025: Successfully implemented streamlined two-dropdown collection moderation system with searchable interface
  - Fixed critical dropdown interaction bug by replacing non-functional Radix UI Select components with working HTML select elements
  - Implemented real-time searchable dropdown that shows filtered user-profile combinations as users type
  - Created new `/api/admin/user-profiles` endpoint that returns combined user email and profile name data for enhanced search
  - Streamlined workflow from three dropdowns to two dropdowns: "User & Collector" (combined) and "Collection"
  - Added click-outside functionality and proper state management for dropdown visibility
  - Enhanced user experience with instant filtering and selection feedback
  - Maintained all existing item add/remove functionality with proper cache invalidation and immediate UI updates
  - System now provides efficient admin workflow for managing user collections across all hunts
- July 1, 2025: Implemented comprehensive collection moderation system with enhanced item management functionality
  - Moved collection management features from RaffleEntryModeration to proper CollectionModeration page
  - Cleaned up RaffleEntryModeration to contain only raffle entry management functionality 
  - Added three-dropdown workflow: user email search → collector selection → collection selection
  - Implemented add/remove item functionality with datetime picker for retroactive collections
  - Added confirmation modals for all collection modifications with proper date tracking
  - Enhanced user search functionality with email and name filtering
  - Created dedicated backend API endpoints for user management and collection operations
  - Properly separated raffle entry moderation from collection item management for better admin workflow
- June 30, 2025: Removed deduplication logic from Collection Validation page to show all raffle entries
  - Collection Validation page now displays ALL collection_complete raffle entries without filtering duplicates
  - Previously used deduplication logic that prioritized unvalidated entries and hid validated duplicates
  - Admin can now see complete history of all collection completion entries for comprehensive tracking
  - For users like dthomacos928@gmail.com with multiple entries, both validated and unvalidated entries are visible
  - Change ensures transparent view of all raffle entry data for proper validation workflow
- June 30, 2025: Fixed critical duplicate raffle entry creation bug across entire system
  - Identified root cause: Collection Validation page and CompletionModal both calling /api/hunt/complete endpoint which creates new entries instead of updating existing ones
  - Removed problematic addRaffleEntryMutation from CollectionValidation.tsx that was calling hunt completion endpoint inappropriately
  - Modified CompletionModal.tsx to check for existing raffle entries before creating new ones using hasExistingEntry validation
  - Fixed Collection Validation mutation to use proper /api/admin/raffle-entries/:id/validate endpoint instead of /hunt/complete
  - Cleaned up multiple duplicate raffle entries for Test 3 profile that were created by the bug
  - Implemented comprehensive duplicate prevention across all raffle entry creation paths
  - System now properly validates existing entries instead of creating duplicates for profiles that already have completion entries
- June 30, 2025: Completed comprehensive raffle entry deletion system with cache optimization
  - Fixed critical Express.js route ordering issue where DELETE endpoint was being intercepted by GET endpoint
  - Moved DELETE /api/admin/raffle-entries/:entryId before GET /api/admin/raffle-entries/:huntId to resolve route matching conflicts
  - Resolved React Query cache invalidation issues by implementing query-specific cache settings (staleTime: 0, gcTime: 0)
  - Enhanced deletion mutation with aggressive cache invalidation and forced refetch for immediate UI updates
  - Verified complete functionality - entry count decreased from 46 to 45 with real-time UI reflection
  - Enhanced error handling to return 404 for "not found" errors instead of 500 for better user experience
  - Complete raffle entry deletion system now fully operational with proper database removal, cache management, and instant UI updates
- June 30, 2025: Completed comprehensive raffle entry moderation system with deletion functionality
  - Fixed critical API endpoint errors preventing raffle entry data retrieval from Firebase Firestore
  - Resolved user lookup issues by utilizing pre-computed user and profile data from getRaffleEntriesByHunt method
  - Enhanced deleteRaffleEntry method to handle both string and numeric IDs with fallback document search
  - Implemented proper DELETE endpoint for raffle entries with string ID support for Firestore document deletion
  - Fixed frontend API request format to use correct HTTP method parameter structure
  - Added comprehensive error handling and logging throughout raffle entry deletion process
  - Verified successful deletion functionality with Test Draft Collection containing 59 raffle entries
  - Raffle entry moderation page now displays real data grouped by user email with functional delete operations
- June 30, 2025: Added personalized grand prize winner banner to dashboard for winning users
  - Implemented winner banner that displays only for users whose profiles won the grand prize
  - Shows "[Collector Name] Won the Grand Prize!" message for winning collectors
  - Displays the actual grand prize description from the hunt database instead of entry count
  - Banner only appears for hunts with hasGrandPrize enabled when viewer's profile is the winner
  - Features golden trophy icons and gradient yellow/orange styling for celebration effect
  - Automatically queries grand prize winners for current hunt and checks against user's profiles
- June 30, 2025: Fixed critical "response.json is not a function" error in collection mutations
  - Added comprehensive error handling around all fetch operations and JSON parsing
  - Enhanced error messages to provide meaningful feedback instead of empty error objects
  - Protected against invalid response objects in both success and error scenarios
  - Collection system now works smoothly without JSON parsing errors or repeated toast notifications
- June 30, 2025: Implemented complete grand prize winner selection system with animated admin interface
  - Added grand prize winner schema to shared database types with Firebase collection tracking
  - Created backend API endpoints for grand prize selection, eligibility checking, and winner management
  - Implemented animated admin interface with 10-second scrolling winner selection animation
  - Added eligibility validation requiring profiles to have validated collection_complete raffle entries
  - Multiple raffle entries per profile increase winning chances while maintaining fair selection
  - Admin can view eligible profiles, total entries, and individual entry counts before selection
  - System prevents duplicate winner selection for same hunt and tracks selection timestamp and admin
  - Integrated grand prize selection navigation into admin dashboard with trophy icon
  - Added comprehensive error handling and validation throughout selection process
- June 30, 2025: Fixed collection completion logic incorrectly triggered by exclusive items
  - Collection completion now only evaluates regular (non-exclusive) items as intended
  - Fixed bug where profiles collecting exclusive items could trigger completion modal without collecting all regular items
  - Updated checkCollectionCompletion function to filter collections to exclude exclusive items before completion evaluation
  - Modified collection mutation to skip completion checks entirely when exclusive items are collected
  - Ensures completion modal only appears when profile has collected all required regular items regardless of exclusive item collections
- June 30, 2025: Fixed critical timezone handling bug causing hunt end dates to display incorrectly
  - Collections now properly end at 11:59 PM Eastern Time as intended throughout the entire application
  - Fixed "Invalid Date" error in countdown banner by improving date string parsing
  - Added proper EDT/EST detection for accurate seasonal timezone calculations
  - Applied consistent 11:59 PM ET logic to "Other Active Collections" and "Past Collections" sections
  - Fixed collection card text at bottom showing "Ends in X days" and "Ended on" dates to use Eastern Time logic
  - Scoop & Seek collection now correctly shows as active in all sections until end of June 29, 2025
  - Updated getEndOfDayET function to handle both simple dates ("2025-06-29") and ISO strings ("2025-06-29T00:00:00.000Z")
  - Added comprehensive error handling and validation for date processing
- June 30, 2025: Removed automatic timezone conversion logic from hunt end dates at user request
  - Hunt end dates now save exactly as entered in admin form without timezone modifications
  - When admin selects "6/30/2025" it saves as "6/30/2025" instead of being converted to "7/1/2025"
  - Edit collection form now displays the originally selected end date
  - Simplified hunt creation and update endpoints to preserve user-entered dates
  - Fixed Scoop & Seek "Ongoing Collection" display issue through improved frontend logic
- June 30, 2025: Fixed collection validation admin screen duplicate profile display issue
  - Updated filtering logic to check only collection completion raffle entries instead of all raffle entry types
  - Added deduplication logic to ensure each profile appears only once even with multiple completion entries
  - Profiles with referral bonus entries no longer incorrectly appear as duplicates
  - Each profile now displays only once in validation screen regardless of other raffle entry types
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