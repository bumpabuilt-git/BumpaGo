import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, Lock } from "lucide-react";

interface CollectionGridProps {
  profileId: number;
  huntId?: number | null;
}

export default function CollectionGrid({ profileId, huntId }: CollectionGridProps) {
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

  // Filter items by hunt if huntId is provided
  const filteredItems = huntId 
    ? items?.filter((item: any) => item.huntId === huntId) 
    : items;

  // Debug logging
  console.log("CollectionGrid - profileId:", profileId);
  console.log("CollectionGrid - huntId:", huntId);
  console.log("CollectionGrid - locations:", locations);
  console.log("CollectionGrid - items:", items);
  console.log("CollectionGrid - filteredItems:", filteredItems);
  console.log("CollectionGrid - collections:", collections);
  console.log("CollectionGrid - allCollections:", allCollections);

  const getCollectionForItem = (itemId: number) => {
    return collections?.find((c: any) => 
      c.itemId === itemId && c.photoStatus === "approved"
    );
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

  const collectedCount = collections?.filter((c: any) => c.photoStatus === "approved").length || 0;
  const totalCount = filteredItems?.length || 8;
  const progressPercentage = (collectedCount / totalCount) * 100;

  return (
    <div className="p-4">
      {/* Collection Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredItems?.sort((a: any, b: any) => {
          // Helper function to get remaining quantity for exclusive items
          const getQuantityLeft = (item: any) => {
            if (!item.isExclusive || !item.quantityAvailable) return 0;
            const collectionsForThisItem = allCollections?.filter((c: any) => c.itemId === item.id && c.photoStatus === "approved") || [];
            return Math.max(0, item.quantityAvailable - collectionsForThisItem.length);
          };
          
          // Helper function to check if item is collected by current profile
          const isCollected = (item: any) => {
            return collections?.some((c: any) => c.itemId === item.id && c.photoStatus === "approved") || false;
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
          const locationName = assignedLocation?.name || "Location TBD";
          const address = formatAddress(assignedLocation);
          const mapsUrl = address && locationName ? getGoogleMapsUrl(locationName, address) : null;
          
          // Calculate remaining quantity for exclusive items
          const getExclusiveQuantityLeft = (itemId: number, totalQuantity: number | null) => {
            if (!totalQuantity) return 0;
            // Count how many times this item appears in ALL collections (across all users)
            const collectionsForThisItem = allCollections?.filter((c: any) => c.itemId === itemId && c.photoStatus === "approved") || [];
            return Math.max(0, totalQuantity - collectionsForThisItem.length);
          };
          
          return (
            <Card 
              key={item.id}
              className={`${
                isCollected 
                  ? "border-2 border-emerald-200 bg-white" 
                  : "border-2 border-gray-200 bg-white opacity-60"
              }`}
            >
              <CardContent className="p-4">
                {/* Item image container with star outside grayscale area */}
                <div className="w-full aspect-[4/3] rounded-lg mb-3 overflow-hidden flex items-center justify-center relative">
                  <div className={`w-full h-full ${!isCollected ? "grayscale" : ""}`}>
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className={`w-full h-full flex items-center justify-center ${
                        isCollected ? "bg-gray-200" : "bg-gray-300"
                      }`}>
                        <div className="text-center">
                          <div className="text-2xl mb-1">📦</div>
                          <div className={`text-xs ${
                            isCollected ? "text-gray-500" : "text-gray-400"
                          }`}>No Image</div>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Exclusive Item Badge - Outside grayscale filter */}
                  {(item.isExclusive === true) && (
                    <div className="absolute top-1 right-1 bg-yellow-400 text-black text-xs font-bold px-2 py-1 rounded-full shadow-sm z-10">
                      EXCLUSIVE: {getExclusiveQuantityLeft(item.id, item.quantityAvailable)} Left
                    </div>
                  )}
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className={`font-semibold text-sm truncate ${
                      isCollected ? "text-gray-900" : "text-gray-600"
                    }`}>
                      {item.name}
                    </h3>
                    <p className={`text-xs truncate ${
                      isCollected ? "text-emerald-600" : "text-gray-400"
                    }`}>
                      {isCollected ? `Collected at ${locationName}` : locationName}
                    </p>
                    {address && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`text-xs truncate block hover:underline ${
                          isCollected ? "text-blue-600" : "text-blue-500"
                        }`}
                      >
                        {address}
                      </a>
                    )}
                  </div>
                  <div className={`p-2 rounded-full ml-2 ${
                    isCollected ? "bg-emerald-100" : "bg-gray-100"
                  }`}>
                    {isCollected ? (
                      <Check className="text-emerald-600 h-4 w-4" />
                    ) : (
                      <Lock className="text-gray-400 h-4 w-4" />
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
