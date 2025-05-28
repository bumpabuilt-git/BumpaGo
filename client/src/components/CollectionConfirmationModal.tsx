import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Dialog, DialogPortal, DialogOverlay } from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Check, MapPin, Camera, Share2, ChevronDown, User, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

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

  // Find the correct location using the same logic as CollectionGrid
  const actualLocation = locations?.find((loc: any) => loc.locationId === item?.locationId) || 
                         locations?.[0] || // Fallback to first location if no match
                         location; // Final fallback to passed location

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
            "fixed left-[50%] top-[50%] z-50 grid w-[calc(100vw-0.2rem)] max-w-xs sm:max-w-sm translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-0.5 sm:p-1 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg"
          )}
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <div className="space-y-3">
          {/* Trading Card */}
          <div className="bg-white border rounded-lg p-1.5 space-y-1.5" style={{ aspectRatio: '2.5/3.5' }}>
            {/* Congratulations Header */}
            <div className="text-center text-green-600 font-semibold text-sm mb-2">
              🎉 Congratulations!
            </div>
            {/* Item Image */}
            <div className="flex justify-center flex-1">
              <div className="w-full max-w-48 bg-gray-100 rounded-lg flex items-center justify-center border-2 border-green-500" style={{ aspectRatio: '4/3' }}>
                {item.imageUrl ? (
                  <img 
                    src={item.imageUrl} 
                    alt={item.name}
                    className="w-full h-full object-cover rounded-lg"
                  />
                ) : (
                  <div className="text-center text-gray-500">
                    <div className="text-xl mb-1">📦</div>
                    <div className="text-xs">No Image</div>
                  </div>
                )}
              </div>
            </div>

            {/* Hunt Collection Info */}
            {itemHunt && (
              <div className={`text-center p-2 rounded-md border ${huntAvailable 
                ? 'bg-blue-50 border-blue-200' 
                : 'bg-red-50 border-red-200'
              }`}>
                <p className={`text-xs font-medium ${huntAvailable 
                  ? 'text-blue-700' 
                  : 'text-red-700'
                }`}>
                  Collection: {itemHunt.name}
                </p>
                {!huntAvailable && (
                  <p className="text-xs text-red-600 mt-1">
                    {!huntStarted ? 'This collection hasn\'t started yet' : 
                     !huntNotEnded ? 'This collection has ended' : 
                     'This collection is not active'}
                  </p>
                )}
              </div>
            )}

            {/* Message - Different based on collection status */}
            <div className="text-center space-y-1">
              <h3 className="font-semibold text-sm">
                {alreadyCollected ? `You already have the ${item.name}!` : `You found the ${item.name}!`}
              </h3>
              <div className="flex items-center justify-center gap-1 text-gray-600">
                <MapPin className="h-3 w-3" />
                <span className="text-xs">at {actualLocation?.name || 'Unknown Location'}</span>
              </div>
              {item.description && (
                <p className="text-xs text-gray-500 italic line-clamp-2">
                  {item.description}
                </p>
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