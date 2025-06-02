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
  isCollecting
}: CollectionConfirmationModalProps) {
  const [showCamera, setShowCamera] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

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

  // Get all locations for location mapping
  const { data: allLocations = [] } = useQuery<Location[]>({
    queryKey: ['/api/locations'],
    enabled: !!item
  });

  // Check if the current item has been collected by any profile
  const currentItem = allItems.find((i: Item) => i.id === item?.id) || null;
  const currentLocation = currentItem ? 
    allLocations.find((loc: Location) => loc.id === currentItem.locationId) : null;

  // Check if current profile has already collected this item
  const userCollections = allCollections.some((collection: Collection) => {
    return profiles.some((profile: Profile) => profile.id === collection.profileId);
  });

  // Check if any family profile has collected this item 
  const userHasAnyCollections = allCollections.some((collection: Collection) => {
    return profiles.some((profile: Profile) => profile.id === collection.profileId);
  });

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

  // Check if description needs truncation
  const maxDescriptionLength = 180;
  const shouldTruncateDescription = item.description && item.description.length > maxDescriptionLength;
  const displayDescription = isDescriptionExpanded || !shouldTruncateDescription 
    ? item.description 
    : item.description?.substring(0, maxDescriptionLength) + "...";

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white border-2 border-gray-300 rounded-lg shadow-lg w-[90vw] max-w-sm max-h-[90vh] overflow-y-auto z-50">
          <div className="relative">
            <button
              onClick={onClose}
              className="absolute top-2 right-2 p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded z-10"
            >
              <X className="h-4 w-4" />
            </button>
            
            <div className="p-4 space-y-3">
              {/* Trading Card Layout */}
              <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                {/* Image Section - 4:3 aspect ratio */}
                <div className="relative w-full" style={{ aspectRatio: '4/3' }}>
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                      <span className="text-gray-400 text-sm">No image</span>
                    </div>
                  )}
                  
                  {/* Badge overlay for exclusive items */}
                  {item.isExclusive && (
                    <div className="absolute top-2 left-2 bg-yellow-500 text-white text-xs font-bold px-2 py-1 rounded">
                      EXCLUSIVE
                    </div>
                  )}
                </div>

                {/* Content Section */}
                <div className="p-3 space-y-2">
                  {/* Item name */}
                  <h2 className="font-bold text-lg text-gray-900 leading-tight">{item.name}</h2>
                  
                  {/* Description */}
                  {item.description && (
                    <div className="space-y-1">
                      <p className="text-sm text-gray-700 leading-[0.8]">
                        {displayDescription}
                        {shouldTruncateDescription && !isDescriptionExpanded && (
                          <button
                            onClick={() => setIsDescriptionExpanded(true)}
                            className="text-[#173075] hover:underline ml-1 font-medium"
                          >
                            more
                          </button>
                        )}
                      </p>
                      {isDescriptionExpanded && shouldTruncateDescription && (
                        <button
                          onClick={() => setIsDescriptionExpanded(false)}
                          className="text-[#173075] hover:underline text-sm font-medium"
                        >
                          show less
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Profile Selection Dropdown */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Collecting for:</label>
                <select
                  value={profileId}
                  onChange={(e) => onProfileChange(Number(e.target.value))}
                  className="w-full p-2 border border-gray-300 rounded-md text-sm bg-white"
                >
                  {Array.isArray(profiles) && profiles.map((profile: Profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.firstName} {profile.lastName} {profile.isSelf ? "(You)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Location Card */}
              <div className="bg-gray-50 rounded-lg p-3">
                <h3 className="font-medium text-gray-900 text-sm mb-2">Found at:</h3>
                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <a 
                    href={location.website || '#'} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block hover:bg-gray-50 transition-colors"
                  >
                    <div className="p-3">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 flex-shrink-0">
                          {location.logoUrl ? (
                            <img
                              src={location.logoUrl}
                              alt={`${location.name} logo`}
                              className="w-full h-full object-cover rounded border border-gray-200"
                            />
                          ) : (
                            <div className="w-full h-full bg-gray-100 rounded border border-gray-200 flex items-center justify-center">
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
                </div>
              </div>

              {/* Action Buttons */}
              <div className="relative space-y-2">
                {hasCollectedItem ? (
                  <Button 
                    className="w-full bg-green-600 hover:bg-green-700 text-white"
                    disabled
                  >
                    ✓ Already Collected
                  </Button>
                ) : (
                  <Button
                    onClick={handleCollectWithoutPhoto}
                    disabled={isCollecting}
                    className="w-full bg-[#173075] hover:bg-[#1a2b6b] text-white"
                  >
                    {isCollecting ? "Collecting..." : "Collect Item"}
                  </Button>
                )}

                {!hasCollectedItem && (
                  <Button
                    onClick={() => onCameraCapture()}
                    disabled={isCollecting}
                    variant="outline"
                    className="w-full border-[#173075] text-[#173075] hover:bg-[#173075] hover:text-white"
                  >
                    <Search className="w-4 h-4 mr-2" />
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