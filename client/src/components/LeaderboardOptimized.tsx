import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, Trophy, Medal, User } from "lucide-react";

interface LeaderboardOptimizedProps {
  huntId?: number | null;
  userProfiles?: any[];
}

export default function LeaderboardOptimized({ huntId, userProfiles }: LeaderboardOptimizedProps) {
  // Use optimized leaderboard API
  const { data: leaderboardData, isLoading } = useQuery({
    queryKey: ["/api/leaderboard", huntId],
    queryFn: () => fetch(`/api/leaderboard/${huntId}`).then(res => res.json()),
    enabled: !!huntId,
    staleTime: 1000 * 60 * 2, // Cache for 2 minutes
  });

  const leaderboard = leaderboardData?.leaderboard || [];
  const totalItems = leaderboardData?.totalItems || 0;
  const totalExclusiveItems = leaderboardData?.totalExclusiveItems || 0;

  // Calculate user profile rankings
  const userProfileRankings = React.useMemo(() => {
    if (!userProfiles || !leaderboard.length) return [];
    
    return userProfiles.map(profile => {
      const leaderboardEntry = leaderboard.find((entry: any) => entry.id === profile.id);
      
      return {
        profile,
        rank: leaderboardEntry ? leaderboardEntry.rank : null,
        regularCount: leaderboardEntry ? leaderboardEntry.regularCount : 0,
        exclusiveCount: leaderboardEntry ? leaderboardEntry.exclusiveCount : 0,
        isRanked: !!leaderboardEntry,
        isComplete: leaderboardEntry ? leaderboardEntry.isComplete : false
      };
    });
  }, [userProfiles, leaderboard]);

  // Get rank icon based on position
  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Crown className="h-4 w-4 text-yellow-500" />;
      case 2: return <Trophy className="h-4 w-4 text-gray-400" />;
      case 3: return <Medal className="h-4 w-4 text-amber-600" />;
      default: return <User className="h-4 w-4 text-gray-500" />;
    }
  };

  // Get rank styling
  const getRankStyling = (rank: number) => {
    switch (rank) {
      case 1: return "bg-gradient-to-r from-yellow-400 to-yellow-600 text-white";
      case 2: return "bg-gradient-to-r from-gray-300 to-gray-500 text-white";
      case 3: return "bg-gradient-to-r from-amber-400 to-amber-600 text-white";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded animate-pulse"></div>
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-200 rounded animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (!huntId) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">No hunt selected</p>
      </div>
    );
  }

  const topLeaderboard = leaderboard.slice(0, 10);

  return (
    <div className="space-y-4">
      {/* Top 10 Leaderboard */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold text-gray-900">Top Collectors</h3>
        
        {topLeaderboard.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500">No collectors yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {topLeaderboard.map((entry: any) => (
              <Card key={entry.id} className="overflow-hidden">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`
                        flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm
                        ${getRankStyling(entry.rank)}
                      `}>
                        {entry.rank <= 3 ? getRankIcon(entry.rank) : entry.rank}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">
                          {entry.firstName} {entry.lastName}
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-500">
                          <span>{entry.regularCount} of {totalItems}</span>
                          {entry.exclusiveCount > 0 && (
                            <Badge variant="secondary" className="text-xs">
                              +{entry.exclusiveCount}★
                            </Badge>
                          )}
                          {entry.isComplete && (
                            <Badge variant="default" className="text-xs bg-green-100 text-green-800">
                              Complete
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium text-gray-900">
                        {entry.regularCount + entry.exclusiveCount} items
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* User Collector Rankings */}
      {userProfileRankings.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-gray-900">Your Collectors</h3>
          <div className="space-y-2">
            {userProfileRankings.map((entry: any) => (
              <Card key={entry.profile.id} className="overflow-hidden border-blue-200 bg-blue-50">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`
                        flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm
                        ${entry.isRanked ? getRankStyling(entry.rank) : 'bg-gray-100 text-gray-500'}
                      `}>
                        {entry.isRanked ? (
                          entry.rank <= 3 ? getRankIcon(entry.rank) : entry.rank
                        ) : (
                          <User className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">
                          {entry.profile.firstName} {entry.profile.lastName}
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-500">
                          <span>{entry.regularCount} of {totalItems}</span>
                          {entry.exclusiveCount > 0 && (
                            <Badge variant="secondary" className="text-xs">
                              +{entry.exclusiveCount}★
                            </Badge>
                          )}
                          {entry.isComplete && (
                            <Badge variant="default" className="text-xs bg-green-100 text-green-800">
                              Complete
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium text-gray-900">
                        {entry.regularCount + entry.exclusiveCount} items
                      </div>
                      {!entry.isRanked && entry.regularCount + entry.exclusiveCount === 0 && (
                        <div className="text-xs text-gray-500">Not ranked</div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}