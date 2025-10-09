import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertUserSchema, insertProfileSchema, insertCollectionSchema, insertHuntCompletionSchema, insertPartnershipInquirySchema, addPartnershipNoteSchema, updatePartnershipStatusSchema, insertRewardTypeSchema, rewardTypeFormSchema, type BlogPost, type RewardType, type Item } from "@shared/schema";
import xml2js from 'xml2js';
import { 
  sendRewardEmail, 
  sendWelcomeEmail, 
  sendEmailValidationLink, 
  sendCollectionCompletionEmailWithUserEmail 
} from "./lib/emailService";
import { KlaviyoService } from "./lib/klaviyoService";
import * as emailService from "./lib/emailService";
import { getShopifyService } from "./lib/shopifyService";
import { generateRewardCode } from "../client/src/lib/utils";
import { collections, adminDb } from "./lib/firestore";
import * as admin from "firebase-admin";
import { requireAdmin, requireAdminOrModerator } from "./adminAuth";

// Rate limiting for user creation (in-memory cache)
const userCreationAttempts = new Map<string, number>();

// WebSocket connections for real-time email job updates
const emailJobClients = new Set<WebSocket>();

// Email job scheduler - runs every minute
let emailJobScheduler: NodeJS.Timeout | null = null;

// Scheduled item release scheduler - runs every minute during testing
let itemReleaseScheduler: NodeJS.Timeout | null = null;

// Utility function for Eastern Time hunt date validation
function getEndOfDayET(date: string | Date): Date | null {
  if (!date) return null;
  
  try {
    let targetDate: Date;
    
    // Handle different date formats
    if (typeof date === 'string') {
      if (date.includes('T')) {
        // ISO string format
        targetDate = new Date(date);
      } else {
        // Simple date format like "2025-06-30"
        const [year, month, day] = date.split('-');
        targetDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
    } else {
      targetDate = new Date(date);
    }
    
    if (isNaN(targetDate.getTime())) {
      return null;
    }
    
    // Set to end of day (11:59:59 PM) in Eastern Time
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth();
    const day = targetDate.getDate();
    
    // Create end of day in local time, then convert to UTC for comparison
    const endOfDay = new Date(year, month, day, 23, 59, 59, 999);
    
    // Get the timezone offset for Eastern Time on this date
    const easternDate = new Date(endOfDay.toLocaleString("en-US", {timeZone: "America/New_York"}));
    const utcDate = new Date(endOfDay.toLocaleString("en-US", {timeZone: "UTC"}));
    const offset = utcDate.getTime() - easternDate.getTime();
    
    // Apply the offset to get the correct UTC time for 11:59 PM ET
    return new Date(endOfDay.getTime() + offset);
  } catch (error) {
    console.error("Error calculating end of day ET:", error);
    return null;
  }
}

// RSS Feed parsing function
async function fetchBlogPosts(limit: number = 3): Promise<BlogPost[]> {
  try {
    // Try to fetch from Shopify first (better quality featured images)
    try {
      const { getShopifyService } = await import('./lib/shopifyService');
      const shopifyService = getShopifyService();
      const shopifyPosts = await shopifyService.getBlogPosts(limit);
      
      console.log(`Successfully fetched ${shopifyPosts.length} blog posts from Shopify`);
      
      return shopifyPosts.map(post => ({
        id: post.id,
        title: post.title,
        link: post.url,
        summary: post.summary || post.content.replace(/<[^>]*>/g, '').substring(0, 200).trim(),
        content: post.content,
        author: undefined, // Shopify doesn't provide author in article API
        publishedDate: new Date(post.publishedAt),
        imageUrl: post.featuredImage
      }));
    } catch (shopifyError: any) {
      console.log('Shopify blog fetch failed, falling back to RSS:', shopifyError.message);
      
      // Fallback to RSS feed if Shopify fails
      const response = await fetch('https://bumpabuilt.com/blogs/news.atom');
      if (!response.ok) {
        throw new Error(`Failed to fetch RSS feed: ${response.status}`);
      }
      
      const xmlData = await response.text();
      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(xmlData);
      
      const entries = result.feed?.entry || [];
      const blogPosts: BlogPost[] = [];
      
      for (let i = 0; i < Math.min(entries.length, limit); i++) {
        const entry = entries[i];
        
        // Extract featured/banner image from content HTML
        let imageUrl: string | undefined;
        const content = entry.content?.[0]?._ || entry.content?.[0] || '';
        const rawSummary = entry.summary?.[0]?._ || entry.summary?.[0] || '';
        
        // First try to find image in summary (often contains featured images)
        const summaryImgMatch = rawSummary.match(/<img[^>]+src="([^"]+)"/i);
        if (summaryImgMatch) {
          imageUrl = summaryImgMatch[1];
        } else {
          // If no image in summary, get the first image from content
          const contentImgMatch = content.match(/<img[^>]+src="([^"]+)"/i);
          if (contentImgMatch) {
            imageUrl = contentImgMatch[1];
          }
        }
        
        // Clean up summary text (remove HTML and CDATA)
        let summary = rawSummary;
        summary = summary.replace(/<[^>]*>/g, ''); // Remove HTML tags
        summary = summary.replace(/\[CDATA\[|\]\]/g, ''); // Remove CDATA markers
        summary = summary.trim();
        
        blogPosts.push({
          id: entry.id?.[0] || '',
          title: entry.title?.[0] || '',
          link: entry.link?.[0]?.$.href || '',
          summary: summary,
          content: content,
          author: entry.author?.[0]?.name?.[0] || '',
          publishedDate: new Date(entry.published?.[0] || entry.updated?.[0]),
          imageUrl: imageUrl
        });
      }
      
      console.log(`Fetched ${blogPosts.length} blog posts from RSS fallback`);
      return blogPosts;
    }
  } catch (error) {
    console.error('Error fetching blog posts:', error);
    throw error;
  }
}

function isHuntActive(hunt: any): boolean {
  if (!hunt) return false;
  
  const now = new Date();
  
  // Check if hunt has started
  if (hunt.startDate) {
    const startDate = new Date(hunt.startDate);
    if (now < startDate) {
      return false;
    }
  }
  
  // Check if hunt has ended using 11:59 PM ET logic
  if (hunt.endDate) {
    const endOfDayET = getEndOfDayET(hunt.endDate);
    if (endOfDayET && now > endOfDayET) {
      return false;
    }
  }
  
  return true;
}

// Cache for scheduled items (invalidate when items are updated)
let scheduledItemsCache: { items: Item[]; lastFetch: number } | null = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Scheduled item release function
async function processScheduledItemReleases() {
  try {
    const now = new Date();
    console.log(`[${now.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET] Checking for scheduled items to release...`);
    
    // Use cache if available and fresh
    let items: Item[];
    if (scheduledItemsCache && (now.getTime() - scheduledItemsCache.lastFetch < CACHE_DURATION)) {
      items = scheduledItemsCache.items;
      console.log(`Using cached scheduled items (${items.length} items)`);
    } else {
      // Only query items with status='scheduled' instead of ALL items
      items = await storage.getScheduledItems();
      scheduledItemsCache = { items, lastFetch: now.getTime() };
      console.log(`Fetched fresh scheduled items from Firestore (${items.length} items)`);
    }
    
    const tenSecondsFromNow = new Date(now.getTime() + (10 * 1000)); // 10 seconds in the future
    
    // Filter for items ready to be released
    const scheduledItems = items.filter(item => {
      if (!item.scheduledReleaseDate) {
        return false;
      }
      
      // Handle Firebase Timestamp objects
      let releaseDate;
      if (item.scheduledReleaseDate._seconds) {
        // Firebase Timestamp object
        releaseDate = new Date(item.scheduledReleaseDate._seconds * 1000);
      } else {
        // Regular Date object or ISO string
        releaseDate = new Date(item.scheduledReleaseDate);
      }
      
      // Release if the item is scheduled for now OR within the next 10 seconds
      const shouldRelease = releaseDate <= tenSecondsFromNow;
      console.log(`Item "${item.name}": Release time ${releaseDate.toISOString()} (${releaseDate.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET), Current: ${now.toISOString()}, Within 10s window: ${shouldRelease}`);
      
      return shouldRelease;
    });

    if (scheduledItems.length === 0) {
      console.log('No scheduled items ready for release');
      return;
    }

    console.log(`Found ${scheduledItems.length} scheduled items ready for release`);

    for (const item of scheduledItems) {
      try {
        // Update item status to active and clear scheduled date
        await storage.updateItem(item.id, { 
          status: 'active',
          scheduledReleaseDate: null
        });
        
        console.log(`✅ Released scheduled item: ${item.name} (ID: ${item.id})`);
      } catch (error) {
        console.error(`❌ Failed to release item ${item.name} (ID: ${item.id}):`, error);
      }
    }
    
    // Invalidate cache after releasing items
    if (scheduledItems.length > 0) {
      scheduledItemsCache = null;
      console.log('Cache invalidated after releasing scheduled items');
    }

  } catch (error) {
    console.error('Error processing scheduled item releases:', error);
  }
}

// Email job management functions
async function createEmailJob(templateKey: string, templateName: string, scheduledAt: Date) {
  const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  // Get users who have opted in to announcements (active and new status)
  const users = await storage.getAllUsers();
  const eligibleUsers = users.filter(user => 
    (user.status === 'active' || user.status === 'new') && 
    user.email && 
    user.emailPreferences?.announcements === true
  );

  const jobData = {
    id: jobId,
    templateKey,
    templateName,
    status: 'scheduled',
    totalUsers: eligibleUsers.length,
    sentCount: 0,
    failedCount: 0,
    createdAt: new Date(),
    scheduledAt,
    startedAt: null,
    completedAt: null,
    retryOfJobId: null,
    failedEmails: []
  };

  // Save to Firestore
  const emailJobsCollection = collections.emailJobs;
  await emailJobsCollection.doc(jobId).set(jobData);
  
  // Broadcast to WebSocket clients
  broadcastEmailJobUpdate(jobData);
  
  return jobData;
}

async function processEmailJob(jobId: string) {
  console.log(`Processing email job: ${jobId}`);
  
  const emailJobsCollection = collections.emailJobs;
  const jobDoc = await emailJobsCollection.doc(jobId).get();
  
  if (!jobDoc.exists) {
    console.error(`Email job ${jobId} not found`);
    return;
  }

  const jobData = jobDoc.data();
  
  // Update job status to running
  const updatedJobData = {
    ...jobData,
    status: 'running',
    startedAt: new Date()
  };
  
  await emailJobsCollection.doc(jobId).update(updatedJobData);
  broadcastEmailJobUpdate(updatedJobData);

  let userEmailData: Array<{email: string, firstName: string}> = [];

  // Check if this is a retry job - if so, only process failed emails
  if (jobData.isRetryJob && jobData.failedEmails && jobData.failedEmails.length > 0) {
    console.log(`Processing retry job for ${jobData.failedEmails.length} failed emails`);
    
    // Get user data for only the failed email addresses
    const users = await storage.getAllUsers();
    const failedUsers = users.filter(user => 
      jobData.failedEmails.includes(user.email) && 
      (user.status === 'active' || user.status === 'new') && 
      user.email && 
      user.emailPreferences?.announcements === true
    );
    
    userEmailData = failedUsers.map(user => ({
      email: user.email,
      firstName: user.firstName || 'Friend'
    }));
    
    console.log(`Found ${userEmailData.length} users to retry from ${jobData.failedEmails.length} failed emails`);
  } else {
    // Regular job - get all eligible users
    console.log(`Processing regular job for all eligible users`);
    
    const users = await storage.getAllUsers();
    const eligibleUsers = users.filter(user => 
      (user.status === 'active' || user.status === 'new') && 
      user.email && 
      user.emailPreferences?.announcements === true
    );

    userEmailData = eligibleUsers.map(user => ({
      email: user.email,
      firstName: user.firstName || 'Friend'
    }));
    
    console.log(`Found ${userEmailData.length} eligible users for regular job`);
  }

  let sentCount = 0;
  let failedCount = 0;
  const failedEmails: string[] = [];

  const result = await emailService.sendBulkAnnouncementEmails(
    userEmailData, 
    jobData.templateKey,
    (sent, failed) => {
      // Real-time progress updates
      const progressUpdate = {
        ...jobData,
        status: 'running',
        sentCount: sent,
        failedCount: failed,
        failedEmails: []
      };
      
      emailJobsCollection.doc(jobId).update(progressUpdate).catch(console.error);
      broadcastEmailJobUpdate(progressUpdate);
    }
  );

  sentCount = result.sent;
  failedCount = result.failed;
  failedEmails.push(...result.failedEmails);

  // Complete the job
  const finalJobData = {
    ...jobData,
    status: 'completed',
    sentCount,
    failedCount,
    failedEmails: failedEmails.slice(0, 100),
    completedAt: new Date()
  };

  await emailJobsCollection.doc(jobId).update(finalJobData);
  broadcastEmailJobUpdate(finalJobData);

  console.log(`Email job ${jobId} completed: ${sentCount} sent, ${failedCount} failed`);

  // If there were failures and this isn't already a retry, schedule a retry job
  if (failedCount > 0 && !jobData.retryOfJobId) {
    await scheduleRetryJob(jobId, failedEmails, jobData.templateKey, jobData.templateName);
  }
}

async function scheduleRetryJob(originalJobId: string, failedEmails: string[], templateKey: string, templateName: string) {
  const retryJobId = `retry_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const retryAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now

  const retryJobData = {
    id: retryJobId,
    templateKey,
    templateName: `${templateName} (Retry)`,
    status: 'scheduled',
    totalUsers: failedEmails.length,
    sentCount: 0,
    failedCount: 0,
    createdAt: new Date(),
    scheduledAt: retryAt,
    startedAt: null,
    completedAt: null,
    retryOfJobId: originalJobId,
    failedEmails: failedEmails, // Store the actual failed emails for retry
    isRetryJob: true // Flag to identify this as a retry job
  };

  const emailJobsCollection = collections.emailJobs;
  await emailJobsCollection.doc(retryJobId).set(retryJobData);
  broadcastEmailJobUpdate(retryJobData);

  console.log(`Scheduled retry job ${retryJobId} for ${failedEmails.length} failed emails`);
}

async function processScheduledJobs() {
  try {
    const now = new Date();
    const emailJobsCollection = collections.emailJobs;
    
    // Query for scheduled jobs that are due
    const scheduledJobsQuery = await emailJobsCollection
      .where('status', '==', 'scheduled')
      .where('scheduledAt', '<=', now)
      .get();

    for (const doc of scheduledJobsQuery.docs) {
      const jobData = doc.data();
      // Process job asynchronously to avoid blocking the scheduler
      processEmailJob(jobData.id).catch(error => {
        console.error(`Error processing job ${jobData.id}:`, error);
      });
    }
  } catch (error) {
    console.error('Error in email job scheduler:', error);
  }
}

function broadcastEmailJobUpdate(jobData: any) {
  const message = JSON.stringify({
    type: 'emailJobUpdate',
    data: jobData
  });
  
  emailJobClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

async function getAllEmailJobs() {
  const emailJobsCollection = collections.emailJobs;
  const snapshot = await emailJobsCollection.orderBy('createdAt', 'desc').get();
  
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}

// Helper function to check and prevent duplicate user creation
function checkRateLimit(email: string): boolean {
  const now = Date.now();
  const lastAttempt = userCreationAttempts.get(email);
  
  // If last attempt was within 1 minute (60000ms), reject
  if (lastAttempt && (now - lastAttempt) < 60000) {
    return false;
  }
  
  // Update the last attempt time
  userCreationAttempts.set(email, now);
  
  // Clean up old entries (older than 2 minutes)
  for (const [key, timestamp] of userCreationAttempts.entries()) {
    if (now - timestamp > 120000) {
      userCreationAttempts.delete(key);
    }
  }
  
  return true;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Simple test route to verify API routing works
  app.get("/api/test", (req, res) => {
    console.log("=== TEST ROUTE HIT ===");
    res.json({ message: "API routing works!", timestamp: new Date().toISOString() });
  });
  

  
  // ALL ADMIN ENDPOINTS - MUST BE FIRST FOR ROUTING PRIORITY
  // Hunt management endpoints
  // Public hunts endpoint (for frontend components)
  app.get("/api/hunts", async (req, res) => {
    try {
      const hunts = await storage.getAllHunts();
      res.json(hunts);
    } catch (error) {
      console.error("Get hunts error:", error);
      res.status(500).json({ message: "Failed to fetch hunts" });
    }
  });

  app.get("/api/admin/hunts", requireAdmin, async (req, res) => {
    try {
      console.log("Hunt API called - fetching hunts...");
      const hunts = await storage.getAllHunts();
      console.log("Hunts retrieved:", hunts.length, "hunts");
      res.json(hunts);
    } catch (error) {
      console.error("Get hunts error:", error);
      res.status(500).json({ message: "Failed to fetch hunts" });
    }
  });

  app.post("/api/admin/hunts", requireAdmin, async (req, res) => {
    try {
      console.log("Hunt creation request:", req.body);
      const huntData = { ...req.body };
      
      const hunt = await storage.createHunt(huntData);
      console.log("Hunt created:", hunt);
      res.json(hunt);
    } catch (error) {
      console.error("Create hunt error:", error);
      res.status(500).json({ message: "Failed to create hunt" });
    }
  });

  app.patch("/api/admin/hunts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = { ...req.body };
      
      const hunt = await storage.updateHunt(id, updates);
      res.json(hunt);
    } catch (error) {
      console.error("Update hunt error:", error);
      res.status(500).json({ message: "Failed to update hunt" });
    }
  });

  // Helper function to calculate unique items and last collection date for a user
  async function calculateUserCollectionStats(userId: number): Promise<{uniqueItems: number, lastCollected: string | null}> {
    try {
      // Get all profiles for this user
      const allUserProfiles = await storage.getProfilesByUser(userId);
      const allProfileIds = allUserProfiles.map((p: any) => p.id);
      
      // Get all collections across all user's profiles
      const allUserCollections = [];
      for (const pid of allProfileIds) {
        const collections = await storage.getCollectionsByProfile(pid);
        allUserCollections.push(...collections);
      }
      
      // Calculate unique items collected (not total collections)
      const uniqueItemIds = new Set();
      let mostRecentCollectionDate: Date | null = null;
      
      for (const collection of allUserCollections) {
        if (collection.itemId) {
          const item = await storage.getItem(collection.itemId);
          if (item) {
            // Add to total unique items
            uniqueItemIds.add(collection.itemId);
            
            // Track most recent collection date
            const collectionDate = collection.submittedAt?.toDate ? collection.submittedAt.toDate() : 
                                 collection.submittedAt ? new Date(collection.submittedAt) : null;
            
            if (collectionDate && (!mostRecentCollectionDate || collectionDate > mostRecentCollectionDate)) {
              mostRecentCollectionDate = collectionDate;
            }
          }
        }
      }
      
      return {
        uniqueItems: uniqueItemIds.size,
        lastCollected: mostRecentCollectionDate ? mostRecentCollectionDate.toISOString() : null
      };
    } catch (error) {
      console.error(`Error calculating collection stats for user ${userId}:`, error);
      return { uniqueItems: 0, lastCollected: null };
    }
  }

  // User management endpoints
  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      console.log("Users API called - fetching users...");
      const users = await storage.getAllUsers();
      console.log("Users retrieved:", users.length, "users");
      
      // Calculate unique items and last collection date for each user
      const usersWithCollectionStats = await Promise.all(
        users.map(async (user: any) => {
          const stats = await calculateUserCollectionStats(user.id);
          return {
            ...user,
            uniqueItemsCollected: stats.uniqueItems,
            lastCollected: stats.lastCollected
          };
        })
      );
      
      console.log("Users with collection stats calculated");
      res.json(usersWithCollectionStats);
    } catch (error) {
      console.error("Get users error:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Item management endpoints
  app.get("/api/admin/items", requireAdmin, async (req, res) => {
    try {
      console.log("=== ITEMS API ROUTE HIT ===");
      console.log("Items API called - fetching items...", new Date().toISOString());
      const items = await storage.getAllItems();
      console.log("Items retrieved:", items.length, "items");
      
      // Debug: Check if any items have exclusive fields
      console.log("API ROUTE - Sample item structure:", JSON.stringify(items[0], null, 2));
      const exclusiveItems = items.filter(item => item.isExclusive === true);
      console.log("API ROUTE - Exclusive items found:", exclusiveItems.length);
      if (exclusiveItems.length > 0) {
        console.log("API ROUTE - Sample exclusive item:", JSON.stringify(exclusiveItems[0], null, 2));
      }
      
      // Set no-cache headers to ensure fresh data
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      // Ensure all items have the exclusive fields and status migration properly set
      const itemsWithExclusiveFields = items.map(item => ({
        ...item,
        isExclusive: item.isExclusive === true ? true : false,
        quantityAvailable: item.quantityAvailable || null,
        // Migration: If no status field exists, derive from isActive field or default to active
        status: item.status || ((item as any).isActive !== false ? "active" : "inactive")
      }));
      
      res.json(itemsWithExclusiveFields);
    } catch (error) {
      console.error("Get items error:", error);
      res.status(500).json({ message: "Failed to fetch items" });
    }
  });

  // Optimized endpoint: Get items for a specific hunt only
  app.get("/api/items/hunt/:huntId", async (req, res) => {
    try {
      const huntId = parseInt(req.params.huntId);
      if (isNaN(huntId)) {
        return res.status(400).json({ error: "Invalid hunt ID" });
      }
      
      console.log(`Fetching items for hunt ${huntId} only`);
      const items = await storage.getItemsByHunt(huntId);
      console.log(`Retrieved ${items.length} items for hunt ${huntId}`);
      
      // Apply same field transformations as admin endpoint
      const itemsWithFields = items.map(item => ({
        ...item,
        isExclusive: item.isExclusive === true ? true : false,
        quantityAvailable: item.quantityAvailable || null,
        status: item.status || ((item as any).isActive !== false ? "active" : "inactive")
      }));
      
      res.json(itemsWithFields);
    } catch (error) {
      console.error("Error fetching items by hunt:", error);
      res.status(500).json({ error: "Failed to fetch items" });
    }
  });

  // Geocode zip code to coordinates
  app.get("/api/admin/geocode/:zipcode", requireAdmin, async (req, res) => {
    try {
      const { zipcode } = req.params;
      const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;
      
      if (!GOOGLE_MAPS_API_KEY) {
        return res.status(500).json({ message: "Google Maps API key not configured" });
      }

      // Call Google Geocoding API
      const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${zipcode}&key=${GOOGLE_MAPS_API_KEY}`;
      const response = await fetch(geocodeUrl);
      const data = await response.json();

      if (data.status === 'OK' && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        res.json({
          zipcode,
          latitude: location.lat,
          longitude: location.lng,
          address: data.results[0].formatted_address
        });
      } else {
        res.status(404).json({ message: "Zip code not found" });
      }
    } catch (error) {
      console.error("Geocoding error:", error);
      res.status(500).json({ message: "Failed to geocode zip code" });
    }
  });

  // Collector map endpoint for zip code analytics with coordinates
  app.get("/api/admin/collector-map", requireAdmin, async (req, res) => {
    try {
      console.log("Collector map API called - fetching user zip code data...");
      const users = await storage.getAllUsers();
      console.log("Users retrieved for collector map:", users.length, "users");
      
      // Filter users with valid zip codes
      const usersWithZipCodes = users.filter(user => 
        user.zipcode && user.zipcode.trim() !== ""
      );
      
      // Group users by zip code
      const zipCodeCounts: { [key: string]: number } = {};
      usersWithZipCodes.forEach(user => {
        const zipCode = user.zipcode.trim();
        zipCodeCounts[zipCode] = (zipCodeCounts[zipCode] || 0) + 1;
      });
      
      // Create a mapping of zip codes to states (corrected for US zip codes)
      const getStateFromZipCode = (zipCode: string): string => {
        const firstTwo = parseInt(zipCode.slice(0, 2)); // First 2 digits for better accuracy
        const fullZip = parseInt(zipCode); // Full zip code for specific ranges
        
        // Connecticut zip codes: 06001-06999
        if (firstTwo === 6) {
          return "CT";
        }
        
        // Massachusetts zip codes: 01001-05999
        if (firstTwo >= 1 && firstTwo <= 5) {
          return "MA";
        }
        
        // Rhode Island zip codes: 02801-02999 (specific ranges within 02)
        if (fullZip >= 2801 && fullZip <= 2999) {
          return "RI";
        }
        
        // New York zip codes: 10001-14999
        if (firstTwo >= 10 && firstTwo <= 14) {
          return "NY";
        }
        
        // Pennsylvania zip codes: 15001-19699
        if (firstTwo >= 15 && firstTwo <= 19) {
          return "PA";
        }
        
        // New Jersey zip codes: 07001-08999
        if (firstTwo >= 7 && firstTwo <= 8) {
          return "NJ";
        }
        
        // Maryland zip codes: 20600-21999
        if (firstTwo >= 20 && firstTwo <= 21) {
          return "MD";
        }
        
        // Virginia zip codes: 22001-24699
        if (firstTwo >= 22 && firstTwo <= 24) {
          return "VA";
        }
        
        // North Carolina zip codes: 27001-28999
        if (firstTwo >= 27 && firstTwo <= 28) {
          return "NC";
        }
        
        // South Carolina zip codes: 29001-29999
        if (firstTwo === 29) {
          return "SC";
        }
        return "Other";
      };
      
      // Calculate state-level metrics
      const stateMetrics: { [key: string]: number } = {};
      Object.keys(zipCodeCounts).forEach(zipCode => {
        const state = getStateFromZipCode(zipCode);
        stateMetrics[state] = (stateMetrics[state] || 0) + zipCodeCounts[zipCode];
      });
      
      // Prepare unique zip codes for map visualization
      const uniqueZipCodes = Object.keys(zipCodeCounts).map(zipCode => ({
        zipCode,
        userCount: zipCodeCounts[zipCode],
        state: getStateFromZipCode(zipCode)
      }));
      
      console.log("Collector map data prepared:", {
        totalUsers: users.length,
        usersWithZipCodes: usersWithZipCodes.length,
        uniqueZipCodes: uniqueZipCodes.length,
        statesRepresented: Object.keys(stateMetrics).length
      });
      
      // For Google Maps integration, we'll geocode zip codes on the frontend
      // to avoid making too many API calls from the backend
      res.json({
        totalUsers: users.length,
        usersWithZipCodes: usersWithZipCodes.length,
        uniqueZipCodes,
        stateMetrics,
        lastUpdated: new Date().toISOString(),
        googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || null
      });
    } catch (error) {
      console.error("Get collector map data error:", error);
      res.status(500).json({ message: "Failed to fetch collector map data" });
    }
  });

  app.post("/api/admin/items", async (req, res) => {
    try {
      console.log("=== ITEM CREATION DEBUG ===");
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      
      const itemData = req.body;
      console.log("About to create item with data:", itemData);
      
      const item = await storage.createItem(itemData);
      console.log("Item created successfully:", item);
      
      // Invalidate scheduled items cache
      scheduledItemsCache = null;
      
      res.json(item);
    } catch (error: any) {
      console.error("=== ITEM CREATION ERROR ===");
      console.error("Error:", error);
      console.error("Error message:", error?.message);
      console.error("Error stack:", error?.stack);
      res.status(500).json({ message: "Failed to create item", error: error?.message });
    }
  });

  app.put("/api/admin/items/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      console.log("=== ITEM UPDATE DEBUG ===");
      console.log("Updating item ID:", id);
      console.log("Update data:", JSON.stringify(updates, null, 2));
      console.log("LocationId in updates:", updates.locationId);
      
      // Handle scheduledReleaseDate conversion for updates
      if (updates.scheduledReleaseDate && typeof updates.scheduledReleaseDate === 'string') {
        console.log("Converting scheduledReleaseDate string to Firebase Timestamp");
        const releaseDate = new Date(updates.scheduledReleaseDate);
        // The firestoreStorage will handle the conversion - just pass the Date object
        updates.scheduledReleaseDate = releaseDate;
        console.log("Converted scheduledReleaseDate to Date:", updates.scheduledReleaseDate);
      } else if (updates.scheduledReleaseDate === null || updates.scheduledReleaseDate === undefined) {
        console.log("ScheduledReleaseDate is null/undefined, keeping as-is");
      }
      
      // Get all locations to show what's available
      const allLocations = await storage.getAllLocations();
      console.log("Available locations:", allLocations.map(loc => ({ id: loc.id, locationId: loc.locationId, name: loc.name })));
      
      // If locationId is being updated, find the matching location
      if (updates.locationId) {
        const matchingLocation = allLocations.find(loc => loc.id === updates.locationId);
        console.log("Selected location match:", matchingLocation ? { id: matchingLocation.id, locationId: matchingLocation.locationId, name: matchingLocation.name } : "NO MATCH FOUND");
        
        // Also check if user selected a locationId that doesn't exist
        if (!matchingLocation) {
          console.log("ERROR: No location found with id:", updates.locationId);
          console.log("This means the form selected a location ID that doesn't exist in the database!");
        }
      }
      
      const item = await storage.updateItem(id, updates);
      console.log("Item updated successfully:", JSON.stringify(item, null, 2));
      
      // Invalidate scheduled items cache
      scheduledItemsCache = null;
      
      res.json(item);
    } catch (error) {
      console.error("=== ITEM UPDATE ERROR ===");
      console.error("Error:", error);
      console.error("Error message:", error?.message);
      console.error("Error stack:", error?.stack);
      res.status(500).json({ message: "Failed to update item", error: error?.message });
    }
  });

  app.delete("/api/admin/items/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      console.log("=== DELETE ITEM REQUEST ===");
      console.log("Attempting to delete item ID:", id);
      await storage.deleteItem(id);
      console.log("Item deleted successfully:", id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete item error:", error);
      res.status(500).json({ message: "Failed to delete item" });
    }
  });

  // Reward Type routes
  app.get("/api/admin/reward-types", requireAdmin, async (req, res) => {
    try {
      console.log("=== GET ALL REWARD TYPES REQUEST ===");
      const rewardTypes = await storage.getAllRewardTypes();
      console.log(`Retrieved ${rewardTypes.length} reward types`);
      res.json(rewardTypes);
    } catch (error) {
      console.error("Get reward types error:", error);
      res.status(500).json({ message: "Failed to fetch reward types" });
    }
  });

  app.get("/api/admin/reward-types/item/:itemId", requireAdmin, async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      console.log("=== GET REWARD TYPES BY ITEM REQUEST ===");
      console.log("Item ID:", itemId);
      const rewardTypes = await storage.getRewardTypesByItem(itemId);
      console.log(`Retrieved ${rewardTypes.length} reward types for item ${itemId}`);
      res.json(rewardTypes);
    } catch (error) {
      console.error("Get reward types by item error:", error);
      res.status(500).json({ message: "Failed to fetch reward types for item" });
    }
  });

  app.get("/api/admin/items-with-rewards", requireAdmin, async (req, res) => {
    try {
      console.log("=== GET ITEMS WITH REWARDS REQUEST ===");
      const allItems = await storage.getAllItems();
      const itemsWithRewards = allItems.filter(item => item.hasReward && item.status === 'active');
      console.log(`Found ${itemsWithRewards.length} items with rewards enabled`);
      res.json(itemsWithRewards);
    } catch (error) {
      console.error("Get items with rewards error:", error);
      res.status(500).json({ message: "Failed to fetch items with rewards" });
    }
  });

  app.post("/api/admin/reward-types", requireAdmin, async (req, res) => {
    try {
      console.log("=== CREATE REWARD TYPE REQUEST ===");
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      
      const parsedData = rewardTypeFormSchema.parse(req.body);
      console.log("Parsed reward type data:", JSON.stringify(parsedData, null, 2));
      
      // Convert form data to insert format
      const insertData = {
        itemId: parsedData.itemId,
        name: parsedData.name,
        description: parsedData.description,
        quantityAvailable: parsedData.quantityAvailable,
        expirationDate: parsedData.expirationDate ? getEndOfDayET(parsedData.expirationDate) : null,
        isActive: parsedData.isActive
      };
      
      const rewardType = await storage.createRewardType(insertData);
      console.log("Created reward type:", JSON.stringify(rewardType, null, 2));
      res.json(rewardType);
    } catch (error) {
      console.error("Create reward type error:", error);
      res.status(500).json({ message: "Failed to create reward type", error: error?.message });
    }
  });

  app.put("/api/admin/reward-types/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      console.log("=== UPDATE REWARD TYPE REQUEST ===");
      console.log("Reward type ID:", id);
      console.log("Update data:", JSON.stringify(req.body, null, 2));
      
      const parsedData = rewardTypeFormSchema.parse(req.body);
      
      // Convert form data to update format
      const updateData = {
        itemId: parsedData.itemId,
        name: parsedData.name,
        description: parsedData.description,
        quantityAvailable: parsedData.quantityAvailable,
        expirationDate: parsedData.expirationDate ? getEndOfDayET(parsedData.expirationDate) : null,
        isActive: parsedData.isActive
      };
      
      const rewardType = await storage.updateRewardType(id, updateData);
      console.log("Updated reward type:", JSON.stringify(rewardType, null, 2));
      res.json(rewardType);
    } catch (error) {
      console.error("Update reward type error:", error);
      res.status(500).json({ message: "Failed to update reward type", error: error?.message });
    }
  });

  app.delete("/api/admin/reward-types/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      console.log("=== DELETE REWARD TYPE REQUEST ===");
      console.log("Attempting to delete reward type ID:", id);
      await storage.deleteRewardType(id);
      console.log("Reward type deleted successfully:", id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete reward type error:", error);
      res.status(500).json({ message: "Failed to delete reward type" });
    }
  });

  // Reward Instance routes
  app.get("/api/admin/reward-instances/item/:itemId", requireAdmin, async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      console.log("=== GET REWARD INSTANCES BY ITEM REQUEST ===");
      console.log("Item ID:", itemId);
      const instances = await storage.getRewardInstancesByItem(itemId);
      console.log(`Retrieved ${instances.length} reward instances for item ${itemId}`);
      res.json(instances);
    } catch (error) {
      console.error("Get reward instances by item error:", error);
      res.status(500).json({ message: "Failed to fetch reward instances for item" });
    }
  });

  app.get("/api/admin/reward-instances/stats/:itemId", requireAdmin, async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      console.log("=== GET REWARD INSTANCE STATS REQUEST ===");
      console.log("Item ID:", itemId);
      const stats = await storage.getRewardInstanceStats(itemId);
      console.log(`Retrieved reward instance stats for item ${itemId}:`, stats);
      res.json(stats);
    } catch (error) {
      console.error("Get reward instance stats error:", error);
      res.status(500).json({ message: "Failed to fetch reward instance stats" });
    }
  });

  app.post("/api/admin/reward-instances/generate", requireAdmin, async (req, res) => {
    try {
      console.log("=== GENERATE REWARD INSTANCES REQUEST ===");
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      
      const { itemId, rewardTypeId, quantity, batchId } = req.body;
      
      if (!itemId || !rewardTypeId || !quantity) {
        return res.status(400).json({ message: "Missing required fields: itemId, rewardTypeId, quantity" });
      }
      
      if (quantity < 1 || quantity > 1000) {
        return res.status(400).json({ message: "Quantity must be between 1 and 1000" });
      }
      
      const instances = await storage.generateRewardInstances(
        parseInt(itemId), 
        parseInt(rewardTypeId), 
        parseInt(quantity), 
        batchId
      );
      
      console.log(`Generated ${instances.length} reward instances`);
      res.json({ 
        success: true, 
        instances: instances,
        generated: instances.length 
      });
    } catch (error) {
      console.error("Generate reward instances error:", error);
      res.status(500).json({ message: "Failed to generate reward instances", error: error?.message });
    }
  });

  app.delete("/api/admin/reward-instances/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      console.log("=== DELETE REWARD INSTANCE REQUEST ===");
      console.log("Attempting to delete reward instance ID:", id);
      await storage.deleteRewardInstance(id);
      console.log("Reward instance deleted successfully:", id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete reward instance error:", error);
      res.status(500).json({ message: "Failed to delete reward instance" });
    }
  });

  // Public endpoint to record first scan timestamp for reward instance
  app.post("/api/reward-instance/first-scan", async (req, res) => {
    try {
      const { qrCode } = req.body;
      
      if (!qrCode) {
        return res.status(400).json({ error: "QR code is required" });
      }

      console.log(`API: Recording first scan for reward QR: ${qrCode}`);
      
      // Update the first scan timestamp
      const updatedInstance = await storage.updateRewardInstanceFirstScan(qrCode);
      
      if (!updatedInstance) {
        return res.status(404).json({ error: "Reward instance not found" });
      }

      console.log(`API: First scan recorded successfully for reward instance: ${updatedInstance.id}`);
      res.json({ success: true, instance: updatedInstance });
    } catch (error) {
      console.error("Error recording first scan:", error);
      res.status(500).json({ error: "Failed to record first scan" });
    }
  });

  // Public endpoint to get reward instance by full QR code for collection flow
  app.get("/api/reward-instance/by-qr/:qrCode", async (req, res) => {
    try {
      const qrCode = req.params.qrCode;
      
      if (!qrCode) {
        return res.status(400).json({ error: "QR code is required" });
      }

      // Find reward instance by full QR code
      const rewardInstance = await storage.getRewardInstanceByQR(qrCode);
      
      if (!rewardInstance) {
        return res.status(404).json({ error: "Reward instance not found" });
      }

      // Get the associated reward type for display information
      const rewardType = await storage.getRewardType(rewardInstance.rewardTypeId);
      
      if (!rewardType) {
        return res.status(404).json({ error: "Reward type not found" });
      }

      // Return both the instance and type information
      res.json({
        instance: rewardInstance,
        rewardType: rewardType
      });
    } catch (error: any) {
      console.error("Error fetching reward instance by QR:", error);
      res.status(500).json({ error: error.message || "Failed to fetch reward instance" });
    }
  });

  // Public endpoint to claim reward instance
  app.post("/api/reward-instance/claim", async (req, res) => {
    try {
      const { qrCode, userId, profileId } = req.body;
      
      if (!qrCode || !userId || !profileId) {
        return res.status(400).json({ error: "QR code, user ID, and profile ID are required" });
      }

      console.log(`API: Claiming reward instance for QR: ${qrCode}, userId: ${userId}, profileId: ${profileId}`);
      
      // Claim the reward instance
      const claimedInstance = await storage.claimRewardInstance(qrCode, userId, profileId);
      
      if (!claimedInstance) {
        return res.status(404).json({ error: "Reward instance not found or already claimed" });
      }

      console.log(`API: Successfully claimed reward instance: ${claimedInstance.id}`);
      res.json({ success: true, instance: claimedInstance });
    } catch (error: any) {
      console.error("Error claiming reward instance:", error);
      res.status(500).json({ error: error.message || "Failed to claim reward instance" });
    }
  });

  // Public endpoint to get user's claimed rewards
  app.get("/api/reward-instance/user-rewards/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      console.log(`API: Getting claimed rewards for user: ${userId}`);
      
      // Get the user's claimed rewards
      const claimedRewards = await storage.getUserClaimedRewards(userId);
      
      console.log(`API: Retrieved ${claimedRewards.length} claimed rewards for user ${userId}`);
      res.json(claimedRewards);
    } catch (error: any) {
      console.error("Error fetching user claimed rewards:", error);
      res.status(500).json({ error: error.message || "Failed to fetch user claimed rewards" });
    }
  });

  // Public endpoint to get user's claimed rewards by Firebase UID
  app.get("/api/reward-instance/user-rewards-by-firebase-uid/:firebaseUid", async (req, res) => {
    try {
      const firebaseUid = req.params.firebaseUid;
      
      if (!firebaseUid) {
        return res.status(400).json({ error: "Firebase UID is required" });
      }

      console.log(`API: Getting claimed rewards for Firebase UID: ${firebaseUid}`);
      
      // Get the user's claimed rewards by Firebase UID
      const claimedRewards = await storage.getUserClaimedRewardsByFirebaseUid(firebaseUid);
      
      console.log(`API: Retrieved ${claimedRewards.length} claimed rewards for Firebase UID ${firebaseUid}`);
      res.json(claimedRewards);
    } catch (error: any) {
      console.error("Error fetching user claimed rewards by Firebase UID:", error);
      res.status(500).json({ error: error.message || "Failed to fetch user claimed rewards" });
    }
  });

  // Admin/Moderator endpoint to get all reward instances with user info for redeem functionality
  app.get("/api/admin/reward-instances/all", requireAdminOrModerator, async (req, res) => {
    try {
      console.log("=== GET ALL REWARD INSTANCES FOR ADMIN REQUEST ===");
      
      const allRewards = await storage.getAllRewardInstancesWithUserInfo();
      
      console.log(`API: Retrieved ${allRewards.length} reward instances for admin redeem`);
      res.json(allRewards);
    } catch (error: any) {
      console.error("Error fetching all reward instances for admin:", error);
      res.status(500).json({ error: error.message || "Failed to fetch reward instances" });
    }
  });

  // Admin/Moderator endpoint to redeem a specific reward instance
  app.put("/api/admin/reward-instances/:id/redeem", requireAdminOrModerator, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const adminUserId = (req as any).user.userId; // Get admin user ID from auth middleware
      
      if (!id || isNaN(id)) {
        return res.status(400).json({ error: "Invalid reward instance ID" });
      }
      
      if (!adminUserId) {
        return res.status(401).json({ error: "Admin user ID not found in request" });
      }
      
      console.log(`=== REDEEM REWARD INSTANCE REQUEST ===`);
      console.log("Reward instance ID:", id);
      console.log("Admin user ID:", adminUserId);
      
      const redeemedInstance = await storage.redeemRewardInstance(id, adminUserId);
      
      if (!redeemedInstance) {
        // More specific error handling - could be not found, already redeemed, or wrong status
        const existingInstance = await storage.getRewardInstanceByQR(`temp-${id}`);
        if (!existingInstance) {
          return res.status(404).json({ error: "Reward instance not found" });
        }
        if (existingInstance.status === 'redeemed') {
          return res.status(409).json({ error: "Reward instance has already been redeemed" });
        }
        if (existingInstance.status !== 'claimed') {
          return res.status(409).json({ error: `Cannot redeem reward with status: ${existingInstance.status}. Only claimed rewards can be redeemed.` });
        }
        return res.status(400).json({ error: "Reward instance not eligible for redemption" });
      }
      
      console.log(`API: Successfully redeemed reward instance ${id}`);
      res.json({ success: true, instance: redeemedInstance });
    } catch (error: any) {
      console.error("Error redeeming reward instance:", error);
      res.status(500).json({ error: error.message || "Failed to redeem reward instance" });
    }
  });

  // User routes
  app.post("/api/users", async (req, res) => {
    try {
      console.log("=== USER CREATION DEBUG ===");
      console.log("Raw request body:", JSON.stringify(req.body, null, 2));
      
      // Extract QR code and referral code from request body if present
      const { qrCode, referralCode, ...userData } = req.body;
      console.log("=== QR CODE DEBUG ===");
      console.log("QR code from signup request body:", qrCode);
      console.log("Referral code from signup request body:", referralCode);
      console.log("Full request body keys:", Object.keys(req.body));
      console.log("=== END QR CODE DEBUG ===");
      
      // Normalize email to lowercase for consistent storage and lookup
      if (userData.email) {
        userData.email = userData.email.toLowerCase().trim();
      }
      
      // Check rate limiting to prevent duplicate submissions
      if (!checkRateLimit(userData.email)) {
        console.log("Rate limit exceeded for email:", userData.email);
        return res.status(429).json({ 
          message: "Please wait before submitting again. Only one submission per minute is allowed." 
        });
      }
      
      const parsedUserData = insertUserSchema.parse(userData);
      console.log("Parsed user data:", JSON.stringify(parsedUserData, null, 2));
      const user = await storage.createUser(parsedUserData);
      console.log("Created user result:", JSON.stringify(user, null, 2));
      
      // Process referral if provided
      try {
        if (referralCode) {
          console.log("Processing referral code for new user:", referralCode);
          
          // Validate referral code and get referrer
          const referrer = await storage.getUserByReferralCode(referralCode);
          if (referrer) {
            console.log("Valid referral code, creating referral record");
            
            // Create referral record
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 30); // 30 days
            
            await storage.createReferral({
              referrerUserId: referrer.id,
              referredUserId: user.id,
              status: 'pending',
              expiresAt
            });
            
            console.log("Referral record created successfully for new user");
          } else {
            console.log("Invalid referral code provided for new user:", referralCode);
          }
        }
      } catch (referralError) {
        console.error("Error processing referral for new user:", referralError);
        // Don't fail user creation if referral processing fails
      }
      
      // Step 1: Create Klaviyo profile with external_id (user's Firestore document ID)
      try {
        const klaviyoService = new KlaviyoService();
        const profileResult = await klaviyoService.createProfile(user.email, user.firestoreDocId || user.id.toString());
        if (profileResult.success) {
          console.log('Klaviyo profile created successfully for:', user.email, 'Profile ID:', profileResult.profileId);
        } else {
          console.error('Failed to create Klaviyo profile for:', user.email, 'Error:', profileResult.error);
        }
      } catch (klaviyoProfileError) {
        console.error('Error creating Klaviyo profile:', klaviyoProfileError);
        // Continue with user creation flow even if Klaviyo profile creation fails
      }
      
      // Step 2: Sync new user to Shopify
      try {
        const shopifyService = getShopifyService();
        const shopifyResult = await shopifyService.syncUserToShopify({
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName
        });
        
        if (shopifyResult.success) {
          if (shopifyResult.existed) {
            console.log('User already existed in Shopify:', user.email);
          } else {
            console.log('Successfully synced new user to Shopify:', user.email);
          }
        } else {
          console.error('Failed to sync new user to Shopify:', user.email);
        }
      } catch (shopifyError: any) {
        console.error('Error syncing new user to Shopify:', shopifyError.message);
        // Don't fail user creation if Shopify sync fails
      }
      
      // Step 3: Send Klaviyo welcome event (final step)
      try {
        const klaviyoService = new KlaviyoService();
        const result = await klaviyoService.sendTestEmail(user.email, user.firstName || 'Friend');
        if (result.success) {
          console.log('Klaviyo welcome event sent successfully to:', user.email, 'Stats:', result.customProperties);
        } else {
          console.error('Failed to send Klaviyo welcome event to:', user.email);
        }
      } catch (klaviyoError) {
        console.error('Error sending Klaviyo welcome event:', klaviyoError);
        // Don't fail user creation if Klaviyo fails
      }
      
      // Email validation is disabled for new user registrations
      // Users can manually request validation emails through the login screen if needed
      console.log('User created successfully - no automatic validation email sent:', user.email);
      
      res.json(user);
    } catch (error) {
      res.status(400).json({ message: "Invalid user data" });
    }
  });

  app.get("/api/users/:firebaseUid", async (req, res) => {
    try {
      const { firebaseUid } = req.params;
      console.log("API ROUTE: Getting user by Firebase UID:", firebaseUid);
      
      const user = await storage.getUserByFirebaseUid(firebaseUid);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Ensure emailPreferences exists with default values
      if (!user.emailPreferences) {
        console.log("API ROUTE: User missing emailPreferences, setting defaults");
        const defaultPreferences = {
          itemCollectionConfirmation: true,
          collectionCompletion: true,
          exclusiveItemReleases: true,
          newCollectionReleased: true,
          leaderboardUpdates: true
        };
        const updatedUser = await storage.updateUser(user.id, { 
          emailPreferences: defaultPreferences 
        });
        res.json(updatedUser);
        return;
      }
      
      // Force update for Adam's account to ensure email validation works
      if (firebaseUid === 'dOQtde91Z7SStyMGZSfnb8ndWyI3' && 
          (!user.hasOwnProperty('emailValidated') || user.emailValidated === undefined || user.emailValidated === null)) {
        console.log("API ROUTE: Force updating Adam's account for email validation...");
        const updatedUser = await storage.updateUser(user.id, {
          emailValidated: false,
          emailValidationCode: null,
          emailValidationExpiry: null
        });
        console.log("API ROUTE: Successfully force updated Adam's account");
        res.json(updatedUser);
      } else {
        console.log("API ROUTE: User emailValidated status:", user.emailValidated);
        res.json(user);
      }
    } catch (error) {
      console.error("API ROUTE: Error in get user:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Email sync endpoint - called after Firebase email verification is complete
  app.post("/api/users/sync-email", async (req, res) => {
    try {
      const { firebaseUid } = req.body;
      
      console.log(`=== EMAIL SYNC REQUEST ===`);
      console.log(`Firebase UID: ${firebaseUid}`);
      
      if (!firebaseUid) {
        return res.status(400).json({ message: "Firebase UID is required" });
      }
      
      // Get the user from Firebase Admin to get their current email
      const userRecord = await admin.auth().getUser(firebaseUid);
      const newEmail = userRecord.email;
      
      if (!newEmail) {
        return res.status(400).json({ message: "No email found in Firebase user record" });
      }
      
      // Get user from our database
      const user = await storage.getUserByFirebaseUid(firebaseUid);
      if (!user) {
        return res.status(404).json({ message: "User not found in database" });
      }
      
      // Check if email has actually changed
      if (user.email === newEmail) {
        return res.json({ 
          success: true, 
          message: "Email is already up to date",
          user 
        });
      }
      
      // Check if new email is already in use by another user
      const existingUser = await storage.getUserByEmail(newEmail);
      if (existingUser && existingUser.id !== user.id) {
        return res.status(400).json({ message: "Email is already in use by another account" });
      }
      
      // Update email in database
      const updatedUser = await storage.updateUser(user.id, { email: newEmail });
      console.log(`Email synced successfully: ${user.email} → ${newEmail}`);
      
      res.json({ 
        success: true, 
        message: "Email synced successfully",
        user: updatedUser 
      });
    } catch (error: any) {
      console.error("=== EMAIL SYNC ERROR ===");
      console.error("Error details:", error);
      res.status(500).json({ 
        message: error?.message || "Failed to sync email",
        error: error?.toString()
      });
    }
  });

  // Email update endpoint
  app.put("/api/users/:id/email", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { newEmail } = req.body;
      
      console.log(`=== EMAIL UPDATE REQUEST ===`);
      console.log(`User ID: ${id}, New Email: ${newEmail}`);
      
      if (!newEmail) {
        return res.status(400).json({ message: "New email is required" });
      }
      
      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(newEmail)) {
        return res.status(400).json({ message: "Invalid email format" });
      }
      
      // Check if email is already in use by another user
      const existingUser = await storage.getUserByEmail(newEmail);
      if (existingUser && existingUser.id !== id) {
        return res.status(400).json({ message: "Email is already in use by another account" });
      }
      
      // Update email in database
      const user = await storage.updateUser(id, { email: newEmail });
      console.log("Database email updated successfully");
      
      res.json({ 
        success: true, 
        message: "Email updated successfully",
        user 
      });
    } catch (error: any) {
      console.error("=== EMAIL UPDATE ERROR ===");
      console.error("Error details:", error);
      res.status(500).json({ 
        message: error?.message || "Failed to update email",
        error: error?.toString()
      });
    }
  });

  app.put("/api/users/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      console.log(`=== USER UPDATE DEBUG (Regular) ===`);
      console.log(`Updating user ${id} with:`, JSON.stringify(updates, null, 2));
      console.log(`Request body received:`, req.body);
      console.log(`Update keys:`, Object.keys(updates));
      
      // Before update - let's see what the current user looks like
      const currentUser = await storage.getUser(id);
      console.log(`Current user before update:`, JSON.stringify(currentUser, null, 2));
      
      const user = await storage.updateUser(id, updates);
      console.log("User updated successfully:", JSON.stringify(user, null, 2));
      
      // Verify the update actually took effect
      const verifyUser = await storage.getUser(id);
      console.log("User after update verification:", JSON.stringify(verifyUser, null, 2));
      
      res.json(user);
    } catch (error: any) {
      console.error("=== USER UPDATE ERROR (Regular) ===");
      console.error("Error name:", error?.name);
      console.error("Error message:", error?.message);
      console.error("Error stack:", error?.stack);
      console.error("Full error object:", error);
      res.status(400).json({ 
        message: error?.message || "Failed to update user",
        error: error?.toString()
      });
    }
  });

  app.post("/api/users/:firebaseUid/reset-password", async (req, res) => {
    try {
      const { firebaseUid } = req.params;
      const user = await storage.getUserByFirebaseUid(firebaseUid);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Mark password reset as complete
      const updatedUser = await storage.updateUser(user.id, { requiresPasswordReset: false });
      res.json(updatedUser);
    } catch (error) {
      console.error("Password reset completion error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/users/:firebaseUid/preferences", async (req, res) => {
    try {
      const { firebaseUid } = req.params;
      const { emailPreferences } = req.body;
      
      console.log("Updating email preferences for user:", firebaseUid, emailPreferences);
      
      const user = await storage.getUserByFirebaseUid(firebaseUid);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const updatedUser = await storage.updateUser(user.id, { emailPreferences });
      res.json(updatedUser);
    } catch (error) {
      console.error("Email preferences update error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Guest preference management routes with token validation
  app.get("/api/guest-preferences", async (req, res) => {
    try {
      const { token, email } = req.query;
      
      if (!token || !email) {
        return res.status(400).json({ message: "Token and email are required" });
      }
      
      const { validatePreferenceToken } = await import('./lib/tokenUtils');
      const validation = validatePreferenceToken(token as string);
      
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error || "Invalid token" });
      }
      
      if (validation.email !== email) {
        return res.status(401).json({ message: "Token email mismatch" });
      }
      
      // Get user by email
      const user = await storage.getUserByEmail(email as string);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Return user data with email preferences
      res.json({
        email: user.email,
        emailPreferences: user.emailPreferences || {
          itemCollectionConfirmation: true,
          collectionCompletion: true,
          exclusiveItemReleases: true,
          newCollectionReleased: true,
          leaderboardUpdates: true,
          announcements: true
        }
      });
    } catch (error) {
      console.error("Guest preferences get error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/guest-preferences", async (req, res) => {
    try {
      const { token, email, emailPreferences } = req.body;
      
      if (!token || !email || !emailPreferences) {
        return res.status(400).json({ message: "Token, email, and preferences are required" });
      }
      
      const { validatePreferenceToken } = await import('./lib/tokenUtils');
      const validation = validatePreferenceToken(token);
      
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error || "Invalid token" });
      }
      
      if (validation.email !== email) {
        return res.status(401).json({ message: "Token email mismatch" });
      }
      
      // Get user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Update email preferences
      const updatedUser = await storage.updateUser(user.id, { emailPreferences });
      console.log(`Guest preference update for ${email}:`, emailPreferences);
      
      res.json({
        email: updatedUser.email,
        emailPreferences: updatedUser.emailPreferences
      });
    } catch (error) {
      console.error("Guest preferences update error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Test endpoint to generate preference tokens (development only)
  app.get("/api/test/generate-preference-token", async (req, res) => {
    try {
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({ message: "Not available in production" });
      }
      
      const { email } = req.query;
      if (!email) {
        return res.status(400).json({ message: "Email parameter required" });
      }
      
      const { generateUnsubscribeUrl, generatePreferenceUrl } = await import('./lib/tokenUtils');
      
      const unsubscribeUrl = generateUnsubscribeUrl(email as string);
      const preferenceUrl = generatePreferenceUrl(email as string);
      
      res.json({
        email,
        unsubscribeUrl,
        preferenceUrl
      });
    } catch (error) {
      console.error("Token generation error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Profile routes
  app.post("/api/profiles", async (req, res) => {
    try {
      console.log("Profile creation request body:", req.body);
      const profileData = insertProfileSchema.parse(req.body);
      console.log("Parsed profile data:", profileData);
      const profile = await storage.createProfile(profileData);
      res.json(profile);
    } catch (error) {
      console.error("Profile creation error:", error);
      res.status(400).json({ message: "Invalid profile data" });
    }
  });

  app.patch("/api/profiles/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      console.log("Profile update request body:", req.body);
      console.log("Profile ID:", id);
      
      const profile = await storage.updateProfile(id, updates);
      res.json(profile);
    } catch (error) {
      console.error("Profile update error:", error);
      res.status(400).json({ message: "Failed to update profile" });
    }
  });

  app.get("/api/profiles/user/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const profiles = await storage.getProfilesByUser(userId);
      res.json(profiles);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/profiles/all", async (req, res) => {
    try {
      // Get all users first, then get their profiles
      const users = await storage.getAllUsers();
      const allProfiles = [];
      
      for (const user of users) {
        const userProfiles = await storage.getProfilesByUser(user.id);
        allProfiles.push(...userProfiles);
      }
      
      res.json(allProfiles);
    } catch (error) {
      console.error("Error fetching all profiles:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // User routes
  app.get("/api/users/by-firebase/:firebaseUid", async (req, res) => {
    try {
      const { firebaseUid } = req.params;
      const user = await storage.getUserByFirebaseUid(firebaseUid);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  app.get("/api/profiles/by-firebase/:firebaseUid", async (req, res) => {
    try {
      const { firebaseUid } = req.params;
      console.log("Looking up user by Firebase UID:", firebaseUid);
      const user = await storage.getUserByFirebaseUid(firebaseUid);
      console.log("Found user:", user);
      if (!user) {
        console.log("User not found for Firebase UID:", firebaseUid);
        return res.status(404).json({ message: "User not found" });
      }
      console.log("Getting profiles for user ID:", user.id);
      const profiles = await storage.getProfilesByUser(user.id);
      console.log(`Found ${profiles.length} profiles for user ${user.id}:`, profiles);
      res.json(profiles);
    } catch (error) {
      console.error("Error in /api/profiles/by-firebase:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/profiles/:firebaseUid", async (req, res) => {
    try {
      const { firebaseUid } = req.params;
      const user = await storage.getUserByFirebaseUid(firebaseUid);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    const profiles = await storage.getProfilesByUser(user.id);
    const profile = profiles[0]; // Get the first profile
      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }
      res.json(profile);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Update user by document ID
  app.patch("/api/users/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      console.log(`Updating user ${id} with:`, updates);
      
      // Update the user document directly in Firestore
      const userRef = adminDb.collection('users').doc(id);
      await userRef.update(updates);
      
      // Get the updated document
      const updatedDoc = await userRef.get();
      const updatedUser = { id: updatedDoc.id, ...updatedDoc.data() };
      
      console.log("User updated successfully:", updatedUser);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  // Check if user exists by email
  app.post("/api/users/check-email", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      // Normalize email to lowercase for case-insensitive comparison
      const normalizedEmail = email.toLowerCase().trim();
      console.log("Checking if user exists with email:", normalizedEmail);
      
      // Query Firestore users collection to find user by email
      const usersRef = adminDb.collection('users');
      const snapshot = await usersRef.where('email', '==', normalizedEmail).get();
      
      const exists = !snapshot.empty;
      console.log("User exists:", exists);
      
      if (exists) {
        const userDoc = snapshot.docs[0];
        const userData = userDoc.data();
        console.log("User data:", userData);
        
        res.json({ 
          exists: true, 
          user: { ...userData, id: userDoc.id }
        });
      } else {
        res.json({ exists: false });
      }
    } catch (error) {
      console.error("Error checking user email:", error);
      res.status(500).json({ message: "Failed to check email" });
    }
  });

  // Activate user account for returning guests
  app.post("/api/users/activate", async (req, res) => {
    try {
      const { email, firebaseUid, zipcode } = req.body;
      if (!email || !firebaseUid) {
        return res.status(400).json({ message: "Email and Firebase UID are required" });
      }
      
      // Normalize email to lowercase for case-insensitive lookup
      const normalizedEmail = email.toLowerCase().trim();
      console.log("Activating user account:", normalizedEmail, firebaseUid);
      
      // Find user by email in Firestore
      const usersRef = adminDb.collection('users');
      const snapshot = await usersRef.where('email', '==', normalizedEmail).get();
      
      if (snapshot.empty) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const userDoc = snapshot.docs[0];
      const userData = userDoc.data();
      
      // Update user status to "active" and add Firebase UID and zipcode
      const updateData: any = {
        status: 'active',
        firebaseUid: firebaseUid,
        updatedAt: new Date().toISOString()
      };
      
      // Only update zipcode if it's provided
      if (zipcode) {
        updateData.zipcode = zipcode;
      }
      
      await userDoc.ref.update(updateData);
      
      console.log("User activated successfully:", email);
      console.log("Note: Welcome email already sent during guest creation, skipping duplicate");
      res.json({ success: true, message: "User activated successfully" });
    } catch (error) {
      console.error("Error activating user:", error);
      res.status(500).json({ message: "Failed to activate user" });
    }
  });

  // QR CODE LOOKUP - Different route pattern to test for conflicts
  app.get("/api/qr-lookup/:qrCode", (req, res) => {
    console.log("=== QR LOOKUP ROUTE HIT ===");
    console.log("QR Code:", req.params.qrCode);
    res.json({ success: true, qrCode: req.params.qrCode, message: "QR lookup working!" });
  });

  // Item QR code lookup route - MUST be before the generic /api/items routes
  app.get("/api/items/by-qr/:qrCode", async (req, res) => {
    try {
      console.log("=== ITEM QR CODE LOOKUP ===");
      const { qrCode } = req.params;
      console.log("Looking up item by QR code:", qrCode);
      
      const item = await storage.getItemByQRCode(qrCode);
      console.log("Raw item result from storage:", item);
      
      if (!item) {
        console.log("No item found for QR code:", qrCode);
        return res.status(404).json({ message: "Item not found for this QR code" });
      }
      
      console.log("Found item, sending response:", JSON.stringify(item, null, 2));
      res.json(item);
    } catch (error) {
      console.error("Item QR code lookup error:", error);
      console.error("Error details:", error?.message, error?.stack);
      res.status(500).json({ message: "Internal server error", error: error?.message });
    }
  });

  // Location routes
  app.get("/api/locations", async (req, res) => {
    try {
      const locations = await storage.getAllLocations();
      res.json(locations);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/locations/qr/:qrCode", async (req, res) => {
    try {
      const { qrCode } = req.params;
      const location = await storage.getLocationByQRCode(qrCode);
      if (!location) {
        return res.status(404).json({ message: "Location not found" });
      }
      res.json(location);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });



  app.get("/api/locations/popular", async (req, res) => {
    try {
      const popularLocations = await storage.getPopularLocations();
      res.json(popularLocations);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Test route to verify routing works
  app.post("/api/test-collections", async (req, res) => {
    console.log("TEST ROUTE HIT - this proves routing works");
    res.json({ message: "Test route working", body: req.body });
  });

  // Guest user creation and collection endpoint
  app.post("/api/collections/guest", async (req, res) => {
    try {
      const { 
        email, 
        birthMonth, 
        birthDay, 
        birthYear, 
        collectorFirstName, 
        collectorLastInitial, 
        itemId,
        referralCode
      } = req.body;

      // Check rate limiting to prevent duplicate submissions
      if (!checkRateLimit(email)) {
        console.log("Rate limit exceeded for email:", email);
        return res.status(429).json({ 
          message: "Please wait before submitting again. Only one submission per minute is allowed." 
        });
      }

      console.log("Creating guest user and collection with data:", req.body);

      // Create user using existing storage interface with correct schema
      const dateOfBirth = `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`;
      
      const userData = {
        firebaseUid: "",
        firstName: "",
        lastName: "",
        email,
        dateOfBirth,
        zipcode: "",
        roles: ["participant"],
        status: "new",
        requiresPasswordReset: false,
        emailValidated: false,
        emailValidationCode: null,
        emailValidationExpiry: null,
        currentHunt: null,
        emailPreferences: {
          itemCollectionConfirmation: true,
          collectionCompletion: true,
          exclusiveItemReleases: true,
          newCollectionReleased: true,
          leaderboardUpdates: true,
          announcements: true
        }
      };

      const user = await storage.createUser(userData);
      console.log("User created with ID:", user.id);

      // Create profile using existing storage interface
      const profileData = {
        userId: user.id,
        firstName: collectorFirstName,
        lastName: collectorLastInitial,
        birthMonth: parseInt(birthMonth),
        birthDay: parseInt(birthDay),
        isSelf: true
      };

      const profile = await storage.createProfile(profileData);
      console.log("Profile created with ID:", profile.id);

      // Validate hunt dates before creating collection
      console.log("Checking hunt date validity for guest collection...");
      const item = await storage.getItem(parseInt(itemId));
      if (!item) {
        return res.status(404).json({ message: "Item not found" });
      }

      const hunt = await storage.getHuntById(item.huntId);
      if (!hunt) {
        return res.status(404).json({ message: "Hunt not found for this item" });
      }

      const now = new Date();

      // Check if hunt has started (if startDate exists)
      if (hunt.startDate) {
        const startDate = new Date(hunt.startDate);
        if (now < startDate) {
          return res.status(400).json({ 
            message: `This collection hasn't started yet. It begins on ${startDate.toLocaleDateString()}.`,
            error: "HUNT_NOT_STARTED"
          });
        }
      }

      // Check if hunt has ended using 11:59 PM ET logic
      if (hunt.endDate) {
        const endOfDayET = getEndOfDayET(hunt.endDate);
        if (endOfDayET && now > endOfDayET) {
          return res.status(400).json({ 
            message: `This collection has ended. It was available until 11:59 PM ET on ${new Date(hunt.endDate).toLocaleDateString()}.`,
            error: "HUNT_ENDED"
          });
        }
      }

      console.log("Hunt date validation passed for guest collection:", hunt.name);

      // Create collection using existing storage interface
      const collectionData = {
        profileId: profile.id,
        itemId: parseInt(itemId),
        photoUrl: null,
        photoStatus: "approved" as const, // Auto-approve guest collections
        photoSubmissionDate: null
      };

      const collection = await storage.createCollection(collectionData);
      console.log("Collection created with ID:", collection.id);

      // Update Klaviyo profile properties for guest collection tracking
      try {
        console.log("=== KLAVIYO GUEST COLLECTION PROPERTIES UPDATE START ===");
        
        if (user?.email && item && hunt) {
          console.log("Updating Klaviyo collection properties for guest user:", user.email);
          
          const { klaviyoService } = await import("./lib/klaviyoService.js");
          const result = await klaviyoService.updateCollectionProperties(
            user.email,
            item,
            hunt,
            profile.id
          );
          
          if (result.success) {
            console.log("Klaviyo guest collection properties updated successfully");
          } else {
            console.error("Failed to update Klaviyo guest collection properties:", result.error);
          }
        } else {
          console.log("Missing required data for guest Klaviyo update - user email:", user?.email, "item:", !!item, "hunt:", !!hunt);
        }
      } catch (klaviyoError) {
        console.error("=== KLAVIYO GUEST COLLECTION PROPERTIES UPDATE ERROR ===");
        console.error("Error updating Klaviyo guest collection properties:", klaviyoError);
        // Don't fail the collection creation if Klaviyo update fails
      }

      // Process referral if provided
      try {
        if (referralCode) {
          console.log("Processing referral code:", referralCode);
          
          // Validate referral code and get referrer
          const referrer = await storage.getUserByReferralCode(referralCode);
          if (referrer) {
            console.log("Valid referral code, creating referral record");
            
            // Create referral record
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 30); // 30 days
            
            await storage.createReferral({
              referrerUserId: referrer.id,
              referredUserId: user.id,
              status: 'pending',
              expiresAt
            });
            
            console.log("Referral record created successfully");
          } else {
            console.log("Invalid referral code provided:", referralCode);
          }
        }
      } catch (referralError) {
        console.error("Error processing referral:", referralError);
        // Don't fail guest creation if referral processing fails
      }

      // Step 1: Create Klaviyo profile with external_id (user's Firestore document ID)
      try {
        const klaviyoService = new KlaviyoService();
        const profileResult = await klaviyoService.createProfile(user.email, user.firestoreDocId || user.id.toString());
        if (profileResult.success) {
          console.log('Klaviyo profile created successfully for guest user:', user.email, 'Profile ID:', profileResult.profileId);
        } else {
          console.error('Failed to create Klaviyo profile for guest user:', user.email, 'Error:', profileResult.error);
        }
      } catch (klaviyoProfileError) {
        console.error('Error creating Klaviyo profile for guest user:', klaviyoProfileError);
        // Continue with guest creation flow even if Klaviyo profile creation fails
      }

      // Step 2: Sync new guest user to Shopify
      try {
        const shopifyService = getShopifyService();
        const shopifyResult = await shopifyService.syncUserToShopify({
          email: user.email,
          firstName: collectorFirstName,
          lastName: collectorLastInitial,
          acceptsMarketing: true, // Guest users opt into marketing by default
          hasValidatedEmail: false // Guest users start with unvalidated email
        });
        
        if (shopifyResult.success) {
          if (shopifyResult.existed) {
            console.log('Guest user already existed in Shopify:', user.email);
          } else {
            console.log('Successfully synced new guest user to Shopify:', user.email);
          }
        } else {
          console.error('Failed to sync new guest user to Shopify:', user.email);
        }
      } catch (shopifyError: any) {
        console.error('Error syncing new guest user to Shopify:', shopifyError.message);
        // Don't fail guest creation if Shopify sync fails
      }

      // Step 3: Send Klaviyo welcome event to new guest users (final step)
      try {
        const klaviyoService = new KlaviyoService();
        const result = await klaviyoService.sendTestEmail(user.email, collectorFirstName || 'Friend');
        if (result.success) {
          console.log('Klaviyo welcome event sent successfully to guest user:', user.email, 'Stats:', result.customProperties);
        } else {
          console.error('Failed to send Klaviyo welcome event to guest user:', user.email);
        }
      } catch (klaviyoError) {
        console.error('Error sending Klaviyo welcome event to guest user:', klaviyoError);
        // Don't fail guest creation if Klaviyo fails
      }

      res.json({ 
        success: true, 
        userId: user.id, 
        profileId: profile.id, 
        collectionId: collection.id,
        message: "Guest user and collection created successfully" 
      });
    } catch (error) {
      console.error("Error creating guest user and collection:", error);
      res.status(500).json({ 
        message: "Failed to create guest user and collection",
        error: (error as any)?.message || "Unknown error"
      });
    }
  });

  // Collection routes (specific routes before parameterized ones)
  app.post("/api/collections", async (req, res) => {
    console.log("=== COLLECTION POST ROUTE ENTERED ===");
    console.log("Request received at:", new Date().toISOString());
    console.log("Request headers:", req.headers);
    console.log("Request body:", req.body);
    console.log("Request body type:", typeof req.body);
    console.log("Request body keys:", Object.keys(req.body || {}));
    
    try {
      console.log("=== COLLECTION POST ROUTE HIT ===");
      console.log("Collection creation request body:", JSON.stringify(req.body, null, 2));
      
      // Validate required fields
      const { profileId, itemId } = req.body;
      console.log("Extracted profileId:", profileId, "type:", typeof profileId);
      console.log("Extracted itemId:", itemId, "type:", typeof itemId);
      
      if (!profileId || !itemId) {
        console.error("Missing required fields - profileId:", profileId, "itemId:", itemId);
        return res.status(400).json({ message: "Missing required fields: profileId and itemId" });
      }
      
      // Check if item is exclusive and if it's still available
      console.log("Checking item availability...");
      const item = await storage.getItem(itemId);
      if (!item) {
        console.error("Item not found:", itemId);
        return res.status(404).json({ message: "Item not found" });
      }
      
      console.log("Item details:", { id: item.id, name: item.name, isExclusive: item.isExclusive, quantityAvailable: item.quantityAvailable });
      
      // Check hunt dates - ensure item can only be collected within hunt's active period
      console.log("Checking hunt date validity...");
      const hunt = await storage.getHuntById(item.huntId);
      if (!hunt) {
        console.error("Hunt not found for item:", itemId, "huntId:", item.huntId);
        return res.status(404).json({ message: "Hunt not found for this item" });
      }
      
      const now = new Date();
      
      // Check if hunt has started (if startDate exists)
      if (hunt.startDate) {
        const startDate = new Date(hunt.startDate);
        if (now < startDate) {
          console.log("Hunt has not started yet:", hunt.name, "starts:", startDate);
          return res.status(400).json({ 
            message: `This collection hasn't started yet. It begins on ${startDate.toLocaleDateString()}.`,
            error: "HUNT_NOT_STARTED"
          });
        }
      }
      
      // Check if hunt has ended using 11:59 PM ET logic
      if (hunt.endDate) {
        const endOfDayET = getEndOfDayET(hunt.endDate);
        if (endOfDayET && now > endOfDayET) {
          console.log("Hunt has ended:", hunt.name, "ended at 11:59 PM ET on:", hunt.endDate);
          return res.status(400).json({ 
            message: `This collection has ended. It was available until 11:59 PM ET on ${new Date(hunt.endDate).toLocaleDateString()}.`,
            error: "HUNT_ENDED"
          });
        }
      }
      
      console.log("Hunt date validation passed for:", hunt.name);
      
      if (item.isExclusive && item.quantityAvailable !== null) {
        // Get all existing collections for this item
        const allCollections = await storage.getAllCollections();
        const itemCollections = allCollections.filter(c => c.itemId === itemId);
        const totalCollected = itemCollections.length;
        
        console.log(`Exclusive item availability check - Item: ${item.name}, Available: ${item.quantityAvailable}, Already collected: ${totalCollected}`);
        
        if (totalCollected >= item.quantityAvailable) {
          console.log("Exclusive item no longer available");
          return res.status(409).json({ 
            message: "This exclusive item has already been claimed by all available collectors",
            error: "ITEM_UNAVAILABLE"
          });
        }
        
        console.log(`Exclusive item still available - ${item.quantityAvailable - totalCollected} remaining`);
      }
      
      // Try creating the collection directly
      console.log("Attempting collection creation...");
      const collection = await storage.createCollection(req.body);
      console.log("Collection created successfully:", JSON.stringify(collection, null, 2));
      
      console.log("About to start hunt update process...");
      
      // Get the collected item for use in multiple sections
      const items = await storage.getAllItems();
      const collectedItem = items.find(i => i.id === itemId);
      console.log("Collected item:", collectedItem);
      
      // Update user's current hunt based on the collected item
      try {
        console.log("=== STARTING HUNT UPDATE PROCESS ===");
        console.log("ItemId:", itemId, "ProfileId:", profileId);
        console.log("Total items found:", items.length);
        
        if (collectedItem && collectedItem.huntId) {
          console.log("Item has huntId:", collectedItem.huntId);
          
          // Get the profile to find the user ID
          const profile = await storage.getProfile(profileId);
          console.log("Profile found:", profile);
          
          if (profile) {
            console.log("Updating user", profile.userId, "current hunt to", collectedItem.huntId);
            
            // Use direct Firestore update (same pattern as working updates in this app)
            const { adminDb } = await import("./lib/firestore.js");
            const userRef = adminDb.collection('users').doc(profile.userId.toString());
            
            await userRef.update({
              currentHunt: collectedItem.huntId
            });
            
            console.log("User hunt updated successfully via direct Firestore update");
          } else {
            console.log("No profile found for profileId:", profileId);
          }
        } else {
          console.log("No collected item found or item has no huntId");
        }
      } catch (huntUpdateError) {
        console.error("=== HUNT UPDATE ERROR ===");
        console.error("Error updating user current hunt:", huntUpdateError);
        console.error("Error stack:", (huntUpdateError as any)?.stack);
        // Don't fail the collection creation if hunt update fails
      }
      
      // Update Klaviyo profile properties for collection tracking
      try {
        console.log("=== KLAVIYO COLLECTION PROPERTIES UPDATE START ===");
        
        const profile = await storage.getProfile(profileId);
        if (profile) {
          const user = await storage.getUser(profile.userId);
          if (user?.email && collectedItem && collectedItem.huntId) {
            // Get the hunt for this item
            const huntForKlaviyo = await storage.getHuntById(collectedItem.huntId);
            if (huntForKlaviyo) {
              console.log("Updating Klaviyo collection properties for user:", user.email);
              
              const { klaviyoService } = await import("./lib/klaviyoService.js");
              const result = await klaviyoService.updateCollectionProperties(
                user.email,
                collectedItem,
                huntForKlaviyo,
                profileId
              );
              
              if (result.success) {
                console.log("Klaviyo collection properties updated successfully");
              } else {
                console.error("Failed to update Klaviyo collection properties:", result.error);
              }
            } else {
              console.log("Hunt not found for Klaviyo update - huntId:", collectedItem.huntId);
            }
          } else {
            console.log("Missing required data for Klaviyo update - user email:", user?.email, "item:", !!collectedItem, "huntId:", collectedItem?.huntId);
          }
        }
      } catch (klaviyoError) {
        console.error("=== KLAVIYO COLLECTION PROPERTIES UPDATE ERROR ===");
        console.error("Error updating Klaviyo collection properties:", klaviyoError);
        // Don't fail the collection creation if Klaviyo update fails
      }
      
      // Check if this is the user's first collection and complete any pending referrals
      try {
        console.log("=== REFERRAL CHECK START ===");
        const profile = await storage.getProfile(profileId);
        console.log("Profile for referral check:", profile);
        
        if (profile) {
          // Get all profiles for this user
          const userProfiles = await storage.getProfilesByUser(profile.userId);
          console.log("User profiles count:", userProfiles.length);
          
          // Count total collections across all user's profiles
          let totalCollections = 0;
          for (const userProfile of userProfiles) {
            const profileCollections = await storage.getCollectionsByProfile(userProfile.id);
            console.log(`Profile ${userProfile.id} has ${profileCollections.length} collections`);
            totalCollections += profileCollections.length;
          }
          
          console.log("Total collections across all profiles:", totalCollections);
          
          // If this is the first collection across all profiles
          if (totalCollections === 1) {
            console.log("=== FIRST COLLECTION DETECTED ===");
            console.log("Completing referral for userId:", profile.userId);
            await storage.completeReferral(profile.userId);
            console.log("=== REFERRAL COMPLETION ATTEMPTED ===");
          } else {
            console.log("Not first collection, total collections:", totalCollections);
          }
        } else {
          console.log("No profile found for referral check");
        }
        console.log("=== REFERRAL CHECK END ===");
      } catch (referralError) {
        console.error("Error completing referral:", referralError);
        console.error("Referral error stack:", (referralError as any)?.stack);
        // Don't fail the collection creation if referral completion fails
      }
      
      // Handle reward QR code claiming
      let rewardData = null;
      try {
        const { rewardQRCode } = req.body;
        
        if (rewardQRCode) {
          console.log("=== REWARD QR CODE DETECTED ===");
          console.log("Reward QR Code:", rewardQRCode);
          
          // Get the profile to find the userId
          const profile = await storage.getProfile(profileId);
          if (!profile) {
            console.error("Profile not found for reward claiming:", profileId);
          } else {
            console.log("Claiming reward for userId:", profile.userId, "profileId:", profileId);
            
            // Claim the reward instance
            const claimedReward = await storage.claimRewardInstance(rewardQRCode, profile.userId, profileId);
            
            if (claimedReward) {
              console.log("Reward claimed successfully:", claimedReward.id);
              
              // Get the reward type details
              const rewardType = await storage.getRewardType(claimedReward.rewardTypeId);
              
              if (rewardType) {
                console.log("Reward type details:", rewardType.name);
                rewardData = {
                  rewardTypeName: rewardType.name,
                  rewardDescription: rewardType.description,
                  expirationDate: claimedReward.expirationDate
                };
              }
            } else {
              console.log("Reward instance not found or already claimed");
            }
          }
        }
      } catch (rewardError) {
        console.error("Error claiming reward:", rewardError);
        console.error("Reward error stack:", (rewardError as any)?.stack);
        // Don't fail the collection creation if reward claiming fails
      }
      
      res.json({ ...collection, reward: rewardData });

      // Background leaderboard recalculation - don't block the response
      if (collectedItem?.huntId) {
        setImmediate(async () => {
          try {
            console.log(`Background leaderboard recalculation starting for hunt ${collectedItem.huntId}...`);
            const { calculateAndSaveHuntLeaderboard } = await import("./lib/leaderboardService.js");
            await calculateAndSaveHuntLeaderboard(collectedItem.huntId);
            console.log(`Background leaderboard recalculation completed for hunt ${collectedItem.huntId}`);
          } catch (leaderboardError) {
            console.error("Background leaderboard recalculation failed:", leaderboardError);
          }
        });
      }
    } catch (error) {
      console.error("=== COLLECTION CREATION ERROR ===");
      console.error("Error type:", typeof error);
      console.error("Error message:", (error as any)?.message);
      console.error("Error stack:", (error as any)?.stack);
      console.error("Full error object:", error);
      res.status(400).json({ 
        message: "Invalid collection data",
        error: (error as any)?.message || "Unknown error"
      });
    }
  });

  app.get("/api/collections/:profileId", async (req, res) => {
    try {
      const profileId = parseInt(req.params.profileId);
      const collections = await storage.getCollectionsByProfile(profileId);
      res.json(collections);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Get collections for a specific user's profiles (optimized - scoped to user)
  app.get("/api/collections/user/:firebaseUid", async (req, res) => {
    try {
      const { firebaseUid } = req.params;
      console.log("API Request: GET /collections/user/:firebaseUid for UID:", firebaseUid);
      
      const userCollections = await storage.getCollectionsByFirebaseUid(firebaseUid);
      console.log(`API Response: Found ${userCollections.length} collections for user ${firebaseUid}`);
      
      res.json(userCollections);
    } catch (error) {
      console.error("Error fetching user collections:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/collections", async (req, res) => {
    try {
      const allCollections = await storage.getAllCollections();
      res.json(allCollections);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Admin profiles endpoint
  app.get("/api/admin/profiles", requireAdmin, async (req, res) => {
    try {
      const allProfiles = await storage.getAllProfiles();
      res.json(allProfiles);
    } catch (error) {
      console.error("Get all profiles error:", error);
      res.status(500).json({ message: "Failed to fetch profiles" });
    }
  });

  app.get("/api/collections/pending", async (req, res) => {
    try {
      const pendingCollections = await storage.getPendingCollections();
      res.json(pendingCollections);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/collections/:id/moderate", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { action } = req.body;
      
      if (!["approve", "reject"].includes(action)) {
        return res.status(400).json({ message: "Invalid action" });
      }

      const updatedCollection = await storage.moderateCollection(id, action);
      res.json(updatedCollection);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Hunt completion
  app.post("/api/hunt/complete", async (req, res) => {
    try {
      const { profileId, huntId } = req.body;
      
      // Get collections for this profile
      const collections = await storage.getCollectionsByProfile(profileId);
      const approvedCollections = collections.filter(c => c.photoStatus === "approved");
      
      // Get all items and hunts to determine required completion count
      const items = await storage.getAllItems();
      const hunts = await storage.getAllHunts();
      
      // Determine which hunt we're checking
      const targetHunt = huntId ? hunts.find(h => h.id === huntId) : hunts.find(h => h.isActive) || hunts[0];
      if (!targetHunt) {
        return res.status(400).json({ message: "No hunt found" });
      }
      
      // Skip completion for ongoing collections (hunts without end dates)
      if (!targetHunt.endDate) {
        console.log(`Skipping completion for ongoing collection ${targetHunt.id} (${targetHunt.name}) - no completion emails or raffle entries for ongoing hunts`);
        return res.status(400).json({ 
          message: "Completion not available for ongoing collections",
          huntName: targetHunt.name
        });
      }
      
      // Get non-exclusive items for this hunt only
      const huntItems = items.filter(item => item.huntId === targetHunt.id);
      const nonExclusiveItems = huntItems.filter(item => !item.isExclusive);
      const nonExclusiveItemIds = nonExclusiveItems.map(item => item.id);
      
      // Count approved collections for non-exclusive items in this hunt
      const approvedNonExclusiveCollections = approvedCollections.filter(c => 
        nonExclusiveItemIds.includes(c.itemId)
      );
      
      if (approvedNonExclusiveCollections.length < nonExclusiveItems.length) {
        return res.status(400).json({ 
          message: "Hunt not yet complete",
          required: nonExclusiveItems.length,
          collected: approvedNonExclusiveCollections.length
        });
      }

      // Generate reward code and get profile and user information for emails
      const rewardCode = generateRewardCode();
      const profile = await storage.getProfile(profileId);
      if (profile) {
        // Only create raffle entry if hunt has grand prize enabled
        let raffleEntry = null;
        if (targetHunt.hasGrandPrize) {
          // Check for existing raffle entry to prevent duplicates
          const existingEntries = await storage.getRaffleEntriesByHunt(targetHunt.id);
          const existingEntry = existingEntries.find(entry => 
            entry.profileId === profileId && entry.entryType === "collection_complete"
          );
          
          if (existingEntry) {
            console.log("Raffle entry already exists for profile", profileId, "in hunt", targetHunt.id, "- skipping creation");
            raffleEntry = existingEntry;
          } else {
            raffleEntry = await storage.createRaffleEntry({
              huntId: targetHunt.id,
              profileId,
              userId: profile.userId,
              entryType: "collection_complete",
              validated: false,
            });
            console.log("Raffle entry created for completion - Grand prize enabled for hunt:", targetHunt.id);
          }
        } else {
          console.log("Skipping raffle entry creation - Grand prize disabled for hunt:", targetHunt.id);
        }

        try {
          // Get the user record to access the email address
          const user = await storage.getUser(profile.userId);
          if (user && user.email) {
            // Use the specific hunt that was completed, not just any active hunt
            const huntName = targetHunt?.name || "Scavenger Hunt";
            
            console.log("=== COLLECTION COMPLETION KLAVIYO EVENT ===");
            console.log("Profile:", profile.firstName, profile.lastName);
            console.log("User email:", user.email);
            console.log("Hunt name:", huntName);
            console.log("Hunt has grand prize:", targetHunt.hasGrandPrize);
            console.log("Hunt end date:", targetHunt.endDate);
            
            // Send collection completion event to Klaviyo
            const { klaviyoService } = await import('./lib/klaviyoService');
            
            // Prepare event properties
            const grandPrizeValue = targetHunt.hasGrandPrize ? targetHunt.grandPrizeDescription || "Grand Prize Available" : undefined;
            const collectionEndDate = targetHunt.endDate ? new Date(targetHunt.endDate).toISOString() : undefined;
            
            await klaviyoService.sendCollectionCompletionEvent(
              user.email,
              huntName,
              grandPrizeValue,
              collectionEndDate
            );
            
            console.log("Klaviyo collection completion event sent successfully");
          } else {
            console.error("No user or email found for profile:", profileId);
          }
        } catch (eventError) {
          console.error("Failed to send collection completion event:", eventError);
          // Continue anyway - we have the raffle entry record
        }
      }

      res.json({ rewardCode });
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Fast Pre-computed Leaderboard API
  app.get("/api/leaderboard/:huntId", async (req, res) => {
    try {
      console.log(`Fast Leaderboard API: Called with hunt ID ${req.params.huntId}`);
      
      const huntId = parseInt(req.params.huntId);
      
      if (isNaN(huntId)) {
        return res.status(400).json({ message: "Invalid hunt ID" });
      }

      console.log(`Fast Leaderboard API: Fetching pre-computed data for hunt ${huntId}`);

      // Import leaderboard service
      const { getHuntLeaderboard } = await import('./lib/leaderboardService');
      
      // Get pre-computed leaderboard data (super fast!)
      const leaderboardEntries = await getHuntLeaderboard(huntId, 50);
      
      // Get hunt items for metadata (quick lookup)
      const items = await storage.getAllItems();
      const huntItems = items.filter(item => item.huntId === huntId);
      const nonExclusiveItems = huntItems.filter(item => !item.isExclusive);
      const exclusiveItems = huntItems.filter(item => item.isExclusive);

      // Transform to expected format for compatibility with existing frontend
      // Filter out entries with 0 collections (orphaned/corrupted data)
      const leaderboard = leaderboardEntries
        .filter(entry => entry.totalCollections > 0)
        .map(entry => ({
          id: entry.profileId,
          firstName: entry.profile.firstName,
          lastName: entry.profile.lastName,
          userId: entry.profile.userId,
          regularCount: entry.nonExclusiveCollections,
          exclusiveCount: entry.exclusiveCollections,
          totalCollections: entry.totalCollections,
          totalItems: nonExclusiveItems.length,
          totalExclusiveItems: exclusiveItems.length,
          isComplete: entry.isComplete,
          rank: entry.rank,
          completionDate: entry.completedAt ? entry.completedAt.getTime() : null
        }));

      console.log(`Fast Leaderboard API: Returning ${leaderboard.length} entries in ${Date.now()}ms`);

      res.json({
        leaderboard,
        totalItems: nonExclusiveItems.length,
        totalExclusiveItems: exclusiveItems.length,
        totalParticipants: leaderboard.length
      });

    } catch (error) {
      console.error("Error getting fast leaderboard:", error);
      console.error("Error stack:", error.stack);
      res.status(500).json({ message: "Internal server error", error: error.message });
    }
  });

  // Admin endpoint to populate leaderboards with existing data
  app.post("/api/admin/leaderboard/populate", requireAdmin, async (req, res) => {
    try {
      console.log("Admin leaderboard population: Starting population process");
      
      // Import leaderboard service
      const { calculateHuntLeaderboard, saveHuntLeaderboard } = await import('./lib/leaderboardService');
      
      // Get all hunts
      const hunts = await storage.getAllHunts();
      console.log(`Admin leaderboard population: Found ${hunts.length} hunts`);
      
      const results = [];
      
      for (const hunt of hunts) {
        try {
          console.log(`Admin leaderboard population: Processing hunt ${hunt.id} (${hunt.name})`);
          
          // Calculate leaderboard for this hunt
          const leaderboardEntries = await calculateHuntLeaderboard(hunt.id);
          console.log(`Admin leaderboard population: Calculated ${leaderboardEntries.length} entries for hunt ${hunt.id}`);
          
          // Save leaderboard to Firestore
          if (leaderboardEntries.length > 0) {
            await saveHuntLeaderboard(hunt.id, leaderboardEntries);
            console.log(`Admin leaderboard population: Saved leaderboard for hunt ${hunt.id}`);
            
            results.push({
              huntId: hunt.id,
              huntName: hunt.name,
              entriesCount: leaderboardEntries.length,
              status: 'success'
            });
          } else {
            results.push({
              huntId: hunt.id,
              huntName: hunt.name,
              entriesCount: 0,
              status: 'no_data'
            });
          }
        } catch (error) {
          console.error(`Admin leaderboard population: Error processing hunt ${hunt.id}:`, error);
          results.push({
            huntId: hunt.id,
            huntName: hunt.name,
            entriesCount: 0,
            status: 'error',
            error: error.message
          });
        }
      }
      
      const successCount = results.filter(r => r.status === 'success').length;
      const totalEntries = results.reduce((sum, r) => sum + r.entriesCount, 0);
      
      console.log(`Admin leaderboard population: Completed - ${successCount}/${hunts.length} hunts populated with ${totalEntries} total entries`);
      
      res.json({
        success: true,
        message: `Successfully populated ${successCount} hunt leaderboards with ${totalEntries} total entries`,
        results
      });
      
    } catch (error) {
      console.error("Admin leaderboard population: Failed:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to populate leaderboards", 
        error: error.message 
      });
    }
  });

  // Admin endpoint to cleanup orphaned leaderboard entries (entries with 0 collections)
  app.post("/api/admin/leaderboard/cleanup", requireAdmin, async (req, res) => {
    try {
      console.log("Admin leaderboard cleanup: Starting cleanup of orphaned entries");
      
      const { collections } = await import('./lib/firestore');
      
      // Get all leaderboard entries
      const snapshot = await collections.leaderboards.get();
      console.log(`Admin leaderboard cleanup: Found ${snapshot.docs.length} total leaderboard entries`);
      
      // Find entries with 0 collections
      const orphanedEntries = snapshot.docs.filter(doc => {
        const data = doc.data();
        return data.totalCollections === 0;
      });
      
      console.log(`Admin leaderboard cleanup: Found ${orphanedEntries.length} orphaned entries with 0 collections`);
      
      if (orphanedEntries.length === 0) {
        return res.json({
          success: true,
          message: "No orphaned entries found",
          deletedCount: 0
        });
      }
      
      // Delete orphaned entries in batches
      const batchSize = 500;
      let deletedCount = 0;
      
      for (let i = 0; i < orphanedEntries.length; i += batchSize) {
        const batch = collections.leaderboards.firestore.batch();
        const batchEntries = orphanedEntries.slice(i, i + batchSize);
        
        batchEntries.forEach(doc => {
          batch.delete(doc.ref);
        });
        
        await batch.commit();
        deletedCount += batchEntries.length;
        console.log(`Admin leaderboard cleanup: Deleted batch ${i / batchSize + 1}, total deleted: ${deletedCount}`);
      }
      
      console.log(`Admin leaderboard cleanup: Successfully deleted ${deletedCount} orphaned entries`);
      
      res.json({
        success: true,
        message: `Successfully deleted ${deletedCount} orphaned leaderboard entries`,
        deletedCount
      });
      
    } catch (error) {
      console.error("Admin leaderboard cleanup: Failed:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to cleanup leaderboard entries", 
        error: error.message 
      });
    }
  });

  // Item Leaderboard API - shows which items are most collected within a hunt
  app.get("/api/item-leaderboard/:huntId", async (req, res) => {
    try {
      console.log(`Item Leaderboard API: Called with hunt ID ${req.params.huntId}`);
      
      const huntId = parseInt(req.params.huntId);
      if (isNaN(huntId)) {
        return res.status(400).json({ message: "Invalid hunt ID" });
      }

      // Import the item leaderboard function
      const { calculateItemLeaderboard } = await import('./lib/leaderboardService');
      
      // Calculate item leaderboard on-demand (real-time)
      const itemLeaderboard = await calculateItemLeaderboard(huntId);
      
      console.log(`Item Leaderboard API: Returning ${itemLeaderboard.length} items`);
      
      res.json({
        items: itemLeaderboard,
        totalItems: itemLeaderboard.length,
        huntId: huntId
      });

    } catch (error) {
      console.error('Error getting item leaderboard:', error);
      console.error('Error stack:', error.stack);
      res.status(500).json({ 
        message: "Internal server error", 
        error: error.message 
      });
    }
  });

  // Raffle routes
  app.get("/api/raffle/stats", async (req, res) => {
    try {
      const stats = await storage.getRaffleStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/raffle/winners", async (req, res) => {
    try {
      const winners = await storage.getRaffleWinners();
      res.json(winners);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/raffle/draw", async (req, res) => {
    try {
      const winner = await storage.drawRaffleWinner();
      res.json(winner);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Admin endpoints
  // Admin email testing routes
  app.post('/api/admin/email/test-connection', requireAdmin, async (req, res) => {
    try {
      const { verifyEmailConnection } = await import('./lib/emailService');
      const isConnected = await verifyEmailConnection();
      res.json({ success: isConnected, message: isConnected ? 'Email connection verified' : 'Email connection failed' });
    } catch (error) {
      console.error('Email connection test error:', error);
      res.status(500).json({ error: 'Failed to test email connection' });
    }
  });

  app.post('/api/admin/update-guest-preferences', requireAdmin, async (req, res) => {
    try {
      console.log("Updating guest user email preferences...");
      
      const allUsers = await storage.getAllUsers();
      const guestUsers = allUsers.filter(user => user.status === "new");
      
      console.log(`Found ${guestUsers.length} guest users to check`);
      
      let updatedCount = 0;
      
      for (const user of guestUsers) {
        if (!user.emailPreferences || !user.emailPreferences.hasOwnProperty('announcements')) {
          const updatedPreferences = {
            ...user.emailPreferences,
            announcements: true
          };
          
          await storage.updateUser(user.id, { emailPreferences: updatedPreferences });
          updatedCount++;
          console.log(`Updated user ${user.email} with announcements preference`);
        }
      }
      
      console.log(`Updated ${updatedCount} guest users with announcements preference`);
      
      res.json({ 
        success: true, 
        message: `Updated ${updatedCount} guest users with announcements preference`,
        updatedCount
      });
      
    } catch (error: any) {
      console.error("Error updating guest user preferences:", error);
      res.status(500).json({ 
        success: false, 
        message: error.message || "Failed to update guest user preferences",
        error: error.message
      });
    }
  });

  app.post('/api/admin/email/send-test', requireAdmin, async (req, res) => {
    try {
      const { to } = req.body;
      if (!to) {
        return res.status(400).json({ error: 'Email address is required' });
      }

      const { sendTestEmail } = await import('./lib/emailService');
      const success = await sendTestEmail(to);
      res.json({ success, message: success ? 'Test email sent successfully' : 'Failed to send test email' });
    } catch (error) {
      console.error('Test email sending error:', error);
      res.status(500).json({ error: 'Failed to send test email' });
    }
  });

  app.post('/api/admin/email/test-reward', requireAdmin, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: 'Email address is required' });
      }

      const { sendRewardEmail } = await import('./lib/emailService');
      
      // Create a test profile for the reward email
      const testProfile = {
        id: 999999,
        userId: 999999,
        firstName: 'Test',
        lastName: 'User',
        isSelf: true,
        createdAt: new Date(),
        email: email
      };

      const testRewardCode = 'TEST-REWARD-' + Math.random().toString(36).substr(2, 6).toUpperCase();
      const success = await sendRewardEmail(testProfile as any, testRewardCode);
      
      res.json({ 
        success, 
        message: success ? 'Test reward email sent successfully' : 'Failed to send test reward email',
        rewardCode: testRewardCode
      });
    } catch (error) {
      console.error('Test reward email sending error:', error);
      res.status(500).json({ error: 'Failed to send test reward email' });
    }
  });

  // Email testing endpoints - moved to avoid frontend route conflicts
  app.get('/api/email-test/simple', (req, res) => {
    console.log('Simple test endpoint hit!');
    res.json({ message: 'Simple test working' });
  });

  app.post('/api/email-test/verification', requireAdmin, async (req, res) => {
    try {
      console.log('=== TEST VERIFICATION EMAIL REQUEST ===');
      console.log('Request body:', req.body);
      
      const { email } = req.body;
      if (!email) {
        console.log('Error: No email provided');
        return res.status(400).json({ error: 'Email address is required' });
      }

      console.log('Importing email service...');
      const { sendEmailValidationLink } = await import('./lib/emailService');
      console.log('Email service imported successfully');
      
      // Generate a test verification code
      const testCode = 'TEST-' + Math.random().toString(36).substr(2, 8).toUpperCase();
      
      // For testing purposes, force use of production domain to test delivery
      const baseUrl = 'https://bumpago.com';
      
      console.log('Test verification email - Environment:', process.env.NODE_ENV);
      console.log('Test verification email - Base URL (forced production):', baseUrl);
      console.log('Test verification email - Test code:', testCode);
      console.log('Test verification email - Target email:', email);
      
      console.log('Calling sendEmailValidationLink...');
      const success = await sendEmailValidationLink(email, 'Test', testCode, baseUrl, undefined);
      console.log('Email sending result:', success);
      
      const response = { 
        success, 
        message: success ? 'Test verification email sent successfully' : 'Failed to send test verification email',
        testCode: testCode,
        verificationUrl: `${baseUrl}/api/auth/verify-email-link?code=${testCode}`
      };
      
      console.log('Sending response:', response);
      res.json(response);
    } catch (error) {
      console.error('Test verification email sending error:', error);
      console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      res.status(500).json({ 
        error: 'Failed to send test verification email',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.post('/api/admin/email/test-completion', requireAdmin, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: 'Email address is required' });
      }

      const { sendCollectionCompletionEmail } = await import('./lib/emailService');
      
      // Create a test profile for the collection completion email
      const testProfile = {
        id: 999999,
        userId: 999999,
        firstName: 'Test',
        lastName: 'User',
        isSelf: true,
        createdAt: new Date(),
        email: email
      };

      const testHuntName = 'May Mini Mania';
      const success = await sendCollectionCompletionEmail(testProfile as any, testHuntName);
      
      res.json({ 
        success, 
        message: success ? 'Test collection completion email sent successfully' : 'Failed to send test collection completion email',
        huntName: testHuntName
      });
    } catch (error) {
      console.error('Test collection completion email sending error:', error);
      res.status(500).json({ error: 'Failed to send test collection completion email' });
    }
  });

  // Admin: Manually trigger scheduled item processor
  app.post('/api/admin/process-scheduled-items', requireAdmin, async (req, res) => {
    try {
      console.log('Manual trigger: Processing scheduled items...');
      await processScheduledItemReleases();
      res.json({ success: true, message: 'Scheduled item processing completed' });
    } catch (error) {
      console.error('Error processing scheduled items:', error);
      res.status(500).json({ error: 'Failed to process scheduled items' });
    }
  });

  // Email template management endpoints
  app.get('/api/admin/email/templates', requireAdmin, async (req, res) => {
    try {
      // Get templates from Firestore database only
      const templatesSnapshot = await adminDb.collection('EmailTemplates').get();
      const templates: any = {};
      
      templatesSnapshot.forEach(doc => {
        const data = doc.data();
        const templateKey = data.templateKey;
        if (templateKey) {
          templates[templateKey] = {
            content: data.emailContent || data.contentBody,
            title: data.emailTitle || data.contentTitle,
            preheader: data.emailPreheader || data.contentPreheader,
            displayName: data.templateName || templateKey.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
          };
        }
      });
      
      res.json(templates);
    } catch (error) {
      console.error('Error fetching email templates:', error);
      res.status(500).json({ error: 'Failed to fetch email templates' });
    }
  });

  // Create new email template
  app.post('/api/admin/email/templates', requireAdmin, async (req, res) => {
    try {
      const { templateKey, contentTitle, contentPreheader, contentBody } = req.body;
      
      if (!templateKey || !contentTitle || !contentBody) {
        return res.status(400).json({ error: 'Template key, title, and content are required' });
      }

      // Check if template already exists
      const existingTemplates = await adminDb.collection('EmailTemplates')
        .where('templateKey', '==', templateKey)
        .get();
      
      if (!existingTemplates.empty) {
        return res.status(400).json({ error: 'Template with this key already exists' });
      }

      // Create new template document with consistent field names
      const templateData = {
        templateKey: templateKey,
        templateName: templateKey.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        emailTitle: contentTitle,
        emailPreheader: contentPreheader || '',
        emailContent: contentBody,
        createdAt: new Date().toISOString(),
        lastUpdated: new Date().toISOString()
      };
      
      const docRef = await adminDb.collection('EmailTemplates').add(templateData);
      console.log('Created new email template with ID:', docRef.id);
      
      res.json({ 
        success: true, 
        message: 'Email template created successfully',
        templateId: docRef.id
      });
    } catch (error) {
      console.error('Error creating email template:', error);
      res.status(500).json({ error: 'Failed to create email template' });
    }
  });

  app.post('/api/admin/email/templates/:templateType', requireAdmin, async (req, res) => {
    try {
      const { templateType } = req.params;
      const { content, title, preheader, templateName } = req.body;
      
      if (!content || !title) {
        return res.status(400).json({ error: 'Content and title are required' });
      }

      // Map template keys to display names (fallback if templateName not provided)
      const templateDisplayNames: Record<string, string> = {
        welcome: 'Welcome Email',
        verification: 'Email Verification',
        reward: 'Reward Email', 
        completion: 'Collection Completion'
      };

      // Store template with new schema using templateName field
      const templateData = {
        templateName: templateName || templateDisplayNames[templateType] || templateType,
        templateKey: templateType,
        emailTitle: title,
        emailPreheader: preheader || '',
        emailContent: content,
        lastUpdated: new Date().toISOString()
      };
      
      console.log('Saving template with data:', templateData);
      
      // Check if template already exists
      const existingTemplates = await adminDb.collection('EmailTemplates')
        .where('templateKey', '==', templateType)
        .get();
      
      if (!existingTemplates.empty) {
        // Update existing template
        const existingDoc = existingTemplates.docs[0];
        await existingDoc.ref.update(templateData);
        console.log('Updated existing template with ID:', existingDoc.id);
      } else {
        // Create new template
        const docRef = await adminDb.collection('EmailTemplates').add(templateData);
        console.log('Created new template with ID:', docRef.id);
      }
      
      res.json({ 
        success: true, 
        message: `${templateType} template updated successfully` 
      });
    } catch (error) {
      console.error('Error updating email template:', error);
      res.status(500).json({ error: 'Failed to update email template' });
    }
  });

  // Update existing email template by template name
  app.put('/api/admin/email/templates/:templateName', requireAdmin, async (req, res) => {
    try {
      const templateName = decodeURIComponent(req.params.templateName);
      const { contentTitle, contentPreheader, contentBody } = req.body;
      
      console.log('PUT template update request for:', templateName);
      console.log('Request body:', { contentTitle, contentPreheader, contentBody });
      
      if (!contentTitle || !contentBody) {
        return res.status(400).json({ error: 'Title and content are required' });
      }

      // Find existing template by templateKey (which matches the templateName from the frontend)
      const existingTemplates = await adminDb.collection('EmailTemplates')
        .where('templateKey', '==', templateName)
        .get();
      
      if (existingTemplates.empty) {
        return res.status(404).json({ error: 'Template not found' });
      }

      // Update the template with the correct field names
      const templateData = {
        emailTitle: contentTitle,
        emailPreheader: contentPreheader || '',
        emailContent: contentBody,
        lastUpdated: new Date().toISOString()
      };
      
      console.log('Updating template with data:', templateData);
      
      const existingDoc = existingTemplates.docs[0];
      await existingDoc.ref.update(templateData);
      console.log('Updated template with ID:', existingDoc.id);
      
      res.json({ 
        success: true, 
        message: 'Template updated successfully' 
      });
    } catch (error) {
      console.error('Error updating email template:', error);
      res.status(500).json({ error: 'Failed to update email template' });
    }
  });

  // Delete email template by template key
  app.delete('/api/admin/email/templates/:templateKey', requireAdmin, async (req, res) => {
    try {
      const templateKey = decodeURIComponent(req.params.templateKey);
      
      console.log('DELETE template request for:', templateKey);
      
      // Find the template by templateKey
      const existingTemplates = await adminDb.collection('EmailTemplates')
        .where('templateKey', '==', templateKey)
        .get();
      
      if (existingTemplates.empty) {
        return res.status(404).json({ error: 'Template not found' });
      }
      
      // Delete the template document
      const existingDoc = existingTemplates.docs[0];
      await existingDoc.ref.delete();
      console.log('Deleted template with ID:', existingDoc.id);
      
      res.json({ 
        success: true, 
        message: 'Template deleted successfully' 
      });
    } catch (error) {
      console.error('Error deleting email template:', error);
      res.status(500).json({ error: 'Failed to delete email template' });
    }
  });

  // Klaviyo Integration endpoints
  app.post('/api/admin/klaviyo/test', requireAdmin, async (req, res) => {
    try {
      const { klaviyoService } = await import('./lib/klaviyoService');
      const result = await klaviyoService.testConnection();
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Klaviyo test endpoint error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error occurred while testing Klaviyo connection'
      });
    }
  });

  app.post('/api/admin/klaviyo/send-test-email', requireAdmin, async (req, res) => {
    try {
      const { userEmail, userName } = req.body;
      
      if (!userEmail) {
        return res.status(400).json({
          success: false,
          message: 'User email is required'
        });
      }

      const { klaviyoService } = await import('./lib/klaviyoService');
      const result = await klaviyoService.sendTestEmail(userEmail, userName);
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Klaviyo send test email endpoint error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error occurred while sending test email'
      });
    }
  });

  // Unified template test endpoint
  app.post('/api/admin/email/send-template-test', requireAdmin, async (req, res) => {
    try {
      const { templateType, email } = req.body;
      
      if (!templateType || !email) {
        return res.status(400).json({ error: 'Template type and email are required' });
      }

      // Valid template types
      const validTypes = ['welcome', 'verification', 'reward', 'completion'];
      if (!validTypes.includes(templateType)) {
        return res.status(400).json({ error: 'Invalid template type' });
      }

      let result = false;
      const testFirstName = "Test User";

      switch (templateType) {
        case 'welcome':
          result = await sendWelcomeEmail(email, testFirstName);
          break;
        case 'verification':
          const testCode = 'TEST123456';
          const baseUrl = process.env.NODE_ENV === 'production' ? 'https://bumpago.com' : (process.env.REPL_URL || 'http://localhost:5000');
          result = await sendEmailValidationLink(email, testFirstName, testCode, baseUrl);
          break;
        case 'reward':
          const testProfile = { firstName: testFirstName, lastName: 'User' } as any;
          const testRewardCode = 'TESTREWARD123';
          result = await sendRewardEmail(testProfile, testRewardCode);
          break;
        case 'completion':
          const testHuntName = 'Scoop and Seek';
          result = await sendCollectionCompletionEmailWithUserEmail(email, testFirstName, testHuntName);
          break;
        default:
          return res.status(400).json({ error: 'Unsupported template type' });
      }

      if (result) {
        res.json({ success: true, message: `${templateType} template test email sent successfully` });
      } else {
        res.status(500).json({ error: `Failed to send ${templateType} template test email` });
      }
    } catch (error) {
      console.error('Error sending template test email:', error);
      res.status(500).json({ error: 'Failed to send template test email' });
    }
  });

  // Email validation routes - send proper verification link
  // Unified email validation route - handles all validation email sending
  app.post('/api/auth/send-validation-email', async (req, res) => {
    try {
      const { firebaseUid, email, qrCode } = req.body;
      
      let user;
      if (firebaseUid) {
        user = await storage.getUserByFirebaseUid(firebaseUid);
      } else if (email) {
        const users = await storage.getAllUsers();
        user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
      } else {
        return res.status(400).json({ error: 'Firebase UID or email is required' });
      }

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Generate a new validation code
      const code = await storage.generateEmailValidationCode(user.id);
      const { sendEmailValidationLink } = await import('./lib/emailService');
      
      // Build validation link with host info - use HTTPS for development to avoid email filtering
      const baseUrl = process.env.NODE_ENV === 'production' 
        ? 'https://bumpago.com' 
        : `https://${req.get('host')}`;
      
      console.log('=== UNIFIED EMAIL VALIDATION DEBUG ===');
      console.log('Environment:', process.env.NODE_ENV);
      console.log('Request host:', req.get('host'));
      console.log('Base URL:', baseUrl);
      console.log('User email:', user.email);
      console.log('Validation code:', code);
      
      const success = await sendEmailValidationLink(user.email, user.firstName, code, baseUrl, qrCode);
      if (success) {
        console.log(`✅ Validation email sent to ${user.email}`);
        res.json({ success: true, message: 'Validation email sent successfully' });
      } else {
        console.log(`❌ Failed to send validation email to ${user.email}`);
        res.status(500).json({ error: 'Failed to send validation email' });
      }
    } catch (error) {
      console.error('Send validation email error:', error);
      res.status(500).json({ error: 'Failed to send validation email' });
    }
  });

  // Email validation link route
  app.get('/api/auth/verify-email-link', async (req, res) => {
    try {
      const { code, qr } = req.query;
      if (!code) {
        return res.status(400).json({ error: 'Validation code is required' });
      }

      // Find user by validation code (including expired codes)
      const users = await storage.getAllUsers();
      const user = users.find(u => u.emailValidationCode === code);
      
      if (!user) {
        // Invalid code - redirect to login with expired flag
        const redirectUrl = qr ? `/login?expired=true&qr=${qr}` : '/login?expired=true';
        return res.redirect(redirectUrl);
      }

      const isValid = await storage.validateEmailCode(user.id, code as string);
      if (isValid) {
        // Email verified successfully - redirect to login with success message
        // Users need to log in to access the app after verification
        console.log(`✅ Email verified successfully for ${user.email}`);
        
        if (qr) {
          res.redirect(`/login?emailVerified=true&qr=${qr}`);
        } else {
          res.redirect(`/login?emailVerified=true`);
        }
      } else {
        // Invalid or expired link - automatically send new verification email
        console.log(`🔄 Expired validation code detected for user ${user.email}, generating new verification email...`);
        try {
          const newCode = await storage.generateEmailValidationCode(user.id);
          console.log(`📧 Generated new validation code, sending email to ${user.email}...`);
          const { sendEmailValidationLink } = await import('./lib/emailService');
          
          // Build validation link with host info (same logic as user signup)
          const baseUrl = process.env.NODE_ENV === 'production' 
            ? 'https://bumpago.com' 
            : `https://${req.get('host')}`;
          
          const emailSent = await sendEmailValidationLink(user.email, user.firstName, newCode, baseUrl, qr as string);
          
          if (emailSent) {
            console.log(`✅ New verification email sent to ${user.email} due to expired link`);
          } else {
            console.log(`❌ Failed to send new verification email to ${user.email}`);
          }
        } catch (error) {
          console.error('Error sending new verification email for expired link:', error);
        }
        
        // Redirect to login with expired flag (user will see toast about new email)
        const redirectUrl = qr ? `/login?expired=true&qr=${qr}` : '/login?expired=true';
        res.redirect(redirectUrl);
      }
    } catch (error) {
      console.error('Verify email link error:', error);
      res.status(500).json({ error: 'Failed to verify email link' });
    }
  });

  app.post('/api/auth/verify-email-code', async (req, res) => {
    try {
      const { firebaseUid, code } = req.body;
      if (!firebaseUid || !code) {
        return res.status(400).json({ error: 'Firebase UID and code are required' });
      }

      const user = await storage.getUserByFirebaseUid(firebaseUid);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isValid = await storage.validateEmailCode(user.id, code);
      if (isValid) {
        res.json({ success: true, message: 'Email verified successfully' });
      } else {
        res.status(400).json({ error: 'Invalid or expired code' });
      }
    } catch (error) {
      console.error('Verify email code error:', error);
      res.status(500).json({ error: 'Failed to verify code' });
    }
  });

  // Check if email exists (for signup UX improvement)
  app.post("/api/auth/check-email", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      // Normalize email to lowercase for case-insensitive comparison
      const normalizedEmail = email.toLowerCase().trim();

      // Check if user exists in Firestore by email
      const usersRef = collections.users;
      const snapshot = await usersRef.where('email', '==', normalizedEmail).get();
      
      res.json({ exists: !snapshot.empty });
    } catch (error) {
      console.error("Error checking email:", error);
      res.status(500).json({ message: "Failed to check email" });
    }
  });

  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error("Get all users error:", error);
      res.status(500).json({ message: "Failed to get users" });
    }
  });

  app.post("/api/admin/users", async (req, res) => {
    try {
      console.log("=== USER CREATION DEBUG ===");
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      
      const { firstName, lastName, email, zipcode, roles, status, firebaseUid } = req.body;
      
      if (!firstName || !lastName || !email || !firebaseUid) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Create user in our database with the provided Firebase UID
      const userData = {
        firebaseUid,
        firstName,
        lastName,
        email,
        dateOfBirth: "", // Admin created users don't have date of birth
        zipcode,
        roles: roles || ['participant'],
        status: status || 'active',
        requiresPasswordReset: true, // New users must reset their password
      };

      console.log("Creating user in database:", userData);
      const user = await storage.createUser(userData);
      console.log("User created successfully:", user);
      
      // Step 1: Create Klaviyo profile with external_id (user's Firestore document ID)
      try {
        const klaviyoService = new KlaviyoService();
        const profileResult = await klaviyoService.createProfile(user.email, user.firestoreDocId || user.id.toString());
        if (profileResult.success) {
          console.log('Klaviyo profile created successfully for admin-created user:', user.email, 'Profile ID:', profileResult.profileId);
        } else {
          console.error('Failed to create Klaviyo profile for admin-created user:', user.email, 'Error:', profileResult.error);
        }
      } catch (klaviyoProfileError) {
        console.error('Error creating Klaviyo profile for admin-created user:', klaviyoProfileError);
        // Continue with user creation flow even if Klaviyo profile creation fails
      }
      
      // Step 2: Sync admin-created user to Shopify
      try {
        const shopifyService = getShopifyService();
        const shopifyResult = await shopifyService.syncUserToShopify({
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          zipcode: user.zipcode
        });
        
        if (shopifyResult.success) {
          if (shopifyResult.existed) {
            console.log('Admin-created user already existed in Shopify:', user.email);
          } else {
            console.log('Successfully synced admin-created user to Shopify:', user.email);
          }
        } else {
          console.error('Failed to sync admin-created user to Shopify:', user.email);
        }
      } catch (shopifyError: any) {
        console.error('Error syncing admin-created user to Shopify:', shopifyError.message);
        // Don't fail user creation if Shopify sync fails
      }
      
      // Step 3: Send Klaviyo welcome event to new admin-created users (final step)
      try {
        const klaviyoService = new KlaviyoService();
        const result = await klaviyoService.sendTestEmail(user.email, user.firstName || 'Friend');
        if (result.success) {
          console.log('Klaviyo welcome event sent successfully to admin-created user:', user.email, 'Stats:', result.customProperties);
        } else {
          console.error('Failed to send Klaviyo welcome event to admin-created user:', user.email);
        }
      } catch (klaviyoError) {
        console.error('Error sending Klaviyo welcome event to admin-created user:', klaviyoError);
        // Don't fail user creation if Klaviyo fails
      }
      
      res.json(user);
    } catch (error) {
      console.error("=== USER CREATION ERROR ===");
      console.error("Error details:", error);
      console.error("Error message:", error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ 
        message: "Failed to create user",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.get("/api/admin/locations", requireAdmin, async (req, res) => {
    try {
      const locations = await storage.getAllLocations();
      res.json(locations);
    } catch (error) {
      console.error("Get admin locations error:", error);
      res.status(500).json({ message: "Failed to fetch locations" });
    }
  });

  app.patch("/api/admin/users/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      const user = await storage.updateUser(id, updates);
      res.json(user);
    } catch (error) {
      console.error("Update user error:", error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.put("/api/admin/users/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      console.log(`=== USER UPDATE DEBUG ===`);
      console.log(`Updating user ${id} with:`, JSON.stringify(updates, null, 2));
      
      const user = await storage.updateUser(id, updates);
      console.log("User updated successfully:", JSON.stringify(user, null, 2));
      res.json(user);
    } catch (error: any) {
      console.error("=== USER UPDATE ERROR ===");
      console.error("Error name:", error?.name);
      console.error("Error message:", error?.message);
      console.error("Error stack:", error?.stack);
      console.error("Full error object:", error);
      res.status(400).json({ 
        message: error?.message || "Failed to update user",
        error: error?.toString()
      });
    }
  });

  // Delete user endpoint - removes from both database and Firebase Auth
  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      console.log(`=== USER DELETION DEBUG ===`);
      console.log(`Deleting user with ID: ${id}`);
      
      // Get user details before deletion to get Firebase UID
      const user = await storage.getUser(id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      console.log(`Found user to delete:`, user.email, user.firebaseUid);
      
      // Delete from Firebase Auth if firebaseUid exists
      if (user.firebaseUid) {
        try {
          const { getAuth } = await import('firebase-admin/auth');
          const auth = getAuth();
          await auth.deleteUser(user.firebaseUid);
          console.log(`Successfully deleted user from Firebase Auth: ${user.firebaseUid}`);
        } catch (firebaseError) {
          console.warn(`Failed to delete user from Firebase Auth: ${firebaseError}`);
          // Continue with database deletion even if Firebase deletion fails
        }
      }
      
      // Delete from database
      await storage.deleteUser(id);
      console.log(`Successfully deleted user from database: ${id}`);
      
      res.json({ message: "User deleted successfully" });
    } catch (error: any) {
      console.error("=== USER DELETION ERROR ===");
      console.error("Error:", error);
      res.status(500).json({ 
        message: error?.message || "Failed to delete user"
      });
    }
  });

  // Admin location management endpoints
  app.post("/api/admin/locations", async (req, res) => {
    try {
      console.log("=== LOCATION CREATION DEBUG ===");
      console.log("Raw request body:", JSON.stringify(req.body, null, 2));
      console.log("Request body type:", typeof req.body);
      console.log("Request body keys:", Object.keys(req.body));
      
      const locationData = req.body;
      console.log("About to call storage.createLocation with:", JSON.stringify(locationData, null, 2));
      
      const newLocation = await storage.createLocation(locationData);
      console.log("Location created successfully:", JSON.stringify(newLocation, null, 2));
      res.json(newLocation);
    } catch (error) {
      console.error("=== LOCATION CREATION ERROR ===");
      console.error("Error name:", error?.name);
      console.error("Error message:", error?.message);
      console.error("Error stack:", error?.stack);
      console.error("Full error object:", error);
      res.status(500).json({ message: "Failed to create location" });
    }
  });

  app.put("/api/admin/locations/:locationId", async (req, res) => {
    try {
      const locationId = req.params.locationId;
      const updates = req.body;

      console.log(`Updating location ${locationId} with:`, updates);
      
      const location = await storage.updateLocationById(locationId, updates);
      res.json(location);
    } catch (error) {
      console.error("Update location error:", error);
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  app.delete("/api/admin/locations/:locationId", async (req, res) => {
    try {
      const locationId = req.params.locationId;
      await storage.deleteLocation(locationId);
      res.json({ message: "Location deleted successfully" });
    } catch (error) {
      console.error("Delete location error:", error);
      res.status(500).json({ message: "Failed to delete location" });
    }
  });

  // Update location by document ID (most reliable method)
  app.patch("/api/admin/locations/document/:documentId", async (req, res) => {
    try {
      const documentId = req.params.documentId;
      const updates = req.body;
      
      console.log(`Updating location with document ID: ${documentId}`);
      
      // Update using the actual Firestore document ID
      const docRef = collections.locations.doc(documentId);
      await docRef.update(updates);
      
      // Return the updated document
      const updatedDoc = await docRef.get();
      const data = updatedDoc.data();
      
      res.json({
        id: data?.id || parseInt(documentId),
        documentId: documentId,
        ...data
      });
    } catch (error) {
      console.error("Update location by document ID error:", error);
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  // Special endpoint for updating locations by name when ID is invalid
  // MUST come before the /:id route to avoid conflicts
  app.patch("/api/admin/locations/by-name", async (req, res) => {
    try {
      const updates = req.body;
      
      if (!updates.name) {
        return res.status(400).json({ message: "Location name is required" });
      }
      
      // Use updateLocation with null ID to trigger name-based search
      const location = await storage.updateLocation(null as any, updates);
      res.json(location);
    } catch (error) {
      console.error("Update location by name error:", error);
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  app.patch("/api/admin/locations/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      
      // Let the storage layer handle invalid IDs gracefully
      const location = await storage.updateLocation(id, updates);
      res.json(location);
    } catch (error) {
      console.error("Update location error:", error);
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  // Fix existing location documents by adding proper IDs
  app.post("/api/admin/fix-location-ids", async (req, res) => {
    try {
      if (storage instanceof (await import("./lib/firestoreStorage.js")).FirestoreStorage) {
        const { adminDb } = await import("./lib/firestore.js");
        
        console.log('Fixing location document IDs...');
        
        const locationsRef = adminDb.collection('locations');
        const snapshot = await locationsRef.get();
        
        if (snapshot.empty) {
          return res.json({ message: 'No location documents found', fixed: 0 });
        }
        
        const batch = adminDb.batch();
        let fixCount = 0;
        
        snapshot.forEach((doc: any) => {
          const data = doc.data();
          
          // Only fix documents that don't have a proper numeric ID
          if (!data.id || typeof data.id !== 'number') {
            const newId = Math.floor(Math.random() * 2147483647);
            
            // Update the document with a proper ID
            batch.update(doc.ref, {
              id: newId,
              name: data.name || '',
              address: data.address || '',
              latitude: data.latitude || '',
              longitude: data.longitude || '',
              isActive: data.isActive !== undefined ? data.isActive : true
            });
            
            fixCount++;
            console.log(`  - Fixed location "${data.name}" with new ID: ${newId}`);
          }
        });
        
        if (fixCount > 0) {
          await batch.commit();
          console.log(`Successfully fixed ${fixCount} location documents`);
          res.json({ message: `Successfully fixed ${fixCount} location documents`, fixed: fixCount });
        } else {
          res.json({ message: 'All location documents already have proper IDs', fixed: 0 });
        }
      } else {
        res.json({ message: 'Using in-memory storage, no fix needed', fixed: 0 });
      }
    } catch (error) {
      console.error("Error fixing location IDs:", error);
      res.status(500).json({ error: "Failed to fix location IDs" });
    }
  });

  // Photo upload (mock endpoint)
  app.post("/api/upload", async (req, res) => {
    try {
      // In a real implementation, this would upload to cloud storage
      const mockUrl = `https://example.com/photos/${Date.now()}.jpg`;
      res.json({ url: mockUrl });
    } catch (error) {
      res.status(500).json({ message: "Upload failed" });
    }
  });

  // Content management endpoints - using proper Firestore collection structure
  app.get("/api/content/settings", async (req, res) => {
    try {
      const loginDoc = await adminDb.collection('Content').doc('login').get();
      
      if (loginDoc.exists) {
        const data = loginDoc.data();
        res.json({
          mainImageUrl: data?.mainImageURL || "/src/assets/Untitled design (7).png",
          lastUpdated: data?.lastUpdated || new Date().toISOString()
        });
      } else {
        // Return default settings if no document exists
        const defaultSettings = {
          mainImageUrl: "/src/assets/Untitled design (7).png",
          lastUpdated: new Date().toISOString()
        };
        res.json(defaultSettings);
      }
    } catch (error) {
      console.error("Error fetching content settings:", error);
      res.status(500).json({ message: "Failed to fetch content settings" });
    }
  });

  app.post("/api/content/settings", async (req, res) => {
    try {
      const { mainImageUrl } = req.body;
      
      if (!mainImageUrl) {
        return res.status(400).json({ message: "mainImageUrl is required" });
      }

      const contentData = {
        mainImageURL: mainImageUrl,
        lastUpdated: new Date().toISOString()
      };

      // Save to Firestore using proper collection structure
      await adminDb.collection('Content').doc('login').set(contentData, { merge: true });

      console.log("Content settings updated in Firestore Content/login:", contentData);
      
      res.json({
        mainImageUrl: mainImageUrl,
        lastUpdated: contentData.lastUpdated
      });
    } catch (error) {
      console.error("Error updating content settings:", error);
      res.status(500).json({ message: "Failed to update content settings" });
    }
  });

  app.post("/api/content/main-image", async (req, res) => {
    try {
      // Handle multipart form data for file upload
      const multer = require('multer');
      const upload = multer({ storage: multer.memoryStorage() });
      
      // Use multer middleware
      upload.single('image')(req as any, res, async (err: any) => {
        if (err) {
          console.error("Multer error:", err);
          return res.status(400).json({ message: "File upload error" });
        }

        const file = (req as any).file;
        if (!file) {
          return res.status(400).json({ message: "No file provided" });
        }

        try {
          // Validate file type and size
          const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
          if (!allowedTypes.includes(file.mimetype)) {
            return res.status(400).json({ 
              message: "Invalid file type. Please upload a JPEG, PNG, or WebP image." 
            });
          }

          const maxSize = 5 * 1024 * 1024; // 5MB
          if (file.size > maxSize) {
            return res.status(400).json({ 
              message: "File too large. Maximum size is 5MB." 
            });
          }

          // Convert to base64 data URL for immediate use
          const base64Data = file.buffer.toString('base64');
          const dataUrl = `data:${file.mimetype};base64,${base64Data}`;

          console.log("Successfully processed content image (base64)");
          
          // Update the content settings with the new image URL
          contentSettings.mainImageUrl = dataUrl;
          contentSettings.lastUpdated = new Date().toISOString();
          
          // Return the new image URL
          res.json({ 
            success: true,
            imageUrl: dataUrl,
            message: "Image uploaded successfully"
          });

        } catch (uploadError: any) {
          console.error("Image processing error:", uploadError);
          res.status(500).json({ 
            message: "Failed to process image",
            error: uploadError?.message || "Unknown error"
          });
        }
      });

    } catch (error) {
      console.error("Error uploading main image:", error);
      res.status(500).json({ message: "Failed to upload image" });
    }
  });

  // User activity tracking
  app.post("/api/heartbeat", async (req, res) => {
    try {
      const firebaseUid = req.body.firebaseUid;
      if (!firebaseUid) {
        return res.status(400).json({ message: "Firebase UID required" });
      }
      
      await storage.updateUserActivity(firebaseUid);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating user activity:", error);
      res.status(500).json({ message: "Failed to update user activity" });
    }
  });

  // Get all user-profile combinations for collection moderation
  app.get("/api/admin/user-profiles", requireAdminOrModerator, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      const profiles = await storage.getAllProfiles();
      
      const userProfiles = [];
      
      for (const profile of profiles) {
        const user = users.find(u => u.id === profile.userId);
        if (user) {
          userProfiles.push({
            profileId: profile.id,
            userId: user.id,
            userEmail: user.email,
            profileName: `${profile.firstName} ${profile.lastName}`,
            displayName: `${user.email} - ${profile.firstName} ${profile.lastName}`,
            firstName: profile.firstName,
            lastName: profile.lastName,
            createdAt: profile.createdAt
          });
        }
      }
      
      // Sort by user email, then by profile name
      userProfiles.sort((a, b) => {
        const emailCompare = a.userEmail.localeCompare(b.userEmail);
        if (emailCompare !== 0) return emailCompare;
        return a.profileName.localeCompare(b.profileName);
      });
      
      res.json(userProfiles);
    } catch (error: any) {
      console.error("Error fetching user-profiles:", error);
      res.status(500).json({ message: "Failed to fetch user-profile combinations" });
    }
  });

  // Reports API Routes
  app.get("/api/admin/user-stats", requireAdmin, async (req, res) => {
    try {
      const allUsers = await storage.getAllUsers();
      
      const newUsers = allUsers.filter(user => user.status === 'new').length;
      const activeUsers = allUsers.filter(user => user.status === 'active').length;
      const totalUsers = allUsers.length;
      
      // Calculate users created today using Eastern Time
      const nowEastern = new Date(new Date().toLocaleString("en-US", {timeZone: "America/New_York"}));
      const todayEasternStr = nowEastern.toISOString().split('T')[0]; // YYYY-MM-DD format
      
      const usersCreatedToday = allUsers.filter(user => {
        const userCreatedDate = new Date(user.createdAt);
        // Convert user creation date to Eastern Time
        const userCreatedEasternDate = new Date(userCreatedDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
        const userCreatedEasternStr = userCreatedEasternDate.toISOString().split('T')[0];
        
        return userCreatedEasternStr === todayEasternStr;
      }).length;
      
      console.log(`User stats - Today's date (Eastern): ${todayEasternStr}, Users created today: ${usersCreatedToday}`);
      
      res.json({
        newUsers,
        activeUsers,
        totalUsers,
        usersCreatedToday
      });
    } catch (error: any) {
      console.error("Error fetching user stats:", error);
      res.status(500).json({ message: "Failed to fetch user statistics" });
    }
  });

  app.get("/api/admin/profile-stats", requireAdmin, async (req, res) => {
    try {
      const allProfiles = await storage.getAllProfiles();
      
      const totalProfiles = allProfiles.length;
      
      // Calculate profiles created today using Eastern Time
      const nowEastern = new Date(new Date().toLocaleString("en-US", {timeZone: "America/New_York"}));
      const todayEasternStr = nowEastern.toISOString().split('T')[0]; // YYYY-MM-DD format
      
      const profilesCreatedToday = allProfiles.filter(profile => {
        const profileCreatedDate = new Date(profile.createdAt);
        // Convert profile creation date to Eastern Time
        const profileCreatedEasternDate = new Date(profileCreatedDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
        const profileCreatedEasternStr = profileCreatedEasternDate.toISOString().split('T')[0];
        
        return profileCreatedEasternStr === todayEasternStr;
      }).length;
      
      console.log(`Profile stats - Today's date (Eastern): ${todayEasternStr}, Profiles created today: ${profilesCreatedToday}`);
      
      res.json({
        totalProfiles,
        profilesCreatedToday
      });
    } catch (error: any) {
      console.error("Error fetching profile stats:", error);
      res.status(500).json({ message: "Failed to fetch profile statistics" });
    }
  });

  app.get("/api/admin/active-users", requireAdmin, async (req, res) => {
    try {
      const timeWindowMinutes = parseInt(req.query.timeWindow as string) || 5;
      const activeUsers = await storage.getActiveUsers(timeWindowMinutes);
      
      // Clean up old activity records
      await storage.cleanupInactiveUsers();
      
      res.json({
        activeUsers,
        count: activeUsers.length,
        timeWindowMinutes
      });
    } catch (error: any) {
      console.error("Error fetching active users:", error);
      res.status(500).json({ message: "Failed to fetch active users" });
    }
  });

  app.get("/api/admin/collection-stats", requireAdmin, async (req, res) => {
    try {
      const allCollections = await storage.getAllCollections();
      const allHunts = await storage.getAllHunts();
      const allItems = await storage.getAllItems();
      
      // Group collections by hunt (collections -> items -> hunts)
      const collectionsByHunt = allHunts.map(hunt => {
        const huntItems = allItems.filter(item => item.huntId === hunt.id);
        const huntItemIds = huntItems.map(item => item.id);
        const huntCollections = allCollections.filter(collection => 
          huntItemIds.includes(collection.itemId)
        );
        return {
          huntId: hunt.id,
          huntName: hunt.name,
          collectionsCount: huntCollections.length
        };
      });
      
      res.json({
        totalCollections: allCollections.length,
        collectionsByHunt
      });
    } catch (error: any) {
      console.error("Error fetching collection stats:", error);
      res.status(500).json({ message: "Failed to fetch collection statistics" });
    }
  });

  app.get("/api/admin/daily-collections", requireAdmin, async (req, res) => {
    try {
      const days = parseInt(req.query.days as string) || 30;
      const dailyData = await storage.getDailyCollections(days);
      res.json(dailyData);
    } catch (error: any) {
      console.error("Error fetching daily collections:", error);
      res.status(500).json({ message: "Failed to fetch daily collections data" });
    }
  });

  app.get("/api/admin/hunt-collection-stats/:huntId", requireAdmin, async (req, res) => {
    try {
      const huntId = parseInt(req.params.huntId);
      
      // Get hunt details
      const hunt = await storage.getHuntById(huntId);
      if (!hunt) {
        return res.status(404).json({ message: "Hunt not found" });
      }
      
      // Get all items for this hunt
      const allItems = await storage.getAllItems();
      const huntItems = allItems.filter(item => item.huntId === huntId);
      
      // Separate regular and exclusive items
      const regularItems = huntItems.filter(item => !item.isExclusive);
      const exclusiveItems = huntItems.filter(item => item.isExclusive);
      
      // Get all collections for these items
      const allCollections = await storage.getAllCollections();
      const huntItemIds = huntItems.map(item => item.id);
      const regularItemIds = regularItems.map(item => item.id);
      const huntCollections = allCollections.filter(collection => 
        huntItemIds.includes(collection.itemId)
      );
      
      // Collections for regular items only (for completion calculation)
      const regularCollections = allCollections.filter(collection => 
        regularItemIds.includes(collection.itemId)
      );
      
      // Helper function to convert UTC timestamp to Eastern Time date string
      const toEasternDateString = (utcDate: Date): string => {
        // Convert to Eastern Time (UTC-5 standard, UTC-4 daylight)
        const easternDate = new Date(utcDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
        return easternDate.toISOString().split('T')[0];
      };

      // Calculate daily collections for hunt items (show actual activity regardless of hunt date range)
      const dailyCollections = [];
      
      // Create a map of collections by date
      const collectionsByDate = new Map<string, number>();
      
      huntCollections.forEach((collection, index) => {
        try {
          let collectionDate: Date;
          
          // Handle Firebase Timestamp objects
          if (collection.submittedAt && typeof collection.submittedAt === 'object' && '_seconds' in collection.submittedAt) {
            // Convert Firebase Timestamp to JavaScript Date
            const timestamp = collection.submittedAt as any;
            collectionDate = new Date(timestamp._seconds * 1000);
          } else {
            // Handle regular Date objects or strings
            collectionDate = new Date(collection.submittedAt);
          }
          
          // Skip invalid dates
          if (isNaN(collectionDate.getTime())) {
            return;
          }
          
          // Use Eastern Time date string instead of UTC
          const dateStr = toEasternDateString(collectionDate);
          collectionsByDate.set(dateStr, (collectionsByDate.get(dateStr) || 0) + 1);
        } catch (error) {
          // Skip collections with unparseable dates
        }
      });
      
      // Get the actual date range of collections for this hunt (filter out invalid dates)
      const collectionDates = huntCollections
        .map(c => {
          try {
            let date: Date;
            // Handle Firebase Timestamp objects
            if (c.submittedAt && typeof c.submittedAt === 'object' && '_seconds' in c.submittedAt) {
              const timestamp = c.submittedAt as any;
              date = new Date(timestamp._seconds * 1000);
            } else {
              date = new Date(c.submittedAt);
            }
            return !isNaN(date.getTime()) ? date : null;
          } catch {
            return null;
          }
        })
        .filter(date => date !== null) as Date[];
      
      const actualStartDate = collectionDates.length > 0 ? new Date(Math.min(...collectionDates.map(d => d.getTime()))) : new Date();
      const actualEndDate = collectionDates.length > 0 ? new Date(Math.max(...collectionDates.map(d => d.getTime()))) : new Date();
      
      // Use hunt dates if available, otherwise use actual collection date range
      const startDate = hunt.startDate ? new Date(hunt.startDate) : actualStartDate;
      const endDate = hunt.endDate ? new Date(hunt.endDate) : actualEndDate;
      
      // Extend range to include actual collections if they fall outside hunt dates
      const finalStartDate = collectionDates.length > 0 ? new Date(Math.min(startDate.getTime(), actualStartDate.getTime())) : startDate;
      const finalEndDate = collectionDates.length > 0 ? new Date(Math.max(endDate.getTime(), actualEndDate.getTime())) : endDate;
      
      // Fill in all dates in the extended range (includes actual collection dates)
      // Convert start and end dates to Eastern Time for consistent date generation
      const easternStartDate = new Date(finalStartDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
      const easternEndDate = new Date(finalEndDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
      
      const currentDate = new Date(easternStartDate);
      while (currentDate <= easternEndDate) {
        const dateStr = currentDate.toISOString().split('T')[0];
        dailyCollections.push({
          date: dateStr,
          count: collectionsByDate.get(dateStr) || 0
        });
        currentDate.setDate(currentDate.getDate() + 1);
      }
      
      // Calculate completion distribution (Pareto chart data) - based on regular items only
      const profileCollectionCounts = new Map<number, number>();
      
      // Count collections per profile for regular items only (for completion calculation)
      regularCollections.forEach(collection => {
        const currentCount = profileCollectionCounts.get(collection.profileId) || 0;
        profileCollectionCounts.set(collection.profileId, currentCount + 1);
      });
      
      // Create distribution data
      const completionDistribution = [];
      const distributionMap = new Map<number, number>();
      
      // Count how many profiles have each number of items collected
      Array.from(profileCollectionCounts.entries()).forEach(([profileId, count]) => {
        distributionMap.set(count, (distributionMap.get(count) || 0) + 1);
      });
      
      // Convert to array and sort by items collected (based on regular items only)
      for (let i = 0; i <= regularItems.length; i++) {
        const profileCount = distributionMap.get(i) || 0;
        if (profileCount > 0) {
          completionDistribution.push({
            itemsCollected: i,
            profileCount
          });
        }
      }
      
      // Get all profiles to calculate participation rate
      const allProfiles = await storage.getAllProfiles();
      
      // Calculate actual completion rate: profiles who collected all regular items / profiles who collected at least 1 item
      console.log(`Hunt ${huntId} - Regular items count: ${regularItems.length}`);
      console.log(`Hunt ${huntId} - Profile collection counts:`, Array.from(profileCollectionCounts.entries()));
      
      const profilesWithAllRegularItems = Array.from(profileCollectionCounts.entries())
        .filter(([profileId, count]) => count >= regularItems.length).length;
      const profilesWith3PlusItems = Array.from(profileCollectionCounts.entries())
        .filter(([profileId, count]) => count >= 3).length;
      const totalParticipatingProfiles = profileCollectionCounts.size; // Only profiles who collected at least 1 item
      const totalAllProfiles = allProfiles.length; // All profiles in the system
      const completionRate = totalParticipatingProfiles > 0 ? (profilesWithAllRegularItems / totalParticipatingProfiles) * 100 : 0;
      const participationRate = totalAllProfiles > 0 ? (totalParticipatingProfiles / totalAllProfiles) * 100 : 0;
      const threePlusItemsRate = totalParticipatingProfiles > 0 ? (profilesWith3PlusItems / totalParticipatingProfiles) * 100 : 0;
      
      console.log(`Hunt ${huntId} - Profiles with all regular items: ${profilesWithAllRegularItems}`);
      console.log(`Hunt ${huntId} - Profiles with 3+ items: ${profilesWith3PlusItems}`);
      console.log(`Hunt ${huntId} - Total participating profiles: ${totalParticipatingProfiles}`);
      console.log(`Hunt ${huntId} - Total all profiles: ${totalAllProfiles}`);
      console.log(`Hunt ${huntId} - Completion rate: ${completionRate}%`);
      console.log(`Hunt ${huntId} - Participation rate: ${participationRate}%`);
      console.log(`Hunt ${huntId} - 3+ Items rate: ${threePlusItemsRate}%`);

      res.json({
        huntId,
        huntName: hunt.name,
        totalItems: huntItems.length,
        regularItems: regularItems.length,
        exclusiveItems: exclusiveItems.length,
        totalCollections: huntCollections.length,
        regularCollections: regularCollections.length,
        participationRate: Math.round(participationRate * 100) / 100, // Round to 2 decimal places
        participatingProfiles: totalParticipatingProfiles,
        totalAllProfiles: totalAllProfiles,
        completionRate: Math.round(completionRate * 100) / 100, // Round to 2 decimal places
        profilesCompleted: profilesWithAllRegularItems,
        totalProfiles: totalParticipatingProfiles,
        threePlusItemsRate: Math.round(threePlusItemsRate * 100) / 100, // Round to 2 decimal places
        profilesWith3PlusItems: profilesWith3PlusItems,
        dailyCollections,
        completionDistribution
      });
    } catch (error: any) {
      console.error("Error fetching hunt collection stats:", error);
      res.status(500).json({ message: "Failed to fetch hunt collection statistics" });
    }
  });

  // Collection Validation API Routes
  // NOTE: More specific routes with parameters must come BEFORE general routes
  
  // Create raffle entry for completed profiles
  app.post("/api/admin/raffle-entries", requireAdmin, async (req, res) => {
    try {
      const { profileId, huntId, entryType, validated } = req.body;
      
      console.log("Creating raffle entry:", { profileId, huntId, entryType, validated });
      
      if (!profileId || !huntId || !entryType) {
        return res.status(400).json({ 
          success: false, 
          message: "Profile ID, Hunt ID, and Entry Type are required" 
        });
      }
      
      // Get the profile to find the userId
      const profiles = await storage.getAllProfiles();
      const profile = profiles.find(p => p.id === Number(profileId));
      
      if (!profile) {
        return res.status(400).json({ 
          success: false, 
          message: "Profile not found" 
        });
      }
      
      // Check if entry already exists for this profile and hunt with same entry type
      const existingEntries = await storage.getRaffleEntriesByHunt(Number(huntId));
      const existingEntry = existingEntries.find(entry => 
        entry.profileId === Number(profileId) && 
        entry.entryType === entryType
      );
      
      if (existingEntry) {
        return res.status(400).json({ 
          success: false, 
          message: "Raffle entry already exists for this profile and hunt" 
        });
      }
      
      // Create the raffle entry
      const newEntry = await storage.createRaffleEntry({
        profileId: Number(profileId),
        huntId: Number(huntId),
        userId: profile.userId,
        entryType,
        validated: validated === true
      });
      
      console.log("Raffle entry created successfully:", newEntry);
      
      res.json({ 
        success: true, 
        message: "Raffle entry created successfully",
        entry: newEntry 
      });
      
    } catch (error: any) {
      console.error("Error creating raffle entry:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to create raffle entry", 
        error: error.message 
      });
    }
  });
  
  // Delete raffle entry - MUST come before GET route to avoid conflicts
  app.delete("/api/admin/raffle-entries/:entryId", requireAdmin, async (req, res) => {
    try {
      const { entryId } = req.params;
      console.log("=== DELETE RAFFLE ENTRY REQUEST ===");
      console.log("Entry ID:", entryId);
      console.log("Entry ID type:", typeof entryId);
      
      await storage.deleteRaffleEntry(entryId);
      console.log("Delete operation completed successfully");
      
      res.json({ success: true, message: "Raffle entry deleted successfully" });
      
    } catch (error: any) {
      console.error("Error deleting raffle entry:", error);
      console.error("Error stack:", error?.stack);
      
      // Handle entry not found as a 404 instead of 500
      if (error.message && error.message.includes("not found")) {
        res.status(404).json({ success: false, message: "Raffle entry not found", error: error.message });
      } else {
        res.status(500).json({ success: false, message: "Failed to delete raffle entry", error: error.message });
      }
    }
  });
  
  // Get raffle entries for moderation (grouped by user email) - MOVED HERE to take precedence
  app.get("/api/admin/raffle-entries/:huntId", requireAdmin, async (req, res) => {
    try {
      const { huntId } = req.params;
      console.log("Fetching raffle entries for moderation, hunt ID:", huntId);
      
      // Get all raffle entries for this hunt
      const raffleEntries = await storage.getRaffleEntriesByHunt(Number(huntId));
      console.log("Total raffle entries found:", raffleEntries.length);
      
      // Log validation status breakdown
      const validatedEntries = raffleEntries.filter(entry => entry.validated === true);
      const unvalidatedEntries = raffleEntries.filter(entry => entry.validated === false);
      console.log(`Validation breakdown: ${validatedEntries.length} validated, ${unvalidatedEntries.length} unvalidated`);
      
      // Log unique profiles for debugging
      const uniqueProfiles = new Set();
      raffleEntries.forEach(entry => {
        const profileName = `${entry.profileFirstName || 'Unknown'} ${entry.profileLastName || 'Unknown'}`.trim();
        uniqueProfiles.add(profileName);
      });
      console.log("Unique profiles:", Array.from(uniqueProfiles));
      
      if (raffleEntries.length === 0) {
        console.log("No raffle entries found for hunt", huntId);
        return res.json([]);
      }
      
      // For moderation purposes, prioritize validated entries and show clean summary of unvalidated
      // Group by profile first to avoid overwhelming display with duplicate unvalidated entries
      const profileGroups = new Map();
      
      raffleEntries.forEach(entry => {
        const profileKey = `${entry.profileId}`;
        if (!profileGroups.has(profileKey)) {
          profileGroups.set(profileKey, {
            profileId: entry.profileId,
            profileName: `${entry.profileFirstName || 'Unknown'} ${entry.profileLastName || 'Unknown'}`.trim(),
            userEmail: entry.userEmail || 'Unknown Email',
            validatedEntries: [],
            unvalidatedEntries: []
          });
        }
        
        const group = profileGroups.get(profileKey);
        if (entry.validated === true) {
          group.validatedEntries.push(entry);
        } else {
          group.unvalidatedEntries.push(entry);
        }
      });
      
      // Convert to display entries - show validated entries individually, summarize unvalidated
      const displayEntries = [];
      
      profileGroups.forEach(group => {
        // Show all validated entries (these are important for moderation)
        group.validatedEntries.forEach(entry => {
          displayEntries.push({
            ...entry,
            displayType: 'validated',
            profileName: group.profileName
          });
        });
        
        // Show unvalidated entries as summary (to avoid clutter)
        if (group.unvalidatedEntries.length > 0) {
          const representativeEntry = group.unvalidatedEntries[0];
          displayEntries.push({
            ...representativeEntry,
            displayType: 'unvalidated_summary',
            profileName: group.profileName,
            unvalidatedCount: group.unvalidatedEntries.length
          });
        }
      });
      
      console.log(`Prepared ${displayEntries.length} display entries (${validatedEntries.length} validated, ${profileGroups.size - validatedEntries.length} unvalidated summaries)`);
      
      // Group by userEmail for frontend display
      const userGroups = new Map();
      
      for (const entry of displayEntries) {
        try {
          const userEmail = entry.userEmail || 'Unknown Email';
          
          if (!userGroups.has(userEmail)) {
            userGroups.set(userEmail, {
              userEmail: userEmail,
              userId: entry.userId || 0,
              entries: []
            });
          }
          
          // Add the entry to the user group
          userGroups.get(userEmail).entries.push({
            id: entry.id,
            profileId: entry.profileId,
            profileName: `${entry.profileFirstName || ''} ${entry.profileLastName || ''}`.trim() || 'Unknown Profile',
            entryType: entry.entryType,
            validated: entry.validated,
            timestamp: entry.submittedAt || entry.timestamp
          });
        } catch (error: any) {
          console.error("Error processing raffle entry:", entry.id, error.message);
          // Continue processing other entries
          continue;
        }
      }
      
      // Convert map to array and sort by email
      const groupedEntries = Array.from(userGroups.values())
        .sort((a, b) => a.userEmail.localeCompare(b.userEmail));
      
      res.json(groupedEntries);
      
    } catch (error: any) {
      console.error("Error getting raffle entries:", error);
      res.status(500).json({ message: "Failed to get raffle entries" });
    }
  });

  app.get("/api/admin/raffle-entries", requireAdmin, async (req, res) => {
    try {
      const { huntId } = req.query;
      console.log("Raffle entries request - huntId:", huntId);
      
      if (huntId) {
        const entries = await storage.getRaffleEntriesByHunt(Number(huntId));
        console.log("Returning filtered raffle entries for hunt:", huntId, "count:", entries.length);
        res.json(entries);
      } else {
        const entries = await storage.getAllRaffleEntries();
        console.log("Returning all raffle entries, count:", entries.length);
        res.json(entries);
      }
    } catch (error: any) {
      console.error("Error fetching raffle entries:", error);
      res.status(500).json({ message: "Failed to fetch raffle entries" });
    }
  });

  app.patch("/api/admin/raffle-entries/:id/validate", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { validated } = req.body;
      
      const updatedEntry = await storage.updateRaffleEntry(id, { validated });
      res.json(updatedEntry);
    } catch (error: any) {
      console.error("Error updating raffle entry validation:", error);
      res.status(500).json({ message: "Failed to update validation status" });
    }
  });

  // Add announcements preference to existing users
  app.post("/api/admin/migrate-announcements-preference", requireAdmin, async (req, res) => {
    try {
      console.log('🔍 Starting migration: Adding announcements preference to existing users...');
      
      // Get all users
      const users = await storage.getAllUsers();
      let updatedCount = 0;
      let skippedCount = 0;
      
      for (const user of users) {
        const emailPrefs = user.emailPreferences;
        
        // Check if user already has announcements preference
        if (!emailPrefs || typeof emailPrefs !== 'object' || (emailPrefs as any).announcements === undefined) {
          console.log(`📝 Updating user ${user.firstName} ${user.lastName} (${user.email})`);
          
          // Prepare updated email preferences
          const updatedPrefs = {
            ...emailPrefs,
            announcements: true // Default to opted in for existing users
          };
          
          // Update the user
          await storage.updateUser(user.id, {
            emailPreferences: updatedPrefs
          });
          
          updatedCount++;
        } else {
          console.log(`✅ User ${user.firstName} ${user.lastName} already has announcements preference`);
          skippedCount++;
        }
      }
      
      console.log('\n=== MIGRATION COMPLETE ===');
      console.log(`✅ Updated: ${updatedCount} users`);
      console.log(`⏭️  Skipped: ${skippedCount} users (already had preference)`);
      console.log(`📊 Total users processed: ${updatedCount + skippedCount}`);
      
      res.json({
        success: true,
        message: "Migration completed successfully",
        updated: updatedCount,
        skipped: skippedCount,
        total: updatedCount + skippedCount
      });
      
    } catch (error) {
      console.error('❌ Error during migration:', error);
      res.status(500).json({ message: "Migration failed", error: error.message });
    }
  });

  // Bulk announcement email endpoint
  app.post("/api/admin/email/send-announcement", requireAdmin, async (req, res) => {
    try {
      const { templateType } = req.body;
      
      if (!templateType) {
        return res.status(400).json({ message: "Template type is required" });
      }

      console.log(`Sending bulk announcement with template: ${templateType}`);

      // Get all active and new users who have opted in to announcements
      const users = await storage.getAllUsers();
      const eligibleUsers = users.filter(user => {
        // Filter for active and new users with email addresses
        if ((user.status !== 'active' && user.status !== 'new') || !user.email) {
          return false;
        }
        
        // Check if user has opted in to announcements
        const emailPrefs = user.emailPreferences;
        if (!emailPrefs || typeof emailPrefs !== 'object') {
          // If no preferences set, exclude from announcements
          return false;
        }
        
        // Check announcements preference specifically - must be explicitly true
        return (emailPrefs as any).announcements === true;
      });
      
      console.log(`Found ${eligibleUsers.length} users (active and new) who have opted in to announcements`);

      let sentCount = 0;
      let failedCount = 0;

      // Send emails to all eligible users
      for (const user of eligibleUsers) {
        try {
          const emailSent = await emailService.sendAnnouncementEmail(user.email, user.firstName, templateType);
          
          if (emailSent) {
            sentCount++;
            console.log(`✅ Announcement sent to ${user.email}`);
          } else {
            failedCount++;
            console.log(`❌ Failed to send announcement to ${user.email}`);
          }
        } catch (emailError) {
          failedCount++;
          console.error(`Error sending announcement to ${user.email}:`, emailError);
        }
      }

      console.log(`Bulk announcement complete - Sent: ${sentCount}, Failed: ${failedCount}`);

      res.json({ 
        message: `Announcement sent to ${sentCount} users`,
        sentCount,
        failedCount,
        totalUsers: eligibleUsers.length
      });
    } catch (error: any) {
      console.error("Bulk announcement error:", error);
      res.status(500).json({ message: "Failed to send announcement emails" });
    }
  });

  // Grand Prize Winner API Routes
  app.get("/api/admin/grand-prize-winners", requireAdmin, async (req, res) => {
    try {
      const { huntId } = req.query;
      
      if (huntId) {
        const winners = await storage.getGrandPrizeWinnersByHunt(Number(huntId));
        res.json(winners);
      } else {
        const winners = await storage.getAllGrandPrizeWinners();
        res.json(winners);
      }
    } catch (error: any) {
      console.error("Error fetching grand prize winners:", error);
      res.status(500).json({ message: "Failed to fetch grand prize winners" });
    }
  });

  // Clear winners for testing (admin only)
  app.delete("/api/admin/grand-prize-winners/:huntId", requireAdmin, async (req, res) => {
    try {
      const { huntId } = req.params;
      const winners = await storage.getGrandPrizeWinnersByHunt(Number(huntId));
      
      if (winners.length === 0) {
        return res.json({ message: "No winners found to clear", cleared: 0 });
      }
      
      // Clear winners from database
      for (const winner of winners) {
        await storage.deleteGrandPrizeWinner(winner.id);
      }
      
      res.json({ 
        message: `Cleared ${winners.length} winner(s) for hunt ${huntId}`,
        cleared: winners.length 
      });
    } catch (error: any) {
      console.error("Error clearing grand prize winners:", error);
      res.status(500).json({ message: "Failed to clear grand prize winners" });
    }
  });

  app.post("/api/admin/grand-prize-winners/select", requireAdmin, async (req: any, res: any) => {
    try {
      const { huntId } = req.body;
      const selectedBy = req.user?.id || 1023798239; // Default to admin user ID for now
      
      if (!huntId) {
        return res.status(400).json({ message: "Hunt ID is required" });
      }
      
      // Check if a winner has already been selected for this hunt
      const existingWinners = await storage.getGrandPrizeWinnersByHunt(Number(huntId));
      if (existingWinners.length > 0) {
        return res.status(400).json({ 
          message: "A grand prize winner has already been selected for this hunt",
          existingWinner: existingWinners[0]
        });
      }
      
      const result = await storage.selectGrandPrizeWinner(Number(huntId), selectedBy);
      
      if (!result.winner) {
        return res.status(400).json({ 
          message: "No eligible profiles found for grand prize selection",
          totalEligibleEntries: result.totalEligibleEntries
        });
      }
      
      res.json({
        success: true,
        winner: result.winner,
        totalEligibleEntries: result.totalEligibleEntries,
        eligibleEntries: result.eligibleEntries
      });
      
    } catch (error: any) {
      console.error("Error selecting grand prize winner:", error);
      console.error("Error stack:", error?.stack);
      console.error("Error message:", error?.message);
      res.status(500).json({ 
        message: "Failed to select grand prize winner",
        error: error?.message || "Unknown error",
        stack: error?.stack || "No stack trace available"
      });
    }
  });





  app.get("/api/admin/grand-prize-eligibility/:huntId", requireAdmin, async (req, res) => {
    try {
      const { huntId } = req.params;
      
      // Get all raffle entries for this hunt
      const raffleEntries = await storage.getRaffleEntriesByHunt(Number(huntId));
      
      // Filter for validated entries only
      const validatedEntries = raffleEntries.filter(entry => entry.validated === true);
      
      // Group by profileId to determine eligibility
      const profileEntries = new Map();
      validatedEntries.forEach(entry => {
        if (!profileEntries.has(entry.profileId)) {
          profileEntries.set(entry.profileId, []);
        }
        profileEntries.get(entry.profileId).push(entry);
      });
      
      // Find profiles that have validated collection_complete entries (eligible profiles)
      const eligibleProfiles = [];
      const eligibleEntries = [];
      
      for (const [profileId, entries] of profileEntries) {
        const hasValidatedCompletion = entries.some(entry => 
          entry.entryType === 'collection_complete' && entry.validated === true
        );
        
        if (hasValidatedCompletion) {
          // Get profile information
          const profile = await storage.getProfile(Number(profileId));
          if (profile) {
            // Count entry types
            const entryTypeCounts = entries.reduce((acc, entry) => {
              acc[entry.entryType] = (acc[entry.entryType] || 0) + 1;
              return acc;
            }, {} as Record<string, number>);
            
            // Format entry types for display
            const entryTypeDisplay = Object.entries(entryTypeCounts)
              .map(([type, count]) => {
                const displayType = type === 'collection_complete' ? 'Collection Complete' : 
                                   type === 'referral_bonus' ? 'Referral' : type;
                return `${count} - ${displayType}`;
              })
              .join(', ');
            
            eligibleProfiles.push({
              profileId: Number(profileId),
              profileName: `${profile.firstName} ${profile.lastName}`,
              entryCount: entries.length,
              entryTypeDisplay,
              entries: entries
            });
            eligibleEntries.push(...entries);
          }
        }
      }
      
      res.json({
        totalValidatedEntries: validatedEntries.length,
        eligibleProfiles: eligibleProfiles.length,
        totalEligibleEntries: eligibleEntries.length,
        profiles: eligibleProfiles
      });
      
    } catch (error: any) {
      console.error("Error getting grand prize eligibility:", error);
      res.status(500).json({ message: "Failed to get eligibility information" });
    }
  });

  // Data cleanup routes - check only (dry run)
  app.get('/api/admin/cleanup/check-orphaned-collections', requireAdmin, async (req: any, res: any) => {
    try {
      console.log("Checking orphaned collections...");
      
      // Get all collections
      const collections = await storage.getAllCollections();
      console.log(`Found ${collections.length} total collections`);
      
      // Get all profiles to check against
      const profiles = await storage.getAllProfiles();
      console.log(`Found ${profiles.length} total profiles`);
      
      // Debug profile data structure
      if (profiles.length > 0) {
        console.log("Sample profile structure:", {
          id: profiles[0].id,
          idType: typeof profiles[0].id,
          keys: Object.keys(profiles[0])
        });
      }
      
      // Debug collection data structure
      if (collections.length > 0) {
        console.log("Sample collection structure:", {
          id: collections[0].id,
          profileId: collections[0].profileId,
          profileIdType: typeof collections[0].profileId,
          keys: Object.keys(collections[0])
        });
      }
      
      // Create a set of valid profile IDs (ensure consistent data types)
      const profileIds = new Set(profiles.map(p => Number(p.id)));
      console.log("Valid profile IDs:", Array.from(profileIds).slice(0, 10)); // Log first 10 for debugging
      console.log("Profile IDs set size:", profileIds.size);
      
      // Find orphaned collections (collections with profile IDs that don't exist)
      let orphanedCount = 0;
      const orphanedCollections = collections.filter(collection => {
        const collectionProfileId = Number(collection.profileId);
        const isOrphaned = !profileIds.has(collectionProfileId);
        
        if (orphanedCount < 5) { // Only log first 5 for debugging
          console.log(`Collection ${collection.id}: profileId=${collectionProfileId}, exists=${profileIds.has(collectionProfileId)}, orphaned=${isOrphaned}`);
          orphanedCount++;
        }
        
        return isOrphaned;
      });
      
      console.log(`Found ${orphanedCollections.length} orphaned collections out of ${collections.length} total`);
      
      res.json({
        success: true,
        message: `Found ${orphanedCollections.length} orphaned collections`,
        orphanedFound: orphanedCollections.length,
        totalCollections: collections.length
      });
      
    } catch (error: any) {
      console.error("Check orphaned collections error:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to check orphaned collections",
        error: error.message 
      });
    }
  });

  app.get('/api/admin/cleanup/check-orphaned-profiles', requireAdmin, async (req: any, res: any) => {
    try {
      console.log("Checking orphaned profiles...");
      
      // Get all profiles
      const profiles = await storage.getAllProfiles();
      console.log(`Found ${profiles.length} total profiles`);
      
      // Get all users to check against
      const users = await storage.getAllUsers();
      console.log(`Found ${users.length} total users`);
      
      // Create a set of valid user IDs (ensure consistent data types)
      const userIds = new Set(users.map(u => Number(u.id)));
      console.log("Valid user IDs:", Array.from(userIds).slice(0, 10)); // Log first 10 for debugging
      
      // Find orphaned profiles (profiles with user IDs that don't exist)
      const orphanedProfiles = profiles.filter(profile => {
        const profileUserId = Number(profile.userId);
        const isOrphaned = !userIds.has(profileUserId);
        if (isOrphaned) {
          console.log(`Profile ${profile.id} is orphaned - user ID ${profileUserId} not found`);
        }
        return isOrphaned;
      });
      
      console.log(`Found ${orphanedProfiles.length} orphaned profiles out of ${profiles.length} total`);
      
      // Return detailed profile information for the confirmation modal
      const orphanedProfileDetails = orphanedProfiles.map(profile => ({
        id: profile.id,
        firstName: profile.firstName || 'Unknown',
        lastName: profile.lastName || 'Unknown',
        userId: profile.userId
      }));
      
      res.json({
        success: true,
        message: `Found ${orphanedProfiles.length} orphaned profiles`,
        orphanedFound: orphanedProfiles.length,
        totalProfiles: profiles.length,
        orphanedProfiles: orphanedProfileDetails
      });
      
    } catch (error: any) {
      console.error("Check orphaned profiles error:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to check orphaned profiles",
        error: error.message 
      });
    }
  });

  // Data cleanup routes - actual deletion
  app.post('/api/admin/cleanup/orphaned-collections', requireAdmin, async (req: any, res: any) => {
    try {
      console.log("Starting orphaned collections cleanup...");
      
      // Get all collections
      const collections = await storage.getAllCollections();
      console.log(`Found ${collections.length} total collections`);
      
      // Get all profiles to check against
      const profiles = await storage.getAllProfiles();
      console.log(`Found ${profiles.length} total profiles`);
      
      // Create a set of valid profile IDs (ensure consistent data types)
      const profileIds = new Set(profiles.map(p => Number(p.id)));
      console.log("Valid profile IDs:", Array.from(profileIds).slice(0, 10)); // Log first 10 for debugging
      
      // Find orphaned collections (collections with profile IDs that don't exist)
      const orphanedCollections = collections.filter(collection => {
        const collectionProfileId = Number(collection.profileId);
        const isOrphaned = !profileIds.has(collectionProfileId);
        if (isOrphaned) {
          console.log(`Collection ${collection.id} is orphaned - profile ID ${collectionProfileId} not found`);
        }
        return isOrphaned;
      });
      
      console.log(`Found ${orphanedCollections.length} orphaned collections out of ${collections.length} total`);
      
      let deletedCount = 0;
      
      // Delete orphaned collections
      for (const collection of orphanedCollections) {
        try {
          await storage.deleteCollection(collection.id);
          deletedCount++;
          console.log(`Deleted orphaned collection ${collection.id} (profile ${Number(collection.profileId)} not found)`);
        } catch (error: any) {
          console.error(`Failed to delete collection ${collection.id}:`, error.message);
        }
      }
      
      console.log(`Cleanup completed. Deleted ${deletedCount} orphaned collections`);
      
      res.json({
        success: true,
        message: `Successfully removed ${deletedCount} orphaned collections`,
        deletedCount,
        totalCollections: collections.length,
        orphanedFound: orphanedCollections.length
      });
      
    } catch (error: any) {
      console.error("Orphaned collections cleanup error:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to cleanup orphaned collections",
        error: error.message 
      });
    }
  });

  app.post('/api/admin/cleanup/orphaned-profiles', requireAdmin, async (req: any, res: any) => {
    try {
      console.log("Starting orphaned profiles cleanup...");
      
      // Get all profiles
      const profiles = await storage.getAllProfiles();
      console.log(`Found ${profiles.length} total profiles`);
      
      // Get all users to check against
      const users = await storage.getAllUsers();
      console.log(`Found ${users.length} total users`);
      
      // Create a set of valid user IDs (ensure consistent data types)
      const userIds = new Set(users.map(u => Number(u.id)));
      console.log("Valid user IDs:", Array.from(userIds).slice(0, 10)); // Log first 10 for debugging
      
      // Find orphaned profiles (profiles with user IDs that don't exist)
      const orphanedProfiles = profiles.filter(profile => {
        const profileUserId = Number(profile.userId);
        const isOrphaned = !userIds.has(profileUserId);
        if (isOrphaned) {
          console.log(`Profile ${profile.id} is orphaned - user ID ${profileUserId} not found`);
        }
        return isOrphaned;
      });
      
      console.log(`Found ${orphanedProfiles.length} orphaned profiles out of ${profiles.length} total`);
      
      let deletedCount = 0;
      
      // Delete orphaned profiles
      for (const profile of orphanedProfiles) {
        try {
          await storage.deleteProfile(profile.id);
          deletedCount++;
          console.log(`Deleted orphaned profile ${profile.id} (user ${Number(profile.userId)} not found)`);
        } catch (error: any) {
          console.error(`Failed to delete profile ${profile.id}:`, error.message);
        }
      }
      
      console.log(`Cleanup completed. Deleted ${deletedCount} orphaned profiles`);
      
      res.json({
        success: true,
        message: `Successfully removed ${deletedCount} orphaned profiles`,
        deletedCount,
        totalProfiles: profiles.length,
        orphanedFound: orphanedProfiles.length
      });
      
    } catch (error: any) {
      console.error("Orphaned profiles cleanup error:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to cleanup orphaned profiles",
        error: error.message 
      });
    }
  });

  // Collection Moderation API Routes
  app.get("/api/admin/collections/detailed", requireAdminOrModerator, async (req, res) => {
    try {
      const { huntId, itemId } = req.query;
      console.log("Fetching detailed collections for moderation...", { huntId, itemId });
      
      // Convert query params to numbers
      const huntIdNum = huntId ? parseInt(huntId as string) : undefined;
      const itemIdNum = itemId ? parseInt(itemId as string) : undefined;
      
      // Get collections with database-level filtering
      const collectionsWithDetails = await storage.getCollectionsWithDetails(huntIdNum, itemIdNum);
      
      res.json(collectionsWithDetails);
    } catch (error: any) {
      console.error("Error fetching detailed collections:", error);
      res.status(500).json({ message: "Failed to fetch collections" });
    }
  });

  app.delete("/api/admin/collections/:id", requireAdminOrModerator, async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`Deleting collection ${id}...`);
      
      // Delete the collection using string ID (Firestore document ID)
      await storage.deleteCollection(id);
      
      res.json({ success: true, message: "Collection deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting collection:", error);
      res.status(500).json({ message: "Failed to delete collection" });
    }
  });

  // Email Job API Routes
  app.get("/api/admin/email-jobs", requireAdmin, async (req, res) => {
    try {
      const jobs = await getAllEmailJobs();
      res.json(jobs);
    } catch (error: any) {
      console.error("Error fetching email jobs:", error);
      res.status(500).json({ message: "Failed to fetch email jobs" });
    }
  });

  app.post("/api/admin/email-jobs", requireAdmin, async (req, res) => {
    try {
      const { templateKey, templateName, scheduledAt } = req.body;
      
      if (!templateKey || !templateName || !scheduledAt) {
        return res.status(400).json({ message: "templateKey, templateName, and scheduledAt are required" });
      }

      const scheduledDate = new Date(scheduledAt);
      if (isNaN(scheduledDate.getTime())) {
        return res.status(400).json({ message: "Invalid scheduledAt date" });
      }

      const job = await createEmailJob(templateKey, templateName, scheduledDate);
      res.json(job);
    } catch (error: any) {
      console.error("Error creating email job:", error);
      res.status(500).json({ message: "Failed to create email job" });
    }
  });

  app.put("/api/admin/email-jobs/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { templateKey, templateName, scheduledAt } = req.body;
      const emailJobsCollection = collections.emailJobs;
      
      if (!templateKey || !templateName || !scheduledAt) {
        return res.status(400).json({ message: "templateKey, templateName, and scheduledAt are required" });
      }

      const scheduledDate = new Date(scheduledAt);
      if (isNaN(scheduledDate.getTime())) {
        return res.status(400).json({ message: "Invalid scheduledAt date" });
      }

      // Only allow editing of scheduled jobs
      const jobDoc = await emailJobsCollection.doc(id).get();
      if (!jobDoc.exists) {
        return res.status(404).json({ message: "Email job not found" });
      }
      
      const jobData = jobDoc.data();
      if (jobData?.status !== 'scheduled') {
        return res.status(400).json({ message: "Can only edit scheduled jobs" });
      }

      // Update the job
      const updatedJobData = {
        ...jobData,
        templateKey,
        templateName,
        scheduledAt: scheduledDate,
        updatedAt: new Date()
      };

      await emailJobsCollection.doc(id).update(updatedJobData);
      
      // Broadcast update to WebSocket clients
      broadcastEmailJobUpdate({ id, ...updatedJobData });
      
      res.json({ success: true, message: "Email job updated successfully", job: updatedJobData });
    } catch (error: any) {
      console.error("Error updating email job:", error);
      res.status(500).json({ message: "Failed to update email job" });
    }
  });

  app.delete("/api/admin/email-jobs/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const emailJobsCollection = collections.emailJobs;
      
      // Only allow deletion of scheduled jobs
      const jobDoc = await emailJobsCollection.doc(id).get();
      if (!jobDoc.exists) {
        return res.status(404).json({ message: "Email job not found" });
      }
      
      const jobData = jobDoc.data();
      if (jobData?.status !== 'scheduled') {
        return res.status(400).json({ message: "Can only delete scheduled jobs" });
      }

      await emailJobsCollection.doc(id).delete();
      
      // Broadcast deletion to WebSocket clients
      broadcastEmailJobUpdate({ id, deleted: true });
      
      res.json({ success: true, message: "Email job deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting email job:", error);
      res.status(500).json({ message: "Failed to delete email job" });
    }
  });

  // Referral routes
  app.get("/api/referrals/code/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const referralCode = await storage.generateReferralCode(userId);
      res.json({ referralCode });
    } catch (error) {
      console.error("Error generating referral code:", error);
      res.status(500).json({ message: "Failed to generate referral code" });
    }
  });

  app.post("/api/referrals/check", async (req, res) => {
    try {
      const { email, referralCode } = req.body;
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.json({ 
          canRefer: false, 
          reason: "User already exists" 
        });
      }
      
      // Validate referral code
      const referrer = await storage.getUserByReferralCode(referralCode);
      if (!referrer) {
        return res.json({ 
          canRefer: false, 
          reason: "Invalid referral code" 
        });
      }
      
      res.json({ 
        canRefer: true, 
        referrerId: referrer.id 
      });
    } catch (error) {
      console.error("Error checking referral:", error);
      res.status(500).json({ message: "Failed to check referral" });
    }
  });

  app.post("/api/referrals/create", async (req, res) => {
    try {
      const { referrerUserId, referredUserId } = req.body;
      
      // Set expiration to 30 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30);
      
      const referral = await storage.createReferral({
        referrerUserId,
        referredUserId,
        status: 'pending',
        expiresAt
      });
      
      res.json(referral);
    } catch (error) {
      console.error("Error creating referral:", error);
      res.status(500).json({ message: "Failed to create referral" });
    }
  });

  app.get("/api/referrals/stats/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const stats = await storage.getReferralStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Error getting referral stats:", error);
      res.status(500).json({ message: "Failed to get referral stats" });
    }
  });

  // Admin endpoint to get all referrals with stats
  app.get("/api/admin/referrals", requireAdmin, async (req, res) => {
    try {
      const allReferrals = await storage.getAllReferrals();
      const stats = await storage.getAdminReferralStats();
      
      res.json({
        referrals: allReferrals,
        stats
      });
    } catch (error) {
      console.error("Error getting admin referrals:", error);
      res.status(500).json({ message: "Failed to get admin referrals" });
    }
  });

  // Enhanced Collection Moderation API endpoints
  
  // Get all users with email search
  app.get('/api/admin/users', requireAdmin, async (req: any, res: any) => {
    try {
      const users = await storage.getAllUsers();
      const userList = users.map(user => ({
        id: user.id,
        email: user.email,
        firstName: user.firstName || '',
        lastName: user.lastName || ''
      }));
      res.json(userList);
    } catch (error: any) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Get profiles for a specific user
  app.get('/api/admin/users/:userId/profiles', requireAdmin, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      const profiles = await storage.getProfilesByUser(parseInt(userId));
      res.json(profiles);
    } catch (error: any) {
      console.error("Error fetching user profiles:", error);
      res.status(500).json({ message: "Failed to fetch user profiles" });
    }
  });

  // Get items and collection status for a profile in a specific hunt
  app.get('/api/admin/profiles/:profileId/hunt/:huntId/items', requireAdminOrModerator, async (req: any, res: any) => {
    try {
      const { profileId, huntId } = req.params;
      const profileIdNum = parseInt(profileId);
      const huntIdNum = parseInt(huntId);
      
      // Get all items for this hunt
      const allItems = await storage.getAllItems();
      const huntItems = allItems.filter(item => item.huntId === huntIdNum);
      
      // Get collections for this profile
      const profileCollections = await storage.getCollectionsByProfile(profileIdNum);
      const collectedItemIds = new Set(profileCollections.map(c => c.itemId));
      
      // Combine item data with collection status
      const itemsWithStatus = huntItems.map(item => {
        const collection = profileCollections.find(c => c.itemId === item.id);
        return {
          ...item,
          isCollected: collectedItemIds.has(item.id),
          collectionDate: collection?.submittedAt || null,
          collectionId: collection?.id || null
        };
      });
      
      res.json(itemsWithStatus);
    } catch (error: any) {
      console.error("Error fetching profile items:", error);
      res.status(500).json({ message: "Failed to fetch profile items" });
    }
  });

  // Add collection for a profile
  app.post('/api/admin/profiles/:profileId/collections', requireAdminOrModerator, async (req: any, res: any) => {
    try {
      const { profileId } = req.params;
      const { itemId, collectionDate } = req.body;
      
      const profileIdNum = parseInt(profileId);
      const itemIdNum = parseInt(itemId);
      
      // Validate inputs
      if (!profileIdNum || !itemIdNum || !collectionDate) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      
      // Check if collection already exists
      const existingCollections = await storage.getCollectionsByProfile(profileIdNum);
      const existingCollection = existingCollections.find(c => c.itemId === itemIdNum);
      
      if (existingCollection) {
        return res.status(400).json({ message: "Collection already exists for this item" });
      }
      
      // Create new collection
      const collectionData = {
        profileId: profileIdNum,
        itemId: itemIdNum,
        photoUrl: null,
        photoStatus: "approved" as const,
        photoSubmissionDate: null,
        submittedAt: new Date(collectionDate)
      };
      
      const newCollection = await storage.createCollection(collectionData);
      
      // Update Klaviyo profile properties for admin-created collection tracking
      try {
        console.log("=== KLAVIYO ADMIN COLLECTION PROPERTIES UPDATE START ===");
        
        const profile = await storage.getProfile(profileIdNum);
        if (profile) {
          const user = await storage.getUser(profile.userId);
          const item = await storage.getItem(itemIdNum);
          
          if (user?.email && item && item.huntId) {
            const hunt = await storage.getHunt(item.huntId);
            if (hunt) {
              console.log("Updating Klaviyo collection properties for admin-created collection:", user.email);
              
              const { klaviyoService } = await import("./lib/klaviyoService.js");
              const result = await klaviyoService.updateCollectionProperties(
                user.email,
                item,
                hunt,
                profileIdNum
              );
              
              if (result.success) {
                console.log("Klaviyo admin collection properties updated successfully");
              } else {
                console.error("Failed to update Klaviyo admin collection properties:", result.error);
              }
            }
          } else {
            console.log("Missing required data for admin Klaviyo update - user email:", user?.email, "item:", !!item, "hunt:", !!item?.huntId);
          }
        }
      } catch (klaviyoError) {
        console.error("=== KLAVIYO ADMIN COLLECTION PROPERTIES UPDATE ERROR ===");
        console.error("Error updating Klaviyo admin collection properties:", klaviyoError);
        // Don't fail the collection creation if Klaviyo update fails
      }
      
      res.json(newCollection);
      
    } catch (error: any) {
      console.error("Error adding collection:", error);
      res.status(500).json({ message: "Failed to add collection" });
    }
  });


  const httpServer = createServer(app);
  
  // Setup WebSocket server on /ws/email-jobs path
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws/email-jobs' 
  });

  wss.on('connection', (ws) => {
    console.log('New WebSocket connection for email jobs');
    emailJobClients.add(ws);

    ws.on('close', () => {
      console.log('WebSocket connection closed for email jobs');
      emailJobClients.delete(ws);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      emailJobClients.delete(ws);
    });

    // Send current jobs on connection
    getAllEmailJobs().then(jobs => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'initialJobs',
          data: jobs
        }));
      }
    }).catch(error => {
      console.error('Error sending initial jobs:', error);
    });
  });

  // Start scheduled item release scheduler (runs at 55 seconds of each minute)
  if (!itemReleaseScheduler) {
    // Calculate time until next :55 seconds
    const now = new Date();
    const currentSeconds = now.getSeconds();
    const currentMillis = now.getMilliseconds();
    
    // Calculate milliseconds until next :55 seconds
    let millisecondsUntil55;
    if (currentSeconds < 55) {
      // Next :55 is in this minute
      millisecondsUntil55 = (55 - currentSeconds) * 1000 - currentMillis;
    } else {
      // Next :55 is in the next minute
      millisecondsUntil55 = (60 - currentSeconds + 55) * 1000 - currentMillis;
    }
    
    // Start with initial timeout to sync to :55 seconds
    setTimeout(() => {
      // Run the first check
      processScheduledItemReleases();
      
      // Then start the regular interval every 60 seconds
      itemReleaseScheduler = setInterval(processScheduledItemReleases, 60000);
    }, millisecondsUntil55);
    
    console.log(`Scheduled item release scheduler started - will run at :55 seconds of each minute (${millisecondsUntil55}ms until first run)`);
  }

  // Menu Links API Routes
  app.get("/api/admin/menu-links", requireAdmin, async (req, res) => {
    try {
      const menuLinks = await storage.getAllMenuLinks();
      res.json(menuLinks);
    } catch (error: any) {
      console.error("Error fetching menu links:", error);
      res.status(500).json({ message: "Failed to fetch menu links" });
    }
  });

  app.post("/api/admin/menu-links", requireAdmin, async (req, res) => {
    try {
      const menuLink = await storage.createMenuLink(req.body);
      res.json(menuLink);
    } catch (error: any) {
      console.error("Error creating menu link:", error);
      res.status(500).json({ message: "Failed to create menu link" });
    }
  });

  app.put("/api/admin/menu-links/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const menuLink = await storage.updateMenuLink(id, req.body);
      res.json(menuLink);
    } catch (error: any) {
      console.error("Error updating menu link:", error);
      res.status(500).json({ message: "Failed to update menu link" });
    }
  });

  app.delete("/api/admin/menu-links/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteMenuLink(id);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting menu link:", error);
      res.status(500).json({ message: "Failed to delete menu link" });
    }
  });

  // Public endpoint for active menu links (accessible to all logged-in users)
  app.get("/api/menu-links", async (req, res) => {
    try {
      const allMenuLinks = await storage.getAllMenuLinks();
      const activeMenuLinks = allMenuLinks.filter(link => link.isActive);
      res.json(activeMenuLinks);
    } catch (error: any) {
      console.error("Error fetching public menu links:", error);
      res.status(500).json({ message: "Failed to fetch menu links" });
    }
  });

  // Blog Posts API Routes
  app.get("/api/blog-posts", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 3;
      const blogPosts = await fetchBlogPosts(limit);
      res.json(blogPosts);
    } catch (error: any) {
      console.error("Error fetching blog posts:", error);
      res.status(500).json({ message: "Failed to fetch blog posts" });
    }
  });

  // Shopify Integration API Routes
  app.get("/api/admin/shopify/collections", requireAdmin, async (req, res) => {
    try {
      const shopifyService = getShopifyService();
      const collections = await shopifyService.getAllCollections();
      res.json(collections);
    } catch (error: any) {
      console.error("Error fetching Shopify collections:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to fetch Shopify collections" });
      }
    }
  });

  app.get("/api/admin/shopify/collections/:id/products", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const limit = parseInt(req.query.limit as string) || 20;
      const shopifyService = getShopifyService();
      const products = await shopifyService.getCollectionProducts(id, limit);
      res.json(products);
    } catch (error: any) {
      console.error("Error fetching Shopify collection products:", error);
      res.status(500).json({ message: "Failed to fetch collection products" });
    }
  });

  app.post("/api/admin/shopify/sync-users", requireAdmin, async (req, res) => {
    try {
      console.log("Starting smart user sync to Shopify (missing users only)...");
      const shopifyService = getShopifyService();
      
      // Get all users from BumpaGo
      const allUsers = await storage.getAllUsers();
      console.log(`Found ${allUsers.length} total BumpaGo users`);
      
      // Check which users are missing from Shopify
      const missingUsers = [];
      
      for (const user of allUsers) {
        if (!user.email) continue; // Skip users without email
        
        try {
          const shopifyCustomer = await shopifyService.getCustomerByEmail(user.email);
          if (!shopifyCustomer) {
            missingUsers.push(user);
          }
        } catch (error) {
          console.error(`Error checking user ${user.email} in Shopify:`, error);
          // If there's an error checking, assume the user is missing
          missingUsers.push(user);
        }
      }
      
      console.log(`Found ${missingUsers.length} users missing from Shopify`);
      
      if (missingUsers.length === 0) {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Cache-Control'
        });
        
        const completeData = {
          type: 'complete',
          success: true,
          total: 0,
          created: 0,
          existed: allUsers.length,
          failed: 0,
          results: []
        };
        res.write(`data: ${JSON.stringify(completeData)}\n\n`);
        res.end();
        return;
      }
      
      // Prepare missing user data for sync with intelligent email preferences
      const usersToSync = missingUsers.map(user => {
        // Check if user has opted into ANY email type (indicates they've already validated their email)
        const emailPrefs = user.emailPreferences;
        const hasOptedIntoEmails = emailPrefs && (
          emailPrefs.itemCollectionConfirmation || 
          emailPrefs.collectionCompletion || 
          emailPrefs.exclusiveItemReleases || 
          emailPrefs.newCollectionReleased || 
          emailPrefs.leaderboardUpdates || 
          emailPrefs.announcements
        );
        
        return {
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          acceptsMarketing: true,
          hasValidatedEmail: !!hasOptedIntoEmails // Flag for existing users who've opted into emails
        };
      });
      
      // Set up server-sent events for real-time progress
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      // Progress callback function
      const onProgress = (progress: { processed: number; total: number; created: number; existed: number; failed: number; currentEmail?: string }) => {
        const progressData = {
          type: 'progress',
          processed: progress.processed,
          total: progress.total,
          created: progress.created,
          existed: progress.existed + (allUsers.length - missingUsers.length), // Add already existing users
          failed: progress.failed,
          currentEmail: progress.currentEmail,
          percentage: Math.round((progress.processed / progress.total) * 100)
        };
        
        res.write(`data: ${JSON.stringify(progressData)}\n\n`);
      };

      // Sync to Shopify with progress updates
      const syncResult = await shopifyService.syncAllUsers(usersToSync, onProgress);
      console.log("Reliable user sync completed:", syncResult);
      
      // Send final result
      const finalData = {
        type: 'complete',
        success: true,
        ...syncResult,
        existed: syncResult.existed + (allUsers.length - missingUsers.length) // Add users already in Shopify
      };
      res.write(`data: ${JSON.stringify(finalData)}\n\n`);
      res.end();
      
    } catch (error: any) {
      console.error("Error syncing users to Shopify:", error);
      
      const errorData = {
        type: 'error',
        success: false,
        message: error.message.includes('credentials not configured') 
          ? "Shopify credentials not configured" 
          : "Failed to sync users to Shopify",
        error: error.message
      };
      
      res.write(`data: ${JSON.stringify(errorData)}\n\n`);
      res.end();
    }
  });

  // Sync single user to Shopify
  app.post("/api/admin/shopify/sync-user", requireAdmin, async (req, res) => {
    try {
      const { email, firstName, lastName } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: 'Email is required' });
      }

      console.log(`Starting single user sync to Shopify: ${email}`);
      const shopifyService = getShopifyService();
      
      const result = await shopifyService.syncUserToShopify({
        email,
        firstName,
        lastName,
        acceptsMarketing: true
      });
      
      console.log("Single user sync completed:", result);
      res.json(result);
    } catch (error: any) {
      console.error("Error syncing user to Shopify:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to sync user to Shopify" });
      }
    }
  });

  // Check which BumpaGo users are missing from Shopify
  app.get("/api/admin/shopify/missing-users", requireAdmin, async (req, res) => {
    try {
      console.log("Checking which BumpaGo users are missing from Shopify...");
      const shopifyService = getShopifyService();
      
      // Get all BumpaGo users
      const allUsers = await storage.getAllUsers();
      console.log(`Found ${allUsers.length} BumpaGo users`);
      
      // Check which users exist in Shopify
      const missingUsers = [];
      const existingUsers = [];
      
      for (const user of allUsers) {
        if (!user.email) continue; // Skip users without email
        
        try {
          const shopifyCustomer = await shopifyService.getCustomerByEmail(user.email);
          if (shopifyCustomer) {
            existingUsers.push({
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName,
              shopifyId: shopifyCustomer.id
            });
          } else {
            missingUsers.push({
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName,
              id: user.id
            });
          }
        } catch (error) {
          console.error(`Error checking user ${user.email} in Shopify:`, error);
          // If there's an error checking, assume the user is missing
          missingUsers.push({
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            id: user.id
          });
        }
      }
      
      console.log(`Found ${missingUsers.length} missing users and ${existingUsers.length} existing users`);
      
      res.json({
        total: allUsers.length,
        missing: missingUsers.length,
        existing: existingUsers.length,
        missingUsers: missingUsers,
        existingUsers: existingUsers
      });
    } catch (error: any) {
      console.error("Error checking missing users:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to check missing users" });
      }
    }
  });

  // Shopify Discount Code Management
  app.get("/api/admin/shopify/discount-codes", requireAdmin, async (req, res) => {
    try {
      const shopifyService = getShopifyService();
      const discountCodes = await shopifyService.getAllDiscountCodes();
      res.json(discountCodes);
    } catch (error: any) {
      console.error("Error fetching discount codes:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to fetch discount codes" });
      }
    }
  });

  app.post("/api/admin/shopify/discount-codes", requireAdmin, async (req, res) => {
    try {
      const { title, code, value, valueType, usageLimit, startsAt, endsAt, minimumAmount, oncePerCustomer, specificUserId } = req.body;
      
      if (!title || !code || !value || !valueType) {
        return res.status(400).json({ message: "Title, code, value, and valueType are required" });
      }

      const shopifyService = getShopifyService();
      const discountCode = await shopifyService.createDiscountCode({
        title,
        code: code.toUpperCase(),
        value,
        valueType,
        usageLimit,
        startsAt,
        endsAt,
        minimumAmount,
        oncePerCustomer: oncePerCustomer ?? true,
        specificUserId
      });
      
      res.json(discountCode);
    } catch (error: any) {
      console.error("Error creating discount code:", error);
      
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else if (error.message.includes('Shopify validation error:')) {
        // Pass through detailed Shopify validation errors to frontend
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to create discount code" });
      }
    }
  });

  app.put("/api/admin/shopify/discount-codes/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const shopifyService = getShopifyService();
      const updatedDiscount = await shopifyService.updateDiscountCode(id, updates);
      
      res.json(updatedDiscount);
    } catch (error: any) {
      console.error("Error updating discount code:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to update discount code" });
      }
    }
  });

  app.delete("/api/admin/shopify/discount-codes/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;

      const shopifyService = getShopifyService();
      await shopifyService.deleteDiscountCode(id);
      
      res.json({ message: "Discount code deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting discount code:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to delete discount code" });
      }
    }
  });

  // Add tag to customer endpoint
  app.post("/api/admin/shopify/customers/add-tag", requireAdmin, async (req, res) => {
    try {
      const { email, tag } = req.body;

      if (!email || !tag) {
        return res.status(400).json({ message: "Email and tag are required" });
      }

      const shopifyService = getShopifyService();
      const result = await shopifyService.addTagToCustomer(email, tag);
      
      if (result.success) {
        res.json({ 
          message: "Tag added successfully", 
          customer: result.customer 
        });
      } else {
        res.status(400).json({ message: result.error || "Failed to add tag" });
      }
    } catch (error: any) {
      console.error("Error adding tag to customer:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to add tag to customer" });
      }
    }
  });

  // Check users without specific tag endpoint
  app.get("/api/admin/shopify/users-without-tag", requireAdmin, async (req, res) => {
    try {
      const tag = req.query.tag as string || "BumpaGo User";
      
      // Get all users from the database
      const allUsers = await storage.getAllUsers();
      
      // Filter to valid users with email
      const validUsers = allUsers
        .filter(user => user.email && user.id && !isNaN(user.id))
        .map(user => ({
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName
        }));

      console.log(`Checking ${validUsers.length} users for tag: ${tag}`);

      const shopifyService = getShopifyService();
      const result = await shopifyService.checkUsersWithoutTag(validUsers, tag);
      
      res.json(result);
    } catch (error: any) {
      console.error("Error checking users without tag:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to check users without tag" });
      }
    }
  });

  // Export users without tag as CSV
  app.get("/api/admin/shopify/users-without-tag/export-csv", requireAdmin, async (req, res) => {
    try {
      const tag = req.query.tag as string || "BumpaGo User";
      
      // Get all users from the database
      const allUsers = await storage.getAllUsers();
      
      // Filter to valid users with email
      const validUsers = allUsers
        .filter(user => user.email && user.id && !isNaN(user.id))
        .map(user => ({
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName
        }));

      console.log(`Exporting CSV for ${validUsers.length} users missing tag: ${tag}`);

      const shopifyService = getShopifyService();
      const result = await shopifyService.checkUsersWithoutTag(validUsers, tag);
      
      // Create CSV content
      const csvHeaders = 'Email,First Name,Last Name,Status\n';
      const csvRows = result.usersWithoutTag.map(user => {
        const email = user.email || '';
        const firstName = user.firstName || '';
        const lastName = user.lastName || '';
        const status = user.shopifyCustomer ? 'In Shopify (missing tag)' : 'Not in Shopify';
        return `"${email}","${firstName}","${lastName}","${status}"`;
      }).join('\n');
      
      const csvContent = csvHeaders + csvRows;
      
      // Set headers for CSV download
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="users-without-${tag.replace(/\s+/g, '-').toLowerCase()}-tag-${new Date().toISOString().split('T')[0]}.csv"`);
      
      res.send(csvContent);
    } catch (error: any) {
      console.error("Error exporting users without tag CSV:", error);
      if (error.message.includes('credentials not configured')) {
        res.status(400).json({ message: "Shopify credentials not configured" });
      } else {
        res.status(500).json({ message: "Failed to export CSV" });
      }
    }
  });

  app.post("/api/admin/menu-links/reorder", requireAdmin, async (req, res) => {
    try {
      const { linkIds } = req.body;
      await storage.reorderMenuLinks(linkIds);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error reordering menu links:", error);
      res.status(500).json({ message: "Failed to reorder menu links" });
    }
  });

  // Platform statistics endpoint (public endpoint for partnership page)
  app.get("/api/platform-stats", async (req, res) => {
    try {
      const stats = await storage.getPlatformStats();
      res.json(stats);
    } catch (error: any) {
      console.error("Error fetching platform stats:", error);
      res.status(500).json({ message: "Failed to fetch platform statistics" });
    }
  });

  // Partnership inquiry endpoint (public endpoint for business partnership form)
  app.post("/api/partnership-inquiries", async (req, res) => {
    try {
      console.log("Partnership inquiry received:", req.body);
      
      // Validate the request body
      const validatedData = insertPartnershipInquirySchema.parse(req.body);
      
      // Create the partnership inquiry
      const partnershipInquiry = await storage.createPartnershipInquiry(validatedData);
      
      console.log("Partnership inquiry created successfully:", partnershipInquiry.id);
      res.json({ 
        message: "Partnership inquiry submitted successfully", 
        id: partnershipInquiry.id 
      });
    } catch (error: any) {
      console.error("Error creating partnership inquiry:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to submit partnership inquiry" });
    }
  });

  // Admin endpoint to view partnership inquiries
  app.get("/api/admin/partnership-inquiries", requireAdmin, async (req, res) => {
    try {
      const inquiries = await storage.getAllPartnershipInquiries();
      res.json(inquiries);
    } catch (error: any) {
      console.error("Error fetching partnership inquiries:", error);
      res.status(500).json({ message: "Failed to fetch partnership inquiries" });
    }
  });

  // Admin endpoint to update partnership inquiry status
  app.patch("/api/admin/partnership-inquiries/:id/status", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = updatePartnershipStatusSchema.parse(req.body);
      const updatedInquiry = await storage.updatePartnershipInquiry(id, validatedData);
      res.json(updatedInquiry);
    } catch (error: any) {
      console.error("Error updating partnership inquiry status:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to update partnership inquiry status" });
    }
  });

  // Admin endpoint to add note to partnership inquiry
  app.post("/api/admin/partnership-inquiries/:id/notes", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = addPartnershipNoteSchema.parse(req.body);
      
      // Get current user from session
      const userId = req.session?.userId;
      let createdBy = 'Unknown Admin';
      
      if (userId) {
        try {
          const user = await storage.getUserById(userId);
          if (user) {
            createdBy = user.email || `User ${userId}`;
          }
        } catch (error) {
          console.error('Error getting user for note:', error);
          createdBy = `User ${userId}`;
        }
      }
      
      const updatedInquiry = await storage.addPartnershipInquiryNote(id, {
        content: validatedData.content,
        createdBy: createdBy
      });
      
      res.json(updatedInquiry);
    } catch (error: any) {
      console.error("Error adding note to partnership inquiry:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to add note to partnership inquiry" });
    }
  });

  // Legacy endpoint - keeping for backward compatibility
  app.patch("/api/admin/partnership-inquiries/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const updatedInquiry = await storage.updatePartnershipInquiry(id, updates);
      res.json(updatedInquiry);
    } catch (error: any) {
      console.error("Error updating partnership inquiry:", error);
      res.status(500).json({ message: "Failed to update partnership inquiry" });
    }
  });


  // Start email job scheduler (runs every minute)
  if (!emailJobScheduler) {
    emailJobScheduler = setInterval(processScheduledJobs, 60000); // Every minute
    console.log('Email job scheduler started');
  }

  return httpServer;
}
