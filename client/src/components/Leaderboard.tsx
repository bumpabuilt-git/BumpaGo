import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, Trophy, Medal, User, Loader2, Users, Package, Star } from "lucide-react";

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

interface ItemLeaderboardResponse {
  items: ItemLeaderboardEntry[];
  totalItems: number;
  huntId: number;
}

interface Location {
  id: string;
  name: string;
  address: string;
}

export default function Leaderboard({ huntId, userProfiles }: LeaderboardProps) {
  // Get pre-computed leaderboard data (super fast!)
  const { data: leaderboardData, isLoading: profilesLoading, error: profilesError } = useQuery<LeaderboardResponse>({
    queryKey: [`/api/leaderboard/${huntId}`],
    enabled: !!huntId,
    staleTime: 30000, // 30 seconds - allow automatic background refresh
    gcTime: 5 * 60 * 1000, // 5 minutes in cache
    refetchInterval: 10000, // Check for updates every 10 seconds
  });

  // Get item leaderboard data
  const { data: itemLeaderboardData, isLoading: itemsLoading, error: itemsError } = useQuery<ItemLeaderboardResponse>({
    queryKey: [`/api/item-leaderboard/${huntId}`],
    enabled: !!huntId,
    staleTime: 30000, // 30 seconds - allow automatic background refresh
    gcTime: 5 * 60 * 1000, // 5 minutes in cache
    refetchInterval: 10000, // Check for updates every 10 seconds
  });

  // Get locations data for showing location names
  const { data: locations } = useQuery<Location[]>({
    queryKey: ['/api/locations'],
    enabled: !!huntId,
    staleTime: 10 * 60 * 1000, // 10 minutes cache
  });

  // Helper function to get location name by ID
  const getLocationName = (locationId?: string) => {
    if (!locationId || !locations) return 'Unknown Location';
    const location = locations.find(loc => loc.locationId === locationId);
    return location?.name || 'Unknown Location';
  };

  if (!huntId) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-center text-gray-500">Select a hunt to view the leaderboard</p>
        </CardContent>
      </Card>
    );
  }

  if (profilesLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span className="ml-2 text-gray-600">
              Loading leaderboard...
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (profilesError) {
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
  const itemLeaderboard = itemLeaderboardData?.items || [];

  // Function to get ordinal suffix
  const getOrdinalSuffix = (rank: number) => {
    if (rank >= 11 && rank <= 13) {
      return 'th';
    }
    switch (rank % 10) {
      case 1:
        return 'st';
      case 2:
        return 'nd';
      case 3:
        return 'rd';
      default:
        return 'th';
    }
  };

  // Function to render rank with ordinal suffix
  const renderRankWithOrdinal = (rank: number | null) => {
    if (rank === null) {
      return <span className="text-lg font-bold text-gray-500">—</span>;
    }
    return (
      <span className="text-lg font-bold text-gray-700">
        {rank}<sup className="text-xs">{getOrdinalSuffix(rank)}</sup>
      </span>
    );
  };

  // Helper function to check if a profile belongs to the current user
  const isUserProfile = (profileId: number) => {
    return userProfiles?.some(profile => profile.id === profileId) || false;
  };

  // Helper function to render profile leaderboard
  const renderProfileLeaderboard = () => {
    // Split leaderboard into top 10 and user's lower-ranked profiles
    const top10 = leaderboard.slice(0, 10);
    const userLowerRanked = leaderboard.slice(10).filter(entry => isUserProfile(entry.id));
    
    // Find user profiles that are not on the leaderboard at all (no collections)
    const userProfilesOnLeaderboard = leaderboard.map(entry => entry.id);
    const userProfilesNotOnLeaderboard = userProfiles?.filter(profile => 
      !userProfilesOnLeaderboard.includes(profile.id)
    ) || [];
    
    // Create entries for user profiles not on leaderboard
    const unrankedUserProfiles = userProfilesNotOnLeaderboard.map(profile => ({
      id: profile.id,
      firstName: profile.firstName,
      lastName: profile.lastName,
      regularCount: 0,
      exclusiveCount: 0,
      totalCount: 0,
      isComplete: false,
      rank: null // No rank since they have no collections
    }));
    
    const renderLeaderboardEntry = (entry: any, index: number, isUserLowerRanked = false) => {
      const isCurrentUser = isUserProfile(entry.id);
      
      return (
        <div key={entry.id} className={`p-4 rounded-lg border ${entry.rank <= 3 ? 'border-l-4' : ''} ${
          entry.rank === 1 ? 'border-l-yellow-500 bg-yellow-50' : 
          entry.rank === 2 ? 'border-l-gray-400 bg-gray-50' : 
          entry.rank === 3 ? 'border-l-amber-600 bg-amber-50' : 'bg-white'
        } ${isCurrentUser ? 'ring-2 ring-blue-500' : ''} ${isUserLowerRanked ? 'bg-blue-50' : ''}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                {renderRankWithOrdinal(entry.rank)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900">
                    {entry.firstName} {entry.lastName.charAt(0)}.
                  </h3>
                  {isCurrentUser && (
                    <Badge variant="default" className="text-xs bg-blue-600">
                      You
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-2">
                {entry.isComplete && (
                  <Badge className="text-xs bg-green-600">
                    Complete!
                  </Badge>
                )}
                <div className="text-2xl font-bold text-gray-700 flex items-center gap-1">
                  <span>{entry.regularCount}</span>
                  {entry.exclusiveCount > 0 && (
                    <>
                      <span className="text-lg">+</span>
                      <span className="flex items-center gap-1">
                        {entry.exclusiveCount}
                        <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    };
    
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 mb-6">
            <Users className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold">Collector Rankings</h2>
          </div>
          
          {leaderboard.length === 0 ? (
            <p className="text-center text-gray-500 py-4">No collectors found for this hunt yet.</p>
          ) : (
            <div className="space-y-3">
              {/* Top 10 Collectors */}
              {top10.map((entry, index) => renderLeaderboardEntry(entry, index))}
              
              {/* User's Lower-Ranked Profiles */}
              {(userLowerRanked.length > 0 || unrankedUserProfiles.length > 0) && (
                <>
                  <div className="flex items-center gap-2 py-2">
                    <div className="flex-1 border-t border-gray-300"></div>
                    <span className="text-sm text-gray-500 px-2">Your Other Collectors</span>
                    <div className="flex-1 border-t border-gray-300"></div>
                  </div>
                  {/* Ranked user profiles below top 10 */}
                  {userLowerRanked.map((entry, index) => renderLeaderboardEntry(entry, index, true))}
                  {/* Unranked user profiles (no collections yet) */}
                  {unrankedUserProfiles.map((entry, index) => renderLeaderboardEntry(entry, index, true))}
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  // Helper function to render item leaderboard
  const renderItemLeaderboard = () => {
    if (itemsError) {
      return (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-4">
              <Package className="h-5 w-5 text-green-600" />
              <h2 className="text-lg font-semibold">Item Rankings</h2>
            </div>
            <p className="text-center text-red-500 text-sm">Error loading item rankings.</p>
          </CardContent>
        </Card>
      );
    }

    if (itemsLoading) {
      return (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-4">
              <Package className="h-5 w-5 text-green-600" />
              <h2 className="text-lg font-semibold">Item Rankings</h2>
            </div>
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              <span className="ml-2 text-gray-600 text-sm">Loading item rankings...</span>
            </div>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 mb-6">
            <Package className="h-5 w-5 text-green-600" />
            <h2 className="text-lg font-semibold">Item Rankings</h2>
          </div>
          
          {itemLeaderboard.length === 0 ? (
            <p className="text-center text-gray-500 py-4">No items found for this hunt yet.</p>
          ) : (
            <div className="space-y-3">
              {itemLeaderboard.map((item, index) => (
                <div key={item.id} className={`p-4 rounded-lg border ${index < 3 ? 'border-l-4' : ''} ${
                  index === 0 ? 'border-l-yellow-500 bg-yellow-50' : 
                  index === 1 ? 'border-l-gray-400 bg-gray-50' : 
                  index === 2 ? 'border-l-amber-600 bg-amber-50' : 'bg-white'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        {renderRankWithOrdinal(item.rank)}
                      </div>
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded object-cover" />
                      )}
                      <div>
                        <div>
                          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                            {item.isExclusive && <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />}
                            {item.name}
                          </h3>
                          <span className="text-xs text-gray-500 block">at {getLocationName(item.locationId)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-gray-700">
                        {item.collectionCount}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {renderProfileLeaderboard()}
      {renderItemLeaderboard()}
    </div>
  );
}