import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, Lock, Search, Star, MapPin, Clock, HelpCircle } from "lucide-react";
import { useState, useEffect } from "react";
import toolboxLogo from "@assets/bumpa built toolbox only.png";

interface CollectionGridProps {
  profileId: number;
  huntId?: number | null;
  onItemClick?: (item: any, location: any) => void;
}

// Countdown timer hook
function useCountdown(targetDate: Date | null) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false });

  useEffect(() => {
    if (!targetDate) return;

    const calculateTimeLeft = () => {
      // Get current time in Eastern Time
      const now = new Date();
      const easternNow = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
      
      // Convert target date to Eastern Time for comparison
      const easternTarget = new Date(targetDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
      
      const difference = easternTarget.getTime() - easternNow.getTime();

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [targetDate]);

  return timeLeft;
}

// Mystery names for scheduled items
const mysteryNames = [
  "????",
  "????",
  "????",
  "????",
  "????",
  "????",
  "????",
  "????",
  "????",
  "????"
];

export default function CollectionGrid({ profileId, huntId, onItemClick }: CollectionGridProps) {
  const { data: locations } = useQuery({
    queryKey: ["/api/locations"],
  });

  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
  });

  const { data: collections } = useQuery({
    queryKey: ["/api/collections", profileId],
    queryFn: () => fetch(`/api/collections/${profileId}`).then(res => res.json()),
    enabled: !!profileId,
  });

  // Fetch all collections to calculate exclusive item quantities
  const { data: allCollections } = useQuery({
    queryKey: ["/api/admin/collections"],
  });

  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  // Debug current hunt
  if (huntId) {
    console.log(`COLLECTION GRID DEBUG - Current huntId: ${huntId}`);
  }

  // Filter items by hunt if huntId is provided, and show active and scheduled items
  const filteredItems = huntId 
    ? items?.filter((item: any) => {
        // Debug logging for Test Schedule item
        if (item.name === "Test Schedule") {
          console.log(`FILTER DEBUG - Test Schedule:`, {
            itemHuntId: item.huntId,
            filterHuntId: huntId,
            huntMatch: item.huntId === huntId,
            itemStatus: item.status,
            statusMatch: (item.status === "active" || item.status === "scheduled"),
            willInclude: (item.huntId === huntId && (item.status === "active" || item.status === "scheduled"))
          });
        }
        
        // Basic filters - include active and scheduled items
        if (item.huntId !== huntId || (item.status !== "active" && item.status !== "scheduled")) return false;
        
        // For exclusive items, check if out of stock and not collected
        if (item.isExclusive && item.quantityAvailable) {
          const collectionsForThisItem = allCollections?.filter((c: any) => c.itemId === item.id && c.photoStatus === 'approved') || [];
          const quantityLeft = Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
          
          // If no quantity left, check if current profile collected it
          if (quantityLeft === 0) {
            const isCollectedByCurrentProfile = collections?.some((c: any) => c.itemId === item.id && c.photoStatus === 'approved') || false;
            
            // Hide if out of stock and not collected by current profile
            if (!isCollectedByCurrentProfile) return false;
          }
        }
        
        return true;
      }) 
    : items?.filter((item: any) => {
        // Basic filter - include active and scheduled items
        if (item.status !== "active" && item.status !== "scheduled") return false;
        
        // For exclusive items, check if out of stock and not collected
        if (item.isExclusive && item.quantityAvailable) {
          const collectionsForThisItem = allCollections?.filter((c: any) => c.itemId === item.id && c.photoStatus === 'approved') || [];
          const quantityLeft = Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
          
          // If no quantity left, check if current profile collected it
          if (quantityLeft === 0) {
            const isCollectedByCurrentProfile = collections?.some((c: any) => c.itemId === item.id && c.photoStatus === 'approved') || false;
            
            // Hide if out of stock and not collected by current profile
            if (!isCollectedByCurrentProfile) return false;
          }
        }
        
        return true;
      });

  // Debug logging
  console.log("CollectionGrid - profileId:", profileId);
  console.log("CollectionGrid - huntId:", huntId);
  console.log("CollectionGrid - locations:", locations);
  console.log("CollectionGrid - items:", items);
  console.log("CollectionGrid - filteredItems:", filteredItems);
  console.log("CollectionGrid - collections:", collections);
  console.log("CollectionGrid - allCollections:", allCollections);

  const getCollectionForItem = (itemId: number) => {
    return collections?.find((c: any) => c.itemId === itemId);
  };

  // Get global collection count for an item (deduplicated by profile)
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

  const getItemForLocation = (locationId: number) => {
    return items?.find((item: any) => item.locationId === locationId);
  };

  const getAssignedLocation = (item: any, index: number) => {
    // Only return the actual assigned location by locationId text field
    if (item.locationId && locations && Array.isArray(locations)) {
      const actualLocation = locations.find((loc: any) => loc.locationId === item.locationId);
      return actualLocation || null;
    }
    
    // No fallback - if no location is assigned, return null
    return null;
  };

  const formatAddress = (location: any) => {
    if (!location) return "";
    const parts = [location.street, location.city, location.state, location.zip].filter(Boolean);
    return parts.join(", ");
  };

  const getGoogleMapsUrl = (businessName: string, address: string) => {
    // Search for the business name + address to get the business listing
    const searchQuery = `${businessName} ${address}`;
    const encodedQuery = encodeURIComponent(searchQuery);
    return `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;
  };

  const collectedCount = collections?.length || 0;
  const totalCount = filteredItems?.length || 8;
  const progressPercentage = (collectedCount / totalCount) * 100;

  return (
    <div className="p-4">
      {/* Collection Grid */}
      <div className="grid grid-cols-2 min-[480px]:grid-cols-3 md:grid-cols-4 gap-3">
        {filteredItems?.sort((a: any, b: any) => {
          // Helper function to get remaining quantity for exclusive items
          const getQuantityLeft = (item: any) => {
            if (!item.isExclusive || !item.quantityAvailable) return 0;
            const collectionsForThisItem = allCollections?.filter((c: any) => c.itemId === item.id) || [];
            return Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
          };
          
          // Helper function to check if item is collected by current profile
          const isCollected = (item: any) => {
            return collections?.some((c: any) => c.itemId === item.id) || false;
          };
          
          const aQuantityLeft = getQuantityLeft(a);
          const bQuantityLeft = getQuantityLeft(b);
          const aCollected = isCollected(a);
          const bCollected = isCollected(b);
          
          // 1. Exclusive items with quantity > 0 go first (regardless of collection status)
          if (a.isExclusive && aQuantityLeft > 0 && (!b.isExclusive || bQuantityLeft === 0)) return -1;
          if (b.isExclusive && bQuantityLeft > 0 && (!a.isExclusive || aQuantityLeft === 0)) return 1;
          
          // 2. Among non-exclusive items or exclusive items with 0 quantity, collected items go next
          if (aCollected && !bCollected && (!a.isExclusive || aQuantityLeft === 0) && (!b.isExclusive || bQuantityLeft === 0)) return -1;
          if (bCollected && !aCollected && (!a.isExclusive || aQuantityLeft === 0) && (!b.isExclusive || bQuantityLeft === 0)) return 1;
          
          // 3. Exclusive items with 0 quantity go to bottom
          if (a.isExclusive && aQuantityLeft === 0 && (!b.isExclusive || bQuantityLeft > 0 || bCollected)) return 1;
          if (b.isExclusive && bQuantityLeft === 0 && (!a.isExclusive || aQuantityLeft > 0 || aCollected)) return -1;
          
          // 4. If same status, maintain original order
          return 0;
        }).map((item: any, index: number) => {
          const collection = getCollectionForItem(item.id);
          const isCollected = !!collection;
          const assignedLocation = getAssignedLocation(item, index);
          
          // Determine location display based on scheduled status and toggle
          let locationName = assignedLocation?.name || "Location TBD";
          let address = formatAddress(assignedLocation);
          let mapsUrl = address && locationName ? getGoogleMapsUrl(locationName, address) : null;
          
          // Check if item is scheduled and get countdown
          const isScheduled = item.status === "scheduled";
          
          // For scheduled items, check showLocationForScheduled toggle
          if (isScheduled && !item.showLocationForScheduled) {
            locationName = "TBD";
            address = undefined;
            mapsUrl = null;
          }
          
          // Handle Firebase Timestamp conversion
          let scheduledDate = null;
          if (item.scheduledReleaseDate) {
            // Check if it's a Firebase Timestamp object
            if (item.scheduledReleaseDate._seconds) {
              scheduledDate = new Date(item.scheduledReleaseDate._seconds * 1000);
            } else {
              scheduledDate = new Date(item.scheduledReleaseDate);
            }
          }
          
          const countdown = useCountdown(scheduledDate);
          
          // Get mystery name for scheduled items only when location toggle is off
          const mysteryName = (isScheduled && !item.showLocationForScheduled) ? mysteryNames[index % mysteryNames.length] : item.name;
          
          // Debug logging for scheduled items and Test Schedule specifically
          if (item.name === "Dev Mystery Item" || item.status === "scheduled" || item.name === "Test Schedule") {
            console.log(`SCHEDULED ITEM DEBUG - ${item.name} (Hunt: ${item.huntId}):`, {
              itemStatus: item.status,
              isScheduled,
              showLocationForScheduled: item.showLocationForScheduled,
              scheduledReleaseDate: item.scheduledReleaseDate,
              scheduledDate,
              countdown,
              mysteryNameIndex: index % mysteryNames.length,
              willShowMysteryName: (isScheduled && !item.showLocationForScheduled),
              assignedLocation: assignedLocation,
              originalLocationName: assignedLocation?.name,
              finalLocationName: locationName,
              locationId: item.locationId
            });
          }
          
          // Calculate remaining quantity for exclusive items (deduplicated by profile)
          const getExclusiveQuantityLeft = (itemId: number, totalQuantity: number | null) => {
            if (!totalQuantity || !allCollections) return 0;
            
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
            
            return Math.max(0, totalQuantity - uniqueCollections.length);
          };
          
          const globalCollectionCount = getGlobalCollectionCount(item.id);
          
          return (
            <Card 
              key={item.id}
              className={`border-4 rounded-xl overflow-hidden shadow-lg cursor-pointer transition-transform hover:scale-105 ${
                isCollected 
                  ? "bg-[#B2DCF6] border-[#173075]" 
                  : "bg-[#d9d9d9] border-[#737373]"
              }`}
              onClick={() => onItemClick?.(item, assignedLocation)}
            >
              <CardContent className="p-2">
                {/* Header with item name and collection count */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1">
                    <img 
                      src={toolboxLogo} 
                      alt="Bumpa Built Logo" 
                      className={`h-3 w-auto flex-shrink-0 ${!isCollected ? 'grayscale' : ''}`}
                    />
                    <h3 className="font-bold text-xs text-black leading-none truncate max-w-32">
                      {mysteryName}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 text-black font-bold">
                    <span className="text-xs">{globalCollectionCount}</span>
                    <Search className="h-3 w-3" />
                  </div>
                </div>

                {/* Item image container */}
                <div className="w-full aspect-[4/3] mb-2 overflow-hidden relative bg-white">
                  <div className={`w-full h-full ${!isCollected ? "grayscale" : ""}`}>
                    {isScheduled ? (
                      <div className="w-full h-full flex items-center justify-center bg-gray-100">
                        <HelpCircle className="w-12 h-12 text-gray-400" />
                      </div>
                    ) : item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-white py-4">
                        <img
                          src={toolboxLogo}
                          alt="Bumpa Built Toolbox"
                          className="w-1/2 h-auto object-contain"
                        />
                      </div>
                    )}
                  </div>
                  
                  {/* Exclusive Item Badge */}
                  {(item.isExclusive === true) && (() => {
                    const totalCollected = allCollections?.filter(c => c.itemId === item.id && c.photoStatus === 'approved').length || 0;
                    const remaining = Math.max(0, (item.quantityAvailable || 1) - totalCollected);
                    console.log(`Item ${item.name}: isExclusive=${item.isExclusive}, quantityAvailable=${item.quantityAvailable}, totalCollected=${totalCollected}, remaining=${remaining}`);
                    return (
                      <div className="absolute top-2 left-2 bg-[#E7A74F] text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-lg flex items-center gap-1">
                        <Star className="h-3 w-3 fill-white" />
                        {remaining} left
                      </div>
                    );
                  })()}

                  {/* Collection Status Badge */}
                  {isCollected && (
                    <div className="absolute top-2 right-2 bg-green-500 text-white rounded-full p-1">
                      <Check className="h-4 w-4" />
                    </div>
                  )}
                </div>
                
                {/* Location with pin icon */}
                <div className="bg-white rounded px-2 py-2 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-gray-600 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    {isScheduled && !item.showLocationForScheduled ? (
                      <span className="text-xs text-black font-medium truncate block">
                        TBD
                      </span>
                    ) : address ? (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-black font-medium hover:underline truncate block"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {locationName}
                      </a>
                    ) : (
                      <span className="text-xs text-black font-medium truncate block">
                        {locationName}
                      </span>
                    )}
                  </div>
                </div>
                
                {/* Countdown timer for scheduled items */}
                {isScheduled && (
                  <div className="bg-orange-100 rounded px-2 py-2 flex items-center gap-1 mt-1">
                    <Clock className="h-3 w-3 text-orange-600 flex-shrink-0" />
                    <span className="text-orange-800 font-semibold text-xs truncate">
                      {countdown.isExpired ? "Available Now!" : 
                       countdown.days > 0 ? `${countdown.days}d ${countdown.hours}h` :
                       countdown.hours > 0 ? `${countdown.hours}h ${countdown.minutes}m` :
                       `${countdown.minutes}m ${countdown.seconds}s`}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
