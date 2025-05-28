import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Dialog, DialogPortal, DialogOverlay } from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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
  const [selectedProfileId, setSelectedProfileId] = useState(profileId);

  // Get all profiles for the current user
  const { data: allProfiles } = useQuery({
    queryKey: [`/api/profiles/by-firebase/${user?.uid}`],
    enabled: !!user?.uid && isOpen,
  });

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
  const huntNotEnded = itemHunt ? new Date(itemHunt.endDate) > now : false;
  const huntAvailable = huntStarted && huntNotEnded && itemHunt?.isActive;

  // Check if this item has already been collected by the selected profile
  const alreadyCollected = profileCollections?.some((collection: any) => 
    collection.itemId === item?.id && collection.photoStatus === "approved"
  );

  // Calculate global collection count for this item
  const getGlobalCollectionCount = (itemId: number) => {
    if (!allCollections) return 0;
    return allCollections.filter((c: any) => c.itemId === itemId && c.photoStatus === "approved").length;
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
    collectItemMutation.mutate();
  };

  if (!item || !location) return null;

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-[50%] top-[50%] z-50 grid w-[calc(100vw-2rem)] max-w-[400px] translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-4 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg"
          )}
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <div className="space-y-3">
          {/* Trading Card - Navy border with light blue interior */}
          <div className="bg-[#173075] p-3 rounded-xl" style={{ aspectRatio: '2.5/3.5' }}>
            <div className="bg-[#B2DCF6] h-full rounded-lg p-2 flex flex-col">
              
              {/* Header with logo and item name */}
              <div className="flex items-center justify-between mb-0.5">
                <div className="flex items-center gap-2">
                  <img 
                    src={bumpaBuiltLogo} 
                    alt="Bumpa Built" 
                    className="object-contain"
                    style={{ width: '2.5vw', height: '2.5vw', minWidth: '16px', minHeight: '16px', maxWidth: '24px', maxHeight: '24px' }}
                  />
                  <div>
                    <h2 className="text-black font-bold leading-tight" style={{ fontSize: 'clamp(14px, 2.2vw, 20px)' }}>{item.name}</h2>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-black font-bold" style={{ fontSize: 'clamp(12px, 1.8vw, 16px)' }}>{globalCollectionCount}</span>
                  <Search className="text-[#173075]" style={{ width: 'clamp(12px, 1.5vw, 16px)', height: 'clamp(12px, 1.5vw, 16px)' }} />
                </div>
              </div>

              {/* Item Image with exclusive badge overlay */}
              <div className="flex-1 mb-0 mt-1 relative">
                <div className="w-full bg-white overflow-hidden" style={{ aspectRatio: '4/2.5' }}>
                  {item.imageUrl ? (
                    <img 
                      src={item.imageUrl} 
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                      <div className="text-center">
                        <div className="text-4xl mb-2">📦</div>
                        <div className="text-sm">No Image</div>
                      </div>
                    </div>
                  )}
                  
                  {/* Exclusive badge overlay on top-left of image */}
                  {item.isExclusive && (
                    <div className="absolute top-2 left-2">
                      <div className="inline-flex items-center gap-1 bg-[#E7A74F] text-white rounded-full font-semibold shadow-lg" style={{ padding: 'clamp(4px, 0.8vw, 8px) clamp(8px, 1.2vw, 12px)', fontSize: 'clamp(8px, 1.2vw, 11px)' }}>
                        <Star className="fill-current" style={{ width: 'clamp(8px, 1.2vw, 12px)', height: 'clamp(8px, 1.2vw, 12px)' }} />
                        Exclusive
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Item Description - moved right below image */}
              {item.description && (
                <div className="mb-2">
                  <p className="text-black leading-tight" style={{ fontSize: 'clamp(9px, 1.3vw, 12px)' }}>
                    {item.description}
                  </p>
                </div>
              )}

              {/* Location Card */}
              <a 
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${actualLocation?.name || 'Unknown Location'} ${actualLocation?.street || ''} ${actualLocation?.city || ''} ${actualLocation?.state || ''}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block bg-white rounded-lg p-1.5 mb-3 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 self-stretch flex items-center">
                    <div style={{ width: 'clamp(48px, 6vw, 64px)', height: 'clamp(48px, 6vw, 64px)' }}>
                      {actualLocation?.logoUrl ? (
                        <img 
                          src={actualLocation.logoUrl} 
                          alt={actualLocation.name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#173075] flex items-center justify-center">
                          <MapPin className="text-white" style={{ width: 'clamp(20px, 2.5vw, 24px)', height: 'clamp(20px, 2.5vw, 24px)' }} />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-black mb-0.5" style={{ fontSize: 'clamp(11px, 1.6vw, 14px)' }}>
                      {actualLocation?.name || 'Unknown Location'}
                    </h3>
                    <div className="text-gray-600 space-y-0" style={{ fontSize: 'clamp(8px, 1.1vw, 10px)' }}>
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
                <div className="bg-[#E7A74F] text-white text-center rounded-lg font-bold" style={{ padding: 'clamp(6px, 1.2vw, 8px) clamp(12px, 2vw, 16px)', fontSize: 'clamp(10px, 1.5vw, 14px)' }}>
                  {itemHunt.name}
                </div>
              )}

            </div>
          </div>

          {/* Controls Box */}
          <div className="bg-gray-50 border rounded-lg p-3 space-y-3">
            {/* Profile Selection */}
            {allProfiles && allProfiles.length > 1 && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-700">
                  Collecting for:
                </label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="w-full justify-between h-8 text-xs">
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {allProfiles.find((p: any) => p.id === selectedProfileId)?.firstName || 'Select Profile'}
                      </div>
                      <ChevronDown className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-full">
                    {allProfiles.map((profile: any) => (
                      <DropdownMenuItem
                        key={profile.id}
                        onClick={() => setSelectedProfileId(profile.id)}
                        className={selectedProfileId === profile.id ? "bg-gray-100" : ""}
                      >
                        <div className="flex items-center gap-2">
                          <User className="h-3 w-3" />
                          <span className="text-xs">{profile.firstName} {profile.lastName}</span>
                          {profile.isSelf && <Badge variant="secondary" className="text-xs">You</Badge>}
                        </div>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => onClose()}
                disabled={collectItemMutation.isPending}
                className="flex-1 h-8 text-xs"
              >
                Close
              </Button>
              <Button
                onClick={handleConfirmCollection}
                disabled={collectItemMutation.isPending || !huntAvailable || alreadyCollected || !isFromQRScan}
                className={`flex-1 h-8 text-xs flex items-center gap-1 ${
                  alreadyCollected 
                    ? 'bg-green-500 text-white cursor-not-allowed' 
                    : !isFromQRScan
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : huntAvailable 
                        ? 'bg-navy hover:bg-navy/90 text-white' 
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                <Check className="h-3 w-3" />
                {collectItemMutation.isPending 
                  ? "Recording..." 
                  : alreadyCollected
                    ? "Collected"
                    : !isFromQRScan
                      ? "Scan QR Code"
                      : huntAvailable 
                        ? "Collect" 
                        : "Cannot Collect"
                }
              </Button>
            </div>
          </div>
        </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}