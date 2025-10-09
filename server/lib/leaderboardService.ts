import { collections, Timestamp, FieldPath } from './firestore';
import type { LeaderboardEntry, InsertLeaderboard } from '@shared/schema';

interface CollectionData {
  id: number;
  profileId: number;
  itemId: number;
  photoStatus: string;
  submittedAt: any;
}

interface ProfileData {
  id: number;
  firstName: string;
  lastName: string;
  userId: number;
}

interface ItemData {
  id: number;
  huntId: number;
  isExclusive: boolean;
  name: string;
  description?: string;
  imageUrl?: string;
  locationId?: string;
  createdAt?: any;
}

interface ItemLeaderboardEntry {
  id: number;
  huntId: number;
  name: string;
  description?: string;
  imageUrl?: string;
  isExclusive: boolean;
  collectionCount: number;
  rank: number;
  createdAt?: Date;
  locationId?: string;
}

/**
 * Calculate leaderboard rankings for a specific hunt
 */
export async function calculateHuntLeaderboard(huntId: number): Promise<LeaderboardEntry[]> {
  console.log(`Calculating leaderboard for hunt ${huntId}`);
  
  try {
    // Step 1: Get items for this hunt
    const itemsSnapshot = await collections.items.where('huntId', '==', huntId).get();
    const huntItems: ItemData[] = itemsSnapshot.docs.map(doc => ({
      id: parseInt(doc.id),
      ...doc.data()
    })) as ItemData[];
    
    const huntItemIds = huntItems.map(item => item.id);
    console.log(`Found ${huntItems.length} items for hunt ${huntId}`);
    
    if (huntItemIds.length === 0) {
      console.log(`No items found for hunt ${huntId}, returning empty leaderboard`);
      return [];
    }
    
    // Step 2: Get only collections for items in this hunt (batch by 10 due to Firestore 'in' limit)
    const collectionsPromises = [];
    for (let i = 0; i < huntItemIds.length; i += 10) {
      const batch = huntItemIds.slice(i, i + 10);
      collectionsPromises.push(collections.collections.where('itemId', 'in', batch).get());
    }
    const collectionsSnapshots = await Promise.all(collectionsPromises);
    const allCollections: CollectionData[] = collectionsSnapshots.flatMap(snap => 
      snap.docs.map(doc => ({
        id: parseInt(doc.id),
        ...doc.data()
      }))
    ) as CollectionData[];
    
    // Step 3: Get only profiles that have collections in this hunt
    const profileIdsSet = new Set(allCollections.map(c => c.profileId));
    const profileIds = Array.from(profileIdsSet);
    console.log(`Found ${allCollections.length} collections from ${profileIds.length} unique profiles`);
    
    if (profileIds.length === 0) {
      console.log(`No profiles with collections for hunt ${huntId}, returning empty leaderboard`);
      return [];
    }
    
    const profilesPromises = [];
    for (let i = 0; i < profileIds.length; i += 10) {
      const batch = profileIds.slice(i, i + 10).map(id => id.toString());
      profilesPromises.push(collections.profiles.where(FieldPath.documentId(), 'in', batch).get());
    }
    const profilesSnapshots = await Promise.all(profilesPromises);
    const profiles: ProfileData[] = profilesSnapshots.flatMap(snap =>
      snap.docs.map(doc => ({
        id: parseInt(doc.id),
        ...doc.data()
      }))
    ) as ProfileData[];

    console.log(`Targeted query results: ${profiles.length} profiles, ${allCollections.length} collections, ${huntItems.length} hunt items`);

    // Filter items by type
    const nonExclusiveItems = huntItems.filter(item => !item.isExclusive);
    const exclusiveItems = huntItems.filter(item => item.isExclusive);

    // Helper function to get timestamp
    const getTimestamp = (timestamp: any): number => {
      if (timestamp && timestamp._seconds) {
        return timestamp._seconds * 1000;
      }
      return new Date(timestamp).getTime();
    };

    // Calculate stats for each profile
    const profileStats = profiles.map(profile => {
      // Get all approved collections for this profile and hunt
      const profileCollections = allCollections.filter(collection => 
        collection.profileId === profile.id && 
        huntItems.some(item => item.id === collection.itemId)
      );

      // Remove duplicate collections by itemId (keep most recent)
      const uniqueCollections = profileCollections.reduce((acc: CollectionData[], current: CollectionData) => {
        const existing = acc.find(c => c.itemId === current.itemId);
        if (!existing) {
          acc.push(current);
        } else if (getTimestamp(current.submittedAt) > getTimestamp(existing.submittedAt)) {
          const index = acc.indexOf(existing);
          acc[index] = current;
        }
        return acc;
      }, []);

      // Separate by item type
      const nonExclusiveCollections = uniqueCollections.filter(collection => {
        const item = huntItems.find(item => item.id === collection.itemId);
        return item && !item.isExclusive;
      });

      const exclusiveCollections = uniqueCollections.filter(collection => {
        const item = huntItems.find(item => item.id === collection.itemId);
        return item && item.isExclusive;
      });

      // Check if hunt is complete (collected all non-exclusive items)
      const isComplete = nonExclusiveCollections.length === nonExclusiveItems.length;

      // Find completion time (when they got their last non-exclusive item)
      let completedAt: Date | null = null;
      if (isComplete && nonExclusiveCollections.length > 0) {
        const lastNonExclusiveCollection = nonExclusiveCollections
          .sort((a, b) => getTimestamp(b.submittedAt) - getTimestamp(a.submittedAt))[0];
        completedAt = new Date(getTimestamp(lastNonExclusiveCollection.submittedAt));
      }

      // Find last collection time
      let lastCollection: Date | null = null;
      if (uniqueCollections.length > 0) {
        const lastCollectionData = uniqueCollections
          .sort((a, b) => getTimestamp(b.submittedAt) - getTimestamp(a.submittedAt))[0];
        lastCollection = new Date(getTimestamp(lastCollectionData.submittedAt));
      }

      return {
        profile,
        totalCollections: uniqueCollections.length,
        nonExclusiveCollections: nonExclusiveCollections.length,
        exclusiveCollections: exclusiveCollections.length,
        isComplete,
        completedAt,
        lastCollection,
      };
    });

    // Filter out profiles with 0 collections first (only show profiles that collected from this hunt)
    const filteredStats = profileStats.filter(stat => stat.totalCollections > 0);
    console.log(`Filtered ${profileStats.length} profiles to ${filteredStats.length} with collections for hunt ${huntId}`);
    
    // Group profiles by userId to consolidate by user
    const userStatsMap = new Map<number, typeof filteredStats>();
    filteredStats.forEach(stat => {
      const userId = stat.profile.userId;
      if (!userStatsMap.has(userId)) {
        userStatsMap.set(userId, []);
      }
      userStatsMap.get(userId)!.push(stat);
    });

    // Create consolidated user entries
    const consolidatedUserStats = Array.from(userStatsMap.entries()).map(([userId, userProfiles]) => {
      // Sort profiles by collection count (desc), then by last collection time (asc)
      const sortedProfiles = userProfiles.sort((a, b) => {
        if (a.totalCollections !== b.totalCollections) {
          return b.totalCollections - a.totalCollections;
        }
        if (a.lastCollection && b.lastCollection) {
          return a.lastCollection.getTime() - b.lastCollection.getTime();
        }
        if (a.lastCollection && !b.lastCollection) return -1;
        if (!a.lastCollection && b.lastCollection) return 1;
        return 0;
      });

      // Get top profile (highest collection count)
      const topProfile = sortedProfiles[0];
      
      // Combine first names (limit to top 4 profiles by collection count)
      // Only includes profiles that have collected from this hunt (filtered on line 181)
      const topProfiles = sortedProfiles.slice(0, 4);
      const firstNames = topProfiles.map(p => p.profile.firstName);
      let combinedName: string;
      if (firstNames.length === 1) {
        combinedName = firstNames[0];
      } else if (firstNames.length === 2) {
        combinedName = `${firstNames[0]} & ${firstNames[1]}`;
      } else {
        const lastIndex = firstNames.length - 1;
        combinedName = firstNames.slice(0, lastIndex).join(', ') + ' & ' + firstNames[lastIndex];
      }
      console.log(`User ${userId}: Combined ${userProfiles.length} profiles into "${combinedName}" (${topProfiles.map(p => p.totalCollections).join(', ')} collections)`);

      // Find earliest last collection time across all profiles
      const earliestLastCollection = sortedProfiles
        .filter(p => p.lastCollection)
        .map(p => p.lastCollection!)
        .sort((a, b) => a.getTime() - b.getTime())[0] || null;

      // Aggregate completion metadata across all profiles
      const isComplete = sortedProfiles.some(p => p.isComplete);
      const earliestCompletedAt = sortedProfiles
        .filter(p => p.completedAt)
        .map(p => p.completedAt!)
        .sort((a, b) => a.getTime() - b.getTime())[0] || null;

      return {
        userId,
        profile: {
          ...topProfile.profile,
          firstName: combinedName, // Combined names
        },
        totalCollections: topProfile.totalCollections, // Highest count
        nonExclusiveCollections: topProfile.nonExclusiveCollections,
        exclusiveCollections: topProfile.exclusiveCollections,
        isComplete, // Aggregated: true if any profile completed
        completedAt: earliestCompletedAt, // Earliest completion time across all profiles
        lastCollection: earliestLastCollection, // Earliest collection time for tie-breaking
      };
    });

    // Sort consolidated users by leaderboard rules
    const sortedUserStats = consolidatedUserStats.sort((a, b) => {
      // First, sort by total collections (higher count wins)
      if (a.totalCollections !== b.totalCollections) {
        return b.totalCollections - a.totalCollections;
      }

      // If tied on collections, whoever collected their latest item earlier wins
      if (a.lastCollection && b.lastCollection) {
        return a.lastCollection.getTime() - b.lastCollection.getTime();
      }

      // If one has collections and other doesn't, prioritize the one with collections
      if (a.lastCollection && !b.lastCollection) return -1;
      if (!a.lastCollection && b.lastCollection) return 1;

      return 0;
    });

    // Create leaderboard entries with consolidated user data
    const leaderboardEntries: LeaderboardEntry[] = sortedUserStats.map((stat, index) => ({
      id: 0, // Will be set when saved to Firestore
      huntId,
      profileId: stat.profile.id,
      rank: index + 1,
      totalCollections: stat.totalCollections,
      nonExclusiveCollections: stat.nonExclusiveCollections,
      exclusiveCollections: stat.exclusiveCollections,
      isComplete: stat.isComplete,
      completedAt: stat.completedAt,
      lastCollection: stat.lastCollection,
      calculatedAt: new Date(),
      profile: stat.profile,
    }));

    console.log(`Calculated leaderboard with ${leaderboardEntries.length} consolidated user entries (from ${filteredStats.length} profiles)`);
    return leaderboardEntries;

  } catch (error) {
    console.error('Error calculating hunt leaderboard:', error);
    throw error;
  }
}

/**
 * Calculate item leaderboard for a specific hunt (which items are most collected)
 */
export async function calculateItemLeaderboard(huntId: number): Promise<ItemLeaderboardEntry[]> {
  console.log(`Calculating item leaderboard for hunt ${huntId}`);
  
  try {
    // Step 1: Get items for this hunt
    const itemsSnapshot = await collections.items.where('huntId', '==', huntId).get();
    const huntItems: ItemData[] = itemsSnapshot.docs.map(doc => ({
      id: parseInt(doc.id),
      ...doc.data()
    })) as ItemData[];
    
    const huntItemIds = huntItems.map(item => item.id);
    console.log(`Found ${huntItems.length} items for hunt ${huntId}`);
    
    if (huntItemIds.length === 0) {
      console.log(`No items found for hunt ${huntId}, returning empty item leaderboard`);
      return [];
    }
    
    // Step 2: Get only collections for items in this hunt (batch by 10 due to Firestore 'in' limit)
    const collectionsPromises = [];
    for (let i = 0; i < huntItemIds.length; i += 10) {
      const batch = huntItemIds.slice(i, i + 10);
      collectionsPromises.push(collections.collections.where('itemId', 'in', batch).get());
    }
    const collectionsSnapshots = await Promise.all(collectionsPromises);
    const allCollections: CollectionData[] = collectionsSnapshots.flatMap(snap => 
      snap.docs.map(doc => ({
        id: parseInt(doc.id),
        ...doc.data()
      }))
    ) as CollectionData[];

    console.log(`Targeted query results: ${huntItems.length} hunt items, ${allCollections.length} hunt-specific collections`);

    // Calculate collection count for each item
    const itemStats = huntItems.map(item => {
      // Count approved collections for this item
      const itemCollections = allCollections.filter(collection => 
        collection.itemId === item.id
      );

      return {
        item,
        collectionCount: itemCollections.length
      };
    });

    // Sort by collection count (desc), then by creation date (asc) for ties
    const sortedStats = itemStats.sort((a, b) => {
      // First, sort by collection count (higher count wins)
      if (a.collectionCount !== b.collectionCount) {
        return b.collectionCount - a.collectionCount;
      }

      // If tied on collection count, earlier created item wins
      const aTime = a.item.createdAt ? new Date(a.item.createdAt._seconds * 1000).getTime() : 0;
      const bTime = b.item.createdAt ? new Date(b.item.createdAt._seconds * 1000).getTime() : 0;
      return aTime - bTime;
    });

    // Create item leaderboard entries with ranks
    const itemLeaderboardEntries: ItemLeaderboardEntry[] = sortedStats.map((stat, index) => ({
      id: stat.item.id,
      huntId,
      name: stat.item.name,
      description: stat.item.description,
      imageUrl: stat.item.imageUrl,
      isExclusive: stat.item.isExclusive,
      collectionCount: stat.collectionCount,
      rank: index + 1,
      createdAt: stat.item.createdAt ? new Date(stat.item.createdAt._seconds * 1000) : undefined,
      locationId: stat.item.locationId
    }));

    console.log(`Calculated item leaderboard with ${itemLeaderboardEntries.length} entries`);
    return itemLeaderboardEntries;

  } catch (error) {
    console.error('Error calculating item leaderboard:', error);
    throw error;
  }
}

/**
 * Save leaderboard entries to Firestore
 */
export async function saveHuntLeaderboard(huntId: number, entries: LeaderboardEntry[]): Promise<void> {
  console.log(`Saving ${entries.length} leaderboard entries for hunt ${huntId}`);
  
  try {
    // First, delete existing leaderboard entries for this hunt
    const existingSnapshot = await collections.leaderboards
      .where('huntId', '==', huntId)
      .get();

    if (!existingSnapshot.empty) {
      const batch = collections.leaderboards.firestore.batch();
      existingSnapshot.docs.forEach(doc => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      console.log(`Deleted ${existingSnapshot.size} existing leaderboard entries`);
    }

    // Save new entries in batches (Firestore batch limit is 500)
    const batchSize = 500;
    const batches = [];
    
    for (let i = 0; i < entries.length; i += batchSize) {
      const batch = collections.leaderboards.firestore.batch();
      const batchEntries = entries.slice(i, i + batchSize);
      
      batchEntries.forEach(entry => {
        const id = Math.floor(Math.random() * 2147483647);
        const docRef = collections.leaderboards.doc(id.toString());
        batch.set(docRef, {
          huntId: entry.huntId,
          profileId: entry.profileId,
          userId: entry.profile.userId,
          rank: entry.rank,
          totalCollections: entry.totalCollections,
          nonExclusiveCollections: entry.nonExclusiveCollections,
          exclusiveCollections: entry.exclusiveCollections,
          isComplete: entry.isComplete,
          completedAt: entry.completedAt ? Timestamp.fromDate(entry.completedAt) : null,
          lastCollection: entry.lastCollection ? Timestamp.fromDate(entry.lastCollection) : null,
          calculatedAt: Timestamp.fromDate(entry.calculatedAt),
          profile: {
            id: entry.profile.id,
            firstName: entry.profile.firstName,
            lastName: entry.profile.lastName,
            userId: entry.profile.userId,
          },
        });
      });
      
      batches.push(batch);
    }

    // Execute all batches
    await Promise.all(batches.map(batch => batch.commit()));
    console.log(`Successfully saved ${entries.length} leaderboard entries in ${batches.length} batches`);

  } catch (error) {
    console.error('Error saving hunt leaderboard:', error);
    throw error;
  }
}

/**
 * Combined function to calculate and save leaderboard for a hunt
 * Used for background recalculation after collections
 */
export async function calculateAndSaveHuntLeaderboard(huntId: number): Promise<void> {
  console.log(`Calculate and save leaderboard for hunt ${huntId}...`);
  try {
    const entries = await calculateHuntLeaderboard(huntId);
    await saveHuntLeaderboard(huntId, entries);
    console.log(`Successfully recalculated and saved leaderboard for hunt ${huntId}`);
  } catch (error) {
    console.error(`Error in calculateAndSaveHuntLeaderboard for hunt ${huntId}:`, error);
    throw error;
  }
}

/**
 * Update leaderboard for a specific profile across all hunts
 */
export async function updateProfileLeaderboards(profileId: number): Promise<void> {
  console.log(`Updating leaderboards for profile ${profileId}`);
  
  try {
    // Get all hunts that this profile has collections in
    const collectionsSnapshot = await collections.collections
      .where('profileId', '==', profileId)
      .get();

    if (collectionsSnapshot.empty) {
      console.log(`No collections found for profile ${profileId}`);
      return;
    }

    // Get unique hunt IDs from collections
    const collectionData = collectionsSnapshot.docs.map(doc => doc.data());
    const itemIdsSet = new Set(collectionData.map(c => c.itemId));
    const itemIds = Array.from(itemIdsSet);
    
    if (itemIds.length === 0) {
      console.log(`No item IDs found for profile ${profileId}`);
      return;
    }

    // Get hunt IDs from items (batch by 10 due to Firestore 'in' limit)
    const huntIds = new Set<number>();
    const batchSize = 10;
    
    for (let i = 0; i < itemIds.length; i += batchSize) {
      const batchItemIds = itemIds.slice(i, i + batchSize);
      const itemsSnapshot = await collections.items
        .where('id', 'in', batchItemIds)
        .get();
      
      itemsSnapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.huntId) {
          huntIds.add(data.huntId);
        }
      });
    }

    console.log(`Found ${huntIds.size} hunts for profile ${profileId}: ${Array.from(huntIds)}`);

    // Recalculate leaderboards for affected hunts
    const huntIdsArray = Array.from(huntIds);
    await Promise.all(
      huntIdsArray.map(async (huntId) => {
        try {
          const leaderboard = await calculateHuntLeaderboard(huntId);
          await saveHuntLeaderboard(huntId, leaderboard);
          console.log(`Updated leaderboard for hunt ${huntId}`);
        } catch (error) {
          console.error(`Failed to update leaderboard for hunt ${huntId}:`, error);
        }
      })
    );

  } catch (error) {
    console.error('Error updating profile leaderboards:', error);
    throw error;
  }
}

/**
 * Get current leaderboard for a hunt
 */
export async function getHuntLeaderboard(huntId: number, limit: number = 50): Promise<LeaderboardEntry[]> {
  console.log(`Getting leaderboard for hunt ${huntId}, limit: ${limit}`);
  
  try {
    // Query without orderBy to avoid composite index requirement
    const snapshot = await collections.leaderboards
      .where('huntId', '==', huntId)
      .get();

    if (snapshot.empty) {
      console.log(`No leaderboard found for hunt ${huntId}, calculating...`);
      // If no pre-computed leaderboard exists, calculate it on-demand
      const entries = await calculateHuntLeaderboard(huntId);
      await saveHuntLeaderboard(huntId, entries);
      return entries.slice(0, limit);
    }

    // Get profile data for all entries (now includes denormalized profile data)
    const leaderboardData = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: parseInt(doc.id),
        huntId: data.huntId,
        profileId: data.profileId,
        userId: data.userId,
        rank: data.rank,
        totalCollections: data.totalCollections,
        nonExclusiveCollections: data.nonExclusiveCollections,
        exclusiveCollections: data.exclusiveCollections,
        isComplete: data.isComplete,
        completedAt: data.completedAt,
        lastCollection: data.lastCollection,
        calculatedAt: data.calculatedAt,
        profile: data.profile // May be undefined for old entries
      };
    });

    // Check if any entries are missing profile data and fetch them
    const missingProfiles = leaderboardData.filter(entry => !entry.profile);
    if (missingProfiles.length > 0) {
      console.log(`Found ${missingProfiles.length} leaderboard entries without profile data, fetching...`);
      
      const profileIdsSet = new Set(missingProfiles.map(entry => entry.profileId));
      const profileIds = Array.from(profileIdsSet);
      const profilesMap = new Map<number, ProfileData>();
      
      // Fetch profiles in batches
      for (let i = 0; i < profileIds.length; i += 10) {
        const batch = profileIds.slice(i, i + 10).map(id => id.toString());
        const profilesSnapshot = await collections.profiles.where(FieldPath.documentId(), 'in', batch).get();
        
        profilesSnapshot.docs.forEach(doc => {
          const profileData = doc.data() as ProfileData;
          profilesMap.set(parseInt(doc.id), {
            ...profileData,
            id: parseInt(doc.id)
          });
        });
      }
      
      // Fill in missing profile data
      leaderboardData.forEach(entry => {
        if (!entry.profile && profilesMap.has(entry.profileId)) {
          entry.profile = profilesMap.get(entry.profileId)!;
        } else if (!entry.profile) {
          // Last resort fallback if profile doesn't exist
          entry.profile = {
            id: entry.profileId,
            userId: entry.userId || 0,
            firstName: 'Unknown',
            lastName: 'Profile'
          };
        }
      });
    }

    // Combine leaderboard data with profile info
    const entries: LeaderboardEntry[] = leaderboardData.map(entry => ({
      id: entry.id,
      huntId: entry.huntId,
      profileId: entry.profileId,
      rank: entry.rank,
      totalCollections: entry.totalCollections,
      nonExclusiveCollections: entry.nonExclusiveCollections,
      exclusiveCollections: entry.exclusiveCollections,
      isComplete: entry.isComplete,
      completedAt: entry.completedAt?.toDate() || null,
      lastCollection: entry.lastCollection?.toDate() || null,
      calculatedAt: entry.calculatedAt?.toDate() || new Date(),
      profile: entry.profile!
    }));

    // Sort by rank and apply limit (since we removed orderBy from Firestore query)
    const sortedEntries = entries.sort((a, b) => a.rank - b.rank).slice(0, limit);
    
    console.log(`Retrieved ${sortedEntries.length} leaderboard entries for hunt ${huntId}`);
    return sortedEntries;

  } catch (error) {
    console.error('Error getting hunt leaderboard:', error);
    throw error;
  }
}