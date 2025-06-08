import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, Trophy, Medal, User } from "lucide-react";

interface LeaderboardProps {
  huntId?: number | null;
  userProfiles?: any[];
}

// Helper function to handle both Firestore Timestamp objects and Date strings
const getTimestamp = (timestamp: any): number => {
  if (timestamp && timestamp._seconds) {
    return timestamp._seconds * 1000;
  }
  return new Date(timestamp).getTime();
};

export default function Leaderboard({ huntId, userProfiles }: LeaderboardProps) {
  // Get all profiles
  const { data: allProfiles, isLoading: profilesLoading } = useQuery({
    queryKey: ["/api/profiles/all"],
  });

  // Get all collections
  const { data: allCollections, isLoading: collectionsLoading } = useQuery({
    queryKey: ["/api/admin/collections"],
  });

  // Get all items for the hunt
  const { data: items, isLoading: itemsLoading } = useQuery({
    queryKey: ["/api/admin/items"],
  });

  // Get all locations
  const { data: locations, isLoading: locationsLoading } = useQuery({
    queryKey: ["/api/locations"],
  });

  // Calculate leaderboard data
  const leaderboard = React.useMemo(() => {
    if (!allProfiles || !allCollections || !items || !huntId) return [];

    // Get items for this hunt only (excluding exclusive items)
    const huntItems = items.filter((item: any) => 
      item.huntId === huntId && !item.isExclusive
    );

    // Get all items for this hunt (including exclusive items)
    const allHuntItems = items.filter((item: any) => item.huntId === huntId);
    const exclusiveHuntItems = items.filter((item: any) => 
      item.huntId === huntId && item.isExclusive
    );

    // Create profile stats
    const profileStats = allProfiles.map((profile: any) => {
      // Get all approved collections for this profile and hunt (remove duplicates)
      const allProfileCollections = allCollections.filter((collection: any) => 
        collection.profileId === profile.id && 
        collection.photoStatus === 'approved' &&
        allHuntItems.some((item: any) => item.id === collection.itemId)
      );

      // Remove duplicate collections by itemId (keep most recent)
      const uniqueCollections = allProfileCollections.reduce((acc: any[], current: any) => {
        const existing = acc.find(c => c.itemId === current.itemId);
        if (!existing) {
          acc.push(current);
        } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
          // Replace with more recent submission
          const index = acc.indexOf(existing);
          acc[index] = current;
        }
        return acc;
      }, []);

      // Separate non-exclusive and exclusive collections using unique collections
      const nonExclusiveCollections = uniqueCollections.filter((collection: any) => {
        const item = allHuntItems.find((item: any) => item.id === collection.itemId);
        return item && !item.isExclusive;
      });
      
      const exclusiveCollections = uniqueCollections.filter((collection: any) => {
        const item = allHuntItems.find((item: any) => item.id === collection.itemId);
        return item && item.isExclusive;
      });



      // Find most recent submission time for tie-breaking
      const mostRecentSubmission = uniqueCollections.length > 0 
        ? Math.max(...uniqueCollections.map((c: any) => {
            const timestamp = c.submittedAt;
            const date = timestamp._seconds ? new Date(timestamp._seconds * 1000) : new Date(timestamp);
            return date.getTime();
          }))
        : Date.now();



      // Check if this profile has completed the hunt (collected all non-exclusive items)
      const isComplete = nonExclusiveCollections.length >= huntItems.length && huntItems.length > 0;

      // Find most recent non-exclusive collection for status display
      const mostRecentNonExclusiveCollection = nonExclusiveCollections.length > 0 
        ? nonExclusiveCollections.reduce((latest: any, current: any) => {
            // Handle both Firestore Timestamp objects and Date strings
            const getCurrentTime = (timestamp: any) => {
              if (timestamp && timestamp._seconds) {
                return timestamp._seconds * 1000;
              }
              return new Date(timestamp).getTime();
            };
            
            const currentTime = getCurrentTime(current.submittedAt);
            const latestTime = getCurrentTime(latest.submittedAt);
            return currentTime > latestTime ? current : latest;
          })
        : null;

      // Get the item name for the most recent collection
      const mostRecentItemName = mostRecentNonExclusiveCollection
        ? huntItems.find((item: any) => item.id === mostRecentNonExclusiveCollection.itemId)?.name || 'Unknown Item'
        : null;

      return {
        profile,
        nonExclusiveCollected: nonExclusiveCollections.length,
        exclusiveCollected: exclusiveCollections.length,
        totalCollected: uniqueCollections.length, // For ranking purposes
        totalNonExclusiveItems: huntItems.length,
        mostRecentSubmission,
        isComplete,
        mostRecentNonExclusiveCollection,
        mostRecentItemName
      };
    });

    // Sort by total collections count (desc), then by most recent submission (asc - earlier dates win)
    return profileStats
      .filter(stat => stat.totalCollected > 0) // Only show profiles with at least 1 collection
      .sort((a, b) => {
        if (b.totalCollected !== a.totalCollected) {
          return b.totalCollected - a.totalCollected;
        }
        return a.mostRecentSubmission - b.mostRecentSubmission;
      })
      .slice(0, 10); // Top 10 collectors only
  }, [allProfiles, allCollections, items, huntId]);

  // Calculate user profile rankings using the exact same logic as the main leaderboard
  const userProfileRankings = React.useMemo(() => {
    if (!userProfiles || !allProfiles || !allCollections || !items || !huntId) return [];
    
    // Use the EXACT same calculation logic as the main leaderboard
    const huntItems = items.filter((item: any) => 
      item.huntId === huntId && !item.isExclusive
    );
    const allHuntItems = items.filter((item: any) => item.huntId === huntId);

    // Create profile stats using identical logic to main leaderboard
    const profileStats = allProfiles.map((profile: any) => {
      // Get all approved collections for this profile and hunt (remove duplicates)
      const allProfileCollections = allCollections.filter((collection: any) => 
        collection.profileId === profile.id && 
        collection.photoStatus === 'approved' &&
        allHuntItems.some((item: any) => item.id === collection.itemId)
      );

      // Remove duplicate collections by itemId (keep most recent)
      const uniqueCollections = allProfileCollections.reduce((acc: any[], current: any) => {
        const existing = acc.find(c => c.itemId === current.itemId);
        if (!existing) {
          acc.push(current);
        } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
          // Replace with more recent submission
          const index = acc.indexOf(existing);
          acc[index] = current;
        }
        return acc;
      }, []);

      // Find most recent submission time for tie-breaking (EXACT same logic)
      const mostRecentSubmission = uniqueCollections.length > 0 
        ? Math.max(...uniqueCollections.map((c: any) => {
            const timestamp = c.submittedAt;
            const date = timestamp._seconds ? new Date(timestamp._seconds * 1000) : new Date(timestamp);
            return date.getTime();
          }))
        : Date.now();

      return {
        profile,
        totalCollected: uniqueCollections.length,
        mostRecentSubmission
      };
    });

    // Sort using the EXACT same logic as the main leaderboard
    const sortedFullLeaderboard = profileStats
      .filter((stat: any) => stat.totalCollected > 0)
      .sort((a: any, b: any) => {
        if (b.totalCollected !== a.totalCollected) {
          return b.totalCollected - a.totalCollected;
        }
        return a.mostRecentSubmission - b.mostRecentSubmission;
      });
    
    return userProfiles.map(profile => {
      const leaderboardIndex = sortedFullLeaderboard.findIndex((entry: any) => entry.profile.id === profile.id);
      const rank = leaderboardIndex !== -1 ? leaderboardIndex + 1 : null;
      const leaderboardEntry = leaderboardIndex !== -1 ? sortedFullLeaderboard[leaderboardIndex] : null;
      
      return {
        profile,
        rank,
        totalCollected: leaderboardEntry ? leaderboardEntry.totalCollected : 0,
        isRanked: rank !== null
      };
    });
  }, [userProfiles, allProfiles, allCollections, items, huntId]);

  // Calculate item leaderboard data
  const itemLeaderboard = React.useMemo(() => {
    if (!allCollections || !items || !locations || !huntId) return [];

    // Get non-exclusive items for this hunt only
    const huntItems = items.filter((item: any) => 
      item.huntId === huntId && !item.isExclusive
    );

    // Calculate collection stats for each item
    const itemStats = huntItems.map((item: any) => {
      // Get all approved collections for this item
      const itemCollections = allCollections.filter((collection: any) => 
        collection.itemId === item.id && 
        collection.photoStatus === 'approved'
      );

      // Remove duplicate collections by profileId (keep most recent per profile)
      const uniqueCollections = itemCollections.reduce((acc: any[], current: any) => {
        const existing = acc.find(c => c.profileId === current.profileId);
        if (!existing) {
          acc.push(current);
        } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
          // Replace with more recent submission
          const index = acc.indexOf(existing);
          acc[index] = current;
        }
        return acc;
      }, []);

      // Find the most recent collection date from unique collections
      const lastCollected = uniqueCollections.length > 0
        ? uniqueCollections.reduce((latest: any, collection: any) => {
            const collectionDate = collection.submittedAt;
            return !latest || collectionDate._seconds > latest._seconds ? collectionDate : latest;
          }, null)
        : null;

      // Find the location for this item
      const location = locations.find((loc: any) => loc.locationId === item.locationId);

      return {
        id: item.id,
        name: item.name,
        imageUrl: item.imageUrl,
        collectionCount: uniqueCollections.length,
        lastCollected: lastCollected,
        location: location
      };
    });

    // Sort by collection count (descending), then by last collected date (most recent first)
    return itemStats
      .sort((a, b) => {
        if (b.collectionCount !== a.collectionCount) {
          return b.collectionCount - a.collectionCount;
        }
        // If same count, sort by most recent collection
        if (a.lastCollected && b.lastCollected) {
          return b.lastCollected._seconds - a.lastCollected._seconds;
        }
        return a.lastCollected ? -1 : 1;
      }); // Show all items
  }, [allCollections, items, locations, huntId]);



  // Create enhanced leaderboard that includes user profiles below top 10 if needed
  const enhancedLeaderboard = React.useMemo(() => {
    if (!userProfiles || userProfiles.length === 0) return leaderboard;
    
    const top10 = leaderboard.slice(0, 10);
    
    // Find user profiles that are not in the top 10
    const userProfilesNotInTop10 = userProfileRankings.filter(userRanking => 
      userRanking.isRanked && userRanking.rank > 10
    );
    
    // If no user profiles below top 10, just return the regular top 10
    if (userProfilesNotInTop10.length === 0) return top10;
    
    // Recreate the full leaderboard calculation to get entries for user profiles not in top 10
    const huntItems = items?.filter((item: any) => 
      item.huntId === huntId && !item.isExclusive
    ) || [];
    const allHuntItems = items?.filter((item: any) => item.huntId === huntId) || [];

    const fullProfileStats = allProfiles?.map((profile: any) => {
      const allProfileCollections = allCollections?.filter((collection: any) => 
        collection.profileId === profile.id && 
        collection.photoStatus === 'approved' &&
        allHuntItems.some((item: any) => item.id === collection.itemId)
      ) || [];

      const uniqueCollections = allProfileCollections.reduce((acc: any[], current: any) => {
        const existing = acc.find(c => c.itemId === current.itemId);
        if (!existing) {
          acc.push(current);
        } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
          const index = acc.indexOf(existing);
          acc[index] = current;
        }
        return acc;
      }, []);

      const mostRecentSubmission = uniqueCollections.length > 0 
        ? Math.max(...uniqueCollections.map((c: any) => {
            const timestamp = c.submittedAt;
            const date = timestamp._seconds ? new Date(timestamp._seconds * 1000) : new Date(timestamp);
            return date.getTime();
          }))
        : Date.now();

      return {
        profile,
        totalCollected: uniqueCollections.length,
        mostRecentSubmission
      };
    }) || [];

    const fullLeaderboard = fullProfileStats
      .filter((stat: any) => stat.totalCollected > 0)
      .sort((a: any, b: any) => {
        if (b.totalCollected !== a.totalCollected) {
          return b.totalCollected - a.totalCollected;
        }
        return a.mostRecentSubmission - b.mostRecentSubmission;
      });
    
    // Get the full leaderboard entries for user profiles not in top 10
    const userEntriesNotInTop10 = userProfilesNotInTop10.map(userRanking => {
      const matchingEntry = fullLeaderboard.find((entry: any) => entry.profile.id === userRanking.profile.id);
      if (!matchingEntry) return null;
      
      // Calculate the same fields as the main leaderboard
      const allProfileCollections = allCollections?.filter((collection: any) => 
        collection.profileId === userRanking.profile.id && 
        collection.photoStatus === 'approved' &&
        allHuntItems.some((item: any) => item.id === collection.itemId)
      ) || [];

      const uniqueCollections = allProfileCollections.reduce((acc: any[], current: any) => {
        const existing = acc.find(c => c.itemId === current.itemId);
        if (!existing) {
          acc.push(current);
        } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
          const index = acc.indexOf(existing);
          acc[index] = current;
        }
        return acc;
      }, []);

      const nonExclusiveCollections = uniqueCollections.filter((collection: any) => {
        const item = allHuntItems.find((item: any) => item.id === collection.itemId);
        return item && !item.isExclusive;
      });
      
      const exclusiveCollections = uniqueCollections.filter((collection: any) => {
        const item = allHuntItems.find((item: any) => item.id === collection.itemId);
        return item && item.isExclusive;
      });

      const mostRecentNonExclusiveCollection = nonExclusiveCollections.length > 0 
        ? nonExclusiveCollections.reduce((latest: any, current: any) => {
            const currentTime = new Date(current.submittedAt).getTime();
            const latestTime = new Date(latest.submittedAt).getTime();
            return currentTime > latestTime ? current : latest;
          })
        : null;

      const isComplete = nonExclusiveCollections.length >= huntItems.length && huntItems.length > 0;

      const mostRecentItemName = mostRecentNonExclusiveCollection
        ? huntItems.find((item: any) => item.id === mostRecentNonExclusiveCollection.itemId)?.name || 'Unknown Item'
        : null;
      
      return { 
        ...matchingEntry, 
        actualRank: userRanking.rank,
        nonExclusiveCollected: nonExclusiveCollections.length,
        exclusiveCollected: exclusiveCollections.length,
        totalNonExclusiveItems: huntItems.length,
        isComplete,
        mostRecentNonExclusiveCollection,
        mostRecentItemName
      };
    }).filter(Boolean);
    
    return [...top10, ...userEntriesNotInTop10];
  }, [leaderboard, userProfiles, userProfileRankings, allProfiles, allCollections, items, huntId]);

  const isLoading = profilesLoading || collectionsLoading || itemsLoading || locationsLoading;

  if (!huntId) {
    return (
      <div className="p-4 text-center">
        <p className="text-gray-500">No hunt selected</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-4 text-center">
        <p className="text-gray-500">Leaderboard Loading...</p>
      </div>
    );
  }

  if (leaderboard.length === 0) {
    return (
      <div className="p-4 text-center">
        <p className="text-gray-500">No collections found for this hunt yet. Be the first to start collecting!</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      {/* Top Collectors Heading */}
      <div className="py-3 px-4 rounded-t-lg" style={{ backgroundColor: 'hsl(var(--navy))' }}>
        <h2 className="text-lg font-semibold text-white text-center">Top Collectors</h2>
      </div>
      
      {/* Full Leaderboard List */}
      <Card className="rounded-t-none border-t-0">
        
        <div className="divide-y divide-gray-200">
          {enhancedLeaderboard.map((entry: any, index: number) => {
            const isTopThree = index < 3;
            const isUserProfile = userProfiles?.some(p => p.id === entry.profile.id);
            const isInTop10 = index < 10;
            const displayPosition = entry.actualRank || (index + 1);
            
            return (
              <div key={entry.profile.id} className={`p-4 flex items-center justify-between ${
                isTopThree && isInTop10 ? 'bg-gray-50' : ''
              } ${isUserProfile && !isInTop10 ? 'bg-blue-50' : ''}`}>
                <div className="flex items-center space-x-3 flex-1">
                  <div className={`rounded-full w-10 h-10 flex items-center justify-center ${
                    displayPosition === 1 ? 'bg-yellow-100 text-yellow-600' :
                    displayPosition === 2 ? 'bg-gray-200 text-gray-600' :
                    displayPosition === 3 ? 'bg-orange-100 text-orange-600' :
                    isUserProfile ? 'bg-blue-100 text-blue-600' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    <span className="font-semibold text-sm">{displayPosition}</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <p className="font-medium text-gray-900">
                          {entry.profile.firstName} {entry.profile.lastName[0]}.
                        </p>
                        {isUserProfile && (
                          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                            Your Profile
                          </Badge>
                        )}
                      </div>
                      <p className="font-semibold text-gray-900 text-sm">
                        {entry.nonExclusiveCollected}/{entry.totalNonExclusiveItems}
                        {entry.exclusiveCollected > 0 && (
                          <span className="ml-2 inline-flex items-center gap-1 text-black font-normal">
                            + {entry.exclusiveCollected} <span className="text-yellow-500">★</span>
                          </span>
                        )}
                      </p>
                    </div>
                    <p className="text-xs text-gray-500">
                      {entry.isComplete && entry.mostRecentNonExclusiveCollection ? 
                        `Completed on ${(() => {
                          const timestamp = entry.mostRecentNonExclusiveCollection.submittedAt;
                          if (timestamp && timestamp._seconds) {
                            return new Date(timestamp._seconds * 1000).toLocaleDateString('en-US', { timeZone: 'UTC' });
                          }
                          return new Date(timestamp).toLocaleDateString('en-US', { timeZone: 'UTC' });
                        })()}` :
                        !entry.isComplete && entry.mostRecentNonExclusiveCollection && entry.mostRecentItemName ?
                        `${entry.mostRecentItemName} collected on ${(() => {
                          const timestamp = entry.mostRecentNonExclusiveCollection.submittedAt;
                          if (timestamp && timestamp._seconds) {
                            return new Date(timestamp._seconds * 1000).toLocaleDateString('en-US', { timeZone: 'UTC' });
                          }
                          return new Date(timestamp).toLocaleDateString('en-US', { timeZone: 'UTC' });
                        })()}` :
                        entry.isComplete ? "Hunt Complete!" : "In progress"
                      }
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Item Popularity Heading */}
      <div className="py-3 px-4 rounded-t-lg mt-6" style={{ backgroundColor: 'hsl(var(--navy))' }}>
        <h2 className="text-lg font-semibold text-white text-center">Most Popular Items</h2>
      </div>
      
      {/* Item Popularity List */}
      <Card className="rounded-t-none border-t-0">
        <div className="divide-y divide-gray-200">
          {itemLeaderboard.map((item: any, index: number) => (
            <div key={item.id} className="p-4 flex items-center space-x-4">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-400 text-xs">
                      No Image
                    </div>
                  )}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base font-medium text-gray-900 truncate">
                  {item.name}
                </p>
                {item.location && (
                  <p className="text-xs text-gray-500 mb-1">
                    <a
                      href={`https://www.google.com/maps?q=${encodeURIComponent(
                        `${item.location.name}, ${item.location.street}, ${item.location.city}, ${item.location.state} ${item.location.zip}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 hover:underline"
                    >
                      {item.location.name}
                    </a>
                  </p>
                )}
                <p className="text-xs text-gray-500">
                  Last collected: {item.lastCollected ? new Date(item.lastCollected._seconds * 1000).toLocaleDateString('en-US', { timeZone: 'UTC' }) : 'Never'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-gray-900">
                  {item.collectionCount}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
