import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, User, Building, TrafficCone, Anchor } from "lucide-react";

export default function Leaderboard() {
  const { data: leaderboard } = useQuery({
    queryKey: ["/api/leaderboard"],
  });

  const { data: popularLocations } = useQuery({
    queryKey: ["/api/locations/popular"],
  });

  const formatDisplayName = (profile: any) => {
    if (!profile) return "Unknown";
    
    const { firstName, lastName, displayNamePreference, pseudonym } = profile;
    
    switch (displayNamePreference) {
      case "first_last_initial":
        return `${firstName} ${lastName?.[0] || ""}.`;
      case "first_name":
        return firstName;
      case "anonymous":
        return pseudonym || "Anonymous";
      case "full_name":
      default:
        return `${firstName} ${lastName || ""}`.trim();
    }
  };

  const getLocationIcon = (itemName: string) => {
    switch (itemName?.toLowerCase()) {
      case "tower crane":
        return Building;
      case "steel framework":
        return TrafficCone;
      case "excavator":
        return Anchor;
      default:
        return Building;
    }
  };

  const topThree = leaderboard?.slice(0, 3) || [];
  const remaining = leaderboard?.slice(3) || [];

  return (
    <div className="p-4">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Hunt Leaderboard</h2>
        
        {/* Top 3 Podium */}
        <div className="flex items-end justify-center space-x-4 mb-8">
          {/* 2nd Place */}
          {topThree[1] && (
            <div className="text-center">
              <div className="bg-gray-200 rounded-full w-16 h-16 flex items-center justify-center mb-2">
                <User className="text-gray-600 h-6 w-6" />
              </div>
              <div className="bg-gray-200 rounded-lg p-3 h-20 flex items-end">
                <div className="text-center w-full">
                  <p className="text-sm font-semibold text-gray-700">
                    {formatDisplayName(topThree[1].profile)}
                  </p>
                  <p className="text-xs text-gray-600">
                    {topThree[1].collectionsCount}/8
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 1st Place */}
          {topThree[0] && (
            <div className="text-center">
              <div className="bg-amber-400 rounded-full w-20 h-20 flex items-center justify-center mb-2 animate-pulse">
                <Crown className="text-amber-800 h-8 w-8" />
              </div>
              <div className="bg-amber-400 rounded-lg p-4 h-24 flex items-end">
                <div className="text-center w-full">
                  <p className="text-sm font-bold text-amber-900">
                    {formatDisplayName(topThree[0].profile)}
                  </p>
                  <p className="text-xs text-amber-800">
                    {topThree[0].collectionsCount}/8 ✨
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 3rd Place */}
          {topThree[2] && (
            <div className="text-center">
              <div className="bg-amber-100 rounded-full w-14 h-14 flex items-center justify-center mb-2">
                <User className="text-amber-600 h-5 w-5" />
              </div>
              <div className="bg-amber-100 rounded-lg p-2 h-16 flex items-end">
                <div className="text-center w-full">
                  <p className="text-sm font-semibold text-amber-700">
                    {formatDisplayName(topThree[2].profile)}
                  </p>
                  <p className="text-xs text-amber-600">
                    {topThree[2].collectionsCount}/8
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full Leaderboard List */}
      <Card className="mb-6">
        <div className="p-4 bg-gray-50 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">All Hunters</h3>
        </div>
        
        <div className="divide-y divide-gray-200">
          {remaining.map((entry: any, index: number) => (
            <div key={entry.profile?.id} className="p-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-gray-100 rounded-full w-10 h-10 flex items-center justify-center">
                  <span className="text-gray-600 font-semibold text-sm">{index + 4}</span>
                </div>
                <div>
                  <p className="font-medium text-gray-900">
                    {formatDisplayName(entry.profile)}
                  </p>
                  <p className="text-sm text-gray-500">
                    {entry.completedAt ? 
                      `Completed ${new Date(entry.completedAt).toLocaleDateString()}` :
                      "In progress"
                    }
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold text-gray-900">
                  {entry.collectionsCount}/8
                </p>
                <p className="text-xs text-gray-500">items found</p>
                {entry.hasCompleted && (
                  <Badge className="bg-emerald-100 text-emerald-800 text-xs mt-1">
                    Complete
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Popular Locations */}
      <Card>
        <CardContent className="p-4">
          <h3 className="font-semibold text-gray-900 mb-4">🔥 Popular Locations</h3>
          <div className="space-y-3">
            {popularLocations?.map((location: any) => {
              const IconComponent = getLocationIcon(location.itemName);
              return (
                <div key={location.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <IconComponent className="h-5 w-5 text-primary-600" />
                    <span className="text-gray-900">{location.name}</span>
                  </div>
                  <span className="text-sm text-gray-500">
                    {Math.round((location.visitCount / location.totalProfiles) * 100)}% visited
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
