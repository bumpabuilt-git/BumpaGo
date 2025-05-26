import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import CollectionGrid from "@/components/CollectionGrid";
import HuntBanner from "@/components/HuntBanner";
import CompletionModal from "@/components/CompletionModal";
import ManageCollectors from "@/components/ManageHunters";
import QRCodeModal from "@/components/QRCodeModal";
import CollectionConfirmationModal from "@/components/CollectionConfirmationModal";
import Leaderboard from "@/components/Leaderboard";
import { useProfiles } from "@/hooks/useProfiles";
import { useCollections } from "@/hooks/useCollections";
import { useToast } from "@/hooks/use-toast";
import { Settings, QrCode, Printer, MapPin, Trophy, LogOut, Users, ChevronDown, User, Plus } from "lucide-react";

export default function Dashboard() {
  const [location, setLocation] = useLocation();
  const { user, signOut } = useAuth();
  const { data: allProfiles } = useProfiles(user?.uid);
  const [currentProfile, setCurrentProfile] = useState<any>(null);
  const [showCompletion, setShowCompletion] = useState(false);
  const [showManageHunters, setShowManageHunters] = useState(false);
  const [showQRCode, setShowQRCode] = useState(false);
  const [showCollectionModal, setShowCollectionModal] = useState(false);
  const [foundItem, setFoundItem] = useState<any>(null);
  const [foundLocation, setFoundLocation] = useState<any>(null);
  const { data: collections } = useCollections(currentProfile?.id);
  const { toast } = useToast();

  // Set initial profile when profiles load
  useEffect(() => {
    if (allProfiles && allProfiles.length > 0 && !currentProfile) {
      // Set to the self profile if available, otherwise first profile
      const selfProfile = allProfiles.find(p => p.isSelf);
      setCurrentProfile(selfProfile || allProfiles[0]);
    }
  }, [allProfiles, currentProfile]);

  // Check for QR code in URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    
    if (qrFromUrl && currentProfile) {
      // Clear the URL parameter to avoid repeated processing
      window.history.replaceState({}, '', window.location.pathname);
      
      // Process the QR code automatically like manual entry
      handleQRCodeFromUrl(qrFromUrl);
    }
  }, [currentProfile]); // Re-run when profile loads

  const handleItemFound = (item: any, location: any) => {
    setFoundItem(item);
    setFoundLocation(location);
    setShowCollectionModal(true);
  };

  const handleCollectionComplete = (selectedProfileId?: number) => {
    setShowCollectionModal(false);
    
    setFoundItem(null);
    setFoundLocation(null);
    
    // Switch to the profile that collected the item
    if (selectedProfileId && allProfiles) {
      const selectedProfile = allProfiles.find(p => p.id === selectedProfileId);
      if (selectedProfile) {
        setCurrentProfile(selectedProfile);
      }
    }
  };

  const handleQRCodeFromUrl = async (qrCode: string) => {
    try {
      // Same logic as QRCodeModal but for URL-based scanning
      const response = await fetch(`/api/items/by-qr/${qrCode}`);
      if (!response.ok) {
        throw new Error('Item not found');
      }
      
      const item = await response.json();
      
      // Check for exclusive item availability
      if (item.isExclusive && item.quantityAvailable) {
        const allCollectionsResponse = await fetch('/api/admin/collections');
        const allCollections = await allCollectionsResponse.json();
        const collectionsForThisItem = allCollections.filter((c: any) => c.itemId === item.id && c.photoStatus === "approved");
        const remainingQuantity = Math.max(0, item.quantityAvailable - collectionsForThisItem.length);

        if (remainingQuantity === 0) {
          toast({
            title: "Exclusive Item Unavailable",
            description: `Sorry! All ${item.name} exclusive items have been collected. There are none remaining.`,
            variant: "destructive",
            duration: 5000,
          });
          return;
        }
      }

      // Find the location for this item
      const locations = await fetch("/api/locations").then(res => res.json());
      let location = locations.find((loc: any) => loc.locationId === item.locationId);

      if (!location) {
        location = locations[0];
        console.warn(`Location ID ${item.locationId} not found, using fallback location:`, location?.name);
        
        if (!location) {
          throw new Error('No locations available');
        }
      }

      // Trigger the collection confirmation modal
      handleItemFound(item, location);
    } catch (error) {
      console.error("Error processing QR code from URL:", error);
      toast({
        title: "Invalid QR Code",
        description: "This QR code doesn't match any collection items.",
        variant: "destructive",
        duration: 5000,
      });
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      setLocation("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  if (!user) {
    return null;
  }

  if (!currentProfile) {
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
      <header className="bg-navy border-b border-gray-200 sticky top-0 z-40">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display font-black text-xl text-white">Bumpa Built</h1>
              {/* Hunter Selector Dropdown */}
              {currentProfile && (
                allProfiles && allProfiles.length > 1 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-auto p-0 text-left justify-start hover:bg-transparent">
                        <div className="flex items-center gap-2 text-sm text-white">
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
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setShowManageHunters(true)}
                        className="flex items-center gap-2 text-primary-600"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add Collector</span>
                      </DropdownMenuItem>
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
                )
              )}
            </div>
            
            <div className="flex items-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-white hover:bg-navy-700">
                    <Settings className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </header>

      {/* Hunt Banner */}
      <HuntBanner profileId={currentProfile.id} huntId={user?.currentHunt} />

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="collection" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="collection">{currentProfile?.firstName}'s Collection</TabsTrigger>
            <TabsTrigger value="leaderboard">
              <Trophy className="mr-2 h-4 w-4" />
              Leaderboard
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="collection" className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                onClick={() => setShowQRCode(true)}
                className="flex items-center gap-2 bg-navy hover:bg-navy-700 text-white"
              >
                <QrCode className="h-4 w-4" />
                Scan QR Code
              </Button>
            </div>
            
            <CollectionGrid profileId={currentProfile.id} huntId={user?.currentHunt} />
          </TabsContent>
          
          <TabsContent value="leaderboard">
            <Leaderboard huntId={user?.currentHunt} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Modals */}
      <QRCodeModal
        isOpen={showQRCode}
        onClose={() => setShowQRCode(false)}
        profileId={currentProfile.id}
        onItemFound={handleItemFound}
      />

      <CollectionConfirmationModal
        isOpen={showCollectionModal}
        onClose={handleCollectionComplete}
        item={foundItem}
        location={foundLocation}
        profileId={currentProfile.id}
      />

      <CompletionModal
        isOpen={showCompletion}
        onClose={() => setShowCompletion(false)}
        profileId={currentProfile.id}
        huntId={user?.currentHunt}
      />

      <ManageCollectors
        isOpen={showManageHunters}
        onClose={() => setShowManageHunters(false)}
        firebaseUid={user.uid}
        currentProfileId={currentProfile.id}
      />
    </div>
  );
}