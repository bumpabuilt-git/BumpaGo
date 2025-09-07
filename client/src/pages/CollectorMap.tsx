import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft, Users, MapPin, Loader2, RefreshCw } from "lucide-react";
import Layout from "@/components/Layout";
import AdminRoute from "@/components/AdminRoute";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";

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

  // US states topojson URL
  const geoUrl = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-110m.json";

  // Create color scale based on user counts
  const getStateColor = (stateName: string) => {
    const stateAbbrev = getStateAbbreviation(stateName);
    const userCount = mapData?.stateMetrics[stateAbbrev] || 0;
    
    if (userCount === 0) return "#f3f4f6"; // gray-100
    if (userCount <= 1) return "#dbeafe"; // blue-100
    if (userCount <= 3) return "#93c5fd"; // blue-300
    if (userCount <= 5) return "#60a5fa"; // blue-400
    if (userCount <= 10) return "#3b82f6"; // blue-500
    return "#1d4ed8"; // blue-700
  };

  // Convert full state names to abbreviations for matching
  const getStateAbbreviation = (stateName: string): string => {
    const stateMap: { [key: string]: string } = {
      "Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA",
      "Colorado": "CO", "Connecticut": "CT", "Delaware": "DE", "Florida": "FL", "Georgia": "GA",
      "Hawaii": "HI", "Idaho": "ID", "Illinois": "IL", "Indiana": "IN", "Iowa": "IA",
      "Kansas": "KS", "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD",
      "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS", "Missouri": "MO",
      "Montana": "MT", "Nebraska": "NE", "Nevada": "NV", "New Hampshire": "NH", "New Jersey": "NJ",
      "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", "Ohio": "OH",
      "Oklahoma": "OK", "Oregon": "OR", "Pennsylvania": "PA", "Rhode Island": "RI", "South Carolina": "SC",
      "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX", "Utah": "UT", "Vermont": "VT",
      "Virginia": "VA", "Washington": "WA", "West Virginia": "WV", "Wisconsin": "WI", "Wyoming": "WY"
    };
    return stateMap[stateName] || stateName;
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

          {/* Interactive US Map */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Geographic Distribution
              </CardTitle>
              <p className="text-sm text-gray-600">
                Click on states to view details. Darker colors indicate more users.
              </p>
            </CardHeader>
            <CardContent>
              <div className="w-full">
                <ComposableMap projection="geoAlbersUsa" className="w-full h-96">
                  <Geographies geography={geoUrl}>
                    {({ geographies }: { geographies: any[] }) =>
                      geographies.map((geo: any) => {
                        const stateName = geo.properties.name;
                        const stateAbbrev = getStateAbbreviation(stateName);
                        const userCount = mapData?.stateMetrics[stateAbbrev] || 0;
                        
                        return (
                          <Geography
                            key={geo.rsmKey}
                            geography={geo}
                            onClick={() => {
                              if (userCount > 0) {
                                handleStateClick(stateAbbrev);
                              }
                            }}
                            style={{
                              default: {
                                fill: getStateColor(stateName),
                                outline: "none",
                                stroke: "#ffffff",
                                strokeWidth: 0.5,
                              },
                              hover: {
                                fill: userCount > 0 ? "#1e40af" : "#f3f4f6", // blue-800 or gray-100
                                outline: "none",
                                stroke: "#ffffff",
                                strokeWidth: 0.5,
                                cursor: userCount > 0 ? "pointer" : "default",
                              },
                              pressed: {
                                fill: "#1e3a8a", // blue-900
                                outline: "none",
                                stroke: "#ffffff",
                                strokeWidth: 0.5,
                              },
                            }}
                          >
                            {userCount > 0 && (
                              <title>
                                {stateName}: {userCount} user{userCount !== 1 ? 's' : ''}
                              </title>
                            )}
                          </Geography>
                        );
                      })
                    }
                  </Geographies>
                </ComposableMap>
                
                {/* Map Legend */}
                <div className="mt-4 flex items-center justify-center gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-gray-100 rounded"></div>
                    <span>0 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-100 rounded"></div>
                    <span>1 user</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-300 rounded"></div>
                    <span>2-3 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-400 rounded"></div>
                    <span>4-5 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-500 rounded"></div>
                    <span>6-10 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-700 rounded"></div>
                    <span>10+ users</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    </AdminRoute>
  );
}