import { useState, useEffect, useRef } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Dialog, DialogPortal, DialogOverlay } from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Check, MapPin, Camera, Share2, ChevronDown, User, X, Star, Search } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import bumpaBuiltLogo from "@assets/bumpa built toolbox only.png";

interface CollectionConfirmationModalProps {
  isOpen: boolean;
  onClose: (selectedProfileId?: number) => void;
  item: any;
  location: any;
  profileId: number;
  isFromQRScan?: boolean;
}

export default function CollectionConfirmationModal({ 
  isOpen, 
  onClose, 
  item, 
  location, 
  profileId,
  isFromQRScan = true
}: CollectionConfirmationModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Get all profiles for the current user
  const { data: allProfiles, isLoading: profilesLoading } = useQuery({
    queryKey: [`/api/profiles/by-firebase/${user?.uid}`],
    enabled: !!user?.uid && isOpen,
  });

  // Use provided profileId or default to first available profile
  const [selectedProfileId, setSelectedProfileId] = useState<number | undefined>(undefined);
  
  // State for first-time user tooltip
  const [showFirstTimeTooltip, setShowFirstTimeTooltip] = useState(false);
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const tooltipAutoCloseRef = useRef<NodeJS.Timeout | null>(null);
  
  // State for expandable description
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  
  // Fetch all locations to find the correct one
  const { data: locations } = useQuery({
    queryKey: ["/api/locations"],
    enabled: isOpen && !!item
  });

  // Fetch all hunts to find the hunt this item belongs to
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
    enabled: isOpen && !!item
  });

  // Fetch collections for the selected profile to check for duplicates
  const { data: profileCollections } = useQuery({
    queryKey: [`/api/collections/${selectedProfileId}`],
    enabled: isOpen && !!item && !!selectedProfileId
  });

  // Fetch all collections to calculate global collection count
  const { data: allCollections } = useQuery({
    queryKey: ["/api/admin/collections"],
    enabled: isOpen && !!item
  });

  // Update selectedProfileId when modal opens and profiles are loaded
  useEffect(() => {
    if (isOpen && allProfiles && allProfiles.length > 0) {
      // Always use the provided profileId if available, otherwise fallback to first profile
      const targetProfileId = profileId || allProfiles[0].id;
      console.log("CollectionModal: Setting profile to dashboard selection:", targetProfileId, "from profileId prop:", profileId);
      setSelectedProfileId(targetProfileId);
    }
  }, [isOpen, allProfiles, profileId]);

  // Reset description expansion when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsDescriptionExpanded(false);
    }
  }, [isOpen]);

  // Find the correct location using the same logic as CollectionGrid
  const actualLocation = locations?.find((loc: any) => loc.locationId === item?.locationId) || 
                         locations?.[0] || // Fallback to first location if no match
                         location; // Final fallback to passed location

  // For demonstration, add sample contact info if missing
  if (actualLocation && actualLocation.name === "Mario's Pizza" && !actualLocation.phoneNumber) {
    actualLocation.phoneNumber = "(860) 749-2112";
    actualLocation.website = "https://www.mariospizzasomers.com";
  }

  // Find the hunt this item belongs to
  const itemHunt = hunts?.find((hunt: any) => hunt.id === item?.huntId);

  // Check if hunt is available for collection
  const now = new Date();
  const huntStarted = itemHunt ? new Date(itemHunt.startDate) <= now : false;
  const huntNotEnded = itemHunt ? (() => {
    const endDate = new Date(itemHunt.endDate);
    // Set end date to end of day (23:59:59.999)
    endDate.setHours(23, 59, 59, 999);
    return endDate > now;
  })() : false;
  const huntAvailable = huntStarted && huntNotEnded && itemHunt?.isActive;

  // Check if this item has already been collected by the selected profile
  const alreadyCollected = profileCollections?.some((collection: any) => 
    collection.itemId === item?.id && collection.photoStatus === "approved"
  );

  // Show first-time user tooltip for users with no previous collections
  useEffect(() => {
    if (isOpen && profileCollections && selectedProfileId && huntAvailable && !alreadyCollected && isFromQRScan) {
      // Check if this is a first-time user (no approved collections)
      const hasAnyCollections = profileCollections.some((collection: any) => 
        collection.photoStatus === "approved"
      );
      
      if (!hasAnyCollections) {
        // Clear any existing timeout
        if (tooltipTimeoutRef.current) {
          clearTimeout(tooltipTimeoutRef.current);
        }
        
        // Show tooltip after 1 second
        tooltipTimeoutRef.current = setTimeout(() => {
          setShowFirstTimeTooltip(true);
          
          // Auto-close tooltip after 10 seconds (11 seconds total from modal open)
          tooltipAutoCloseRef.current = setTimeout(() => {
            setShowFirstTimeTooltip(false);
          }, 10000);
        }, 1000);
      }
    }

    // Cleanup timeout on unmount or when modal closes
    return () => {
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
      }
      if (tooltipAutoCloseRef.current) {
        clearTimeout(tooltipAutoCloseRef.current);
      }
      if (!isOpen) {
        setShowFirstTimeTooltip(false);
      }
    };
  }, [isOpen, profileCollections, selectedProfileId, huntAvailable, alreadyCollected, isFromQRScan]);

  // Calculate global collection count for this item (deduplicated by profile)
  const getGlobalCollectionCount = (itemId: number) => {
    if (!allCollections) return 0;
    
    // Get all approved collections for this item
    const itemCollections = allCollections.filter((c: any) => c.itemId === itemId && c.photoStatus === "approved");
    
    // Remove duplicate collections by profileId (keep most recent per profile)
    const uniqueCollections = itemCollections.reduce((acc: any[], current: any) => {
      const existing = acc.find(c => c.profileId === current.profileId);
      if (!existing) {
        acc.push(current);
      } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
        // Replace with more recent submission
        const index = acc.indexOf(existing);
        acc[index] = current;
      }
      return acc;
    }, []);
    
    return uniqueCollections.length;
  };

  const globalCollectionCount = item ? getGlobalCollectionCount(item.id) : 0;

  if (actualLocation && actualLocation.locationId !== item?.locationId) {
    console.log(`Location ID ${item?.locationId} not found, using fallback location:`, actualLocation.name);
  }

  const collectItemMutation = useMutation({
    mutationFn: async () => {
      // Prevent collection if hunt isn't available
      if (!huntAvailable) {
        throw new Error("This collection is not available for items at this time");
      }
      
      // Prevent duplicate collections
      if (alreadyCollected) {
        throw new Error("This item has already been collected by this profile");
      }
      
      const collectionData = {
        profileId: selectedProfileId,
        itemId: item.id,
        photoUrl: null,
        photoStatus: "approved",
        sharedToSocial: false,
        socialPlatforms: [],
        reviewedBy: null
      };
      console.log("Creating collection with data:", collectionData);
      console.log("CollectionModal DEBUG - profileId prop:", profileId, "selectedProfileId:", selectedProfileId, "item.id:", item.id);
      return apiRequest("POST", "/api/collections", collectionData);
    },
    onSuccess: async () => {
      // Update user's currentHunt to this item's hunt if needed
      if (user?.uid && item?.huntId) {
        try {
          await apiRequest("PATCH", `/api/users/${user.uid}/current-hunt`, {
            huntId: item.huntId
          });
          // Invalidate user data to refresh currentHunt
          queryClient.invalidateQueries({ queryKey: [`/api/users/${user.uid}`] });
        } catch (error) {
          console.log("Failed to update currentHunt:", error);
        }
      }
      
      // Invalidate collections cache to refresh the UI
      queryClient.invalidateQueries({ queryKey: ["/api/collections", selectedProfileId] });
      queryClient.invalidateQueries({ queryKey: ["/api/collections", profileId] });
      // Also invalidate all collections cache for exclusive item quantity calculations
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collections"] });
      
      toast({
        title: "Item Collected!",
        description: `You found the ${item.name}! Great job!`,
        duration: 5000,
      });
      onClose(selectedProfileId);
    },
    onError: (error) => {
      console.error("Error collecting item:", error);
      toast({
        title: "Collection Failed",
        description: "There was an error recording your find. Please try again.",
        variant: "destructive",
        duration: 5000,
      });
    },
  });

  const handleConfirmCollection = () => {
    if (profilesLoading) {
      console.log("CollectionModal: Cannot collect - profiles still loading");
      toast({
        title: "Loading...",
        description: "Please wait while we load your profile information.",
        variant: "default",
      });
      return;
    }
    
    if (!selectedProfileId) {
      console.log("CollectionModal: Cannot collect - no selected profile ID");
      toast({
        title: "Unable to Collect",
        description: "Please wait for your profile to load before collecting items.",
        variant: "destructive",
      });
      return;
    }
    collectItemMutation.mutate();
  };

  if (!item || !location) return null;

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-[50%] top-[50%] z-50 grid w-[calc(100vw-1rem)] max-w-[400px] max-h-[90vh] translate-x-[-50%] translate-y-[-50%] gap-2 border bg-background p-2 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg overflow-hidden"
          )}
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <div className="flex flex-col max-h-full">
            {/* Close X button positioned above the trading card */}
            <div className="flex justify-end flex-shrink-0 mb-2">
              <DialogPrimitive.Close
                className="opacity-70 hover:opacity-100 transition-opacity focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none"
                onClick={() => onClose()}
                tabIndex={-1}
              >
                <X className="h-5 w-5 text-gray-700" />
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
            </div>
            
            {/* Scrollable content area */}
            <div className="flex-1 overflow-y-auto space-y-2">
            {/* Trading Card - Navy border with light blue interior */}
          <div className="bg-[#173075] p-2 rounded-xl trading-card">
            <div className="bg-[#B2DCF6] rounded-lg p-3 flex flex-col min-h-0">
              
              {/* Header with logo and item name */}
              <div className="flex items-center justify-between mb-0.5">
                <div className="flex items-center gap-2">
                  <img 
                    src={bumpaBuiltLogo} 
                    alt="Bumpa Built" 
                    className="object-contain logo-small"
                  />
                  <div>
                    <h2 className="text-black font-bold leading-tight">{item.name}</h2>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-black font-bold collection-count">{globalCollectionCount}</span>
                  <Search className="text-[#173075] icon-small" />
                </div>
              </div>

              {/* Item Image with exclusive badge overlay */}
              <div className="mb-2 mt-1 relative">
                <div className="w-full bg-white overflow-hidden" style={{ aspectRatio: '4/2.5' }}>
                  {item.imageUrl ? (
                    <img 
                      src={item.imageUrl} 
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-100">
                      <img 
                        src={bumpaBuiltLogo} 
                        alt="Bumpa Built" 
                        className="w-12 h-12 object-contain opacity-50"
                      />
                    </div>
                  )}
                  
                  {/* Exclusive badge overlay on top-left of image */}
                  {item.isExclusive && (
                    <div className="absolute top-2 left-2">
                      <div className="inline-flex items-center gap-1 bg-[#E7A74F] text-white rounded-full font-semibold shadow-lg px-3 py-1 h-9 exclusive-badge text-3xl">
                        <Star className="fill-current h-4 w-4" />
                        Exclusive
                      </div>
                    </div>
                  )}
                  
                  {/* Collection checkmark overlay on top-right of image */}
                  {alreadyCollected && (
                    <div className="absolute top-2 right-2">
                      <div className="w-9 h-9 bg-green-500 rounded-full flex items-center justify-center shadow-lg">
                        <Check className="h-6 w-6 text-white" />
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Item Description - expandable */}
                <div className="mt-1">
                  <span className={`text-black leading-tight item-description ${isDescriptionExpanded ? 'whitespace-pre-wrap' : ''}`}>
                    {isDescriptionExpanded 
                      ? item.description || ''
                      : item.description && item.description.length > 120 
                        ? `${item.description.substring(0, 120)}...`
                        : item.description || ''
                    }
                    {item.description && item.description.length > 120 && (
                      <span
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          console.log("Description expand clicked, current state:", isDescriptionExpanded);
                          setIsDescriptionExpanded(!isDescriptionExpanded);
                        }}
                        className="text-[#173075] text-sm font-medium hover:underline cursor-pointer focus:outline-none"
                      >
                        {isDescriptionExpanded ? ' less' : ' more'}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* Location Card */}
              <a 
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${actualLocation?.name || 'Unknown Location'} ${actualLocation?.street || ''} ${actualLocation?.city || ''} ${actualLocation?.state || ''}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block bg-white rounded-lg p-1.5 mb-3 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 self-stretch flex items-center pl-2">
                    <div className="logo-location">
                      {actualLocation?.logoUrl ? (
                        <img 
                          src={actualLocation.logoUrl} 
                          alt={actualLocation.name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#173075] flex items-center justify-center">
                          <MapPin className="text-white icon-medium" />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-black mb-0.5 location-name">
                      {actualLocation?.name || 'Unknown Location'}
                    </h3>
                    <div className="text-gray-600 space-y-0 location-details">
                      {actualLocation?.street && (
                        <div className="block">
                          {actualLocation.street}, {actualLocation.city}, {actualLocation.state}
                        </div>
                      )}
                      {actualLocation?.phoneNumber && (
                        <div>{actualLocation.phoneNumber}</div>
                      )}
                      {actualLocation?.website && (
                        <div>{actualLocation.website.replace(/^https?:\/\//, '')}</div>
                      )}
                    </div>
                  </div>
                </div>
              </a>

              {/* Hunt Badge */}
              {itemHunt && (
                <div className="bg-[#173075] text-white text-center rounded-lg font-bold py-2 px-4 hunt-badge">
                  {itemHunt.name}
                </div>
              )}

            </div>
          </div>

          {/* Controls Box - Only show if accessed via QR code */}
          {isFromQRScan && (
            <div className="bg-gray-50 border rounded-lg p-3 space-y-3">
              {/* Profile Selection */}
              {allProfiles && allProfiles.length > 1 && (
                <div className="space-y-1">
                  <label className="text-base font-medium text-gray-700">
                    Who is collecting this?
                  </label>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-12 text-lg">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          {allProfiles.find((p: any) => p.id === selectedProfileId)?.firstName || 'Select Profile'}
                        </div>
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-full">
                      {allProfiles.map((profile: any) => (
                        <DropdownMenuItem
                          key={profile.id}
                          onClick={() => {
                            console.log("CollectionModal: Profile selected:", profile.id, profile.firstName);
                            setSelectedProfileId(profile.id);
                          }}
                          className={selectedProfileId === profile.id ? "bg-gray-100" : ""}
                        >
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4" />
                            <span className="text-lg">{profile.firstName} {profile.lastName}</span>
                            {profile.isSelf && <Badge variant="secondary" className="text-sm">You</Badge>}
                          </div>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}

            {/* Action Button - Full Width */}
            <div className="w-full">
              <Button
                onClick={handleConfirmCollection}
                disabled={collectItemMutation.isPending || !huntAvailable || alreadyCollected || !isFromQRScan || profilesLoading}
                className={`w-full h-14 text-lg flex items-center justify-center gap-2 ${
                  alreadyCollected 
                    ? 'bg-green-500 hover:bg-green-600 text-white cursor-not-allowed' 
                    : !isFromQRScan
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : huntAvailable 
                        ? 'bg-navy hover:bg-navy/90 text-white' 
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                <Check className="h-5 w-5" />
                {collectItemMutation.isPending 
                  ? "Recording..." 
                  : profilesLoading
                    ? "Loading Profile..."
                    : alreadyCollected
                      ? (() => {
                          const selectedProfile = allProfiles?.find((p: any) => p.id === selectedProfileId);
                          if (!selectedProfile) return "Already Collected";
                          return selectedProfile.isSelf ? "You Have Already Collected This!" : `${selectedProfile.firstName} Already Collected This!`;
                        })()
                      : !isFromQRScan
                        ? "Scan QR Code"
                        : huntAvailable 
                          ? (() => {
                              const selectedProfile = allProfiles?.find((p: any) => p.id === selectedProfileId);
                              if (!selectedProfile) return "Add to Collection";
                              return selectedProfile.isSelf ? "Add to My Collection" : `Add to ${selectedProfile.firstName}'s Collection`;
                            })()
                          : "Collection Ended"
                }
              </Button>
                
                {/* Custom first-time tooltip that only appears programmatically */}
                {showFirstTimeTooltip && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 z-50">
                    <div className="bg-white border-2 border-green-500 p-4 text-black font-medium shadow-lg relative max-w-[250px] rounded-md">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm">Congrats on your first find! Tap below to claim your item.</p>
                        <Button
                          onClick={() => setShowFirstTimeTooltip(false)}
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 p-0 hover:bg-gray-100 flex-shrink-0"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                      {/* Arrow pointing down to the button */}
                      <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-8 border-r-8 border-t-8 border-l-transparent border-r-transparent border-t-green-500"></div>
                    </div>
                  </div>
                )}
            </div>
          </div>
          )}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}