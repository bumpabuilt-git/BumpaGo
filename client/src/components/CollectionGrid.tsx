import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, Lock } from "lucide-react";

interface CollectionGridProps {
  profileId: number;
}

export default function CollectionGrid({ profileId }: CollectionGridProps) {
  const { data: locations } = useQuery({
    queryKey: ["/api/locations"],
  });

  const { data: collections } = useQuery({
    queryKey: ["/api/collections", profileId],
    queryFn: () => fetch(`/api/collections/${profileId}`).then(res => res.json()),
    enabled: !!profileId,
  });

  const getCollectionForLocation = (locationId: number) => {
    return collections?.find((c: any) => 
      c.locationId === locationId && c.photoStatus === "approved"
    );
  };

  const collectedCount = collections?.filter((c: any) => c.photoStatus === "approved").length || 0;
  const totalCount = locations?.length || 8;
  const progressPercentage = (collectedCount / totalCount) * 100;

  return (
    <div className="p-4">
      {/* Progress Section */}
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Construction Collection</h2>
        <Progress value={progressPercentage} className="h-3 mb-2" />
        <p className="text-sm text-gray-600">
          {collectedCount} of {totalCount} items collected
        </p>
      </div>

      {/* Collection Grid */}
      <div className="grid grid-cols-2 gap-4">
        {locations?.map((location: any) => {
          const collection = getCollectionForLocation(location.id);
          const isCollected = !!collection;
          
          return (
            <Card 
              key={location.id}
              className={`${
                isCollected 
                  ? "border-2 border-emerald-200 bg-white" 
                  : "border-2 border-gray-200 bg-white opacity-60"
              }`}
            >
              <CardContent className="p-4">
                {/* Placeholder for item image */}
                <div className={`w-full h-24 rounded-lg mb-3 bg-gray-200 flex items-center justify-center ${
                  !isCollected ? "grayscale" : ""
                }`}>
                  <div className="text-center">
                    <div className="text-2xl mb-1">🏗️</div>
                    <div className="text-xs text-gray-500">{location.itemName}</div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className={`font-semibold text-sm ${
                      isCollected ? "text-gray-900" : "text-gray-600"
                    }`}>
                      {location.itemName}
                    </h3>
                    <p className={`text-xs ${
                      isCollected ? "text-emerald-600" : "text-gray-400"
                    }`}>
                      {isCollected ? "Collected!" : "Find this!"}
                    </p>
                  </div>
                  <div className={`p-2 rounded-full ${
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
