import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";

interface HuntBannerProps {
  profileId: number;
}

export default function HuntBanner({ profileId }: HuntBannerProps) {
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
  });

  const { data: collections } = useQuery({
    queryKey: ["/api/collections", profileId],
    queryFn: () => fetch(`/api/collections/${profileId}`).then(res => res.json()),
    enabled: !!profileId,
  });

  // Get the active hunt (assuming there's only one active hunt)
  const activeHunt = hunts?.find((hunt: any) => hunt.isActive) || hunts?.[0];
  
  // Calculate remaining items (excluding exclusive items)
  const nonExclusiveItems = items?.filter((item: any) => !item.isExclusive) || [];
  const nonExclusiveItemIds = nonExclusiveItems.map((item: any) => item.id);
  const collectedNonExclusiveCount = collections?.filter((c: any) => 
    nonExclusiveItemIds.includes(c.itemId)
  ).length || 0;
  const totalNonExclusiveItems = nonExclusiveItems.length;
  const remainingItems = Math.max(0, totalNonExclusiveItems - collectedNonExclusiveCount);

  if (!activeHunt) {
    return null;
  }

  return (
    <div className="relative">
      {/* Hunt Banner Image */}
      <div className="w-full aspect-[2/1] relative overflow-hidden">
        {activeHunt.bannerImageUrl ? (
          <img
            src={activeHunt.bannerImageUrl}
            alt={activeHunt.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center">
            <div className="text-center text-white">
              <div className="text-4xl mb-2">🏆</div>
              <div className="text-lg font-semibold">Scavenger Hunt</div>
            </div>
          </div>
        )}
        
        {/* Items Remaining Counter or Collection Complete - positioned on top of image */}
        <div className="absolute top-4 right-4">
          {remainingItems === 0 ? (
            <Badge className="bg-green-500 text-white font-semibold px-3 py-1 text-sm">
              Collection Complete
            </Badge>
          ) : (
            <Badge variant="secondary" className="bg-white/90 text-gray-900 font-semibold px-3 py-1 text-sm">
              {remainingItems} items remaining
            </Badge>
          )}
        </div>
      </div>

      {/* Hunt Name below the image */}
      <div className="p-4 bg-white border-b border-gray-200">
        <h1 className="text-2xl font-bold text-gray-900 text-center">
          {activeHunt.name}
        </h1>
        {activeHunt.description && (
          <p className="text-gray-600 text-center mt-2">
            {activeHunt.description}
          </p>
        )}
        {activeHunt.endDate && (
          <p className="text-gray-500 text-center mt-1 text-sm">
            Collect them all by {new Date(activeHunt.endDate).toLocaleDateString('en-US', { 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </p>
        )}
      </div>
    </div>
  );
}