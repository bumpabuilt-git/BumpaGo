import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";

interface HuntBannerProps {
  profileId: number;
  huntId?: number | null;
  currentProfile?: any;
}

export default function HuntBanner({ profileId, huntId, currentProfile }: HuntBannerProps) {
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



  // Use the specified huntId or fall back to the first active hunt
  const activeHunt = huntId ? hunts?.find((hunt: any) => hunt.id === huntId) : hunts?.find((hunt: any) => hunt.isActive) || hunts?.[0];
  
  // Filter items for the active hunt first, then calculate remaining items (excluding exclusive items)
  const huntItems = items?.filter((item: any) => item.huntId === activeHunt?.id) || [];
  const nonExclusiveItems = huntItems.filter((item: any) => !item.isExclusive);
  const nonExclusiveItemIds = nonExclusiveItems.map((item: any) => item.id);
  const collectedNonExclusiveCount = collections?.filter((c: any) => 
    nonExclusiveItemIds.includes(c.itemId)
  ).length || 0;
  const totalNonExclusiveItems = nonExclusiveItems.length;
  const remainingItems = Math.max(0, totalNonExclusiveItems - collectedNonExclusiveCount);

  if (!activeHunt) {
    return null;
  }

  // Just render the image section
  return (
    <div className="relative">
      {/* Hunt Banner Image */}
      <div className="w-full aspect-[3/2] sm:aspect-[16/6] md:aspect-[16/5] lg:aspect-[16/4] relative overflow-hidden max-h-64 sm:max-h-48 md:max-h-56 lg:max-h-64">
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
        
        {/* Overlay hunt name and description at bottom */}
        <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 p-4">
          <h1 className="text-xl font-bold text-white text-left mb-1">
            {activeHunt.name}
          </h1>
          {activeHunt.description && (
            <p className="text-white text-left text-sm">
              {activeHunt.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}