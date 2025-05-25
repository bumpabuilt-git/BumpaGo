import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building, TrafficCone, Anchor, TreePine, Check } from "lucide-react";

interface MapViewProps {
  profileId: number;
}

export default function MapView({ profileId }: MapViewProps) {
  const { data: locations } = useQuery({
    queryKey: ["/api/locations"],
  });

  const { data: collections } = useQuery({
    queryKey: ["/api/collections", profileId],
  });

  const getLocationIcon = (itemName: string) => {
    if (!itemName) return TreePine;
    
    switch (itemName.toLowerCase()) {
      case "tower crane":
        return Building;
      case "steel framework":
        return TrafficCone;
      case "excavator":
        return Anchor;
      default:
        return TreePine;
    }
  };

  const isLocationCollected = (locationId: number) => {
    return collections?.some((c: any) => 
      c.locationId === locationId && c.photoStatus === "approved"
    );
  };

  const remainingLocations = locations?.filter((location: any) => 
    !isLocationCollected(location.id)
  ).length || 0;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="relative h-64 bg-gradient-to-br from-blue-400 to-blue-600">
          {/* Map background image would go here */}
          <div className="absolute inset-0 bg-black bg-opacity-20"></div>
          
          {/* Location Markers */}
          {locations?.map((location: any, index: number) => {
            const IconComponent = getLocationIcon(location.itemName);
            const isCollected = isLocationCollected(location.id);
            
            return (
              <div
                key={location.id}
                className={`absolute cursor-pointer hover:scale-110 transition-transform duration-200 ${
                  isCollected 
                    ? "bg-emerald-500" 
                    : "bg-white hover:bg-gray-100"
                } rounded-full p-2 shadow-lg`}
                style={{
                  top: `${20 + (index * 15)}%`,
                  left: `${15 + (index * 20)}%`,
                }}
                title={`${location.name} - ${location.itemName}`}
              >
                {isCollected ? (
                  <Check className="text-white h-5 w-5" />
                ) : (
                  <IconComponent className={`h-5 w-5 ${
                    location.itemName === "Tower Crane" ? "text-primary-600" :
                    location.itemName === "Steel Framework" ? "text-gray-600" :
                    location.itemName === "Excavator" ? "text-blue-600" :
                    "text-green-600"
                  }`} />
                )}
              </div>
            );
          })}

          <div className="absolute bottom-4 left-4 bg-white rounded-lg p-3 shadow-lg">
            <p className="text-sm font-medium text-gray-900">
              {remainingLocations} Locations Remaining
            </p>
            <p className="text-xs text-gray-600">Tap markers to learn more</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
