import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, Trophy, Medal, User, Loader2, Users, Package } from "lucide-react";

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
  const [activeTab, setActiveTab] = useState<'profiles' | 'items'>('profiles');

  // Get pre-computed leaderboard data (super fast!)
  const { data: leaderboardData, isLoading: profilesLoading, error: profilesError } = useQuery<LeaderboardResponse>({
    queryKey: [`/api/leaderboard/${huntId}`],
    enabled: !!huntId && activeTab === 'profiles',
    staleTime: 5 * 60 * 1000, // 5 minutes cache
    gcTime: 10 * 60 * 1000, // 10 minutes in cache
  });

  // Get item leaderboard data
  const { data: itemLeaderboardData, isLoading: itemsLoading, error: itemsError } = useQuery<ItemLeaderboardResponse>({
    queryKey: [`/api/item-leaderboard/${huntId}`],
    enabled: !!huntId && activeTab === 'items',
    staleTime: 2 * 60 * 1000, // 2 minutes cache
    gcTime: 5 * 60 * 1000, // 5 minutes in cache
  });

  // Get locations data for showing location names
  const { data: locations } = useQuery<Location[]>({
    queryKey: ['/api/locations'],
    enabled: !!huntId && activeTab === 'items',
    staleTime: 10 * 60 * 1000, // 10 minutes cache
  });

  // Helper function to get location name by ID
  const getLocationName = (locationId?: string) => {
    if (!locationId || !locations) return 'Unknown Location';
    const location = locations.find(loc => loc.id === locationId);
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

  const isLoading = activeTab === 'profiles' ? profilesLoading : itemsLoading;
  const currentError = activeTab === 'profiles' ? profilesError : itemsError;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span className="ml-2 text-gray-600">
              Loading {activeTab === 'profiles' ? 'profile' : 'item'} leaderboard...
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (currentError) {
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

  // Helper function to render profile leaderboard
  const renderProfileLeaderboard = () => {
    if (leaderboard.length === 0) {
      return (
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-500">No collectors found for this hunt yet.</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <>
        {/* Profile Rankings */}
        <div className="grid gap-3">
          {leaderboard.map((entry, index) => (
            <Card key={entry.id} className={`${index < 3 ? 'border-l-4' : ''} ${
              index === 0 ? 'border-l-yellow-500 bg-yellow-50' : 
              index === 1 ? 'border-l-gray-400 bg-gray-50' : 
              index === 2 ? 'border-l-amber-600 bg-amber-50' : ''
            }`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      {getRankIcon(entry.rank)}
                      <span className="text-lg font-bold text-gray-700">#{entry.rank}</span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">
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
                    <div className="text-2xl font-bold text-gray-700">
                      {entry.regularCount + entry.exclusiveCount}
                    </div>
                    <div className="text-sm text-gray-500">
                      {entry.isComplete ? "Hunt Complete" : "Collecting"}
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
      </>
    );
  };

  // Helper function to render item leaderboard
  const renderItemLeaderboard = () => {
    if (itemLeaderboard.length === 0) {
      return (
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-500">No items found for this hunt yet.</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="grid gap-3">
        {itemLeaderboard.map((item, index) => (
          <Card key={item.id} className={`${index < 3 ? 'border-l-4' : ''} ${
            index === 0 ? 'border-l-yellow-500 bg-yellow-50' : 
            index === 1 ? 'border-l-gray-400 bg-gray-50' : 
            index === 2 ? 'border-l-amber-600 bg-amber-50' : ''
          }`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    {getRankIcon(item.rank)}
                    <span className="text-lg font-bold text-gray-700">#{item.rank}</span>
                  </div>
                  {item.imageUrl && (
                    <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded object-cover" />
                  )}
                  <div>
                    <h3 className="font-semibold text-gray-900">{item.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant={item.isExclusive ? "default" : "secondary"} className="text-xs">
                        {item.isExclusive ? 'Exclusive' : 'Regular'}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        at {getLocationName(item.locationId)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-gray-700">
                    {item.collectionCount}
                  </div>
                  <div className="text-sm text-gray-500">
                    {item.collectionCount === 1 ? 'collection' : 'collections'}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toggle between Profile and Item Leaderboards */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center">
            <div className="flex bg-gray-100 rounded-lg p-1">
              <Button
                variant={activeTab === 'profiles' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('profiles')}
                className={`flex items-center gap-2 ${
                  activeTab === 'profiles' ? 'bg-white shadow-sm' : 'hover:bg-gray-200'
                }`}
              >
                <Users className="h-4 w-4" />
                Profile Rankings
              </Button>
              <Button
                variant={activeTab === 'items' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('items')}
                className={`flex items-center gap-2 ${
                  activeTab === 'items' ? 'bg-white shadow-sm' : 'hover:bg-gray-200'
                }`}
              >
                <Package className="h-4 w-4" />
                Item Rankings
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Render appropriate leaderboard based on active tab */}
      {activeTab === 'profiles' ? renderProfileLeaderboard() : renderItemLeaderboard()}
    </div>
  );
}