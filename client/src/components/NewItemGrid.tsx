import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Check, Search, Star, MapPin, HelpCircle, Clock } from "lucide-react";
import toolboxLogo from "@assets/bumpa built toolbox only.png";
import { useState, useEffect } from "react";

interface NewItemGridProps {
  onItemClick?: (item: any, location: any) => void;
  huntId?: number | null;
  profileId?: number;
}

// Countdown component for scheduled items
function CountdownTimer({ scheduledReleaseDate }: { scheduledReleaseDate: any }) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false });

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
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        // Use sessionStorage to prevent multiple refreshes
        const refreshKey = `refresh_${scheduledReleaseDate._seconds || targetDate.getTime()}`;
        if (!sessionStorage.getItem(refreshKey)) {
          sessionStorage.setItem(refreshKey, 'true');
          window.location.reload();
        }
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
  }, [scheduledReleaseDate]);

  if (timeLeft.isExpired) {
    return null;
  }

  return (
    <div className="text-xs text-purple-600 font-medium">
      {timeLeft.days > 0 && `${timeLeft.days}d `}
      {String(timeLeft.hours).padStart(2, '0')}:
      {String(timeLeft.minutes).padStart(2, '0')}:
      {String(timeLeft.seconds).padStart(2, '0')}
    </div>
  );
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

export default function NewItemGrid({ onItemClick, huntId, profileId }: NewItemGridProps) {
  const { data: locations } = useQuery({
    queryKey: ["/api/locations"],
  });

  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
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

  // Find the active hunt by huntId or fallback to earliest start date that hasn't passed end date
  const getActiveHunt = () => {
    if (!hunts || !Array.isArray(hunts)) return null;
    
    // If huntId is provided, find that specific hunt
    if (huntId) {
      const specificHunt = hunts.find((hunt: any) => hunt.id === huntId);
      if (specificHunt) return specificHunt;
    }
    
    const now = new Date();
    const activeHunts = hunts.filter((hunt: any) => {
      const endDate = new Date(hunt.endDate);
      return endDate > now;
    });
    
    if (activeHunts.length === 0) return null;
    
    // Sort by start date (earliest first)
    activeHunts.sort((a: any, b: any) => {
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    });
    
    return activeHunts[0];
  };

  const activeHunt = getActiveHunt();
  
  // Filter items by active hunt and show active and scheduled items
  const filteredItems = activeHunt && items 
    ? items.filter((item: any) => {
        // Basic filters - include active and scheduled items
        if (item.huntId !== activeHunt.id || (item.status !== "active" && item.status !== "scheduled")) return false;
        
        // For exclusive items, check if out of stock and not collected
        if (item.isExclusive && item.quantityAvailable) {
          const collectionsForThisItem = allCollections?.filter((c: any) => c.itemId === item.id && c.photoStatus === 'approved') || [];
          const quantityLeft = Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
          
          // If no quantity left, check if current profile collected it
          if (quantityLeft === 0) {
            let isCollectedByCurrentProfile = false;
            
            if (profileId && profileCollections) {
              // Check authenticated user collections
              isCollectedByCurrentProfile = profileCollections.some((c: any) => c.itemId === item.id && c.photoStatus === 'approved');
            } else {
              // Check guest collections in localStorage
              try {
                const guestCollections = JSON.parse(localStorage.getItem('guestCollections') || '[]');
                isCollectedByCurrentProfile = guestCollections.some((gc: any) => gc.itemId === item.id);
              } catch (error) {
                console.error('Error parsing guest collections:', error);
              }
            }
            
            // Hide if out of stock and not collected by current profile
            if (!isCollectedByCurrentProfile) return false;
          }
        }
        
        return true;
      }) 
    : [];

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

  const getAssignedLocation = (item: any) => {
    // Return the actual assigned location by locationId text field
    if (item.locationId && locations && Array.isArray(locations)) {
      const actualLocation = locations.find((loc: any) => loc.locationId === item.locationId);
      return actualLocation || null;
    }
    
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
        {filteredItems?.sort((a: any, b: any) => {
          // Helper function to get remaining quantity for exclusive items
          const getQuantityLeft = (item: any) => {
            if (!item.isExclusive || !item.quantityAvailable) return 0;
            const collectionsForThisItem = allCollections?.filter((c: any) => c.itemId === item.id) || [];
            return Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
          };
          
          const aQuantityLeft = getQuantityLeft(a);
          const bQuantityLeft = getQuantityLeft(b);
          
          // 1. Exclusive items with quantity > 0 go first
          if (a.isExclusive && aQuantityLeft > 0 && (!b.isExclusive || bQuantityLeft === 0)) return -1;
          if (b.isExclusive && bQuantityLeft > 0 && (!a.isExclusive || aQuantityLeft === 0)) return 1;
          
          // 2. Exclusive items with 0 quantity go to bottom
          if (a.isExclusive && aQuantityLeft === 0 && (!b.isExclusive || bQuantityLeft > 0)) return 1;
          if (b.isExclusive && bQuantityLeft === 0 && (!a.isExclusive || aQuantityLeft > 0)) return -1;
          
          // 3. If same status, maintain original order
          return 0;
        }).map((item: any, index: number) => {
          const assignedLocation = getAssignedLocation(item);
          
          // Check if item is scheduled and get countdown
          const isScheduled = item.status === "scheduled";
          
          // Determine location display based on scheduled status and toggle
          let locationName = assignedLocation?.name || "Location TBD";
          let address = formatAddress(assignedLocation);
          let mapsUrl = address && locationName ? getGoogleMapsUrl(locationName, address) : null;
          
          // Debug logging for Test Schedule item specifically
          if (item.name === "Test Schedule") {
            console.log(`NEW ITEM GRID DEBUG - Test Schedule:`, {
              itemStatus: item.status,
              isScheduled,
              showLocationForScheduled: item.showLocationForScheduled,
              assignedLocation: assignedLocation,
              originalLocationName: assignedLocation?.name,
              finalLocationName: locationName,
              willShowTBD: (isScheduled && !item.showLocationForScheduled)
            });
          }

          // For scheduled items, check showLocationForScheduled toggle
          if (isScheduled && !item.showLocationForScheduled) {
            locationName = "TBD";
            address = undefined;
            mapsUrl = null;
          }
          
          // Get mystery name for scheduled items
          const mysteryName = isScheduled ? mysteryNames[index % mysteryNames.length] : item.name;
          
          const globalCollectionCount = getGlobalCollectionCount(item.id);
          
          // Check if this item is collected by the selected profile or by guest user
          let isCollectedByProfile = false;
          
          if (profileId && profileCollections) {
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
                    {isScheduled ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-purple-100 to-blue-100 p-4">
                        <HelpCircle className="w-16 h-16 text-purple-600 mb-2" />
                        <div className="text-center">
                          <div className="text-xs font-bold text-purple-800 mb-1">Coming Soon!</div>
                          <CountdownTimer scheduledReleaseDate={item.scheduledReleaseDate} />
                        </div>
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
                    const totalCollected = allCollections?.filter(c => c.itemId === item.id && c.photoStatus === 'approved').length || 0;
                    const remaining = Math.max(0, (item.quantityAvailable || 1) - totalCollected);
                    return (
                      <div className="absolute top-2 left-2 bg-[#E7A74F] text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-lg flex items-center gap-1">
                        <Star className="h-3 w-3 fill-white" />
                        {remaining} left
                      </div>
                    );
                  })()}
                </div>
                
                {/* Location with pin icon */}
                <div className="bg-white rounded px-2 py-2 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-gray-600 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    {isScheduled ? (
                      <span className="text-xs text-black font-medium truncate block">
                        ????
                      </span>
                    ) : mapsUrl ? (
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