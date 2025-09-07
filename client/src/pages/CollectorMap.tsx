import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { ArrowLeft, Users, MapPin, Loader2, RefreshCw, TrendingUp, Target, HandHeart } from "lucide-react";
import Layout from "@/components/Layout";
import AdminRoute from "@/components/AdminRoute";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from "@react-google-maps/api";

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
  googleMapsApiKey: string | null;
}

interface MarkerData {
  zipCode: string;
  userCount: number;
  state: string;
  latitude: number;
  longitude: number;
}

interface PlatformStats {
  totalProfiles: number;
  totalCollections: number;
  uniqueZipCodes: number;
}

// Google Maps API key will be fetched from backend

export default function CollectorMap() {
  const [, setLocation] = useLocation();
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [mapMarkers, setMapMarkers] = useState<MarkerData[]>([]);
  const [selectedMarker, setSelectedMarker] = useState<MarkerData | null>(null);
  const [showGoogleMap, setShowGoogleMap] = useState(false);

  // Fetch collector map data with real-time updates (every 30 seconds)
  const { data: mapData, isLoading, refetch, isRefetching } = useQuery<CollectorMapData>({
    queryKey: ["/api/admin/collector-map"],
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
    refetchIntervalInBackground: true,
  });

  // Fetch platform statistics for business metrics section
  const { data: platformStats } = useQuery<PlatformStats>({
    queryKey: ["/api/platform-stats"],
    refetchInterval: 60000, // Refetch every minute
  });

  // Load Google Maps API - use the API key from backend
  const { isLoaded: isGoogleMapsLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: mapData?.googleMapsApiKey || 'AIzaSyA_seZXyDw3xxjVxIDG5mVXZ1bntSF6Fis',
    libraries: ['geometry', 'places']
  });
  
  // Debug logging
  useEffect(() => {
    console.log('Google Maps Status:', {
      isLoaded: isGoogleMapsLoaded,
      hasError: !!loadError,
      error: loadError?.message,
      apiKey: mapData?.googleMapsApiKey ? 'present' : 'missing'
    });
  }, [isGoogleMapsLoaded, loadError, mapData?.googleMapsApiKey]);

  // Geocode zip codes when data changes
  useEffect(() => {
    if (mapData && mapData.uniqueZipCodes.length > 0 && isGoogleMapsLoaded) {
      geocodeZipCodes();
    }
  }, [mapData, isGoogleMapsLoaded]);

  const geocodeZipCodes = async () => {
    if (!mapData || !isGoogleMapsLoaded || !mapData.googleMapsApiKey) return;

    console.log('Starting geocoding with API key:', mapData.googleMapsApiKey ? 'present' : 'missing');
    
    const geocoder = new google.maps.Geocoder();
    const markers: MarkerData[] = [];

    for (const zipData of mapData.uniqueZipCodes) {
      try {
        console.log(`Geocoding ${zipData.zipCode}...`);
        const result = await new Promise<google.maps.GeocoderResult[]>((resolve, reject) => {
          geocoder.geocode(
            { 
              address: `${zipData.zipCode}, USA`,
              region: 'US'
            }, 
            (results, status) => {
              console.log(`Geocoding result for ${zipData.zipCode}:`, status, results?.length || 0);
              if (status === 'OK' && results && results.length > 0) {
                resolve(results);
              } else {
                reject(new Error(`Geocoding failed for ${zipData.zipCode}: ${status}`));
              }
            }
          );
        });

        if (result.length > 0) {
          const location = result[0].geometry.location;
          const marker = {
            zipCode: zipData.zipCode,
            userCount: zipData.userCount,
            state: zipData.state,
            latitude: location.lat(),
            longitude: location.lng(),
          };
          markers.push(marker);
          console.log(`Successfully geocoded ${zipData.zipCode}:`, marker);
        }
      } catch (error) {
        console.error(`Geocoding Service: ${error.message || error}`);
      }
    }

    console.log(`Geocoding complete. Found ${markers.length} markers.`);
    setMapMarkers(markers);
  };

  const handleRefresh = () => {
    refetch();
  };

  const handleStateClick = (state: string) => {
    setSelectedState(selectedState === state ? null : state);
  };

  const toggleMapView = () => {
    setShowGoogleMap(!showGoogleMap);
  };

  // Create color scale based on user counts
  const getStateColor = (stateAbbrev: string) => {
    const userCount = mapData?.stateMetrics[stateAbbrev] || 0;
    
    if (userCount === 0) return "#f3f4f6"; // gray-100
    if (userCount <= 1) return "#dbeafe"; // blue-100
    if (userCount <= 3) return "#93c5fd"; // blue-300
    if (userCount <= 5) return "#60a5fa"; // blue-400
    if (userCount <= 10) return "#3b82f6"; // blue-500
    return "#1d4ed8"; // blue-700
  };

  // State abbreviations to coordinates mapping for simple visualization
  const stateCoords: { [key: string]: { x: number; y: number; name: string } } = {
    "CT": { x: 740, y: 180, name: "Connecticut" },
    "MA": { x: 750, y: 160, name: "Massachusetts" },
    "RI": { x: 760, y: 175, name: "Rhode Island" },
    "NY": { x: 680, y: 140, name: "New York" },
    "NJ": { x: 720, y: 190, name: "New Jersey" },
    "PA": { x: 680, y: 190, name: "Pennsylvania" },
    "MD": { x: 700, y: 220, name: "Maryland" },
    "VA": { x: 680, y: 240, name: "Virginia" },
    "NC": { x: 660, y: 270, name: "North Carolina" },
    "SC": { x: 640, y: 290, name: "South Carolina" },
    "FL": { x: 640, y: 360, name: "Florida" },
    "CA": { x: 80, y: 240, name: "California" },
    "TX": { x: 320, y: 320, name: "Texas" },
    "IL": { x: 520, y: 200, name: "Illinois" },
    "OH": { x: 600, y: 180, name: "Ohio" },
    "MI": { x: 580, y: 140, name: "Michigan" },
    "WI": { x: 520, y: 120, name: "Wisconsin" },
    "MN": { x: 480, y: 100, name: "Minnesota" },
    "IA": { x: 480, y: 160, name: "Iowa" },
    "MO": { x: 460, y: 220, name: "Missouri" },
    "AR": { x: 440, y: 260, name: "Arkansas" },
    "LA": { x: 420, y: 320, name: "Louisiana" },
    "MS": { x: 480, y: 280, name: "Mississippi" },
    "AL": { x: 540, y: 280, name: "Alabama" },
    "TN": { x: 560, y: 240, name: "Tennessee" },
    "KY": { x: 580, y: 220, name: "Kentucky" },
    "WV": { x: 640, y: 210, name: "West Virginia" },
    "IN": { x: 560, y: 180, name: "Indiana" },
    "GA": { x: 600, y: 300, name: "Georgia" },
    "CO": { x: 360, y: 200, name: "Colorado" },
    "NM": { x: 320, y: 260, name: "New Mexico" },
    "AZ": { x: 240, y: 280, name: "Arizona" },
    "UT": { x: 240, y: 200, name: "Utah" },
    "NV": { x: 160, y: 220, name: "Nevada" },
    "ID": { x: 200, y: 120, name: "Idaho" },
    "WA": { x: 140, y: 60, name: "Washington" },
    "OR": { x: 120, y: 120, name: "Oregon" },
    "MT": { x: 280, y: 100, name: "Montana" },
    "ND": { x: 380, y: 80, name: "North Dakota" },
    "SD": { x: 380, y: 140, name: "South Dakota" },
    "NE": { x: 400, y: 180, name: "Nebraska" },
    "KS": { x: 400, y: 220, name: "Kansas" },
    "OK": { x: 380, y: 260, name: "Oklahoma" },
    "WY": { x: 300, y: 140, name: "Wyoming" },
    "AK": { x: 120, y: 380, name: "Alaska" },
    "HI": { x: 240, y: 380, name: "Hawaii" },
    "VT": { x: 740, y: 140, name: "Vermont" },
    "NH": { x: 750, y: 140, name: "New Hampshire" },
    "ME": { x: 780, y: 120, name: "Maine" },
    "DE": { x: 720, y: 210, name: "Delaware" }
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

          {/* Business Engagement Metrics */}
          <Card className="mb-8 bg-gradient-to-r from-navy/5 to-blue-50 border-navy/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-navy">
                <TrendingUp className="h-5 w-5" />
                Platform Engagement Metrics
              </CardTitle>
              <p className="text-gray-600">Showcase the growing BumpaGo community to potential business partners</p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="text-center p-4 bg-white rounded-lg border border-navy/10">
                  <Target className="h-8 w-8 text-navy mx-auto mb-2" />
                  <div className="text-3xl font-bold text-navy">{platformStats?.totalCollections?.toLocaleString() || 0}</div>
                  <div className="text-sm font-medium text-gray-600">Items Collected</div>
                  <div className="text-xs text-gray-500">Total discoveries made</div>
                </div>
                
                <div className="text-center p-4 bg-white rounded-lg border border-navy/10">
                  <Users className="h-8 w-8 text-navy mx-auto mb-2" />
                  <div className="text-3xl font-bold text-navy">{platformStats?.totalProfiles?.toLocaleString() || 0}</div>
                  <div className="text-sm font-medium text-gray-600">Collector Profiles</div>
                  <div className="text-xs text-gray-500">Active community members</div>
                </div>
                
                <div className="text-center p-4 bg-white rounded-lg border border-navy/10">
                  <MapPin className="h-8 w-8 text-navy mx-auto mb-2" />
                  <div className="text-3xl font-bold text-navy">{mapData?.uniqueZipCodes?.length || 0}</div>
                  <div className="text-sm font-medium text-gray-600">Zip Codes Reached</div>
                  <div className="text-xs text-gray-500">Geographic coverage</div>
                </div>
              </div>
              
              <div className="bg-white p-6 rounded-lg border border-navy/10">
                <div className="flex items-start gap-4">
                  <HandHeart className="h-12 w-12 text-navy mt-1 flex-shrink-0" />
                  <div className="flex-grow">
                    <h3 className="text-lg font-semibold text-navy mb-2">Partner with BumpaGo</h3>
                    <p className="text-gray-600 mb-4">
                      Join our growing network of business partners and connect with an engaged community of local explorers. 
                      Create custom scavenger hunts that drive foot traffic to your location while providing memorable 
                      experiences for participants.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Link href="/business-partnership">
                        <Button className="bg-navy hover:bg-navy/90 text-white">
                          Become a Partner
                        </Button>
                      </Link>
                      <div className="text-sm text-gray-500">
                        • Custom hunt creation • Location-based marketing • Community engagement
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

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

          {/* Map View Toggle */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Geographic Distribution
                </div>
                <Button 
                  variant="outline" 
                  onClick={toggleMapView}
                  disabled={!isGoogleMapsLoaded && showGoogleMap}
                >
                  {showGoogleMap ? "Show Simple Map" : "Show Interactive Map"}
                  {!isGoogleMapsLoaded && showGoogleMap && (
                    <span className="ml-2 text-yellow-600">(API Key Issue)</span>
                  )}
                </Button>
              </CardTitle>
              <p className="text-sm text-gray-600">
                {showGoogleMap 
                  ? "Interactive Google Maps with precise zip code locations. Click markers for details."
                  : "Click on state markers to view details. Darker colors indicate more users."
                }
              </p>
            </CardHeader>
            <CardContent>
              <div className="w-full">
                {showGoogleMap ? (
                  /* Google Maps View */
                  <div className="w-full h-96 rounded-lg overflow-hidden border">
                    {isGoogleMapsLoaded ? (
                      <GoogleMap
                        mapContainerStyle={{ width: '100%', height: '100%' }}
                        center={mapMarkers.length > 0 ? { lat: mapMarkers[0].latitude, lng: mapMarkers[0].longitude } : { lat: 39.8283, lng: -98.5795 }}
                        zoom={mapMarkers.length === 1 ? 12 : 4}
                        options={{
                          zoomControl: true,
                          streetViewControl: false,
                          mapTypeControl: false,
                          fullscreenControl: false,
                        }}
                      >
                        {mapMarkers.map((marker) => (
                          <Marker
                            key={marker.zipCode}
                            position={{ lat: marker.latitude, lng: marker.longitude }}
                            onClick={() => setSelectedMarker(marker)}
                            icon={{
                              path: google.maps.SymbolPath.CIRCLE,
                              scale: Math.max(8, Math.min(16, 8 + marker.userCount * 2)),
                              fillColor: "#3b82f6",
                              fillOpacity: 0.8,
                              strokeColor: "#ffffff",
                              strokeWeight: 2,
                            }}
                          />
                        ))}
                        
                        {selectedMarker && (
                          <InfoWindow
                            position={{ lat: selectedMarker.latitude, lng: selectedMarker.longitude }}
                            onCloseClick={() => setSelectedMarker(null)}
                          >
                            <div className="p-2">
                              <h3 className="font-semibold">Zip Code: {selectedMarker.zipCode}</h3>
                              <p className="text-sm text-gray-600">State: {selectedMarker.state}</p>
                              <p className="text-sm font-medium">
                                {selectedMarker.userCount} user{selectedMarker.userCount !== 1 ? 's' : ''}
                              </p>
                            </div>
                          </InfoWindow>
                        )}
                      </GoogleMap>
                    ) : (
                      <div className="w-full h-96 bg-gray-100 rounded-lg flex items-center justify-center">
                        <div className="text-center max-w-md">
                          <MapPin className="h-16 w-16 mx-auto mb-4 text-gray-400" />
                          <h3 className="text-lg font-semibold text-gray-700 mb-2">
                            Google Maps Unavailable
                          </h3>
                          <p className="text-gray-600 mb-4">
                            Google Maps API key needs domain configuration. Please check the console for setup instructions.
                          </p>
                          <Button 
                            onClick={() => setShowGoogleMap(false)}
                            variant="outline"
                            size="sm"
                          >
                            Use Simple Map Instead
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Simple SVG Map View */
                  <div className="relative w-full h-96 bg-gray-50 rounded-lg border flex items-center justify-center">
                    <svg 
                      viewBox="0 0 800 400" 
                      className="w-full h-full"
                      style={{ maxWidth: '800px', maxHeight: '400px' }}
                    >
                      {/* US Outline */}
                      <rect x="0" y="0" width="800" height="400" fill="#f9fafb" stroke="#e5e7eb" strokeWidth="1"/>
                      
                      {/* State Markers */}
                      {Object.entries(stateCoords).map(([stateAbbrev, coords]) => {
                        const userCount = mapData?.stateMetrics[stateAbbrev] || 0;
                        const color = getStateColor(stateAbbrev);
                        const radius = Math.max(8, Math.min(20, 8 + userCount * 2));
                        
                        return (
                          <g key={stateAbbrev}>
                            <circle
                              cx={coords.x}
                              cy={coords.y}
                              r={radius}
                              fill={color}
                              stroke="#ffffff"
                              strokeWidth="2"
                              className={userCount > 0 ? "cursor-pointer hover:opacity-80" : ""}
                              onClick={() => {
                                if (userCount > 0) {
                                  handleStateClick(stateAbbrev);
                                }
                              }}
                            >
                              {userCount > 0 && (
                                <title>
                                  {coords.name}: {userCount} user{userCount !== 1 ? 's' : ''}
                                </title>
                              )}
                            </circle>
                            <text
                              x={coords.x}
                              y={coords.y + 4}
                              textAnchor="middle"
                              className="text-xs font-medium fill-white pointer-events-none"
                            >
                              {stateAbbrev}
                            </text>
                            {userCount > 0 && (
                              <text
                                x={coords.x}
                                y={coords.y + radius + 16}
                                textAnchor="middle"
                                className="text-xs font-bold fill-blue-700 pointer-events-none"
                              >
                                {userCount}
                              </text>
                            )}
                          </g>
                        );
                      })}
                      
                      {/* Title */}
                      <text x="400" y="30" textAnchor="middle" className="text-lg font-semibold fill-gray-700">
                        User Distribution Across United States
                      </text>
                    </svg>
                  </div>
                )}
                
                {/* Map Legend */}
                <div className="mt-4 flex items-center justify-center gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-gray-100 rounded-full border-2 border-white"></div>
                    <span>0 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-100 rounded-full border-2 border-white"></div>
                    <span>1 user</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-300 rounded-full border-2 border-white"></div>
                    <span>2-3 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-400 rounded-full border-2 border-white"></div>
                    <span>4-5 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-500 rounded-full border-2 border-white"></div>
                    <span>6-10 users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-700 rounded-full border-2 border-white"></div>
                    <span>10+ users</span>
                  </div>
                </div>
                
                {/* API Status */}
                {(!mapData?.googleMapsApiKey || !isGoogleMapsLoaded) && (
                  <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                    <h4 className="text-sm font-semibold text-yellow-800 mb-2">
                      Google Maps Setup Required
                    </h4>
                    <div className="text-sm text-yellow-700 space-y-1">
                      <p>• Go to Google Cloud Console → APIs & Services → Credentials</p>
                      <p>• Edit your API key and add domain restrictions:</p>
                      <p className="ml-4 font-mono text-xs">*.replit.dev/*, *.replit.app/*</p>
                      <p>• Or temporarily remove restrictions for testing</p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    </AdminRoute>
  );
}