import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft, Users, MapPin, Loader2, RefreshCw } from "lucide-react";
import Layout from "@/components/Layout";
import AdminRoute from "@/components/AdminRoute";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ZipCodeData {
  zipCode: string;
  userCount: number;
  state: string;
}

interface CollectorMapData {
  totalUsers: number;
  usersWithZipCodes: number;
  uniqueZipCodes: ZipCodeData[];
  stateMetrics: { [key: string]: number };
  lastUpdated: string;
}

export default function CollectorMap() {
  const [, setLocation] = useLocation();
  const [selectedState, setSelectedState] = useState<string | null>(null);

  // Fetch collector map data with real-time updates (every 30 seconds)
  const { data: mapData, isLoading, refetch, isRefetching } = useQuery<CollectorMapData>({
    queryKey: ["/api/admin/collector-map"],
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
    refetchIntervalInBackground: true,
  });

  const handleRefresh = () => {
    refetch();
  };

  const handleStateClick = (state: string) => {
    setSelectedState(selectedState === state ? null : state);
  };

  const filteredZipCodes = selectedState 
    ? mapData?.uniqueZipCodes.filter(zc => zc.state === selectedState)
    : mapData?.uniqueZipCodes;

  if (isLoading) {
    return (
      <AdminRoute>
        <Layout>
          <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
              <Loader2 className="h-12 w-12 animate-spin text-navy mx-auto mb-4" />
              <p className="text-gray-600">Loading collector map data...</p>
            </div>
          </div>
        </Layout>
      </AdminRoute>
    );
  }

  return (
    <AdminRoute>
      <Layout>
        <div className="p-6 max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation("/admin")}
                className="text-navy hover:bg-navy/10"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Admin
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-navy">Collector Map</h1>
                <p className="text-gray-600">Real-time visualization of user distribution</p>
              </div>
            </div>
            <Button
              onClick={handleRefresh}
              disabled={isRefetching}
              variant="outline"
              size="sm"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isRefetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{mapData?.totalUsers || 0}</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Users with Zip Codes</CardTitle>
                <MapPin className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{mapData?.usersWithZipCodes || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {mapData?.totalUsers ? 
                    ((mapData.usersWithZipCodes / mapData.totalUsers) * 100).toFixed(1) : 0}% coverage
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Unique Zip Codes</CardTitle>
                <MapPin className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{mapData?.uniqueZipCodes?.length || 0}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">States Represented</CardTitle>
                <MapPin className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{Object.keys(mapData?.stateMetrics || {}).length}</div>
                <p className="text-xs text-muted-foreground">
                  Last updated: {mapData?.lastUpdated ? 
                    new Date(mapData.lastUpdated).toLocaleTimeString() : 'N/A'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* State Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* State Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Users by State
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Object.entries(mapData?.stateMetrics || {})
                    .sort(([,a], [,b]) => b - a)
                    .map(([state, count]) => (
                      <div
                        key={state}
                        className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${
                          selectedState === state 
                            ? 'bg-navy/10 border-2 border-navy' 
                            : 'bg-gray-50 hover:bg-gray-100'
                        }`}
                        onClick={() => handleStateClick(state)}
                      >
                        <div className="flex items-center gap-3">
                          <Badge variant="outline">{state}</Badge>
                          <span className="font-medium">{count} users</span>
                        </div>
                        <div className="text-sm text-gray-500">
                          {mapData?.usersWithZipCodes ? 
                            ((count / mapData.usersWithZipCodes) * 100).toFixed(1) : 0}%
                        </div>
                      </div>
                    ))}
                </div>
                {selectedState && (
                  <div className="mt-4 pt-4 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedState(null)}
                    >
                      Clear Selection
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Zip Code Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  {selectedState ? `Zip Codes in ${selectedState}` : 'All Zip Codes'}
                </CardTitle>
                {selectedState && (
                  <p className="text-sm text-gray-600">
                    Showing {filteredZipCodes?.length} zip codes
                  </p>
                )}
              </CardHeader>
              <CardContent>
                <div className="max-h-96 overflow-y-auto space-y-2">
                  {filteredZipCodes?.map((zipData) => (
                    <div
                      key={zipData.zipCode}
                      className="flex items-center justify-between p-2 bg-gray-50 rounded"
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary">{zipData.zipCode}</Badge>
                        <Badge variant="outline" className="text-xs">
                          {zipData.state}
                        </Badge>
                      </div>
                      <div className="text-sm font-medium">
                        {zipData.userCount} user{zipData.userCount !== 1 ? 's' : ''}
                      </div>
                    </div>
                  ))}
                  {(!filteredZipCodes || filteredZipCodes.length === 0) && (
                    <div className="text-center py-8 text-gray-500">
                      No zip code data available
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Visual Map Placeholder */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Geographic Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-gray-100 rounded-lg p-8 text-center h-64 flex items-center justify-center">
                <div className="text-gray-500">
                  <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">Interactive Map Visualization</p>
                  <p className="text-sm">Coming soon - detailed geographic representation</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    </AdminRoute>
  );
}