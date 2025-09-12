import { pgTable, text, serial, integer, boolean, timestamp, jsonb, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table for authentication and personal info
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  firebaseUid: text("firebase_uid").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  dateOfBirth: text("date_of_birth").notNull(),
  zipcode: text("zipcode").notNull(),
  roles: text("roles").array().notNull().default(['participant']),
  status: text("status").notNull().default("active"),
  requiresPasswordReset: boolean("requires_password_reset").notNull().default(false),
  emailValidated: boolean("email_validated").notNull().default(false),
  emailValidationCode: text("email_validation_code"),
  emailValidationExpiry: timestamp("email_validation_expiry"),
  currentHunt: integer("current_hunt"),
  emailPreferences: jsonb("email_preferences").default({
    itemCollectionConfirmation: true,
    collectionCompletion: true,
    exclusiveItemReleases: true,
    newCollectionReleased: true,
    leaderboardUpdates: true
  }),
  referralCode: text("referral_code").unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Profiles table for game personas (hunting profiles)
export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  birthMonth: integer("birth_month"), // 1-12, optional
  birthDay: integer("birth_day"), // 1-31, optional
  isSelf: boolean("is_self").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  locationId: text("location_id").notNull().unique(),
  name: text("name").notNull(),
  street: text("street").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  zip: text("zip").notNull(),

  owners: integer("owners").array(),
  locationImageUrl: text("location_image_url"),
  locationImagePath: text("location_image_path"),
  logoUrl: text("logo_url"),
  logoPath: text("logo_path"),
  website: text("website"),
  phoneNumber: text("phone_number"),
  facebookHandle: text("facebook_handle"),
  instagramHandle: text("instagram_handle"),
  lastUpdated: timestamp("last_updated").defaultNow().notNull(),
});

export const hunts = pgTable("hunts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  bannerImageUrl: text("banner_image_url"),
  bannerImagePath: text("banner_image_path"),
  showNameOnBanner: boolean("show_name_on_banner").notNull().default(true),
  hasGrandPrize: boolean("has_grand_prize").notNull().default(true),
  grandPrizeDescription: text("grand_prize_description"),
  isDefault: boolean("is_default").notNull().default(false),
  isSecret: boolean("is_secret").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  huntId: integer("hunt_id").notNull().references(() => hunts.id),
  locationId: text("location_id").notNull().references(() => locations.locationId),
  name: text("name").notNull(),
  description: text("description"),
  qrCode: text("qr_code").notNull().unique(),
  imageUrl: text("image_url"), // Firebase Storage download URL
  imagePath: text("image_path"), // Firebase Storage path for deletion
  status: text("status").notNull().default("active"), // active, inactive, scheduled
  isExclusive: boolean("is_exclusive").notNull().default(false),
  quantityAvailable: integer("quantity_available"),
  scheduledReleaseDate: timestamp("scheduled_release_date"), // When to activate scheduled items
  mysteryMode: boolean("mystery_mode").notNull().default(false), // Hide details until collected
  hasReward: boolean("has_reward").notNull().default(false), // Whether collecting this item triggers a reward
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const rewardTypes = pgTable("reward_types", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => items.id),
  name: text("name").notNull(),
  description: text("description").notNull(),
  quantityAvailable: integer("quantity_available").notNull(),
  expirationDate: timestamp("expiration_date"), // Optional expiration date
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const rewardInstances = pgTable("reward_instances", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => items.id),
  rewardTypeId: integer("reward_type_id").notNull().references(() => rewardTypes.id),
  codeSuffix: text("code_suffix").notNull(), // Random suffix for QR code
  qrCodeFull: text("qr_code_full").notNull().unique(), // Full QR code: itemQR-R-suffix
  status: text("status").notNull().default("unclaimed"), // unclaimed, claimed, redeemed, void
  userId: integer("user_id").references(() => users.id), // User who claimed it
  profileId: integer("profile_id").references(() => profiles.id), // Profile that claimed it
  batchId: text("batch_id"), // Track printing batches for CSV exports
  expirationDate: timestamp("expiration_date"), // Inherited from reward type
  createdAt: timestamp("created_at").defaultNow().notNull(),
  claimedAt: timestamp("claimed_at"), // When it was claimed
  firstScannedAt: timestamp("first_scanned_at"), // When it was first scanned
  redeemedAt: timestamp("redeemed_at"), // When it was redeemed by admin
  redeemedBy: integer("redeemed_by").references(() => users.id), // Admin who redeemed it
});

export const collections = pgTable("collections", {
  id: serial("id").primaryKey(),
  profileId: integer("profile_id").notNull(),
  itemId: integer("item_id").notNull().references(() => items.id),
  photoUrl: text("photo_url"),
  photoStatus: text("photo_status").notNull().default("pending"), // pending, approved, rejected
  sharedToSocial: boolean("shared_to_social").notNull().default(false),
  socialPlatforms: jsonb("social_platforms").$type<string[]>().default([]),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: text("reviewed_by"),
});

export const huntCompletions = pgTable("hunt_completions", {
  id: serial("id").primaryKey(),
  profileId: integer("profile_id").notNull(),
  completedAt: timestamp("completed_at").defaultNow().notNull(),
  rewardCode: text("reward_code").notNull(),
  emailSent: boolean("email_sent").notNull().default(false),
});

export const raffleEntries = pgTable("raffle_entries", {
  id: serial("id").primaryKey(),
  huntId: integer("hunt_id").notNull(),
  profileId: integer("profile_id").notNull(),
  userId: integer("user_id").notNull(),
  entryType: text("entry_type").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  validated: boolean("validated").notNull().default(false),
});

export const raffleResults = pgTable("raffle_results", {
  id: serial("id").primaryKey(),
  winnerProfileId: integer("winner_profile_id").notNull(),
  totalEntries: integer("total_entries").notNull(),
  bonusEntries: integer("bonus_entries").notNull(),
  prize: text("prize").notNull(),
  drawnAt: timestamp("drawn_at").defaultNow().notNull(),
  drawnBy: text("drawn_by").notNull(),
});

export const referrals = pgTable("referrals", {
  id: serial("id").primaryKey(),
  referrerUserId: integer("referrer_user_id").references(() => users.id).notNull(),
  referredUserId: integer("referred_user_id").references(() => users.id).notNull(),
  status: text("status").notNull().default("pending"), // pending, completed, expired
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  expiresAt: timestamp("expires_at").notNull(),
});

// Grand Prize Winners table to track winners for each hunt 
export const grandPrizeWinners = pgTable("grand_prize_winners", {
  id: serial("id").primaryKey(),
  huntId: integer("hunt_id").notNull().references(() => hunts.id),
  userId: integer("user_id").notNull().references(() => users.id),
  profileId: integer("profile_id").notNull().references(() => profiles.id),
  winningRaffleEntryId: text("winning_raffle_entry_id").notNull(),
  totalEligibleEntries: integer("total_eligible_entries").notNull(),
  selectionTimestamp: timestamp("selection_timestamp").defaultNow().notNull(),
  selectedBy: integer("selected_by").notNull().references(() => users.id), // Admin who selected
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const menuLinks = pgTable("menu_links", {
  id: serial("id").primaryKey(),
  text: text("text").notNull(),
  url: text("url").notNull(),
  order: integer("order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertProfileSchema = createInsertSchema(profiles).omit({
  id: true,
  createdAt: true,
});

export const insertLocationSchema = createInsertSchema(locations).omit({
  id: true,
  lastUpdated: true,
});

export const insertHuntSchema = createInsertSchema(hunts).omit({
  id: true,
  createdAt: true,
});

export const insertItemSchema = createInsertSchema(items).omit({
  id: true,
  createdAt: true,
});

export const insertRewardInstanceSchema = createInsertSchema(rewardInstances).omit({
  id: true,
  createdAt: true,
  claimedAt: true,
  firstScannedAt: true,
  redeemedAt: true,
});

export const insertCollectionSchema = createInsertSchema(collections).omit({
  id: true,
  submittedAt: true,
  reviewedAt: true,
});

export const insertHuntCompletionSchema = createInsertSchema(huntCompletions).omit({
  id: true,
  completedAt: true,
});

export const insertRaffleEntrySchema = createInsertSchema(raffleEntries).omit({
  id: true,
  timestamp: true,
});

export const insertRaffleResultSchema = createInsertSchema(raffleResults).omit({
  id: true,
  drawnAt: true,
});

export const insertReferralSchema = createInsertSchema(referrals).omit({
  id: true,
  createdAt: true,
});

export const insertGrandPrizeWinnerSchema = createInsertSchema(grandPrizeWinners).omit({
  id: true,
  selectionTimestamp: true,
  createdAt: true,
});

export const insertMenuLinkSchema = createInsertSchema(menuLinks).omit({
  id: true,
}).extend({
  url: z.string().url("Please enter a valid URL"),
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Profile = typeof profiles.$inferSelect;
export type InsertProfile = z.infer<typeof insertProfileSchema>;

export type Location = typeof locations.$inferSelect;
export type InsertLocation = z.infer<typeof insertLocationSchema>;

export type Hunt = typeof hunts.$inferSelect;
export type InsertHunt = z.infer<typeof insertHuntSchema>;

export type Item = typeof items.$inferSelect;
export type InsertItem = z.infer<typeof insertItemSchema>;

export type Collection = typeof collections.$inferSelect;
export type InsertCollection = z.infer<typeof insertCollectionSchema>;

export type HuntCompletion = typeof huntCompletions.$inferSelect;
export type InsertHuntCompletion = z.infer<typeof insertHuntCompletionSchema>;

export type RaffleEntry = typeof raffleEntries.$inferSelect;
export type InsertRaffleEntry = z.infer<typeof insertRaffleEntrySchema>;

export type RaffleResult = typeof raffleResults.$inferSelect;
export type InsertRaffleResult = z.infer<typeof insertRaffleResultSchema>;

export type Referral = typeof referrals.$inferSelect;
export type InsertReferral = z.infer<typeof insertReferralSchema>;

export type GrandPrizeWinner = typeof grandPrizeWinners.$inferSelect;
export type InsertGrandPrizeWinner = z.infer<typeof insertGrandPrizeWinnerSchema>;

export type MenuLink = typeof menuLinks.$inferSelect;
export type InsertMenuLink = z.infer<typeof insertMenuLinkSchema>;

// Blog Post Schema (for RSS feed integration)
export const blogPostSchema = z.object({
  id: z.string(),
  title: z.string(),
  link: z.string(),
  summary: z.string(),
  content: z.string().optional(),
  author: z.string().optional(),
  publishedDate: z.date(),
  imageUrl: z.string().optional(),
});

export type BlogPost = z.infer<typeof blogPostSchema>;

// Shopify Integration Schema
export const shopifyProductSchema = z.object({
  id: z.string(),
  title: z.string(),
  handle: z.string(),
  description: z.string().optional(),
  vendor: z.string().optional(),
  productType: z.string().optional(),
  tags: z.array(z.string()),
  images: z.array(z.object({
    id: z.string(),
    src: z.string(),
    alt: z.string().optional(),
  })),
  variants: z.array(z.object({
    id: z.string(),
    title: z.string(),
    price: z.string(),
    availableForSale: z.boolean(),
    inventoryQuantity: z.number().optional(),
    sku: z.string().optional(),
  })),
  status: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const shopifyCollectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  handle: z.string(),
  description: z.string().optional(),
  productsCount: z.number(),
  products: z.array(shopifyProductSchema),
  image: z.object({
    src: z.string(),
    alt: z.string().optional(),
  }).optional(),
});

export const shopifyCustomerSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
  acceptsMarketing: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  tags: z.string(),
});

export const shopifySyncLogSchema = z.object({
  id: z.string(),
  action: z.enum(['user_sync', 'collection_fetch']),
  status: z.enum(['success', 'failed', 'pending']),
  details: z.string().optional(),
  errorMessage: z.string().optional(),
  createdAt: z.date(),
});

export type ShopifyProduct = z.infer<typeof shopifyProductSchema>;
export type ShopifyCollection = z.infer<typeof shopifyCollectionSchema>;
export type ShopifyCustomer = z.infer<typeof shopifyCustomerSchema>;
export type ShopifySyncLog = z.infer<typeof shopifySyncLogSchema>;

// Partnership Inquiry Schema (for business partnership requests)
export const partnershipInquiryNoteSchema = z.object({
  id: z.string(),
  content: z.string(),
  createdAt: z.date(),
  createdBy: z.string(), // Admin user ID who created the note
});

export const partnershipInquirySchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Name is required"),
  phone: z.string().min(1, "Phone number is required"),
  email: z.string().email("Please enter a valid email address"),
  businessName: z.string().min(1, "Business name is required"),
  street: z.string().min(1, "Street address is required"),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  zip: z.string().min(1, "ZIP code is required"),
  website: z.string().optional(),
  facebookHandle: z.string().optional(),
  instagramHandle: z.string().optional(),
  partnershipReason: z.string().min(1, "Please tell us why you want to partner with us"),
  promotionStrategy: z.string().min(1, "Please describe your promotion strategy"),
  status: z.enum(['new', 'pending', 'contacted', 'confirmed', 'rejected']).default('new'),
  notes: z.array(partnershipInquiryNoteSchema).default([]),
  createdAt: z.date(),
  updatedAt: z.date().optional(),
});

export type PartnershipInquiryNote = z.infer<typeof partnershipInquiryNoteSchema>;
export type PartnershipInquiry = z.infer<typeof partnershipInquirySchema>;

export const insertPartnershipInquirySchema = partnershipInquirySchema.omit({
  id: true,
  status: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPartnershipInquiry = z.infer<typeof insertPartnershipInquirySchema>;

// Schema for adding notes to partnership inquiries
export const addPartnershipNoteSchema = z.object({
  content: z.string().min(1, "Note content is required"),
});

export type AddPartnershipNote = z.infer<typeof addPartnershipNoteSchema>;

// Schema for updating partnership inquiry status
export const updatePartnershipStatusSchema = z.object({
  status: z.enum(['new', 'pending', 'contacted', 'confirmed', 'rejected']),
});

export type UpdatePartnershipStatus = z.infer<typeof updatePartnershipStatusSchema>;

// Leaderboard entries for pre-computed rankings
export const leaderboards = pgTable("leaderboards", {
  id: serial("id").primaryKey(),
  huntId: integer("hunt_id").notNull(),
  profileId: integer("profile_id").notNull(),
  rank: integer("rank").notNull(),
  totalCollections: integer("total_collections").notNull().default(0),
  nonExclusiveCollections: integer("non_exclusive_collections").notNull().default(0),
  exclusiveCollections: integer("exclusive_collections").notNull().default(0),
  isComplete: boolean("is_complete").notNull().default(false),
  completedAt: timestamp("completed_at"),
  lastCollection: timestamp("last_collection"),
  calculatedAt: timestamp("calculated_at").defaultNow().notNull(),
});

export type Leaderboard = typeof leaderboards.$inferSelect;

export const insertLeaderboardSchema = createInsertSchema(leaderboards);
export type InsertLeaderboard = z.infer<typeof insertLeaderboardSchema>;

// Leaderboard entry with profile information for display
export const leaderboardEntrySchema = z.object({
  id: z.number(),
  huntId: z.number(),
  profileId: z.number(),
  rank: z.number(),
  totalCollections: z.number(),
  nonExclusiveCollections: z.number(),
  exclusiveCollections: z.number(),
  isComplete: z.boolean(),
  completedAt: z.date().nullable(),
  lastCollection: z.date().nullable(),
  calculatedAt: z.date(),
  profile: z.object({
    id: z.number(),
    firstName: z.string(),
    lastName: z.string(),
    userId: z.number(),
  }),
});

export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>;

// Reward Types
export type RewardType = typeof rewardTypes.$inferSelect;

export const insertRewardTypeSchema = createInsertSchema(rewardTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertRewardType = z.infer<typeof insertRewardTypeSchema>;

export const rewardTypeFormSchema = z.object({
  itemId: z.number().min(1, "Item is required"),
  name: z.string().min(1, "Reward name is required"),
  description: z.string().min(1, "Description is required"),
  quantityAvailable: z.number().min(1, "Quantity must be at least 1"),
  expirationDate: z.string().optional(),
  isActive: z.boolean().default(true),
});

export type RewardTypeFormData = z.infer<typeof rewardTypeFormSchema>;

// Reward Instances
export type RewardInstance = typeof rewardInstances.$inferSelect;
export type InsertRewardInstance = z.infer<typeof insertRewardInstanceSchema>;
