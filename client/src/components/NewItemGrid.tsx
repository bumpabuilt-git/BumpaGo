import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Check, Search, Star, MapPin, HelpCircle, Clock } from "lucide-react";
import toolboxLogo from "@assets/bumpa built toolbox only.png";
import { useState, useEffect } from "react";

interface NewItemGridProps {
  onItemClick?: (item: any, location: any) => void;
  huntId?: number | null;
  profileId?: number;
}

// Note: This component now uses huntId to scope item fetching

// Countdown component for scheduled items
function CountdownTimer({ scheduledReleaseDate }: { scheduledReleaseDate: any }) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
    totalHoursRemaining: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false, totalHoursRemaining: 0 });

  useEffect(() => {
    if (!scheduledReleaseDate) return;

    // Handle Firebase Timestamp conversion
    let targetDate: Date;
    if (scheduledReleaseDate._seconds) {
      targetDate = new Date(scheduledReleaseDate._seconds * 1000);
    } else {
      targetDate = new Date(scheduledReleaseDate);
    }

    const calculateTimeLeft = () => {
      // Get current time in Eastern Time
      const now = new Date();
      const easternNow = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
      
      // Convert target date to Eastern Time for comparison
      const easternTarget = new Date(targetDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
      
      const difference = easternTarget.getTime() - easternNow.getTime();

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true, totalHoursRemaining: 0 });
        // Use sessionStorage to prevent multiple refreshes
        const refreshKey = `refresh_${scheduledReleaseDate._seconds || targetDate.getTime()}`;
        if (!sessionStorage.getItem(refreshKey)) {
          sessionStorage.setItem(refreshKey, 'true');
          window.location.reload();
        }
        return;
      }

      const totalHoursRemaining = difference / (1000 * 60 * 60);
      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds, isExpired: false, totalHoursRemaining });
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [scheduledReleaseDate]);

  if (timeLeft.isExpired) {
    return null;
  }

  // If more than 12 hours remaining, show release date/time instead of countdown
  if (timeLeft.totalHoursRemaining > 12) {
    // Handle Firebase Timestamp conversion for display
    let targetDate: Date;
    if (scheduledReleaseDate._seconds) {
      targetDate = new Date(scheduledReleaseDate._seconds * 1000);
    } else {
      targetDate = new Date(scheduledReleaseDate);
    }

    const releaseDateTime = targetDate.toLocaleString("en-US", {
      timeZone: "America/New_York",
      weekday: "long",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });

    return (
      <div className="text-xs text-purple-600 font-medium">
        {releaseDateTime} ET
      </div>
    );
  }

  // Show countdown for 12 hours or less
  return (
    <div className="text-xs text-purple-600 font-medium">
      {timeLeft.days > 0 && `${timeLeft.days}d `}
      {String(timeLeft.hours).padStart(2, '0')}:
      {String(timeLeft.minutes).padStart(2, '0')}:
      {String(timeLeft.seconds).padStart(2, '0')}
    </div>
  );
}

// Mystery names for scheduled/mystery mode items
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

export default function NewItemGrid({ onItemClick, huntId, profileId }: NewItemGridProps) {
  // Helper function to format address
  const formatAddress = (location: any) => {
    if (!location) return null;
    const parts = [location.street, location.city, location.state, location.zip].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  };

  // Helper function to create Google Maps URL
  const getGoogleMapsUrl = (businessName: string, address: string) => {
    const searchQuery = `${businessName} ${address}`;
    const encodedQuery = encodeURIComponent(searchQuery);
    return `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;
  };

  const { data: locations } = useQuery({
    queryKey: ["/api/locations"],
  });

  // Optimized: Only fetch items for the current hunt
  const { data: items } = useQuery({
    queryKey: [`/api/items/hunt/${huntId}`],
    enabled: !!huntId,
  });

  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  // Fetch all collections to calculate exclusive item quantities
  const { data: allCollections } = useQuery({
    queryKey: ["/api/admin/collections"],
  });

  // Fetch collections for specific profile if profileId is provided
  const { data: profileCollections } = useQuery({
    queryKey: ["/api/collections", profileId],
    queryFn: () => fetch(`/api/collections/${profileId}`).then(res => res.json()),
    enabled: !!profileId,
  });

  // Get current active hunt
  const activeHunt = hunts && Array.isArray(hunts) ? hunts.find((hunt: any) => hunt.isActive) : undefined;

  // Filter items based on huntId (if provided) or active hunt
  const targetHuntId = huntId || activeHunt?.id;
  const filteredItems = items && Array.isArray(items) ? items.filter((item: any) => {
    // Basic hunt and status filtering
    if (item.huntId !== targetHuntId || !(item.status === "active" || item.status === "scheduled" || item.mysteryMode)) {
      return false;
    }

    // For exclusive items, check if they're fully collected and if current profile hasn't collected them
    if (item.isExclusive && item.quantityAvailable) {
      const collectionsForThisItem = allCollections && Array.isArray(allCollections) ? allCollections.filter((c: any) => c.itemId === item.id) : [];
      const quantityLeft = Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
      
      // If no quantity left, check if current profile has collected it
      if (quantityLeft === 0) {
        let isCollectedByProfile = false;
        
        if (profileId && profileCollections && Array.isArray(profileCollections)) {
          // Check for authenticated user collections
          isCollectedByProfile = profileCollections.some((c: any) => c.itemId === item.id && c.photoStatus === 'approved');
        } else {
          // Check for guest collections in localStorage
          try {
            const guestCollections = JSON.parse(localStorage.getItem('guestCollections') || '[]');
            isCollectedByProfile = guestCollections.some((gc: any) => gc.itemId === item.id);
          } catch (error) {
            console.error('Error parsing guest collections:', error);
          }
        }
        
        // Hide item if it's fully collected and current profile hasn't collected it
        if (!isCollectedByProfile) {
          return false;
        }
      }
    }

    return true;
  }) : [];

  // Helper function to get assigned location for an item
  const getAssignedLocation = (item: any) => {
    if (!locations || !Array.isArray(locations) || !item?.locationId) return null;
    return locations.find((loc: any) => loc.locationId === item.locationId);
  };

  // Helper function to get global collection count
  const getGlobalCollectionCount = (itemId: number) => {
    if (!allCollections || !Array.isArray(allCollections)) return 0;
    return allCollections.filter((c: any) => c.itemId === itemId).length;
  };

  if (!activeHunt) {
    return (
      <div className="p-4 text-center">
        <p className="text-gray-600">No active hunt available</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      {/* Collection Grid */}
      <div className="grid grid-cols-2 min-[480px]:grid-cols-3 md:grid-cols-4 gap-3">
        {filteredItems.sort((a: any, b: any) => {
          // Helper function to get remaining quantity for exclusive items
          const getQuantityLeft = (item: any) => {
            if (!item.isExclusive || !item.quantityAvailable) return 0;
            const collectionsForThisItem = allCollections && Array.isArray(allCollections) ? allCollections.filter((c: any) => c.itemId === item.id) : [];
            return Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
          };

          // Helper function to get scheduled release date as timestamp
          const getScheduledTimestamp = (item: any) => {
            if (!item.scheduledReleaseDate) return 0;
            if (item.scheduledReleaseDate._seconds) {
              return item.scheduledReleaseDate._seconds * 1000;
            }
            return new Date(item.scheduledReleaseDate).getTime();
          };
          
          const aQuantityLeft = getQuantityLeft(a);
          const bQuantityLeft = getQuantityLeft(b);
          const aIsScheduled = a.status === "scheduled";
          const bIsScheduled = b.status === "scheduled";
          const aIsExclusive = a.isExclusive;
          const bIsExclusive = b.isExclusive;
          
          // Check if profile has already collected the item (needed for priority calculations)
          let aIsCollectedByProfile = false;
          let bIsCollectedByProfile = false;
          
          if (profileId && profileCollections && Array.isArray(profileCollections)) {
            // Check for authenticated user collections
            aIsCollectedByProfile = profileCollections.some((c: any) => c.itemId === a.id && c.photoStatus === 'approved');
            bIsCollectedByProfile = profileCollections.some((c: any) => c.itemId === b.id && c.photoStatus === 'approved');
          } else {
            // Check for guest collections in localStorage
            try {
              const guestCollections = JSON.parse(localStorage.getItem('guestCollections') || '[]');
              aIsCollectedByProfile = guestCollections.some((gc: any) => gc.itemId === a.id);
              bIsCollectedByProfile = guestCollections.some((gc: any) => gc.itemId === b.id);
            } catch (error) {
              console.error('Error parsing guest collections:', error);
            }
          }
          
          // For exclusive items, check if they're still available to collect
          const aIsExclusiveAvailable = aIsExclusive && (aQuantityLeft > 0 || !aIsCollectedByProfile);
          const bIsExclusiveAvailable = bIsExclusive && (bQuantityLeft > 0 || !bIsCollectedByProfile);
          
          // NEW PRIORITY ORDER:
          // 1. Exclusive active items (available to collect)
          // 2. Exclusive scheduled items (ordered by release date)
          // 3. Regular active items
          // 4. Regular scheduled items (ordered by release date)
          
          // 1. Active exclusive items come first
          if (aIsExclusiveAvailable && !aIsScheduled && (!bIsExclusiveAvailable || bIsScheduled)) return -1;
          if (bIsExclusiveAvailable && !bIsScheduled && (!aIsExclusiveAvailable || aIsScheduled)) return 1;
          
          // 2. Among active exclusive items, prioritize those with more quantity remaining
          if (aIsExclusiveAvailable && !aIsScheduled && bIsExclusiveAvailable && !bIsScheduled) {
            if (aQuantityLeft !== bQuantityLeft) return bQuantityLeft - aQuantityLeft;
            return 0;
          }
          
          // 3. Scheduled exclusive items come after active exclusive items
          if (aIsExclusive && aIsScheduled && (!bIsExclusive || !bIsScheduled)) return -1;
          if (bIsExclusive && bIsScheduled && (!aIsExclusive || !aIsScheduled)) return 1;
          
          // 4. Among scheduled exclusive items, sort by release date (earliest first)
          if (aIsExclusive && aIsScheduled && bIsExclusive && bIsScheduled) {
            const aTimestamp = getScheduledTimestamp(a);
            const bTimestamp = getScheduledTimestamp(b);
            return aTimestamp - bTimestamp;
          }
          
          // 5. Regular active items come after all exclusive items
          if (!aIsExclusive && !aIsScheduled && !bIsExclusive && bIsScheduled) return -1;
          if (!bIsExclusive && !bIsScheduled && !aIsExclusive && aIsScheduled) return 1;
          
          // 6. Among regular scheduled items, sort by release date (earliest first)
          if (!aIsExclusive && aIsScheduled && !bIsExclusive && bIsScheduled) {
            const aTimestamp = getScheduledTimestamp(a);
            const bTimestamp = getScheduledTimestamp(b);
            return aTimestamp - bTimestamp;
          }
          
          // 7. If same category, maintain original order
          return 0;
        }).map((item: any, index: number) => {
          const assignedLocation = getAssignedLocation(item);
          
          // Check if item is scheduled and get countdown
          const isScheduled = item.status === "scheduled";
          
          const globalCollectionCount = getGlobalCollectionCount(item.id);
          
          // Check if this item is collected by the selected profile or by guest user
          let isCollectedByProfile = false;
          
          if (profileId && profileCollections && Array.isArray(profileCollections)) {
            // Check for authenticated user collections
            isCollectedByProfile = profileCollections.some((c: any) => c.itemId === item.id && c.photoStatus === 'approved');
          } else {
            // Check for guest collections in localStorage
            try {
              const guestCollections = JSON.parse(localStorage.getItem('guestCollections') || '[]');
              isCollectedByProfile = guestCollections.some((gc: any) => gc.itemId === item.id);
            } catch (error) {
              console.error('Error parsing guest collections:', error);
            }
          }
          
          // Check if item is in mystery mode and not collected by current profile
          const isMysteryMode = item.mysteryMode && !isCollectedByProfile;
          
          // Determine location display based on scheduled status and toggle
          let locationName = assignedLocation?.name || "Location TBD";
          let address = formatAddress(assignedLocation);
          let mapsUrl = address && locationName ? getGoogleMapsUrl(locationName, address) : null;
          
          // For both scheduled items and mystery mode items, check showLocationForScheduled toggle
          if ((isScheduled || isMysteryMode) && !item.showLocationForScheduled) {
            locationName = "TBD";
            address = null;
            mapsUrl = null;
          }
          
          // Get mystery name for scheduled or mystery mode items
          const mysteryName = (isScheduled || isMysteryMode) ? mysteryNames[index % mysteryNames.length] : item.name;
          
          return (
            <Card 
              key={item.id}
              className={`border-4 rounded-xl overflow-hidden shadow-lg cursor-pointer transition-transform hover:scale-105 ${
                isCollectedByProfile 
                  ? 'bg-[#B2DCF6] border-[#173075]' 
                  : 'bg-[#d9d9d9] border-[#737373]'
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
                      className={`h-3 w-auto flex-shrink-0 ${!isCollectedByProfile ? 'grayscale' : ''}`}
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
                  <div className={`w-full h-full ${!isCollectedByProfile ? 'grayscale' : ''}`}>
                    {(isScheduled || isMysteryMode) ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100 p-4">
                        <HelpCircle className="w-16 h-16 text-gray-400 mb-2" />
                        {isScheduled && (
                          <div className="text-center">
                            <div className="text-xs font-bold text-gray-600 mb-1">Coming Soon!</div>
                            <CountdownTimer scheduledReleaseDate={item.scheduledReleaseDate} />
                          </div>
                        )}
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
                  
                  {/* Collection Status Badge */}
                  {isCollectedByProfile && (
                    <div className="absolute top-2 right-2 bg-green-500 text-white rounded-full shadow-lg p-1 flex items-center justify-center">
                      <Check className="h-4 w-4" />
                    </div>
                  )}
                  
                  {/* Exclusive Item Badge */}
                  {(item.isExclusive === true) && (() => {
                    const quantityLeft = item.quantityAvailable 
                      ? Math.max(0, item.quantityAvailable - (allCollections && Array.isArray(allCollections) ? allCollections.filter((c: any) => c.itemId === item.id && c.photoStatus === 'approved').length : 0))
                      : 0;
                    
                    return (
                      <div className="absolute top-2 left-2 bg-yellow-500 text-black rounded-full shadow-lg px-2 py-1 flex items-center justify-center">
                        <Star className="h-3 w-3" />
                        {item.quantityAvailable && (
                          <span className="ml-1 text-xs font-bold">{quantityLeft} Remaining</span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                
                {/* Location with pin icon */}
                <div className="bg-white rounded px-2 py-2 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-gray-600 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    {mapsUrl ? (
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
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}