import { useQuery } from "@tanstack/react-query";

interface NewDashboardBannerProps {
  huntId?: number | null;
}

export default function NewDashboardBanner({ huntId }: NewDashboardBannerProps) {
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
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
      // If hunt has no end date, it's an ongoing collection
      if (!hunt.endDate) return true;
      
      const endDate = new Date(hunt.endDate);
      return endDate > now;
    });
    
    if (activeHunts.length === 0) return null;
    
    // Sort by start date (earliest first), handle null start dates
    activeHunts.sort((a: any, b: any) => {
      if (!a.startDate && !b.startDate) return 0;
      if (!a.startDate) return 1; // No start date goes to end
      if (!b.startDate) return -1; // No start date goes to end
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    });
    
    return activeHunts[0];
  };

  const activeHunt = getActiveHunt();

  if (!activeHunt) {
    return null;
  }

  return (
    <div className="relative">
      {/* Hunt Banner Image */}
      <div className="w-full relative overflow-hidden">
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
        
        {/* Overlay hunt name and description in center - show by default unless explicitly disabled */}
        {activeHunt.showNameOnBanner !== false && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="bg-white bg-opacity-95 rounded-lg px-6 py-4 mx-4 text-center shadow-lg">
              <h1 className="text-2xl md:text-3xl font-bold text-black mb-2">
                {activeHunt.name}
              </h1>
              {activeHunt.description && (
                <p className="text-black text-base md:text-lg">
                  {activeHunt.description}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}