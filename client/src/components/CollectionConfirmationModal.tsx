import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Search, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Location, Item, Profile, Collection } from "@shared/schema";
import bumpaBuiltLogo from "@assets/bumpa built toolbox only.png";

interface CollectionConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: Item | null;
  location: Location | null;
  profileId: number;
  profiles: Profile[];
  onCollect: (profileId: number, withPhoto: boolean) => void;
  onCameraCapture: () => void;
  onProfileChange: (profileId: number) => void;
  isCollecting: boolean;
  fromQRScan?: boolean;
}

export default function CollectionConfirmationModal({
  isOpen,
  onClose,
  item,
  location,
  profileId,
  profiles,
  onCollect,
  onCameraCapture,
  onProfileChange,
  isCollecting,
  fromQRScan = false
}: CollectionConfirmationModalProps) {
  const [showCamera, setShowCamera] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Collection mutation
  const collectMutation = useMutation({
    mutationFn: async ({ profileId, itemId, withPhoto }: { profileId: number; itemId: number; withPhoto: boolean }) => {
      const response = await fetch('/api/collections', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          profileId,
          itemId,
          photoUrl: null,
          photoStatus: withPhoto ? "pending" : "approved"
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to collect item');
      }
      
      return response.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      toast({
        title: "Item Collected!",
        description: `Successfully collected ${item?.name} for ${profiles.find(p => p.id === variables.profileId)?.firstName}`,
        duration: 3000,
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Collection Failed",
        description: error.message || "Failed to collect item. Please try again.",
        variant: "destructive",
        duration: 5000,
      });
    }
  });

  // Get all items to calculate global collection count
  const { data: allItems = [] } = useQuery<Item[]>({
    queryKey: ['/api/items'],
    enabled: !!item
  });

  // Get all collections to calculate global collection count
  const { data: allCollections = [] } = useQuery<Collection[]>({
    queryKey: ['/api/collections'],
    enabled: !!item
  });

  // Calculate global collection count for this item
  const globalCollectionCount = allCollections.length > 0 && allItems.length > 0 ? 
    allCollections.filter((collection: Collection) => {
      if (!allItems) return false;
      const matchingItem = allItems.find((i: Item) => i.id === collection.itemId);
      return matchingItem?.id === item?.id;
    }).length : 0;

  // Get the current item to check if it exists
  const currentItem = allItems.length > 0 ? 
    allItems.find((i: Item) => i.id === item?.id) : null;

  // Get the location for this item
  const { data: allLocations = [] } = useQuery<Location[]>({
    queryKey: ['/api/locations'],
    enabled: !!currentItem
  });
  
  const currentLocation = currentItem && allLocations.length > 0 ? 
    allLocations.find((loc: Location) => loc.id === currentItem.locationId) : null;

  // Check if current user has any collections (for first-time tooltip)
  const userCollections = allCollections.some((collection: Collection) => {
    return profiles.some((profile: Profile) => profile.id === collection.profileId);
  });

  const userHasAnyCollections = allCollections.some((collection: Collection) => {
    if (!profiles) return false;
    return profiles.some((profile: Profile) => profile.id === collection.profileId);
  });

  // Check if the current profile has already collected this item
  const hasCollectedItem = allCollections.some((collection: Collection) => {
    return collection.profileId === profileId && collection.itemId === item?.id;
  });

  useEffect(() => {
    if (!isOpen) {
      setShowCamera(false);
      setIsDescriptionExpanded(false);
    }
  }, [isOpen]);

  const handleCollectWithoutPhoto = () => {
    console.log("Collecting without photo for profile:", profileId);
    onCollect(profileId, false);
  };

  const handleCollectWithPhoto = () => {
    console.log("Starting camera capture for profile:", profileId);
    onCameraCapture();
  };

  // Get collections for all profiles to check if any profile has collected this item
  const { data: collections = [] } = useQuery({
    queryKey: ['/api/collections'],
    enabled: !!item
  });

  if (!item || !location) return null;

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-[50%] top-[50%] z-50 w-[calc(100vw-1rem)] max-w-[400px] max-h-[90vh] translate-x-[-50%] translate-y-[-50%] border bg-background shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg flex flex-col"
          )}
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          {/* Close X button positioned above the trading card */}
          <div className="flex justify-end flex-shrink-0 p-2 pb-0">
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
          <div className="flex-1 overflow-y-auto p-2 pt-0" style={{ maxHeight: 'calc(90vh - 60px)' }}>
            <div className="space-y-2">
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
                  <div className="relative mb-1">
                    {item.imageUrl ? (
                      <div className="w-full aspect-[4/3] overflow-hidden rounded-md">
                        <img 
                          src={item.imageUrl} 
                          alt={item.name} 
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-full aspect-[4/3] bg-gray-200 rounded-md flex items-center justify-center">
                        <span className="text-gray-500 text-sm">No Image</span>
                      </div>
                    )}
                    
                    {/* Exclusive badge */}
                    {item.isExclusive && (
                      <div className="absolute top-1 right-1 bg-yellow-400 text-black text-xs font-bold px-1.5 py-0.5 rounded-md shadow-sm">
                        EXCLUSIVE
                      </div>
                    )}
                  </div>

                  {/* Item Description - expandable */}
                  <div className="mt-1">
                    <p className={`text-black leading-[0.8] item-description ${isDescriptionExpanded ? 'whitespace-pre-wrap' : ''}`}>
                      {isDescriptionExpanded 
                        ? item.description || ''
                        : item.description && item.description.length > 180 
                          ? `${item.description.substring(0, 180)}...`
                          : item.description || ''
                      }
                      {item.description && item.description.length > 180 && (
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
                    </p>
                  </div>

                  {/* Location Card */}
                  <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${location.name} ${location.street} ${location.city} ${location.state}`)}`}
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block no-underline"
                  >
                    <div className="bg-white rounded-lg p-3 mt-2 border border-gray-200 hover:border-[#173075] transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="flex-shrink-0">
                          {location.logoUrl ? (
                            <img 
                              src={location.logoUrl} 
                              alt={location.name} 
                              className="w-12 h-12 object-cover rounded-md"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center">
                              <span className="text-gray-400 text-xs">Logo</span>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-black text-base leading-tight mb-1">{location.name}</h3>
                          <p className="text-gray-600 text-xs leading-tight">{location.street}, {location.city}, {location.state}</p>
                          {location.phoneNumber && (
                            <p className="text-gray-600 text-xs leading-tight">{location.phoneNumber}</p>
                          )}
                          {location.website && (
                            <p className="text-[#173075] text-xs leading-tight hover:underline">{location.website.replace(/^https?:\/\//, '')}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </a>

                  {/* Hunt Collection Title */}
                  <div className="bg-[#e7a74f] border border-[#173075] text-center mt-2 py-2 px-4">
                    <p className="text-[#173075] font-bold text-lg">
                      The Scoop and Seek Collection
                    </p>
                  </div>
                </div>
              </div>

              {/* Profile Selector and Action Buttons */}
              <div className="flex flex-col gap-3 relative">
                {/* Profile Selection */}
                <div className="bg-white p-3 rounded-lg border border-gray-200">
                  <label className="text-sm font-medium text-gray-700 mb-2 block">
                    Collecting for:
                  </label>
                  <select 
                    value={profileId}
                    onChange={(e) => onProfileChange(Number(e.target.value))}
                    className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                    disabled={isCollecting}
                    autoFocus={false}
                    tabIndex={-1}
                  >
                    {Array.isArray(profiles) && profiles.map((profile: Profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.firstName} {profile.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Collection Button */}
                {hasCollectedItem ? (
                  <Button
                    disabled
                    className="w-full bg-green-600 text-white border-0 py-3 text-lg font-semibold cursor-not-allowed"
                  >
                    Collected ✓
                  </Button>
                ) : fromQRScan ? (
                  <Button
                    onClick={() => {
                      if (item?.id) {
                        collectMutation.mutate({ 
                          profileId, 
                          itemId: item.id, 
                          withPhoto: false 
                        });
                      }
                    }}
                    disabled={collectMutation.isPending}
                    className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold"
                  >
                    {collectMutation.isPending ? "Collecting..." : "Collect This Item"}
                  </Button>
                ) : (
                  <Button
                    onClick={() => {
                      onClose();
                      onCameraCapture();
                    }}
                    className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold"
                  >
                    Scan QR Code
                  </Button>
                )}


              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}