import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, Trophy, Medal, User, Loader2 } from "lucide-react";

interface LeaderboardProps {
  huntId?: number | null;
  userProfiles?: any[];
}

interface LeaderboardEntry {
  id: number;
  firstName: string;
  lastName: string;
  userId: number;
  regularCount: number;
  exclusiveCount: number;
  totalItems: number;
  totalExclusiveItems: number;
  isComplete: boolean;
  rank: number;
  completionDate?: number | null;
}

interface LeaderboardResponse {
  leaderboard: LeaderboardEntry[];
  totalItems: number;
  totalExclusiveItems: number;
  totalParticipants: number;
}

export default function Leaderboard({ huntId, userProfiles }: LeaderboardProps) {
  // Get pre-computed leaderboard data (super fast!)
  const { data: leaderboardData, isLoading, error } = useQuery<LeaderboardResponse>({
    queryKey: [`/api/leaderboard/${huntId}`],
    enabled: !!huntId,
    staleTime: 5 * 60 * 1000, // 5 minutes cache
    gcTime: 10 * 60 * 1000, // 10 minutes in cache
  });

  if (!huntId) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-center text-gray-500">Select a hunt to view the leaderboard</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span className="ml-2 text-gray-600">Loading leaderboard...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-center text-red-500">Error loading leaderboard. Please try again.</p>
        </CardContent>
      </Card>
    );
  }

  const leaderboard = leaderboardData?.leaderboard || [];
  const totalItems = leaderboardData?.totalItems || 0;

  if (leaderboard.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-center text-gray-500">No collectors found for this hunt yet.</p>
        </CardContent>
      </Card>
    );
  }

  // Function to get rank icon
  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="h-5 w-5 text-yellow-500" />;
      case 2:
        return <Trophy className="h-5 w-5 text-gray-400" />;
      case 3:
        return <Medal className="h-5 w-5 text-amber-600" />;
      default:
        return <User className="h-5 w-5 text-gray-400" />;
    }
  };

  // Function to get rank color
  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1:
        return "bg-yellow-50 border-yellow-200";
      case 2:
        return "bg-gray-50 border-gray-200";
      case 3:
        return "bg-amber-50 border-amber-200";
      default:
        return "bg-white border-gray-200";
    }
  };

  return (
    <div className="space-y-4">
      {/* Header with stats */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Top Collectors</h2>
            <div className="text-sm text-gray-500">
              {leaderboardData?.totalParticipants || 0} participants
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Leaderboard entries */}
      <div className="space-y-3">
        {leaderboard.slice(0, 10).map((entry) => (
          <Card key={entry.id} className={`border-2 ${getRankColor(entry.rank)}`}>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    {getRankIcon(entry.rank)}
                    <span className="text-lg font-semibold text-gray-700">
                      #{entry.rank}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">
                      {entry.firstName} {entry.lastName.charAt(0)}.
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-xs">
                        {entry.regularCount}/{totalItems} Items
                      </Badge>
                      {entry.exclusiveCount > 0 && (
                        <Badge variant="outline" className="text-xs">
                          +{entry.exclusiveCount} Exclusive
                        </Badge>
                      )}
                      {entry.isComplete && (
                        <Badge className="text-xs bg-green-600">
                          Complete!
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-gray-700">
                    {entry.regularCount + entry.exclusiveCount}
                  </div>
                  <div className="text-xs text-gray-500">
                    {entry.isComplete 
                      ? "Hunt Complete" 
                      : "Collecting"
                    }
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* User profiles section if provided */}
      {userProfiles && userProfiles.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <h3 className="text-lg font-semibold mb-4">Your Profiles</h3>
            <div className="space-y-3">
              {userProfiles.map((profile) => {
                // Find this profile in the leaderboard
                const leaderboardEntry = leaderboard.find(entry => entry.id === profile.id);
                
                return (
                  <div key={profile.id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        {leaderboardEntry ? getRankIcon(leaderboardEntry.rank) : <User className="h-5 w-5 text-gray-400" />}
                        <span className="font-medium text-gray-700">
                          {leaderboardEntry ? `#${leaderboardEntry.rank}` : "Not ranked"}
                        </span>
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">
                          {profile.firstName} {profile.lastName.charAt(0)}.
                        </h4>
                        {leaderboardEntry && (
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="secondary" className="text-xs">
                              {leaderboardEntry.regularCount}/{totalItems} Items
                            </Badge>
                            {leaderboardEntry.exclusiveCount > 0 && (
                              <Badge variant="outline" className="text-xs">
                                +{leaderboardEntry.exclusiveCount} Exclusive
                              </Badge>
                            )}
                            {leaderboardEntry.isComplete && (
                              <Badge className="text-xs bg-green-600">
                                Complete!
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {leaderboardEntry ? (
                        <>
                          <div className="text-lg font-bold text-gray-700">
                            {leaderboardEntry.regularCount + leaderboardEntry.exclusiveCount}
                          </div>
                          <div className="text-xs text-gray-500">
                            {leaderboardEntry.isComplete 
                              ? "Hunt Complete" 
                              : "Collecting"
                            }
                          </div>
                        </>
                      ) : (
                        <div className="text-sm text-gray-500">
                          Start collecting!
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}