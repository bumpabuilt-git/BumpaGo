import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";

interface HuntBannerProps {
  profileId: number;
  huntId?: number | null;
  currentProfile?: any;
  section?: 'image' | 'countdown';
}

export default function HuntBanner({ profileId, huntId, currentProfile, section }: HuntBannerProps) {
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

  // Render image section only
  if (section === 'image') {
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

  // Render countdown section only
  if (section === 'countdown') {
    return (
      <>
        {/* Hunt Status and Countdown */}
        {(activeHunt.startDate || activeHunt.endDate) && (
          <div className="p-4 bg-white border-b border-gray-200">
            {/* Dynamic countdown message or collection status banner */}
            <>
              {(() => {
                const today = new Date();
                
                // Check if hunt hasn't started yet
                if (activeHunt.startDate) {
                  const startDate = new Date(activeHunt.startDate);
                  const startTimeDiff = startDate.getTime() - today.getTime();
                  const daysUntilStart = Math.ceil(startTimeDiff / (1000 * 3600 * 24));
                  
                  if (daysUntilStart > 0) {
                    return (
                      <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <p className="text-blue-800 text-center font-medium">
                          Collection begins in {daysUntilStart} {daysUntilStart === 1 ? 'day' : 'days'}
                        </p>
                      </div>
                    );
                  }
                }
                
                // Check end date for active/expired hunts
                if (activeHunt.endDate) {
                  const endDate = new Date(activeHunt.endDate);
                  const timeDiff = endDate.getTime() - today.getTime();
                  const daysLeft = Math.ceil(timeDiff / (1000 * 3600 * 24));
                  const isHuntExpired = daysLeft <= 0;
                
                  // If hunt is expired
                  if (isHuntExpired) {
                    return (
                      <div className="mt-3 mx-auto max-w-md">
                        {remainingItems <= 0 ? (
                          <div className="bg-green-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                            🎉 Collection Complete! 🎉
                          </div>
                        ) : (
                          <div className="bg-red-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                            ⏰ Collection Ended ⏰
                          </div>
                        )}
                      </div>
                    );
                  }
                  
                  // If collection is complete but hunt is still active
                  if (remainingItems <= 0) {
                    return (
                      <div className="mt-3 mx-auto max-w-md">
                        <div className="bg-green-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                          🎉 Collection Complete! 🎉
                        </div>
                      </div>
                    );
                  }
                  
                  // Active hunt with items remaining
                  return (
                    <p className="text-gray-600 text-center mt-2">
                      {currentProfile?.firstName || 'You'} {currentProfile?.firstName ? 'has' : 'have'} <span className="text-red-600 font-bold">{daysLeft}</span> days left to collect <span className="text-blue-600 font-bold">{remainingItems}</span> items
                    </p>
                  );
                }
                
                // Fallback for when no end date is set
                return null;
              })()}
            </>
          </div>
        )}
      </>
    );
  }

  // Default: render both sections (backward compatibility)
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

      {/* Hunt Status and Countdown */}
      {(activeHunt.startDate || activeHunt.endDate) && (
        <div className="p-4 bg-white border-b border-gray-200">
          {/* Dynamic countdown message or collection status banner */}
          <>
            {(() => {
              const today = new Date();
              
              // Check if hunt hasn't started yet
              if (activeHunt.startDate) {
                const startDate = new Date(activeHunt.startDate);
                const startTimeDiff = startDate.getTime() - today.getTime();
                const daysUntilStart = Math.ceil(startTimeDiff / (1000 * 3600 * 24));
                
                if (daysUntilStart > 0) {
                  return (
                    <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-blue-800 text-center font-medium">
                        Collection begins in {daysUntilStart} {daysUntilStart === 1 ? 'day' : 'days'}
                      </p>
                    </div>
                  );
                }
              }
              
              // Check end date for active/expired hunts
              if (activeHunt.endDate) {
                const endDate = new Date(activeHunt.endDate);
                const timeDiff = endDate.getTime() - today.getTime();
                const daysLeft = Math.ceil(timeDiff / (1000 * 3600 * 24));
                const isHuntExpired = daysLeft <= 0;
              
                // If hunt is expired
                if (isHuntExpired) {
                  return (
                    <div className="mt-3 mx-auto max-w-md">
                      {remainingItems <= 0 ? (
                        <div className="bg-green-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                          🎉 Collection Complete! 🎉
                        </div>
                      ) : (
                        <div className="bg-red-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                          ⏰ Collection Ended ⏰
                        </div>
                      )}
                    </div>
                  );
                }
                
                // If collection is complete but hunt is still active
                if (remainingItems <= 0) {
                  return (
                    <div className="mt-3 mx-auto max-w-md">
                      <div className="bg-green-500 text-white text-center py-3 px-4 rounded-lg font-semibold">
                        🎉 Collection Complete! 🎉
                      </div>
                    </div>
                  );
                }
                
                // Active hunt with items remaining
                return (
                  <p className="text-gray-600 text-center mt-2">
                    {currentProfile?.firstName || 'You'} {currentProfile?.firstName ? 'has' : 'have'} <span className="text-red-600 font-bold">{daysLeft}</span> days left to collect <span className="text-blue-600 font-bold">{remainingItems}</span> items
                  </p>
                );
              }
              
              // Fallback for when no end date is set
              return null;
            })()}
          </>
        </div>
      )}
    </div>
  );
}