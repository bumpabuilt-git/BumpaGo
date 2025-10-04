import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, UserPlus, Package, Calendar, BarChart3, Activity, RefreshCw, TrendingUp } from "lucide-react";
import Layout from "@/components/Layout";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";

interface UserStats {
  newUsers: number;
  activeUsers: number;
  totalUsers: number;
  usersCreatedToday: number;
}

interface ProfileStats {
  totalProfiles: number;
  profilesCreatedToday: number;
}

interface CollectionStats {
  totalCollections: number;
  collectionsByHunt: {
    huntId: number;
    huntName: string;
    collectionsCount: number;
  }[];
}

interface DailyCollection {
  date: string;
  count: number;
}

interface ActiveUsersResponse {
  activeUsers: {
    firebaseUid: string;
    lastActivity: Date;
    email: string;
  }[];
  count: number;
  timeWindowMinutes: number;
}

interface Hunt {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
}

interface HuntCollectionStats {
  huntId: number;
  huntName: string;
  totalItems: number;
  regularItems: number;
  exclusiveItems: number;
  totalCollections: number;
  regularCollections: number;
  participationRate: number;
  participatingProfiles: number;
  totalAllProfiles: number;
  completionRate: number;
  profilesCompleted: number;
  totalProfiles: number;
  threePlusItemsRate: number;
  profilesWith3PlusItems: number;
  dailyCollections: DailyCollection[];
  completionDistribution: {
    itemsCollected: number;
    profileCount: number;
  }[];
}

export default function Reports() {
  const [timeWindow, setTimeWindow] = useState(5);
  const [selectedHuntId, setSelectedHuntId] = useState<string>('');
  
  const { data: userStats, isLoading } = useQuery<UserStats>({
    queryKey: ['/api/admin/user-stats'],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes - admin reports don't need real-time updates
  });

  const { data: profileStats, isLoading: profileStatsLoading } = useQuery<ProfileStats>({
    queryKey: ['/api/admin/profile-stats'],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const { data: collectionStats, isLoading: collectionStatsLoading } = useQuery<CollectionStats>({
    queryKey: ['/api/admin/collection-stats'],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const { data: dailyCollections } = useQuery<DailyCollection[]>({
    queryKey: ['/api/admin/daily-collections?days=30'],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const { data: activeUsersData, isLoading: activeUsersLoading, refetch: refetchActiveUsers } = useQuery<ActiveUsersResponse>({
    queryKey: ['/api/admin/active-users', timeWindow],
    staleTime: 2 * 60 * 1000, // Cache for 2 minutes - slightly fresher for active users
  });

  // Fetch all hunts for the dropdown
  const { data: hunts } = useQuery<Hunt[]>({
    queryKey: ['/api/admin/hunts'],
  });

  // Fetch hunt-specific collection stats when a hunt is selected
  const { data: huntStats, isLoading: huntStatsLoading } = useQuery<HuntCollectionStats>({
    queryKey: [`/api/admin/hunt-collection-stats/${selectedHuntId}`],
    enabled: !!selectedHuntId,
  });

  if (isLoading || profileStatsLoading || collectionStatsLoading) {
    return (
      <Layout>
        <div className="px-4 py-8">
          <h1 className="text-3xl font-bold mb-8">Reports</h1>
          <div className="text-center">Loading statistics...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">Reports</h1>
        
        {/* User Analytics Section */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-500" />
              User Analytics
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Overview of user registration and activity patterns
            </p>
          </CardHeader>
          <CardContent>
            {/* User and Profile Statistics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{userStats?.totalUsers || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    All registered users
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Users</CardTitle>
                  <Users className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{userStats?.activeUsers || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Users with "active" status
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">New Users</CardTitle>
                  <UserPlus className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{userStats?.newUsers || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Users with "new" status
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Users Created Today</CardTitle>
                  <Calendar className="h-4 w-4 text-purple-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{userStats?.usersCreatedToday || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Registered today
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Profiles</CardTitle>
                  <UserPlus className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{profileStats?.totalProfiles || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    All hunter profiles
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Profiles Created Today</CardTitle>
                  <Calendar className="h-4 w-4 text-cyan-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{profileStats?.profilesCreatedToday || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    New profiles today
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Real-time Active Users Section */}
            <div className="border-t pt-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                <div>
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Activity className="h-5 w-5 text-green-500" />
                    Real-time Activity
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Users currently active in the last {timeWindow} minutes
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Select value={timeWindow.toString()} onValueChange={(value) => setTimeWindow(parseInt(value))}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 min</SelectItem>
                      <SelectItem value="15">15 min</SelectItem>
                      <SelectItem value="30">30 min</SelectItem>
                      <SelectItem value="60">1 hour</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => refetchActiveUsers()}
                    disabled={activeUsersLoading}
                  >
                    <RefreshCw className={`h-4 w-4 ${activeUsersLoading ? 'animate-spin' : ''}`} />
                  </Button>
                </div>
              </div>
              
              <div className="flex items-center justify-between mb-4">
                <div className="text-2xl font-bold text-green-600">
                  {activeUsersData?.count || 0} active
                </div>
                <div className="text-sm text-muted-foreground">
                  Auto-refreshes every 30 seconds
                </div>
              </div>
              
              {activeUsersData?.activeUsers && activeUsersData.activeUsers.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {activeUsersData.activeUsers.map((user) => (
                    <div key={user.firebaseUid} className="flex justify-between items-center p-2 bg-muted rounded-md">
                      <span className="font-medium">
                        {user.email}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {new Date(user.lastActivity).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-muted-foreground py-4">
                  No active users in the last {timeWindow} minutes
                </div>
              )}
            </div>
          </CardContent>
        </Card>

      {/* Hunt-Specific Collection Analytics */}
      <Card className="mb-8">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-blue-500" />
                Collection Analytics
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Detailed collection statistics by hunt
              </p>
            </div>
            <div className="min-w-[200px]">
              <Select value={selectedHuntId} onValueChange={setSelectedHuntId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a hunt to analyze" />
                </SelectTrigger>
                <SelectContent>
                  {hunts?.map((hunt) => (
                    <SelectItem key={hunt.id} value={hunt.id.toString()}>
                      {hunt.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!selectedHuntId ? (
            <div className="text-center text-muted-foreground py-8">
              Select a hunt above to view detailed collection analytics
            </div>
          ) : huntStatsLoading ? (
            <div className="text-center py-8">Loading hunt statistics...</div>
          ) : huntStats ? (
            <div className="space-y-6">
              {/* Hunt Overview Stats */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-2xl font-bold text-blue-600">
                    {huntStats.regularItems}
                    {huntStats.exclusiveItems > 0 && (
                      <>
                        <span className="text-muted-foreground">+</span>
                        <span className="flex items-center gap-1">
                          {huntStats.exclusiveItems}
                          <span className="text-orange-500">★</span>
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {huntStats.exclusiveItems > 0 ? "Items (Regular + Exclusive)" : "Regular Items"}
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-green-600">{huntStats.totalCollections}</div>
                  <div className="text-sm text-muted-foreground">Total Collections</div>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-indigo-600">
                    {huntStats.participationRate}%
                  </div>
                  <div className="text-sm text-muted-foreground">Participation Rate</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {huntStats.participatingProfiles} of {huntStats.totalAllProfiles} total profiles participated
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-orange-600">
                    {huntStats.threePlusItemsRate}%
                  </div>
                  <div className="text-sm text-muted-foreground">3+ Items Rate</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {huntStats.profilesWith3PlusItems} of {huntStats.participatingProfiles} participating profiles collected 3+ items
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-purple-600">
                    {huntStats.completionRate}%
                  </div>
                  <div className="text-sm text-muted-foreground">Completion Rate</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {huntStats.profilesCompleted} of {huntStats.totalProfiles} participating profiles completed all regular items
                  </div>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Daily Collections Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Daily Collections</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Collections per day during hunt period
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="h-80">
                      {huntStats.dailyCollections && huntStats.dailyCollections.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={huntStats.dailyCollections.map(item => {
                            const [year, month, day] = item.date.split('-').map(Number);
                            const date = new Date(year, month - 1, day);
                            return {
                              ...item,
                              displayDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                            };
                          })}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis 
                              dataKey="displayDate" 
                              tick={{ fontSize: 11 }}
                              interval="preserveStartEnd"
                            />
                            <YAxis 
                              tick={{ fontSize: 11 }}
                              domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.1)]}
                            />
                            <Tooltip 
                              formatter={(value: number) => [`${value} items`, 'Collections']}
                              labelFormatter={(label: string) => `Date: ${label}`}
                            />
                            <Bar 
                              dataKey="count" 
                              fill="#3b82f6" 
                              radius={[2, 2, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                          No collection data available for this hunt
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Completion Distribution (Pareto Chart) */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Collection Distribution</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Number of profiles by items collected
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="h-80">
                      {huntStats.completionDistribution && huntStats.completionDistribution.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={huntStats.completionDistribution}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis 
                              dataKey="itemsCollected" 
                              tick={{ fontSize: 11 }}
                              label={{ value: 'Items Collected', position: 'insideBottom', offset: -10 }}
                            />
                            <YAxis 
                              tick={{ fontSize: 11 }}
                              label={{ value: 'Number of Profiles', angle: -90, position: 'insideLeft' }}
                            />
                            <Tooltip 
                              formatter={(value: number) => [`${value} profiles`, 'Count']}
                              labelFormatter={(label: string) => `${label} items collected`}
                            />
                            <Bar 
                              dataKey="profileCount" 
                              fill="#10b981" 
                              radius={[2, 2, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                          No completion data available for this hunt
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-8">
              No data available for the selected hunt
            </div>
          )}
        </CardContent>
      </Card>

      {/* Overall Collection Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Collections</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{collectionStats?.totalCollections || 0}</div>
            <p className="text-xs text-muted-foreground">
              Items collected across all hunts
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-medium">Daily Collections (All Hunts - Past 30 Days)</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {dailyCollections && dailyCollections.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyCollections.map(item => {
                    const [year, month, day] = item.date.split('-').map(Number);
                    const date = new Date(year, month - 1, day);
                    return {
                      ...item,
                      displayDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                    };
                  })}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="displayDate" 
                      tick={{ fontSize: 12 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis 
                      tick={{ fontSize: 12 }}
                      domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.1)]}
                    />
                    <Tooltip 
                      formatter={(value: number) => [`${value} items`, 'Collections']}
                      labelFormatter={(label: string) => `Date: ${label}`}
                    />
                    <Bar 
                      dataKey="count" 
                      fill="#173075" 
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                  No collection data available for the past 30 days
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </Layout>
  );
}