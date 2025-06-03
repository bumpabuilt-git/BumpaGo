import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, UserPlus, Package, Calendar } from "lucide-react";
import Layout from "@/components/Layout";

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

export default function Reports() {
  const { data: userStats, isLoading } = useQuery<UserStats>({
    queryKey: ['/api/admin/reports/user-stats'],
  });

  const { data: collectionStats, isLoading: collectionStatsLoading } = useQuery<CollectionStats>({
    queryKey: ['/api/admin/reports/collection-stats'],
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Items Collected</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{collectionStats?.totalCollections || 0}</div>
            <p className="text-xs text-muted-foreground">
              All time collections
            </p>
          </CardContent>
        </Card>
      </div>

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
      </div>
    </Layout>
  );
}