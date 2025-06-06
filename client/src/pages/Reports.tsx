import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, UserPlus, Package, Calendar, BarChart3, Activity, RefreshCw } from "lucide-react";
import Layout from "@/components/Layout";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { useState } from "react";

interface UserStats {
  newUsers: number;
  activeUsers: number;
  totalUsers: number;
  usersCreatedToday: number;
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
    firstName: string;
    lastName: string;
  }[];
  count: number;
  timeWindowMinutes: number;
}

export default function Reports() {
  const [timeWindow, setTimeWindow] = useState(5);
  
  const { data: userStats, isLoading } = useQuery<UserStats>({
    queryKey: ['/api/admin/user-stats'],
  });

  const { data: collectionStats, isLoading: collectionStatsLoading } = useQuery<CollectionStats>({
    queryKey: ['/api/admin/collection-stats'],
  });

  const { data: dailyCollections } = useQuery<DailyCollection[]>({
    queryKey: ['/api/admin/daily-collections?days=30'],
  });

  const { data: activeUsersData, isLoading: activeUsersLoading, refetch: refetchActiveUsers } = useQuery<ActiveUsersResponse>({
    queryKey: ['/api/admin/active-users', timeWindow],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  if (isLoading || collectionStatsLoading) {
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
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">New Users</CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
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
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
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
            <CardTitle className="text-sm font-medium">Users Created Today</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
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
      </div>

      {/* Active Users Section */}
      <Card className="mb-8">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-green-500" />
              Active Users
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Users who have been active in the last {timeWindow} minutes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchActiveUsers()}
              disabled={activeUsersLoading}
            >
              <RefreshCw className={`h-4 w-4 ${activeUsersLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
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
                    {user.firstName} {user.lastName}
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
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <Card>
          <CardHeader>
            <CardTitle>Collections by Hunt</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {collectionStats?.collectionsByHunt?.map((hunt) => (
                <div key={hunt.huntId} className="flex justify-between items-center">
                  <span className="text-sm font-medium">{hunt.huntName}:</span>
                  <span className="text-sm">{hunt.collectionsCount}</span>
                </div>
              )) || (
                <div className="text-sm text-muted-foreground">No collection data available</div>
              )}
              {collectionStats?.collectionsByHunt && collectionStats.collectionsByHunt.length > 0 && (
                <div className="border-t pt-4">
                  <div className="flex justify-between items-center font-semibold">
                    <span>Total:</span>
                    <span>{collectionStats.totalCollections || 0}</span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-medium">Daily Collections (Past 30 Days)</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {dailyCollections && dailyCollections.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyCollections.map(item => {
                    // Parse the date string directly without timezone conversion
                    const [year, month, day] = item.date.split('-').map(Number);
                    const date = new Date(year, month - 1, day); // month is 0-indexed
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