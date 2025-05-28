import { useState, useEffect, useRef } from "react";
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
import Layout from "@/components/Layout";
import { useProfiles } from "@/hooks/useProfiles";
import { useCollections } from "@/hooks/useCollections";
import { useToast } from "@/hooks/use-toast";
import { Settings, QrCode, Printer, MapPin, Trophy, LogOut, Users, ChevronDown, User, Plus, Menu } from "lucide-react";
import bumpaLogo from "@assets/bumpa built logo color horizontal navy.png";

export default function Dashboard() {
  const [location, setLocation] = useLocation();
  const { user, signOut } = useAuth();
  const { data: profile } = useProfiles(user?.uid);
  const { data: collections } = useCollections(profile?.id);
  const processedQRRef = useRef(false);
  const { toast } = useToast();

  // Get all profiles for profile switching and QR scanning
  const { data: allProfiles } = useQuery({
    queryKey: [`/api/profiles/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  // State variables for modals and items
  const [showCompletion, setShowCompletion] = useState(false);
  const [showManageHunters, setShowManageHunters] = useState(false);
  const [showQRCodeModal, setShowQRCodeModal] = useState(false);
  const [showCollectionModal, setShowCollectionModal] = useState(false);
  const [foundItem, setFoundItem] = useState<any>(null);
  const [foundLocation, setFoundLocation] = useState<any>(null);
  const [currentProfile, setCurrentProfile] = useState(profile);
  const [selectedHuntId, setSelectedHuntId] = useState<number | null>(null);
  const [isFromQRScan, setIsFromQRScan] = useState(false);

  // Get current user data with roles
  const { data: currentUser } = useQuery({
    queryKey: [`/api/users/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  // Get items data for completion logic
  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
  });

  // Get all hunts data for hunt selection
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  // Get the active hunt for countdown logic
  const activeHunt = selectedHuntId ? hunts?.find((hunt: any) => hunt.id === selectedHuntId) : hunts?.find((hunt: any) => hunt.isActive) || hunts?.[0];

  // Define handleItemFound function
  const handleItemFound = (item: any, location: any, fromQRScan: boolean = false) => {
    console.log("handleItemFound called with:", { item: item?.name, location: location?.name, fromQRScan });
    setFoundItem(item);
    setFoundLocation(location);
    setIsFromQRScan(fromQRScan);
    setShowCollectionModal(true);
    console.log("Collection modal should now be open, showCollectionModal:", true);
  };

  // Handle QR code from URL
  const handleQRCodeFromUrl = async (qrCode: string) => {
    try {
      console.log("Processing QR code from URL:", qrCode);
      
      // Same logic as QRCodeModal but for URL-based scanning
      const response = await fetch(`/api/items/by-qr/${qrCode}`);
      if (!response.ok) {
        throw new Error('Item not found');
      }
      
      const item = await response.json();
      console.log("Found item:", item);
      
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
      console.log("QR Scan - About to trigger modal with:", { item: item.name, location: location.name });
      handleItemFound(item, location, true);
      console.log("QR Scan - Modal triggered, showCollectionModal should be true");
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

  // Check for QR code in URL parameters - only after initial loading is complete
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    
    console.log("QR useEffect triggered - qrFromUrl:", qrFromUrl, "profile:", !!profile, "allProfiles:", !!allProfiles, "processedQRRef:", processedQRRef.current);
    
    if (qrFromUrl && profile && !processedQRRef.current) {
      console.log("Processing QR code from URL - conditions met");
      processedQRRef.current = true;
      
      // Clear the URL parameter immediately to avoid repeated processing
      window.history.replaceState({}, '', window.location.pathname);
      
      // Add a small delay to ensure all initial loading is complete
      setTimeout(() => {
        console.log("About to call handleQRCodeFromUrl with:", qrFromUrl);
        handleQRCodeFromUrl(qrFromUrl);
      }, 500);
    }
  }, [profile, allProfiles]); // Re-run when profile and allProfiles load

  // Update current profile when allProfiles data changes
  useEffect(() => {
    if (allProfiles && allProfiles.length > 0) {
      // Always prioritize the "self" profile if available
      const selfProfile = allProfiles.find((p: any) => p.isSelf);
      if (selfProfile && (!currentProfile || currentProfile.id !== selfProfile.id)) {
        setCurrentProfile(selfProfile);
      } else if (!currentProfile && !selfProfile) {
        // Only fallback to first profile if no self profile exists
        setCurrentProfile(allProfiles[0]);
      }
    }
  }, [allProfiles]);

  // Set selectedHuntId based on user's currentHunt when data loads
  useEffect(() => {
    if (currentUser?.currentHunt && hunts && !selectedHuntId) {
      setSelectedHuntId(currentUser.currentHunt);
    } else if (hunts && hunts.length > 0 && !selectedHuntId && !currentUser?.currentHunt) {
      // If no currentHunt, default to first ongoing hunt that hasn't ended
      const now = new Date();
      const ongoingHunts = hunts.filter((hunt: any) => {
        const endDate = hunt.endDate ? new Date(hunt.endDate) : null;
        const startDate = hunt.startDate ? new Date(hunt.startDate) : null;
        
        return hunt.isActive && 
               (!endDate || endDate > now) && 
               (!startDate || startDate <= now);
      });
      
      if (ongoingHunts.length > 0) {
        setSelectedHuntId(ongoingHunts[0].id);
      } else {
        // If no ongoing hunts, fall back to any active hunt
        const activeHunts = hunts.filter((hunt: any) => hunt.isActive);
        if (activeHunts.length > 0) {
          setSelectedHuntId(activeHunts[0].id);
        }
      }
    }
  }, [currentUser, hunts, selectedHuntId]);

  // Get collections for the currently selected profile
  const { data: currentCollections } = useCollections(currentProfile?.id);

  const handleLogout = async () => {
    try {
      await signOut();
      setLocation("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const handleCollectionComplete = (selectedProfileId?: number) => {
    setShowCollectionModal(false);
    
    // Get the hunt ID from the found item before clearing it
    const itemHuntId = foundItem?.huntId;
    
    setFoundItem(null);
    setFoundLocation(null);
    
    // Switch to the profile that collected the item
    if (selectedProfileId && allProfiles) {
      const selectedProfile = allProfiles.find((p: any) => p.id === selectedProfileId);
      if (selectedProfile) {
        setCurrentProfile(selectedProfile);
      }
    }
    
    // Check for completion for the specific profile and hunt that collected the item
    if (selectedProfileId && itemHuntId) {
      setTimeout(() => {
        checkForCompletionByProfile(selectedProfileId, itemHuntId);
      }, 500); // Small delay to allow data to update
    }
  };

  const handleQRScan = () => {
    setShowQRCodeModal(true);
  };

  // Check if hunt is complete for a specific profile and hunt
  const checkForCompletionByProfile = async (profileId: number, huntId?: number | null) => {
    try {
      // Fetch the collections for the specific profile
      const profileCollectionsResponse = await fetch(`/api/collections/${profileId}`);
      const profileCollections = await profileCollectionsResponse.json();
      
      if (items && huntId) {
        // Get non-exclusive items for this specific hunt only
        const huntItems = items.filter((item: any) => item.huntId === huntId);
        const nonExclusiveItems = huntItems.filter((item: any) => !item.isExclusive);
        const nonExclusiveItemIds = nonExclusiveItems.map((item: any) => item.id);
        
        // Count approved collections for non-exclusive items in this hunt only for this specific profile
        const approvedNonExclusiveCollections = profileCollections.filter((c: any) => 
          c.photoStatus === "approved" && nonExclusiveItemIds.includes(c.itemId)
        );
        
        if (approvedNonExclusiveCollections.length >= nonExclusiveItems.length && nonExclusiveItems.length > 0) {
          setShowCompletion(true);
        }
      }
    } catch (error) {
      console.error('Error checking completion for profile:', profileId, error);
    }
  };

  // Check if hunt is complete after collecting an item (legacy function)
  const checkForCompletion = () => {
    if (collections && items) {
      // Get non-exclusive items only
      const nonExclusiveItems = items.filter((item: any) => !item.isExclusive);
      const nonExclusiveItemIds = nonExclusiveItems.map((item: any) => item.id);
      
      // Count approved collections for non-exclusive items only
      const approvedNonExclusiveCollections = collections.filter((c: any) => 
        c.photoStatus === "approved" && nonExclusiveItemIds.includes(c.itemId)
      );
      
      if (approvedNonExclusiveCollections.length >= nonExclusiveItems.length) {
        setShowCompletion(true);
      }
    }
  };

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

  const huntItems = selectedHuntId ? items?.filter((item: any) => item.huntId === selectedHuntId) : items?.filter((item: any) => item.isActive) || [];
  const activeNonExclusiveItems = huntItems?.filter((item: any) => item.isActive && !item.isExclusive) || [];
  const totalItems = activeNonExclusiveItems?.length || 0;
  
  // Only count collections of non-exclusive items
  const nonExclusiveItemIds = activeNonExclusiveItems?.map((item: any) => item.id) || [];
  const collectedCount = currentCollections?.filter((c: any) => 
    c.photoStatus === "approved" && nonExclusiveItemIds.includes(c.itemId)
  ).length || 0;

  return (
    <Layout>
      {/* Hunt Banner Image Section */}
      <HuntBanner profileId={currentProfile?.id || profile.id} huntId={selectedHuntId} currentProfile={currentProfile || profile} />

      {/* Navigation Tabs */}
      <Tabs defaultValue="collection" className="w-full">
        <div className="bg-white border-b border-gray-200">
          <TabsList className="grid w-full grid-cols-2 bg-transparent h-auto p-0" style={{ gridTemplateColumns: '2fr 1fr' }}>
            <TabsTrigger 
              value="collection"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none flex items-center justify-start"
            >
              {currentProfile && allProfiles && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      className="h-auto p-1 hover:bg-gray-100 mr-2 bg-gray-50 border border-gray-300"
                    >
                      <ChevronDown className="h-4 w-4 text-gray-600" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {allProfiles
                      .slice()
                      .sort((a: any, b: any) => {
                        // "You" (isSelf) always comes first
                        if (a.isSelf && !b.isSelf) return -1;
                        if (!a.isSelf && b.isSelf) return 1;
                        // For non-self profiles, sort alphabetically by first name
                        if (!a.isSelf && !b.isSelf) {
                          return a.firstName.localeCompare(b.firstName);
                        }
                        return 0;
                      })
                      .map((profile: any) => (
                      <DropdownMenuItem
                        key={profile.id}
                        onClick={() => setCurrentProfile(profile)}
                        className={`flex items-center justify-between ${
                          currentProfile?.id === profile.id ? 'bg-primary-50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          <span>{profile.isSelf ? 'You' : `${profile.firstName} ${profile.lastName}`}</span>
                        </div>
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
              )}
              <span>{currentProfile?.isSelf ? 'Your Collection' : `${currentProfile?.firstName || profile?.firstName || 'My'}'s Collection`}</span>
            </TabsTrigger>
            <TabsTrigger 
              value="leaderboard"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              <Trophy className="mr-2 h-4 w-4" style={{ color: '#be8a40' }} />
              <span style={{ color: '#be8a40' }}>Leaderboard</span>
            </TabsTrigger>
          </TabsList>

          {/* Collection Progress Bar */}
          <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">
                {currentProfile?.isSelf ? 'Your Progress' : `${currentProfile?.firstName || 'Progress'}'s Progress`}
              </span>
              <span className="text-sm text-gray-500">{collectedCount} of {totalItems}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-primary-600 h-2 rounded-full transition-all duration-300" 
                style={{ width: `${totalItems > 0 ? (collectedCount / totalItems) * 100 : 0}%` }}
              ></div>
            </div>
          </div>
        </div>

        <TabsContent value="collection" className="space-y-0">
          <CollectionGrid 
            profileId={currentProfile?.id || profile.id} 
            huntId={selectedHuntId}
            onItemClick={handleItemFound}
          />
        </TabsContent>

        <TabsContent value="leaderboard" className="space-y-0">
          <Leaderboard />
        </TabsContent>
      </Tabs>

      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-6">
        <Button
          onClick={handleQRScan}
          size="lg"
          className="rounded-full shadow-lg bg-navy hover:bg-navy/90 text-white"
        >
          <QrCode className="h-5 w-5" />
        </Button>
      </div>

      {/* Completion Modal */}
      <CompletionModal
        isOpen={showCompletion}
        onClose={() => setShowCompletion(false)}
        profileId={currentProfile?.id || profile.id}
        huntId={selectedHuntId}
      />

      {/* Manage Collectors Modal */}
      <ManageCollectors
        isOpen={showManageHunters}
        onClose={() => setShowManageHunters(false)}
        firebaseUid={user.uid}
        currentProfileId={currentProfile?.id || profile.id}
      />

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={showQRCodeModal}
        onClose={() => setShowQRCodeModal(false)}
        profileId={currentProfile?.id || profile.id}
        onItemFound={handleItemFound}
      />

      {/* Collection Confirmation Modal */}
      <CollectionConfirmationModal
        isOpen={showCollectionModal}
        onClose={handleCollectionComplete}
        item={foundItem}
        location={foundLocation}
        profileId={currentProfile?.id || profile.id}
        isFromQRScan={isFromQRScan}
      />
    </Layout>
  );
}