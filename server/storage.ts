import { 
  users, profiles, locations, hunts, items, collections, huntCompletions, raffleEntries, raffleResults, referrals, rewardTypes,
  type User, type InsertUser, type Profile, type InsertProfile, type Location, type InsertLocation,
  type Hunt, type InsertHunt, type Item, type InsertItem,
  type Collection, type InsertCollection, type HuntCompletion, type InsertHuntCompletion,
  type RaffleEntry, type InsertRaffleEntry, type RaffleResult, type InsertRaffleResult,
  type Referral, type InsertReferral, type PartnershipInquiry, type InsertPartnershipInquiry,
  type RewardType, type InsertRewardType, type RewardInstance, type InsertRewardInstance
} from "@shared/schema";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByFirebaseUid(firebaseUid: string): Promise<User | undefined>;
  getUserByValidationCode(code: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: number, updates: Partial<User>): Promise<User>;
  updateUserCurrentHunt(userId: number, huntId: number): Promise<User>;
  generateEmailValidationCode(userId: number): Promise<string>;
  validateEmailCode(userId: number, code: string): Promise<boolean>;
  deleteUser(id: number): Promise<void>;
  
  // User activity tracking
  updateUserActivity(firebaseUid: string): Promise<void>;
  getActiveUsers(timeWindowMinutes?: number): Promise<{firebaseUid: string, lastActivity: Date, email: string}[]>;
  cleanupInactiveUsers(): Promise<void>;

  // Profile methods
  getProfile(id: number): Promise<Profile | undefined>;
  getProfilesByUser(userId: number): Promise<Profile[]>;
  getAllProfiles(): Promise<Profile[]>;
  createProfile(profile: InsertProfile): Promise<Profile>;
  updateProfile(id: number, updates: Partial<Profile>): Promise<Profile>;
  deleteProfile(id: number): Promise<void>;

  // Location methods
  getAllLocations(): Promise<Location[]>;
  getLocationByQRCode(qrCode: string): Promise<Location | undefined>;
  getPopularLocations(): Promise<any[]>;
  createLocation(location: InsertLocation): Promise<Location>;
  updateLocation(id: number, updates: Partial<Location>): Promise<Location>;
  updateLocationById(locationId: string, updates: Partial<Location>): Promise<Location>;
  deleteLocation(locationId: string): Promise<void>;

  // Hunt methods
  getAllHunts(): Promise<Hunt[]>;
  getHuntById(id: number): Promise<Hunt | undefined>;
  createHunt(hunt: InsertHunt): Promise<Hunt>;
  updateHunt(id: number, updates: Partial<Hunt>): Promise<Hunt>;

  // Item methods
  getAllItems(): Promise<Item[]>;
  getScheduledItems(): Promise<Item[]>;
  getItem(id: number): Promise<Item | undefined>;
  getItemsByHunt(huntId: number): Promise<Item[]>;
  getItemByQRCode(qrCode: string): Promise<Item | undefined>;
  createItem(item: InsertItem): Promise<Item>;
  updateItem(id: number, updates: Partial<Item>): Promise<Item>;
  deleteItem(id: number): Promise<void>;

  // Collection methods
  createCollection(collection: InsertCollection): Promise<Collection>;
  getCollectionsByProfile(profileId: number): Promise<Collection[]>;
  getCollectionsByFirebaseUid(firebaseUid: string): Promise<Collection[]>;
  getAllCollections(): Promise<Collection[]>;
  getPendingCollections(): Promise<any[]>;
  moderateCollection(id: number, action: "approve" | "reject"): Promise<Collection>;
  deleteCollection(id: string | number): Promise<void>;
  getCollectionsWithDetails(): Promise<any[]>;

  // Hunt completion methods
  createHuntCompletion(completion: InsertHuntCompletion): Promise<HuntCompletion>;
  markEmailSent(completionId: number): Promise<void>;

  // Raffle entry methods
  createRaffleEntry(entry: InsertRaffleEntry): Promise<RaffleEntry>;
  getAllRaffleEntries(): Promise<any[]>;
  updateRaffleEntry(id: string, updates: Partial<RaffleEntry>): Promise<RaffleEntry>;

  // Leaderboard methods
  getLeaderboard(): Promise<any[]>;

  // Analytics methods
  getDailyCollections(days: number): Promise<any[]>;

  // Raffle methods
  getRaffleStats(): Promise<any>;
  getRaffleWinners(): Promise<RaffleResult[]>;
  drawRaffleWinner(): Promise<any>;

  // Referral methods
  generateReferralCode(userId: number): Promise<string>;
  getUserByReferralCode(referralCode: string): Promise<User | undefined>;
  createReferral(referral: InsertReferral): Promise<Referral>;
  completeReferral(referredUserId: number): Promise<void>;
  expireOldReferrals(): Promise<void>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getReferralStats(userId: number): Promise<{pending: number, completed: number}>;
  getAllReferrals(): Promise<any[]>;
  getAdminReferralStats(): Promise<{totalPending: number, totalCompleted: number, totalReferrals: number, totalReferralsToday: number}>;

  // Partnership inquiry methods
  createPartnershipInquiry(inquiry: InsertPartnershipInquiry): Promise<PartnershipInquiry>;
  getAllPartnershipInquiries(): Promise<PartnershipInquiry[]>;
  updatePartnershipInquiry(id: string, updates: Partial<PartnershipInquiry>): Promise<PartnershipInquiry>;
  addPartnershipInquiryNote(id: string, note: { content: string; createdBy: string }): Promise<PartnershipInquiry>;

  // Reward Type methods
  getAllRewardTypes(): Promise<RewardType[]>;
  getRewardType(id: number): Promise<RewardType | undefined>;
  getRewardTypesByItem(itemId: number): Promise<RewardType[]>;
  getRewardInstanceByQR(qrCode: string): Promise<RewardInstance | undefined>;
  createRewardType(rewardType: InsertRewardType): Promise<RewardType>;
  updateRewardType(id: number, updates: Partial<RewardType>): Promise<RewardType>;
  deleteRewardType(id: number): Promise<void>;

  // Reward Instance methods
  getRewardInstancesByItem(itemId: number): Promise<RewardInstance[]>;
  getRewardInstancesByRewardType(rewardTypeId: number): Promise<RewardInstance[]>;
  generateRewardInstances(itemId: number, rewardTypeId: number, quantity: number, batchId?: string): Promise<RewardInstance[]>;
  deleteRewardInstance(id: number): Promise<void>;
  updateRewardInstanceFirstScan(qrCode: string): Promise<RewardInstance | undefined>;
  claimRewardInstance(qrCode: string, userId: number, profileId: number): Promise<RewardInstance | undefined>;
  getUserClaimedRewards(userId: number): Promise<Array<{
    id: number;
    qrCodeFull: string;
    status: string;
    claimedAt: Date | null;
    expirationDate: Date | null;
    rewardName: string;
    rewardDescription: string;
    itemName: string;
    profileName: string;
  }>>;
  getUserClaimedRewardsByFirebaseUid(firebaseUid: string): Promise<Array<{
    id: number;
    qrCodeFull: string;
    status: string;
    claimedAt: Date | null;
    expirationDate: Date | null;
    rewardName: string;
    rewardDescription: string;
    itemName: string;
    profileName: string;
  }>>;
  getAllRewardInstancesWithUserInfo(): Promise<Array<{
    id: number;
    qrCodeFull: string;
    status: string;
    claimedAt: Date | null;
    expirationDate: Date | null;
    rewardName: string;
    rewardDescription: string;
    itemName: string;
    profileName: string;
    userEmail: string;
    userId: number | null;
    profileId: number | null;
  }>>;
  redeemRewardInstance(id: number, adminUserId: number): Promise<RewardInstance | undefined>;
  getRewardInstanceStats(itemId: number): Promise<{
    totalInstances: number;
    unclaimedInstances: number;
    claimedInstances: number;
    voidInstances: number;
  }>;

  // Platform statistics methods
  getPlatformStats(): Promise<{ totalProfiles: number; totalCollections: number; uniqueZipCodes: number }>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private profiles: Map<number, Profile>;
  private locations: Map<number, Location>;
  private collections: Map<number, Collection>;
  private huntCompletions: Map<number, HuntCompletion>;
  private raffleResults: Map<number, RaffleResult>;
  private currentId: number;

  constructor() {
    this.users = new Map();
    this.profiles = new Map();
    this.locations = new Map();
    this.collections = new Map();
    this.huntCompletions = new Map();
    this.raffleResults = new Map();
    this.currentId = 1;

    // Initialize with sample locations
    this.initializeSampleData();
  }

  private initializeSampleData() {
    const sampleLocations: Location[] = [
      {
        id: 1,
        name: "Downtown Tower Construction",
        address: "123 Main Street, Downtown",
        latitude: "40.7128",
        longitude: "-74.0060",
        itemName: "Tower Crane",
        itemDescription: "A massive yellow construction crane used for building high-rises",
        qrCode: "TOWER_CRANE_001",
        isActive: true,
      },
      {
        id: 2,
        name: "Bridge Construction Site",
        address: "456 River Road, Midtown",
        latitude: "40.7589",
        longitude: "-73.9851",
        itemName: "Steel Framework",
        itemDescription: "Steel beams forming the skeleton of a new bridge",
        qrCode: "STEEL_FRAME_002",
        isActive: true,
      },
      {
        id: 3,
        name: "Marina Development",
        address: "789 Harbor Way, Waterfront",
        latitude: "40.7505",
        longitude: "-73.9934",
        itemName: "Excavator",
        itemDescription: "Heavy machinery for digging and moving earth",
        qrCode: "EXCAVATOR_003",
        isActive: true,
      },
      {
        id: 4,
        name: "Residential Complex",
        address: "321 Oak Avenue, Suburbs",
        latitude: "40.7282",
        longitude: "-74.0776",
        itemName: "Safety Equipment",
        itemDescription: "Hard hats, safety vests, and construction boots",
        qrCode: "SAFETY_GEAR_004",
        isActive: true,
      },
      {
        id: 5,
        name: "Highway Expansion",
        address: "555 Interstate Boulevard",
        latitude: "40.7614",
        longitude: "-73.9776",
        itemName: "Cement Mixer",
        itemDescription: "Truck with rotating drum for mixing concrete",
        qrCode: "CEMENT_MIXER_005",
        isActive: true,
      },
      {
        id: 6,
        name: "Park Construction",
        address: "888 Green Park Lane",
        latitude: "40.7829",
        longitude: "-73.9654",
        itemName: "Bulldozer",
        itemDescription: "Heavy tracked vehicle for moving earth and debris",
        qrCode: "BULLDOZER_006",
        isActive: true,
      },
      {
        id: 7,
        name: "School Renovation",
        address: "999 Education Drive",
        latitude: "40.7505",
        longitude: "-73.9934",
        itemName: "Dump Truck",
        itemDescription: "Large truck for transporting loose materials",
        qrCode: "DUMP_TRUCK_007",
        isActive: true,
      },
      {
        id: 8,
        name: "Mall Construction",
        address: "111 Shopping Center Way",
        latitude: "40.7282",
        longitude: "-74.0776",
        itemName: "Power Tools",
        itemDescription: "Drills, saws, and other electric construction tools",
        qrCode: "POWER_TOOLS_008",
        isActive: true,
      },
    ];

    sampleLocations.forEach(location => {
      this.locations.set(location.id, location);
    });

    this.currentId = 9; // Start IDs after sample data
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByFirebaseUid(firebaseUid: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      user => user.firebaseUid === firebaseUid
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentId++;
    const user: User = {
      id,
      ...insertUser,
      roles: insertUser.roles || ['participant'],
      status: insertUser.status || 'active',
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User> {
    const user = this.users.get(id);
    if (!user) {
      throw new Error("User not found");
    }
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getUserByValidationCode(code: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.emailValidationCode === code);
  }

  async updateUserCurrentHunt(userId: number, huntId: number): Promise<User> {
    return this.updateUser(userId, { currentHunt: huntId });
  }

  async generateEmailValidationCode(userId: number): Promise<string> {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    await this.updateUser(userId, { 
      emailValidationCode: code,
      emailValidationExpiry: new Date(Date.now() + 15 * 60 * 1000)
    });
    return code;
  }

  async validateEmailCode(userId: number, code: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user || user.emailValidationCode !== code) return false;
    
    if (user.emailValidationExpiry && new Date() > user.emailValidationExpiry) {
      return false;
    }
    
    await this.updateUser(userId, {
      emailValidated: true,
      emailValidationCode: null,
      emailValidationExpiry: null
    });
    return true;
  }

  async deleteUser(id: number): Promise<void> {
    // Delete user's profiles first
    const userProfiles = Array.from(this.profiles.values()).filter(profile => profile.userId === id);
    userProfiles.forEach(profile => this.profiles.delete(profile.id));
    
    // Delete user's collections
    const userCollections = Array.from(this.collections.values()).filter(collection => 
      userProfiles.some(profile => profile.id === collection.profileId)
    );
    userCollections.forEach(collection => this.collections.delete(collection.id));
    
    // Delete the user
    this.users.delete(id);
  }

  // Profile methods  
  async getProfile(id: number): Promise<Profile | undefined> {
    return this.profiles.get(id);
  }

  async getProfilesByUser(userId: number): Promise<Profile[]> {
    return Array.from(this.profiles.values()).filter(
      profile => profile.userId === userId
    );
  }

  async createProfile(insertProfile: InsertProfile): Promise<Profile> {
    const id = this.currentId++;
    const profile: Profile = {
      ...insertProfile,
      id,
      createdAt: new Date().toISOString(),
    };
    this.profiles.set(id, profile);
    return profile;
  }

  async updateProfile(id: number, updates: Partial<Profile>): Promise<Profile> {
    const profile = this.profiles.get(id);
    if (!profile) {
      throw new Error("Profile not found");
    }
    
    const updated: Profile = { ...profile, ...updates };
    this.profiles.set(id, updated);
    return updated;
  }

  async getAllLocations(): Promise<Location[]> {
    return Array.from(this.locations.values()).filter(location => location.isActive);
  }

  async getLocationByQRCode(qrCode: string): Promise<Location | undefined> {
    return Array.from(this.locations.values()).find(
      location => location.qrCode === qrCode && location.isActive
    );
  }

  async getPopularLocations(): Promise<any[]> {
    const locations = Array.from(this.locations.values());
    const collectionsArray = Array.from(this.collections.values());
    const totalProfiles = this.profiles.size;

    return locations.map(location => {
      const visitCount = collectionsArray.filter(c => c.locationId === location.id).length;
      return {
        ...location,
        visitCount,
        totalProfiles,
      };
    }).sort((a, b) => b.visitCount - a.visitCount).slice(0, 3);
  }

  async createLocation(insertLocation: InsertLocation): Promise<Location> {
    const id = this.currentId++;
    const location: Location = {
      ...insertLocation,
      id,
    };
    this.locations.set(id, location);
    return location;
  }

  async updateLocation(id: number, updates: Partial<Location>): Promise<Location> {
    const location = this.locations.get(id);
    if (!location) {
      throw new Error(`Location with id ${id} not found`);
    }
    const updated: Location = { ...location, ...updates };
    this.locations.set(id, updated);
    return updated;
  }

  async createCollection(insertCollection: InsertCollection): Promise<Collection> {
    const id = this.currentId++;
    const collection: Collection = {
      ...insertCollection,
      id,
      submittedAt: new Date().toISOString(),
    };
    this.collections.set(id, collection);
    return collection;
  }

  async getCollectionsByProfile(profileId: number): Promise<Collection[]> {
    return Array.from(this.collections.values()).filter(
      collection => collection.profileId === profileId
    );
  }

  async getAllCollections(): Promise<Collection[]> {
    return Array.from(this.collections.values());
  }

  async getPendingCollections(): Promise<any[]> {
    const collectionsArray = Array.from(this.collections.values());
    const pendingCollections = collectionsArray.filter(c => c.photoStatus === "pending");

    return Promise.all(pendingCollections.map(async collection => {
      const profile = await this.getProfile(collection.profileId);
      const location = this.locations.get(collection.locationId);
      return {
        ...collection,
        profile,
        location,
      };
    }));
  }

  async moderateCollection(id: number, action: "approve" | "reject"): Promise<Collection> {
    const collection = this.collections.get(id);
    if (!collection) {
      throw new Error("Collection not found");
    }

    const updated: Collection = {
      ...collection,
      photoStatus: action === "approve" ? "approved" : "rejected",
      reviewedAt: new Date().toISOString(),
      reviewedBy: "admin", // In real app, this would be the actual moderator ID
    };

    this.collections.set(id, updated);
    return updated;
  }

  async deleteCollection(id: string | number): Promise<void> {
    // For MemStorage, we only support numeric IDs since we use Map<number, Collection>
    const numericId = typeof id === 'string' ? parseInt(id, 10) : id;
    if (!this.collections.has(numericId)) {
      throw new Error(`Collection with id ${id} not found`);
    }
    this.collections.delete(numericId);
  }

  async getCollectionsWithDetails(): Promise<any[]> {
    const collectionsArray = Array.from(this.collections.values());
    const profilesArray = Array.from(this.profiles.values());
    const usersArray = Array.from(this.users.values());
    const locationsArray = Array.from(this.locations.values());

    return collectionsArray.map(collection => {
      const profile = profilesArray.find(p => p.id === collection.profileId);
      const user = profile ? usersArray.find(u => u.id === profile.userId) : undefined;
      const location = locationsArray.find(l => l.id === collection.locationId);

      return {
        id: collection.id.toString(),
        profileId: collection.profileId,
        itemId: collection.itemId,
        photoUrl: collection.photoUrl || null,
        photoStatus: collection.photoStatus || 'pending',
        submittedAt: collection.submittedAt || new Date().toISOString(),
        profileName: profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() : 'Unknown Profile',
        userEmail: user?.email || 'Unknown Email',
        itemName: location?.itemName || 'Unknown Item',
        locationName: location?.name || 'Unknown Location'
      };
    });
  }

  async createHuntCompletion(insertCompletion: InsertHuntCompletion): Promise<HuntCompletion> {
    const id = this.currentId++;
    const completion: HuntCompletion = {
      ...insertCompletion,
      id,
      completedAt: new Date().toISOString(),
    };
    this.huntCompletions.set(id, completion);
    return completion;
  }

  async markEmailSent(completionId: number): Promise<void> {
    const completion = this.huntCompletions.get(completionId);
    if (completion) {
      this.huntCompletions.set(completionId, { ...completion, emailSent: true });
    }
  }

  async getLeaderboard(): Promise<any[]> {
    const profilesArray = Array.from(this.profiles.values());
    const collectionsArray = Array.from(this.collections.values());
    const completionsArray = Array.from(this.huntCompletions.values());

    const leaderboard = profilesArray.map(profile => {
      const profileCollections = collectionsArray.filter(
        c => c.profileId === profile.id && c.photoStatus === "approved"
      );
      const completion = completionsArray.find(c => c.profileId === profile.id);

      return {
        profile,
        collectionsCount: profileCollections.length,
        completedAt: completion?.completedAt,
        hasCompleted: !!completion,
      };
    });

    // Sort by collections count (desc), then by completion time (asc)
    return leaderboard.sort((a, b) => {
      if (a.collectionsCount !== b.collectionsCount) {
        return b.collectionsCount - a.collectionsCount;
      }
      if (a.hasCompleted && b.hasCompleted) {
        return new Date(a.completedAt!).getTime() - new Date(b.completedAt!).getTime();
      }
      return a.hasCompleted ? -1 : b.hasCompleted ? 1 : 0;
    });
  }

  async getRaffleStats(): Promise<any> {
    const completionsArray = Array.from(this.huntCompletions.values());
    const collectionsArray = Array.from(this.collections.values());

    const completedHunters = completionsArray.length;
    
    // Calculate total entries (1 base + bonus for social shares)
    const totalEntries = completionsArray.reduce((sum, completion) => {
      const profileCollections = collectionsArray.filter(
        c => c.profileId === completion.profileId && c.sharedToSocial
      );
      return sum + 1 + profileCollections.length; // 1 base + 1 per social share
    }, 0);

    return {
      completedHunters,
      totalEntries,
    };
  }

  async getRaffleWinners(): Promise<RaffleResult[]> {
    const winnersArray = Array.from(this.raffleResults.values());
    
    return Promise.all(winnersArray.map(async winner => {
      const profile = await this.getProfile(winner.winnerProfileId);
      return {
        ...winner,
        profile,
      };
    }));
  }

  async drawRaffleWinner(): Promise<any> {
    const completionsArray = Array.from(this.huntCompletions.values());
    const collectionsArray = Array.from(this.collections.values());

    if (completionsArray.length === 0) {
      throw new Error("No completed hunts available for raffle");
    }

    // Build entries array with weights
    const entries: { profileId: number; weight: number }[] = [];
    
    completionsArray.forEach(completion => {
      const socialShares = collectionsArray.filter(
        c => c.profileId === completion.profileId && c.sharedToSocial
      ).length;
      
      const weight = 1 + socialShares; // Base entry + bonus entries
      entries.push({ profileId: completion.profileId, weight });
    });

    // Calculate total weight
    const totalWeight = entries.reduce((sum, entry) => sum + entry.weight, 0);

    // Select random winner based on weight
    let random = Math.random() * totalWeight;
    let selectedEntry = entries[0];

    for (const entry of entries) {
      random -= entry.weight;
      if (random <= 0) {
        selectedEntry = entry;
        break;
      }
    }

    // Create raffle result
    const id = this.currentId++;
    const raffleResult: RaffleResult = {
      id,
      winnerProfileId: selectedEntry.profileId,
      totalEntries: totalWeight,
      bonusEntries: selectedEntry.weight - 1,
      prize: "$50 Gift Card",
      drawnAt: new Date().toISOString(),
      drawnBy: "admin",
    };

    this.raffleResults.set(id, raffleResult);

    // Return winner details
    const winner = await this.getProfile(selectedEntry.profileId);
    return {
      ...raffleResult,
      winner,
    };
  }

  async updateLocationById(locationId: string, updates: Partial<Location>): Promise<Location> {
    // For MemStorage, we'll treat locationId as the numeric ID
    const id = parseInt(locationId);
    if (isNaN(id)) {
      throw new Error("Invalid location ID");
    }
    
    return this.updateLocation(id, updates);
  }

  async deleteLocation(locationId: string): Promise<void> {
    // For MemStorage, we'll treat locationId as the numeric ID
    const id = parseInt(locationId);
    if (isNaN(id)) {
      throw new Error("Invalid location ID");
    }
    
    if (!this.locations.has(id)) {
      throw new Error("Location not found");
    }
    
    this.locations.delete(id);
  }

  async getDailyCollections(days: number): Promise<any[]> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const dailyCounts = new Map<string, number>();
    
    // Initialize all days with 0
    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const dateStr = date.toISOString().split('T')[0];
      dailyCounts.set(dateStr, 0);
    }

    // Count collections by day
    for (const collection of this.collections.values()) {
      const collectionDate = new Date(collection.createdAt);
      if (collectionDate >= startDate && collectionDate <= endDate) {
        const dateStr = collectionDate.toISOString().split('T')[0];
        dailyCounts.set(dateStr, (dailyCounts.get(dateStr) || 0) + 1);
      }
    }

    // Convert to array and sort by date
    return Array.from(dailyCounts.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async getScheduledItems(): Promise<Item[]> {
    // Stub implementation - not used since we use Firestore
    return [];
  }

  // User activity tracking - stub implementations for MemStorage
  async updateUserActivity(firebaseUid: string): Promise<void> {
    // Stub implementation - not used since we use Firestore
  }

  async getActiveUsers(timeWindowMinutes?: number): Promise<{firebaseUid: string, lastActivity: Date, email: string}[]> {
    // Stub implementation - not used since we use Firestore
    return [];
  }

  async cleanupInactiveUsers(): Promise<void> {
    // Stub implementation - not used since we use Firestore
  }

  async getPlatformStats(): Promise<{ totalProfiles: number; totalCollections: number; uniqueZipCodes: number }> {
    // Stub implementation - not used since we use Firestore
    return { totalProfiles: 0, totalCollections: 0, uniqueZipCodes: 0 };
  }
}

import { FirestoreStorage } from "./lib/firestoreStorage";

// Use Firestore storage for all operations
export const storage = new FirestoreStorage();
// export const storage = new MemStorage();
