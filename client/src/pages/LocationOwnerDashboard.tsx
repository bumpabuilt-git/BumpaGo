import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useUserLocations } from "@/hooks/useUserLocations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Edit, Package } from "lucide-react";
import Layout from "@/components/Layout";
import EditLocationModal from "@/components/EditLocationModal";
import type { Location, Item, Hunt } from "@shared/schema";

export default function LocationOwnerDashboard() {
  const { ownedLocations, isLoading: locationsLoading, error: locationsError } = useUserLocations();
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);

  // Fetch items, hunts, and collections
  const { data: items = [], isLoading: itemsLoading } = useQuery<Item[]>({
    queryKey: ["/api/admin/items"],
    enabled: ownedLocations.length > 0,
  });

  const { data: hunts = [], isLoading: huntsLoading } = useQuery<Hunt[]>({
    queryKey: ["/api/hunts"],
    enabled: ownedLocations.length > 0,
  });

  const { data: collections = [], isLoading: collectionsLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/collections"],
    enabled: ownedLocations.length > 0,
  });

  // Group items by location
  const getItemsForLocation = (locationId: string) => {
    return items.filter(item => item.locationId === locationId);
  };

  // Get hunt name by hunt ID
  const getHuntName = (huntId: number) => {
    const hunt = hunts.find(h => h.id === huntId);
    return hunt?.name || "Unknown Hunt";
  };

  // Get collection count for an item
  const getCollectionCount = (itemId: number) => {
    return collections.filter(collection => 
      collection.itemId === itemId && collection.photoStatus === 'approved'
    ).length;
  };

  const isLoading = locationsLoading || itemsLoading || huntsLoading || collectionsLoading;

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto p-6">
          <div className="flex justify-center items-center h-64">
            <div className="text-lg">Loading your locations...</div>
          </div>
        </div>
      </Layout>
    );
  }

  if (locationsError) {
    return (
      <Layout>
        <div className="container mx-auto p-6">
          <div className="flex justify-center items-center h-64">
            <div className="text-lg text-red-600">Failed to load locations</div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto p-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">My Locations</h1>
          <p className="text-gray-600">
            Locations where you are listed as an owner
          </p>
        </div>

        {ownedLocations.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No Locations Found
              </h3>
              <p className="text-gray-600">
                You are not currently listed as an owner for any locations.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {ownedLocations.map((location) => {
              const locationItems = getItemsForLocation(location.locationId);
              
              return (
                <Card key={location.id} className="w-full">
                  {/* Location Header */}
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-5 w-5 text-gray-500" />
                        <div>
                          <CardTitle className="text-xl font-semibold">{location.name}</CardTitle>
                          <p className="text-gray-600 text-sm">
                            {location.street}, {location.city}, {location.state} {location.zip}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingLocation(location as any)}
                        className="flex items-center space-x-1"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>

                  {/* Items Section */}
                  <CardContent className="pt-0">
                    {locationItems.length === 0 ? (
                      <div className="flex items-center justify-center py-8 text-gray-500">
                        <Package className="h-8 w-8 mr-2" />
                        <span>No items assigned to this location</span>
                      </div>
                    ) : (
                      <div>
                        <h4 className="text-sm font-medium text-gray-700 mb-3">
                          Items at this location ({locationItems.length})
                        </h4>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          {locationItems.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center space-x-4 p-4 border rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                            >
                              {/* Item Image */}
                              <div className="flex-shrink-0">
                                {item.imageUrl ? (
                                  <img
                                    src={item.imageUrl}
                                    alt={item.name}
                                    className="w-20 h-20 rounded-lg object-cover"
                                  />
                                ) : (
                                  <div className="w-20 h-20 rounded-lg bg-gray-200 flex items-center justify-center">
                                    <Package className="h-10 w-10 text-gray-400" />
                                  </div>
                                )}
                              </div>
                              
                              {/* Item Info */}
                              <div className="flex-1 min-w-0">
                                <p className="text-base font-medium text-gray-900">
                                  {item.name}
                                </p>
                                <p className="text-sm text-gray-500">
                                  {getHuntName(item.huntId)}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                  <p className="text-sm text-blue-600 font-medium">
                                    {getCollectionCount(item.id)} collected
                                  </p>
                                  {item.isExclusive && (
                                    <Badge variant="secondary" className="text-xs">
                                      Exclusive
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
      
      {editingLocation && (
        <EditLocationModal
          isOpen={!!editingLocation}
          onClose={() => setEditingLocation(null)}
          location={editingLocation}
        />
      )}
    </Layout>
  );
}