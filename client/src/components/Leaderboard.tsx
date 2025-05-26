import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, Trophy, Medal, User } from "lucide-react";

interface LeaderboardProps {
  huntId?: number | null;
}

export default function Leaderboard({ huntId }: LeaderboardProps) {
  // Get all profiles
  const { data: allProfiles } = useQuery({
    queryKey: ["/api/profiles/all"],
  });

  // Get all collections
  const { data: allCollections } = useQuery({
    queryKey: ["/api/admin/collections"],
  });

  // Get all items for the hunt
  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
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
      // Get all approved collections for this profile and hunt
      const allProfileCollections = allCollections.filter((collection: any) => 
        collection.profileId === profile.id && 
        collection.photoStatus === 'approved' &&
        allHuntItems.some((item: any) => item.id === collection.itemId)
      );

      // Separate non-exclusive and exclusive collections
      const nonExclusiveCollections = allProfileCollections.filter((collection: any) => {
        const item = allHuntItems.find((item: any) => item.id === collection.itemId);
        return item && !item.isExclusive;
      });
      
      const exclusiveCollections = allProfileCollections.filter((collection: any) => {
        const item = allHuntItems.find((item: any) => item.id === collection.itemId);
        return item && item.isExclusive;
      });

      // Find earliest submission time for tie-breaking
      const earliestSubmission = allProfileCollections.length > 0 
        ? Math.min(...allProfileCollections.map((c: any) => new Date(c.submittedAt).getTime()))
        : Date.now();

      // Check if this profile has completed the hunt (collected all non-exclusive items)
      const isComplete = nonExclusiveCollections.length >= huntItems.length && huntItems.length > 0;

      return {
        profile,
        nonExclusiveCollected: nonExclusiveCollections.length,
        exclusiveCollected: exclusiveCollections.length,
        totalCollected: allProfileCollections.length, // For ranking purposes
        totalNonExclusiveItems: huntItems.length,
        earliestSubmission,
        isComplete
      };
    });

    // Sort by total collections count (desc), then by earliest submission (asc)
    return profileStats
      .filter(stat => stat.totalCollected > 0) // Only show profiles with at least 1 collection
      .sort((a, b) => {
        if (b.totalCollected !== a.totalCollected) {
          return b.totalCollected - a.totalCollected;
        }
        return a.earliestSubmission - b.earliestSubmission;
      })
      .slice(0, 10); // Top 10 only
  }, [allProfiles, allCollections, items, huntId]);

  const topThree = leaderboard.slice(0, 3);
  const remaining = leaderboard.slice(3);

  if (!huntId || leaderboard.length === 0) {
    return (
      <div className="p-4 text-center">
        <p className="text-gray-500">No collections found for this hunt yet. Be the first to start collecting!</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      
      {/* Top 3 Podium */}
      {topThree.length > 0 && (
        <div className="flex items-end justify-center space-x-2 mb-8">
          {/* 2nd Place */}
          {topThree[1] && (
            <div className="text-center">
              <div className="bg-gray-300 rounded-full w-16 h-16 flex items-center justify-center mb-2 shadow-lg">
                <Medal className="text-gray-600 h-6 w-6" />
              </div>
              <div className="bg-gray-300 rounded-lg p-3 h-20 flex items-end shadow-md">
                <div className="text-center w-full">
                  <p className="text-sm font-semibold text-gray-700">
                    {topThree[1].profile.firstName} {topThree[1].profile.lastName[0]}.
                  </p>
                  <p className="text-xs text-gray-600">
                    {topThree[1].nonExclusiveCollected}/{topThree[1].totalNonExclusiveItems}
                    {topThree[1].exclusiveCollected > 0 && ` + ${topThree[1].exclusiveCollected} ${topThree[1].exclusiveCollected === 1 ? 'ex' : 'ex'}`}
                  </p>
                  <div className="text-xs text-gray-500 mt-1">🥈 2nd</div>
                </div>
              </div>
            </div>
          )}

          {/* 1st Place */}
          {topThree[0] && (
            <div className="text-center">
              <div className="bg-yellow-400 rounded-full w-20 h-20 flex items-center justify-center mb-2 animate-pulse shadow-lg">
                <Crown className="text-yellow-800 h-8 w-8" />
              </div>
              <div className="bg-yellow-400 rounded-lg p-4 h-24 flex items-end shadow-lg">
                <div className="text-center w-full">
                  <p className="text-sm font-bold text-yellow-900">
                    {topThree[0].profile.firstName} {topThree[0].profile.lastName[0]}.
                  </p>
                  <p className="text-xs text-yellow-800">
                    {topThree[0].nonExclusiveCollected}/{topThree[0].totalNonExclusiveItems}
                    {topThree[0].exclusiveCollected > 0 && ` + ${topThree[0].exclusiveCollected} ${topThree[0].exclusiveCollected === 1 ? 'ex' : 'ex'}`} ✨
                  </p>
                  <div className="text-xs text-yellow-700 mt-1 font-bold">🏆 1st</div>
                </div>
              </div>
            </div>
          )}

          {/* 3rd Place */}
          {topThree[2] && (
            <div className="text-center">
              <div className="bg-orange-300 rounded-full w-14 h-14 flex items-center justify-center mb-2 shadow-lg">
                <Trophy className="text-orange-600 h-5 w-5" />
              </div>
              <div className="bg-orange-300 rounded-lg p-2 h-16 flex items-end shadow-md">
                <div className="text-center w-full">
                  <p className="text-sm font-semibold text-orange-700">
                    {topThree[2].profile.firstName} {topThree[2].profile.lastName[0]}.
                  </p>
                  <p className="text-xs text-orange-600">
                    {topThree[2].nonExclusiveCollected}/{topThree[2].totalNonExclusiveItems}
                    {topThree[2].exclusiveCollected > 0 && ` + ${topThree[2].exclusiveCollected} ${topThree[2].exclusiveCollected === 1 ? 'ex' : 'ex'}`}
                  </p>
                  <div className="text-xs text-orange-500 mt-1">🥉 3rd</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Leaderboard List */}
      <Card>
        
        <div className="divide-y divide-gray-200">
          {leaderboard.map((entry: any, index: number) => {
            const isTopThree = index < 3;
            const position = index + 1;
            
            return (
              <div key={entry.profile.id} className={`p-4 flex items-center justify-between ${
                isTopThree ? 'bg-gray-50' : ''
              }`}>
                <div className="flex items-center space-x-3">
                  <div className={`rounded-full w-10 h-10 flex items-center justify-center ${
                    position === 1 ? 'bg-yellow-100 text-yellow-600' :
                    position === 2 ? 'bg-gray-200 text-gray-600' :
                    position === 3 ? 'bg-orange-100 text-orange-600' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    <span className="font-semibold text-sm">{position}</span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">
                      {entry.profile.firstName} {entry.profile.lastName[0]}.
                    </p>
                    <p className="text-sm text-gray-500">
                      {entry.isComplete ? "Hunt Complete!" : "In progress"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-900">
                    {entry.nonExclusiveCollected}/{entry.totalNonExclusiveItems}
                    {entry.exclusiveCollected > 0 && ` + ${entry.exclusiveCollected} ${entry.exclusiveCollected === 1 ? 'exclusive' : 'exclusives'}`}
                  </p>
                  <p className="text-xs text-gray-500">items found</p>
                  {entry.isComplete && (
                    <Badge className="bg-emerald-100 text-emerald-800 text-xs mt-1">
                      Complete
                    </Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
