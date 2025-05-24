import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import MapView from "@/components/MapView";
import CollectionGrid from "@/components/CollectionGrid";
import Leaderboard from "@/components/Leaderboard";
import CompletionModal from "@/components/CompletionModal";
import ManageHunters from "@/components/ManageHunters";
import { useProfiles } from "@/hooks/useProfiles";
import { useCollections } from "@/hooks/useCollections";
import { useToast } from "@/hooks/use-toast";
import { HardHat, Settings, QrCode, Printer, MapPin, Trophy, LogOut, Users, ChevronDown, User } from "lucide-react";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const { data: profile } = useProfiles(user?.uid);
  const { data: collections } = useCollections(profile?.id);
  const [showCompletion, setShowCompletion] = useState(false);
  const [showManageHunters, setShowManageHunters] = useState(false);
  const [currentProfile, setCurrentProfile] = useState(profile);

  // Get all profiles for profile switching
  const { data: allProfiles } = useQuery({
    queryKey: [`/api/profiles/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  // Update current profile when allProfiles data changes
  useEffect(() => {
    if (allProfiles && allProfiles.length > 0 && !currentProfile) {
      // Default to the "self" profile if available, otherwise first profile
      const selfProfile = allProfiles.find(p => p.isSelf);
      setCurrentProfile(selfProfile || allProfiles[0]);
    }
  }, [allProfiles, currentProfile]);

  // Get collections for the currently selected profile
  const { data: currentCollections } = useCollections(currentProfile?.id);

  const handleLogout = async () => {
    try {
      await signOut();
      toast({
        title: "Logged Out",
        description: "You've been successfully logged out.",
      });
      setLocation("/");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to log out. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Check for completion when collections change
  useEffect(() => {
    if (collections && collections.length === 8) {
      const allApproved = collections.every(c => c.photoStatus === "approved");
      if (allApproved) {
        setShowCompletion(true);
      }
    }
  }, [collections]);

  if (!user) {
    return null;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your profile...</p>
        </div>
      </div>
    );
  }

  const collectedCount = collections?.filter(c => c.photoStatus === "approved").length || 0;
  const totalItems = 8;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-primary-100 w-10 h-10 rounded-full flex items-center justify-center">
                <HardHat className="text-primary-600 h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-xl text-gray-900">Bumpa Built</h1>
                {/* Hunter Selector Dropdown */}
                {allProfiles && allProfiles.length > 1 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-auto p-0 text-left justify-start hover:bg-transparent">
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <User className="h-4 w-4" />
                          <span>{currentProfile?.firstName} {currentProfile?.lastName}</span>
                          {currentProfile?.isSelf && (
                            <Badge variant="secondary" className="text-xs">You</Badge>
                          )}
                          <ChevronDown className="h-3 w-3" />
                        </div>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                      {allProfiles.map((profile) => (
                        <DropdownMenuItem
                          key={profile.id}
                          onClick={() => setCurrentProfile(profile)}
                          className={`flex items-center justify-between ${
                            currentProfile?.id === profile.id ? 'bg-primary-50' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4" />
                            <span>{profile.firstName} {profile.lastName}</span>
                          </div>
                          {profile.isSelf && (
                            <Badge variant="secondary" className="text-xs">You</Badge>
                          )}
                          {currentProfile?.id === profile.id && (
                            <div className="w-2 h-2 bg-primary-600 rounded-full"></div>
                          )}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <p className="text-sm text-gray-500">
                    <User className="h-4 w-4 inline mr-2" />
                    {currentProfile?.firstName} {currentProfile?.lastName}
                    {currentProfile?.isSelf && (
                      <Badge variant="secondary" className="ml-2 text-xs">You</Badge>
                    )}
                  </p>
                )}
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                {collectedCount}/{totalItems} Found
              </Badge>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <Settings className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setShowManageHunters(true)}>
                    <Users className="mr-2 h-4 w-4" />
                    Manage Hunters
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Log Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <Tabs defaultValue="map" className="w-full">
        <div className="bg-white border-b border-gray-200">
          <TabsList className="grid w-full grid-cols-3 bg-transparent h-auto p-0">
            <TabsTrigger 
              value="map" 
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              <MapPin className="mr-2 h-4 w-4" />
              Map
            </TabsTrigger>
            <TabsTrigger 
              value="collection"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              <div className="grid grid-cols-2 gap-1 mr-2">
                <div className="w-1 h-1 bg-current rounded"></div>
                <div className="w-1 h-1 bg-current rounded"></div>
                <div className="w-1 h-1 bg-current rounded"></div>
                <div className="w-1 h-1 bg-current rounded"></div>
              </div>
              Collection
            </TabsTrigger>
            <TabsTrigger 
              value="leaderboard"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              <Trophy className="mr-2 h-4 w-4" />
              Leaderboard
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="map" className="m-0">
          <div className="p-4 space-y-4">
            <MapView profileId={profile.id} />
            
            {/* Quick Actions - Made more prominent */}
            <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Hunt Actions</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Button 
                  className="bg-blue-600 hover:bg-blue-700 text-white p-4 h-auto text-base font-semibold border-0"
                  onClick={() => {
                    // Simulate QR scan by prompting for QR code
                    const qrCode = prompt("Enter QR code to collect an item (try: TOWER_CRANE_001):");
                    if (qrCode) {
                      setLocation(`/collect/${qrCode}`);
                    }
                  }}
                >
                  <QrCode className="mr-2 h-5 w-5" />
                  Scan QR Code
                </Button>
                <Button 
                  variant="outline"
                  className="p-4 h-auto text-base border-2"
                  onClick={() => setLocation("/print-map")}
                >
                  <Printer className="mr-2 h-5 w-5" />
                  Print Map
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="collection" className="m-0">
          <CollectionGrid profileId={profile.id} />
        </TabsContent>

        <TabsContent value="leaderboard" className="m-0">
          <Leaderboard />
        </TabsContent>
      </Tabs>

      <CompletionModal 
        isOpen={showCompletion} 
        onClose={() => setShowCompletion(false)}
        profileId={profile.id}
      />

      <ManageHunters
        isOpen={showManageHunters}
        onClose={() => setShowManageHunters(false)}
        firebaseUid={user.uid}
        currentProfileId={profile.id}
      />
    </div>
  );
}
