import { useState } from "react";
import { useUserLocations } from "@/hooks/useUserLocations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Phone, Globe, Facebook, Instagram, Edit } from "lucide-react";
import Layout from "@/components/Layout";
import EditLocationModal from "@/components/EditLocationModal";
import type { Location } from "@shared/schema";

export default function ManageLocations() {
  const { ownedLocations, isLoading, error } = useUserLocations();
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);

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

  if (error) {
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
        <h1 className="text-3xl font-bold mb-2">Manage Locations</h1>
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
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {ownedLocations.map((location) => (
            <Card key={location.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{location.name}</CardTitle>
                    <div className="flex items-center text-gray-600 mt-2">
                      <MapPin className="h-4 w-4 mr-1" />
                      <span className="text-sm">
                        {location.street}, {location.city}, {location.state} {location.zip}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    {location.logoUrl && (
                      <img 
                        src={location.logoUrl} 
                        alt={`${location.name} logo`}
                        className="h-12 w-12 object-cover rounded-lg"
                      />
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingLocation(location as any)}
                      className="h-8 w-8 p-0"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {/* Contact Information */}
                  {location.phoneNumber && (
                    <div className="flex items-center text-sm text-gray-600">
                      <Phone className="h-4 w-4 mr-2" />
                      <span>{location.phoneNumber}</span>
                    </div>
                  )}
                  
                  {location.website && (
                    <div className="flex items-center text-sm text-gray-600">
                      <Globe className="h-4 w-4 mr-2" />
                      <a 
                        href={location.website} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        Website
                      </a>
                    </div>
                  )}

                  {/* Social Media */}
                  <div className="flex gap-2">
                    {location.facebookHandle && (
                      <a
                        href={`https://facebook.com/${location.facebookHandle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-700"
                      >
                        <Facebook className="h-4 w-4" />
                      </a>
                    )}
                    {location.instagramHandle && (
                      <a
                        href={`https://instagram.com/${location.instagramHandle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-pink-600 hover:text-pink-700"
                      >
                        <Instagram className="h-4 w-4" />
                      </a>
                    )}
                  </div>

                  {/* Location Image */}
                  {location.locationImageUrl && (
                    <div className="mt-3">
                      <img 
                        src={location.locationImageUrl} 
                        alt={location.name}
                        className="w-full h-32 object-cover rounded-lg"
                      />
                    </div>
                  )}

                  {/* Ownership Badge */}
                  <div className="pt-2">
                    <Badge variant="secondary" className="text-xs">
                      Location Owner
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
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