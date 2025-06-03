import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { useQRCode } from "@/contexts/QRCodeContext";

// Guest Dashboard Component for non-authenticated users
function GuestDashboard() {
  const [, setLocation] = useLocation();
  const { data: hunts } = useQuery<any[]>({ queryKey: ['/api/hunts'] });
  const { data: items } = useQuery<any[]>({ queryKey: ['/api/items'] });

  // Find the active hunt
  const activeHunt = hunts?.find((hunt: any) => hunt.isActive);
  const huntItems = items?.filter((item: any) => item.huntId === activeHunt?.id) || [];

  return (
    <Layout>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        {/* Header with Login Button */}
        <div className="bg-white dark:bg-gray-800 shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img 
                  src={bumpaLogo} 
                  alt="Bumpa Built" 
                  className="h-8 w-auto"
                />
                <span className="text-xl font-semibold text-gray-900 dark:text-white">
                  Scavenger Hunt
                </span>
              </div>
              <Button 
                onClick={() => setLocation("/login")}
                className="bg-navy hover:bg-navy/90 text-white"
              >
                Sign In
              </Button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* Welcome Section */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
              Welcome to the Scavenger Hunt!
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-400 mb-6">
              Discover amazing items and locations around your area. Sign in to start collecting!
            </p>
          </div>

          {/* Current Hunt Display */}
          {activeHunt && (
            <div className="mb-8">
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
                <div className="text-center">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                    {activeHunt.name}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    {activeHunt.description}
                  </p>
                  {activeHunt.bannerImageUrl && (
                    <div className="mb-4">
                      <img 
                        src={activeHunt.bannerImageUrl} 
                        alt={activeHunt.name}
                        className="w-full max-w-2xl mx-auto rounded-lg"
                      />
                    </div>
                  )}
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {huntItems.length} items to discover
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Items Preview Grid */}
          {huntItems.length > 0 && (
            <div className="mb-8">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 text-center">
                Items to Collect
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {huntItems.slice(0, 8).map((item: any) => (
                  <div key={item.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
                    {item.imageUrl && (
                      <div className="aspect-square bg-gray-100 dark:bg-gray-700">
                        <img 
                          src={item.imageUrl} 
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4">
                      <h4 className="font-semibold text-gray-900 dark:text-white truncate">
                        {item.name}
                      </h4>
                      {item.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                      {item.isExclusive && (
                        <Badge variant="secondary" className="mt-2">
                          Exclusive
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {huntItems.length > 8 && (
                <div className="text-center mt-4">
                  <p className="text-gray-600 dark:text-gray-400">
                    And {huntItems.length - 8} more items to discover...
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Call to Action */}
          <div className="text-center bg-white dark:bg-gray-800 rounded-lg shadow-md p-8">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Ready to Start Collecting?
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Sign in to track your progress, collect items, and compete on the leaderboard!
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                onClick={() => setLocation("/login")}
                className="bg-navy hover:bg-navy/90 text-white px-8 py-3"
              >
                Sign In
              </Button>
              <Button 
                onClick={() => setLocation("/login")}
                variant="outline"
                className="px-8 py-3"
              >
                Create Account
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default function Dashboard() {
  const [location, setLocation] = useLocation();
  const { user, signOut } = useAuth();
  const queryClient = useQueryClient();
  const { data: profilesData } = useProfiles(user?.uid);
  const allProfiles = profilesData || [];
  const profile = allProfiles[0]; // Get the first profile (main profile)
  const { data: collections } = useCollections(profile?.id);
  const { pendingModalData, setPendingModalData } = useQRCode();

  // If user is not authenticated, show guest experience
  if (!user) {
    return <GuestDashboard />;
  }

  // Store QR code immediately on component mount (before any redirects)
  const [qrCodeFromUrl, setQrCodeFromUrl] = useState<string | null>(null);
  const hasProcessedQrCode = useRef(false);



  // Watch for QR code modal data from context and trigger collection modal
  useEffect(() => {
    if (pendingModalData) {
      console.log("Dashboard: Received QR modal data, triggering collection modal:", pendingModalData);
      setFoundItem(pendingModalData.item);
      setFoundLocation(pendingModalData.location);
      setShowCollectionModal(true);
      // Clear the modal data after processing
      setPendingModalData(null);
    }
  }, [pendingModalData, setPendingModalData]);
  
  useEffect(() => {
    // Only process QR codes if we have a profile and user is authenticated
    if (!profile || !user) {
      console.log("Dashboard QR: Waiting for profile and user...", { profile: !!profile, user: !!user });
      return;
    }

    console.log("=== DASHBOARD QR CHECK ===");
    console.log("Current URL:", window.location.href);
    console.log("Search params:", window.location.search);
    
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    
    // Also check localStorage for a QR code from previous page load
    const storedQrCode = localStorage.getItem('pendingQrCode');
    
    console.log("Dashboard QR check:", { 
      qrFromUrl, 
      storedQrCode,
      profile: !!profile,
      fullUrl: window.location.href,
      search: window.location.search
    });
    console.log("=== END QR CHECK ===");
    
    if (qrFromUrl) {
      console.log("Found QR code in URL, storing in localStorage:", qrFromUrl);
      localStorage.setItem('pendingQrCode', qrFromUrl);
      setQrCodeFromUrl(qrFromUrl);
      // Keep QR parameter in URL - don't clear it
    } else if (storedQrCode) {
      console.log("Found stored QR code from localStorage:", storedQrCode);
      setQrCodeFromUrl(storedQrCode);
    }
  }, [profile, user]); // Run when profile and user are available
  
  // Process stored QR code when profile loads - only once
  useEffect(() => {
    if (qrCodeFromUrl && profile && !hasProcessedQrCode.current) {
      console.log("Processing stored QR code:", qrCodeFromUrl);
      hasProcessedQrCode.current = true; // Prevent multiple processing
      handleQRCodeFromUrl(qrCodeFromUrl);
      setQrCodeFromUrl(null); // Clear after processing
      localStorage.removeItem('pendingQrCode'); // Clear from localStorage
    }
  }, [qrCodeFromUrl, profile]);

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
      handleItemFound(item, location, true);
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
  
  // Get current user data with roles - using existing currentUser from above
  const { toast } = useToast();
  const [showCompletion, setShowCompletion] = useState(false);
  const [showManageHunters, setShowManageHunters] = useState(false);
  const [showQRCodeModal, setShowQRCodeModal] = useState(false);
  const [showCollectionModal, setShowCollectionModal] = useState(false);
  const [foundItem, setFoundItem] = useState<any>(null);
  const [foundLocation, setFoundLocation] = useState<any>(null);
  const [currentProfile, setCurrentProfile] = useState(profile);
  const [selectedHuntId, setSelectedHuntId] = useState<number | null>(null);
  const [isFromQRScan, setIsFromQRScan] = useState(false);

  // Profiles loading status for debugging
  const profilesLoading = false; // Will get from useProfiles hook above

  // Debug profile loading
  useEffect(() => {
    console.log("Dashboard: Profiles loading status:", {
      profilesLoading,
      allProfilesLength: allProfiles?.length || 0,
      userUid: user?.uid,
      allProfiles
    });
  }, [allProfiles, profilesLoading, user?.uid]);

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

  // Update current profile when allProfiles data changes - but avoid during QR processing
  useEffect(() => {
    if (allProfiles && allProfiles.length > 0 && !hasProcessedQrCode.current) {
      // Always prioritize the "self" profile if available
      const selfProfile = allProfiles.find(p => p.isSelf);
      if (selfProfile && (!currentProfile || currentProfile.id !== selfProfile.id)) {
        console.log("Dashboard: Setting current profile to self profile:", selfProfile.id);
        setCurrentProfile(selfProfile);
      } else if (!currentProfile && !selfProfile) {
        // Only fallback to first profile if no self profile exists
        console.log("Dashboard: Setting current profile to first profile:", allProfiles[0].id);
        setCurrentProfile(allProfiles[0]);
      }
    }
  }, [allProfiles]);

  // Set selectedHuntId based on user's currentHunt when data loads
  useEffect(() => {
    if (currentUser?.currentHunt && hunts && !selectedHuntId) {
      // Check if the user's current hunt is still active/ongoing
      const userCurrentHunt = hunts.find((hunt: any) => hunt.id === currentUser.currentHunt);
      const now = new Date();
      
      if (userCurrentHunt && userCurrentHunt.isActive) {
        const endDate = userCurrentHunt.endDate ? new Date(userCurrentHunt.endDate) : null;
        // Set end date to end of day (23:59:59.999) for proper comparison
        if (endDate) {
          endDate.setHours(23, 59, 59, 999);
        }
        
        // If hunt is still ongoing, use it
        if (!endDate || endDate > now) {
          setSelectedHuntId(currentUser.currentHunt);
          return;
        }
      }
      
      // If user's current hunt has ended, fall through to find a new default
    }
    
    if (hunts && hunts.length > 0 && !selectedHuntId) {
      // Find the best active hunt to default to
      const now = new Date();
      const ongoingHunts = hunts.filter((hunt: any) => {
        const endDate = hunt.endDate ? new Date(hunt.endDate) : null;
        const startDate = hunt.startDate ? new Date(hunt.startDate) : null;
        
        // Set end date to end of day for proper comparison
        if (endDate) {
          endDate.setHours(23, 59, 59, 999);
        }
        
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

  const handleItemFound = (item: any, location: any, fromQRScan: boolean = false) => {
    console.log("Dashboard: handleItemFound called with:", { item: item?.name, location: location?.name, fromQRScan });
    setFoundItem(item);
    setFoundLocation(location);
    setIsFromQRScan(fromQRScan);
    setShowCollectionModal(true);
    console.log("Dashboard: Collection modal should now be visible:", true);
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
    
    // Clear QR code from URL after successful collection to prevent re-processing
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('qr')) {
      window.history.replaceState({}, '', window.location.pathname);
      localStorage.removeItem('pendingQrCode');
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

  if (profilesLoading || !allProfiles) {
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
  const collectedCount = currentCollections?.filter(c => 
    c.photoStatus === "approved" && nonExclusiveItemIds.includes(c.itemId)
  ).length || 0;

  return (
    <Layout>

      {/* Hunt Banner Image Section */}
      <HuntBanner profileId={currentProfile?.id} huntId={selectedHuntId} currentProfile={currentProfile} />

      {/* Navigation Tabs */}
      <Tabs defaultValue="collection" className="w-full">
        <div className="bg-white border-b border-gray-200 sticky top-20 z-10">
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
                      .sort((a, b) => {
                        // "You" (isSelf) always comes first
                        if (a.isSelf && !b.isSelf) return -1;
                        if (!a.isSelf && b.isSelf) return 1;
                        // For non-self profiles, sort alphabetically by first name
                        if (!a.isSelf && !b.isSelf) {
                          return a.firstName.localeCompare(b.firstName);
                        }
                        return 0;
                      })
                      .map((profile) => (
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
        </div>



        <TabsContent value="collection" className="m-0">
          {/* Hunt Countdown Section - Only show on Collection tab */}
          {activeHunt && (activeHunt.startDate || activeHunt.endDate) && (
            <div className="px-4 bg-gray-50">
              {(() => {
                const today = new Date();
                
                // Check if hunt hasn't started yet
                if (activeHunt.startDate) {
                  const startDate = new Date(activeHunt.startDate);
                  const startTimeDiff = startDate.getTime() - today.getTime();
                  const daysUntilStart = Math.ceil(startTimeDiff / (1000 * 3600 * 24));
                  
                  if (daysUntilStart > 0) {
                    return (
                      <div className="mt-3 mx-auto max-w-md">
                        <div className="bg-blue-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                          Collection begins in {daysUntilStart} {daysUntilStart === 1 ? 'day' : 'days'}
                        </div>
                      </div>
                    );
                  }
                }
                
                // Check if hunt has ended
                if (activeHunt.endDate) {
                  const endDate = new Date(activeHunt.endDate);
                  // Set end date to end of day (23:59:59.999)
                  endDate.setHours(23, 59, 59, 999);
                  const endTimeDiff = endDate.getTime() - today.getTime();
                  const daysUntilEnd = Math.ceil(endTimeDiff / (1000 * 3600 * 24));
                  
                  if (daysUntilEnd <= 0) {
                    return (
                      <div className="mt-3 mx-auto max-w-md">
                        {totalItems > 0 && collectedCount >= totalItems ? (
                          <div className="bg-green-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                            🎉 Collection Complete! 🎉
                          </div>
                        ) : (
                          <div className="bg-red-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                            ⏰ Collection Ended ⏰
                          </div>
                        )}
                      </div>
                    );
                  }
                  
                  // If collection is complete but hunt is still active (only if there are items to collect)
                  if (totalItems > 0 && collectedCount >= totalItems) {
                    return (
                      <div className="mt-3 mx-auto max-w-md">
                        <div className="bg-green-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                          🎉 Collection Complete! 🎉
                        </div>
                      </div>
                    );
                  }
                  
                  // Active hunt with items remaining or hunt with no items
                  if (totalItems === 0) {
                    // Hunt with no items - just show end date
                    return (
                      <div className="mt-3 mx-auto max-w-md">
                        <div className="bg-[#d9d9d9] text-center py-3 px-4 rounded-lg font-semibold">
                          <span className="text-red-600">Ends in {daysUntilEnd} day{daysUntilEnd !== 1 ? 's' : ''}</span>
                        </div>
                      </div>
                    );
                  } else {
                    // Hunt with items - show remaining items and end date
                    const remainingItems = Math.max(0, totalItems - collectedCount);
                    return (
                      <div className="mt-3 mx-auto max-w-md">
                        <div className="bg-[#d9d9d9] text-center py-3 px-4 rounded-lg font-semibold">
                          <span className="text-[#173075]">{remainingItems} item{remainingItems !== 1 ? 's' : ''} remaining</span>
                          <span className="text-[#737373]"> • </span>
                          <span className="text-red-600">Ends in {daysUntilEnd} day{daysUntilEnd !== 1 ? 's' : ''}</span>
                        </div>
                      </div>
                    );
                  }
                }
                
                return null;
              })()}
            </div>
          )}
          <CollectionGrid 
            profileId={currentProfile?.id} 
            huntId={selectedHuntId} 
            onItemClick={(item, location) => handleItemFound(item, location, false)}
          />
        </TabsContent>

        <TabsContent value="leaderboard" className="m-0">
          <Leaderboard huntId={selectedHuntId} />
        </TabsContent>
      </Tabs>

      {/* Other Active Collections Section */}
      {(() => {
        const now = new Date();
        const otherActiveHunts = hunts?.filter((hunt: any) => {
          const endDate = new Date(hunt.endDate);
          return hunt.isActive && endDate > now && hunt.id !== selectedHuntId;
        }) || [];
        
        return otherActiveHunts.length > 0 && (
          <div className="p-4 bg-gray-50 border-t border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Want to have more fun? Check out these other collections
            </h3>
            <div className="space-y-2">
              {otherActiveHunts.map((hunt: any) => (
                <button
                  key={hunt.id}
                  onClick={() => setSelectedHuntId(hunt.id)}
                  className="w-full text-left p-3 bg-white rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                        {hunt.bannerImageUrl ? (
                          <img
                            src={hunt.bannerImageUrl}
                            alt={hunt.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center">
                            <span className="text-white text-lg">🏆</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">{hunt.name}</h4>
                        <p className="text-sm text-gray-600">{hunt.description}</p>
                        {(() => {
                          const now = new Date();
                          const startDate = new Date(hunt.startDate);
                          const endDate = new Date(hunt.endDate);
                          
                          if (startDate > now) {
                            // Upcoming
                            const daysUntilStart = Math.ceil((startDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                            return (
                              <p className="text-xs text-blue-600 font-medium">
                                Starts in {daysUntilStart} day{daysUntilStart !== 1 ? 's' : ''}
                              </p>
                            );
                          } else if (endDate > now) {
                            // Active/Ongoing
                            const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                            return (
                              <p className="text-xs text-green-600 font-medium">
                                Ends in {daysLeft} day{daysLeft !== 1 ? 's' : ''}
                              </p>
                            );
                          } else {
                            // Past
                            return (
                              <p className="text-xs text-gray-500 font-medium">
                                Ended on {endDate.toLocaleDateString('en-US', { timeZone: 'UTC' })}
                              </p>
                            );
                          }
                        })()}
                      </div>
                    </div>
                    <ChevronDown className="h-5 w-5 text-gray-400 transform -rotate-90" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Past Collections Section */}
      {(() => {
        const now = new Date();
        const pastHunts = hunts?.filter((hunt: any) => {
          const endDate = new Date(hunt.endDate);
          return hunt.isActive && endDate <= now && hunt.id !== selectedHuntId;
        }) || [];
        
        return pastHunts.length > 0 && (
          <div className="p-4 bg-gray-100 border-t border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Relive the fun of past collections
            </h3>
            <div className="space-y-2">
              {pastHunts.map((hunt: any) => (
                <button
                  key={hunt.id}
                  onClick={() => setSelectedHuntId(hunt.id)}
                  className="w-full text-left p-3 bg-white rounded-lg border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors opacity-75"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                        {hunt.bannerImageUrl ? (
                          <img
                            src={hunt.bannerImageUrl}
                            alt={hunt.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-r from-gray-400 to-gray-600 flex items-center justify-center">
                            <span className="text-white text-lg">🏆</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">{hunt.name}</h4>
                        <p className="text-sm text-gray-600">{hunt.description}</p>
                        <p className="text-xs text-gray-500 font-medium">
                          Ended on {new Date(hunt.endDate).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                        </p>
                      </div>
                    </div>
                    <ChevronDown className="h-5 w-5 text-gray-400 transform -rotate-90" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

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
        profileId={currentProfile?.id}
        huntId={selectedHuntId}
      />

      {/* Manage Collectors Modal */}
      <ManageCollectors
        isOpen={showManageHunters}
        onClose={() => setShowManageHunters(false)}
        firebaseUid={user.uid}
        currentProfileId={currentProfile?.id}
      />

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={showQRCodeModal}
        onClose={() => setShowQRCodeModal(false)}
        profileId={currentProfile?.id}
        onItemFound={handleItemFound}
      />

      {/* Collection Confirmation Modal */}
      {(() => {
        // Extract profile ID directly from allProfiles array (which is the profiles data)
        const firstProfile = allProfiles && allProfiles.length > 0 ? allProfiles[0] : null;
        const modalProfileId = currentProfile?.id || firstProfile?.id;
        console.log("Dashboard: Modal profileId:", modalProfileId, "currentProfile:", currentProfile?.id, "firstProfile:", firstProfile?.id, "allProfiles count:", allProfiles?.length);
        
        const handleProfileChange = (profileId: number) => {
          const selectedProfile = allProfiles?.find((p: any) => p.id === profileId);
          if (selectedProfile) {
            setCurrentProfile(selectedProfile);
          }
        };

        const handleCollect = async (profileId: number, withPhoto: boolean) => {
          if (!foundItem) {
            console.error("No item found to collect");
            return;
          }

          console.log("Creating collection with data:", {
            profileId,
            itemId: foundItem.id,
            photoUrl: null,
            photoStatus: "approved",
            withPhoto
          });

          try {
            const response = await fetch('/api/collections', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                profileId,
                itemId: foundItem.id,
                photoUrl: null,
                photoStatus: "approved"
              }),
            });

            if (!response.ok) {
              const errorData = await response.text();
              throw new Error(`Collection failed: ${response.status} - ${errorData}`);
            }

            const collection = await response.json();
            console.log("Collection created successfully:", collection);

            // Invalidate relevant caches to update the UI immediately
            await queryClient.invalidateQueries({ queryKey: ["/api/collections", profileId] });
            await queryClient.invalidateQueries({ queryKey: ["/api/admin/collections"] });
            
            // Also invalidate the current profile's collections cache
            await queryClient.invalidateQueries({ queryKey: ["/api/collections"] });

            toast({
              title: "Item Collected!",
              description: `Successfully collected ${foundItem.name}`,
            });

            // Close the modal and trigger completion check
            handleCollectionComplete(profileId);

          } catch (error) {
            console.error("Error collecting item:", error);
            toast({
              title: "Collection Failed",
              description: "Failed to collect the item. Please try again.",
              variant: "destructive",
            });
          }
        };

        const handleCameraCapture = () => {
          // Open the QR scanner modal
          setShowQRCodeModal(true);
        };

        return (
          <CollectionConfirmationModal
            isOpen={showCollectionModal}
            onClose={handleCollectionComplete}
            item={foundItem}
            location={foundLocation}
            profileId={modalProfileId || 0}
            profiles={allProfiles || []}
            onCollect={handleCollect}
            onCameraCapture={handleCameraCapture}
            onProfileChange={handleProfileChange}
            isCollecting={false}
            fromQRScan={isFromQRScan}
          />
        );
      })()}
    </Layout>
  );
}