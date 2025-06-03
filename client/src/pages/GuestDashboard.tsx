import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, MapPin, Calendar, Users } from "lucide-react";
import CollectionGrid from "@/components/CollectionGrid";
import { Button } from "@/components/ui/button";
import type { Hunt, Item, Location, Collection } from "@shared/schema";

export default function GuestDashboard() {
  const [selectedTab, setSelectedTab] = useState("collection");

  // Get all hunts
  const { data: allHunts = [] } = useQuery<Hunt[]>({
    queryKey: ['/api/hunts']
  });

  // Get all items
  const { data: allItems = [] } = useQuery<Item[]>({
    queryKey: ['/api/items']
  });

  // Get all locations
  const { data: allLocations = [] } = useQuery<Location[]>({
    queryKey: ['/api/locations']
  });

  // Get all collections for public stats
  const { data: allCollections = [] } = useQuery<Collection[]>({
    queryKey: ['/api/admin/collections']
  });

  // Find active hunt
  const activeHunt = allHunts.find((hunt: Hunt) => hunt.isActive);
  
  // Get items for active hunt
  const activeHuntItems = allItems.filter((item: Item) => 
    activeHunt ? item.huntId === activeHunt.id : false
  );

  // Calculate time remaining for active hunt
  const [timeRemaining, setTimeRemaining] = useState<string>("");

  useEffect(() => {
    if (!activeHunt?.endDate) return;

    const updateCountdown = () => {
      const now = new Date();
      const endDate = new Date(activeHunt.endDate);
      const timeDiff = endDate.getTime() - now.getTime();

      if (timeDiff <= 0) {
        setTimeRemaining("Hunt ended");
        return;
      }

      const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));

      if (days > 0) {
        setTimeRemaining(`${days} day${days !== 1 ? 's' : ''} remaining`);
      } else if (hours > 0) {
        setTimeRemaining(`${hours} hour${hours !== 1 ? 's' : ''} remaining`);
      } else {
        setTimeRemaining(`${minutes} minute${minutes !== 1 ? 's' : ''} remaining`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [activeHunt?.endDate]);

  // Get past hunts (inactive hunts)
  const pastHunts = allHunts.filter((hunt: Hunt) => !hunt.isActive);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Bumpa Built Collection</h1>
          <p className="text-gray-600">Explore our scavenger hunt collections</p>
        </div>

        {/* Active Hunt Banner */}
        {activeHunt && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">{activeHunt.name}</h2>
                <p className="text-gray-600 mb-3">{activeHunt.description}</p>
                <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    <span>Ends {new Date(activeHunt.endDate).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <span>{timeRemaining}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    <span>{allCollections.length} total collections</span>
                  </div>
                </div>
              </div>
              {activeHunt.bannerImageUrl && (
                <div className="lg:w-48 lg:h-32">
                  <img 
                    src={activeHunt.bannerImageUrl} 
                    alt={activeHunt.name}
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex space-x-1 mb-6 bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setSelectedTab("collection")}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              selectedTab === "collection"
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            View Collection
          </button>
          <button
            onClick={() => setSelectedTab("other")}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              selectedTab === "other"
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Other Collections
          </button>
          <button
            onClick={() => setSelectedTab("past")}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              selectedTab === "past"
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Past Collections
          </button>
        </div>

        {/* Tab Content */}
        {selectedTab === "collection" && (
          <div>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Current Collection</h3>
              {activeHunt ? (
                <div className="text-center py-8">
                  <p className="text-gray-600 mb-4">
                    Join the hunt to start collecting! Sign up to track your progress and collect items.
                  </p>
                  <Button 
                    onClick={() => window.location.href = '/auth'}
                    className="bg-[#173075] hover:bg-[#173075]/90 text-white"
                  >
                    Join the Hunt
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-600">No active hunt at the moment. Check back soon!</p>
                </div>
              )}
            </div>

            {/* Current Hunt Items Grid */}
            {activeHunt && activeHuntItems.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Items in {activeHunt.name}
                </h3>
                <CollectionGrid
                  profileId={null} // No profile for guest view
                  huntId={activeHunt.id}
                  locations={allLocations}
                  items={activeHuntItems}
                  collections={[]} // No collections for guest view
                  allCollections={allCollections}
                  onItemFound={() => {}} // No action for guest view
                  isGuest={true} // Flag to indicate guest mode
                />
              </div>
            )}
          </div>
        )}

        {selectedTab === "other" && (
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Other Collections</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {allHunts.filter((hunt: Hunt) => hunt.isActive).map((hunt: Hunt) => {
                const huntItems = allItems.filter((item: Item) => item.huntId === hunt.id);
                const huntCollections = allCollections.filter((collection: Collection) => 
                  huntItems.some((item: Item) => item.id === collection.itemId)
                );
                
                return (
                  <div key={hunt.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    {hunt.bannerImageUrl && (
                      <img 
                        src={hunt.bannerImageUrl} 
                        alt={hunt.name}
                        className="w-full h-32 object-cover rounded-lg mb-4"
                      />
                    )}
                    <h4 className="font-semibold text-gray-900 mb-2">{hunt.name}</h4>
                    <p className="text-gray-600 text-sm mb-3">{hunt.description}</p>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span>{huntItems.length} items</span>
                      <span>{huntCollections.length} collected</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {selectedTab === "past" && (
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Past Collections</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pastHunts.map((hunt: Hunt) => {
                const huntItems = allItems.filter((item: Item) => item.huntId === hunt.id);
                const huntCollections = allCollections.filter((collection: Collection) => 
                  huntItems.some((item: Item) => item.id === collection.itemId)
                );
                
                return (
                  <div key={hunt.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    {hunt.bannerImageUrl && (
                      <img 
                        src={hunt.bannerImageUrl} 
                        alt={hunt.name}
                        className="w-full h-32 object-cover rounded-lg mb-4"
                      />
                    )}
                    <h4 className="font-semibold text-gray-900 mb-2">{hunt.name}</h4>
                    <p className="text-gray-600 text-sm mb-3">{hunt.description}</p>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span>{huntItems.length} items</span>
                      <span>{huntCollections.length} collected</span>
                    </div>
                    <div className="mt-2 text-xs text-gray-400">
                      Ended {new Date(hunt.endDate).toLocaleDateString()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}