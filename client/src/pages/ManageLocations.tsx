import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ArrowLeft, Plus, MapPin, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";
import ImageUpload from "@/components/ImageUpload";
interface Location {
  locationId: string;
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  lat?: string | null;
  lng?: string | null;
  owners: string[];
  locationImageUrl?: string | null;
  logoUrl?: string | null;
  website?: string | null;
  facebookHandle?: string | null;
  instagramHandle?: string | null;
  lastUpdated: Date;
}

interface LocationFormData {
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  lat: string;
  lng: string;
  owners: string;
  locationImageUrl: string | null;
  locationImagePath: string | null;
  logoUrl: string | null;
  logoPath: string | null;
  website: string;
  facebookHandle: string;
  instagramHandle: string;
}

export default function ManageLocations() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [formData, setFormData] = useState<LocationFormData>({
    name: "",
    street: "",
    city: "",
    state: "",
    zip: "",
    lat: "",
    lng: "",
    owners: "",
    locationImageUrl: null,
    locationImagePath: null,
    logoUrl: null,
    logoPath: null,
    website: "",
    facebookHandle: "",
    instagramHandle: "",
  });

  // Fetch all locations
  const { data: locations, isLoading } = useQuery({
    queryKey: ["/api/admin/locations"],
    queryFn: async () => {
      const response = await fetch("/api/admin/locations", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch locations");
      return response.json();
    },
  });

  // Fetch hunts to map hunt IDs to hunt names
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
    queryFn: async () => {
      const response = await fetch("/api/admin/hunts", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch hunts");
      return response.json();
    },
  });

  // Helper function to get hunt name by ID
  const getHuntName = (huntId: number) => {
    const hunt = hunts?.find((h: any) => h.id === huntId);
    return hunt ? hunt.name : `Hunt ${huntId}`;
  };

  // Add location mutation
  const addLocationMutation = useMutation({
    mutationFn: async (data: LocationFormData) => {
      const locationData = {
        name: data.name,
        street: data.street,
        city: data.city,
        state: data.state,
        zip: data.zip,
        lat: data.lat || null,
        lng: data.lng || null,
        owners: data.owners ? data.owners.split(",").map(owner => owner.trim()).filter(Boolean) : [],
        locationImageUrl: data.locationImageUrl || null,
        logoUrl: data.logoUrl || null,
        facebookHandle: data.facebookHandle || null,
        instagramHandle: data.instagramHandle || null,
      };

      const response = await fetch("/api/admin/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(locationData),
      });

      if (!response.ok) throw new Error("Failed to create location");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/locations"] });
      setShowAddDialog(false);
      resetForm();
      toast({
        title: "Success",
        description: "Location created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create location",
        variant: "destructive",
      });
    },
  });

  // Update location mutation
  const updateLocationMutation = useMutation({
    mutationFn: async (data: { locationId: string; updates: Partial<Location> }) => {
      const response = await fetch(`/api/admin/locations/${data.locationId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data.updates),
      });

      if (!response.ok) throw new Error("Failed to update location");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/locations"] });
      setShowEditDialog(false);
      setSelectedLocation(null);
      toast({
        title: "Success",
        description: "Location updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update location",
        variant: "destructive",
      });
    },
  });

  // Delete location mutation
  const deleteLocationMutation = useMutation({
    mutationFn: async (locationId: string) => {
      const response = await fetch(`/api/admin/locations/${locationId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) throw new Error("Failed to delete location");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/locations"] });
      toast({
        title: "Success",
        description: "Location deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete location",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      street: "",
      city: "",
      state: "",
      zip: "",
      lat: "",
      lng: "",
      owners: "",
      locationImageUrl: null,
      locationImagePath: null,
      logoUrl: null,
      logoPath: null,
      website: "",
      facebookHandle: "",
      instagramHandle: "",
    });
  };

  const openAddDialog = () => {
    resetForm();
    setShowAddDialog(true);
  };

  const openEditDialog = (location: Location) => {
    console.log("Opening edit dialog with location data:", location);
    console.log("Website field value:", location.website);
    setSelectedLocation(location);
    setFormData({
      name: location.name,
      street: location.street,
      city: location.city,
      state: location.state,
      zip: location.zip,
      lat: location.lat?.toString() || "",
      lng: location.lng?.toString() || "",
      owners: location.owners?.join(", ") || "",
      locationImageUrl: location.locationImageUrl || null,
      locationImagePath: null,
      logoUrl: location.logoUrl || null,
      logoPath: null,
      website: location.website || "",
      facebookHandle: location.facebookHandle || "",
      instagramHandle: location.instagramHandle || "",
    });
    setShowEditDialog(true);
  };

  const handleSubmit = (isEdit: boolean) => {
    if (!formData.name || !formData.street || !formData.city || !formData.state || !formData.zip) {
      toast({
        title: "Error",
        description: "Please fill in all required fields (name, street, city, state, zip)",
        variant: "destructive",
      });
      return;
    }

    if (isEdit && selectedLocation) {
      const updates = {
        name: formData.name,
        street: formData.street,
        city: formData.city,
        state: formData.state,
        zip: formData.zip,
        lat: formData.lat ? parseFloat(formData.lat) : undefined,
        lng: formData.lng ? parseFloat(formData.lng) : undefined,
        owners: formData.owners.split(",").map(owner => owner.trim()).filter(Boolean),
        locationImageUrl: formData.locationImageUrl || undefined,
        logoUrl: formData.logoUrl || undefined,
        website: formData.website || undefined,
        facebookHandle: formData.facebookHandle || undefined,
        instagramHandle: formData.instagramHandle || undefined,
        lastUpdated: new Date(),
      };

      updateLocationMutation.mutate({
        locationId: selectedLocation.locationId,
        updates,
      });
    } else {
      addLocationMutation.mutate(formData);
    }
  };

  if (isLoading) {
    return (
      <AdminRoute>
        <Layout>
          <div className="flex items-center justify-center min-h-96">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy mx-auto mb-4"></div>
              <p className="text-gray-600 dark:text-gray-400">Loading locations...</p>
            </div>
          </div>
        </Layout>
      </AdminRoute>
    );
  }

  return (
    <AdminRoute>
      <Layout>
        <div className="p-6 max-w-7xl mx-auto">
          {/* Navigation Header */}
          <div className="flex items-center justify-between mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation('/admin')}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            
            <Button onClick={openAddDialog} className="flex items-center gap-2 bg-navy hover:bg-navy/90">
              <Plus className="h-4 w-4" />
              Add Location
            </Button>
          </div>

        {/* Locations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {locations?.map((location: Location) => (
            <Card key={location.locationId} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-blue-600" />
                    <CardTitle className="text-lg">{location.name}</CardTitle>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(location)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteLocationMutation.mutate(location.locationId)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {location.street}, {location.city}, {location.state} {location.zip}
                </p>
                {(location.lat && location.lng) && (
                  <p className="text-xs text-gray-500 mb-2">
                    Coordinates: {location.lat}, {location.lng}
                  </p>
                )}
                {location.owners && location.owners.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Owners:</p>
                    <div className="flex flex-wrap gap-1">
                      {location.owners.map((owner) => (
                        <span
                          key={owner}
                          className="px-2 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 text-xs rounded"
                        >
                          {owner}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Add Location Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Location</DialogTitle>
              <DialogDescription>
                Create a new hunt location with all required details
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="name">Location Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter location name"
                  />
                </div>
              </div>

              {/* Address Fields */}
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="street">Street Address *</Label>
                  <Input
                    id="street"
                    value={formData.street}
                    onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                    placeholder="Enter street address"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="city">City *</Label>
                  <Input
                    id="city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Enter city"
                  />
                </div>
                <div>
                  <Label htmlFor="state">State *</Label>
                  <Input
                    id="state"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="CT"
                  />
                </div>
                <div>
                  <Label htmlFor="zip">ZIP Code *</Label>
                  <Input
                    id="zip"
                    value={formData.zip}
                    onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                    placeholder="06071"
                  />
                </div>
              </div>

              {/* Optional Coordinates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="lat">Latitude (Optional)</Label>
                  <Input
                    id="lat"
                    type="number"
                    step="any"
                    value={formData.lat}
                    onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                    placeholder="Auto-populated later"
                  />
                </div>
                <div>
                  <Label htmlFor="lng">Longitude (Optional)</Label>
                  <Input
                    id="lng"
                    type="number"
                    step="any"
                    value={formData.lng}
                    onChange={(e) => setFormData({ ...formData, lng: e.target.value })}
                    placeholder="Auto-populated later"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="owners">Owners</Label>
                  <Input
                    id="owners"
                    value={formData.owners}
                    onChange={(e) => setFormData({ ...formData, owners: e.target.value })}
                    placeholder="Comma-separated owner names"
                  />
                </div>
              </div>

              {/* Image Upload Section */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Location Image</Label>
                  <ImageUpload
                    onImageUploaded={(url, path) => {
                      setFormData({ ...formData, locationImageUrl: url, locationImagePath: path });
                    }}
                    onImageRemoved={() => {
                      setFormData({ ...formData, locationImageUrl: null, locationImagePath: null });
                    }}
                    currentImageUrl={formData.locationImageUrl}
                    currentImagePath={formData.locationImagePath}
                    folder="locations"
                    maxSizeMB={5}
                  />
                </div>
                <div>
                  <Label>Logo Image</Label>
                  <ImageUpload
                    onImageUploaded={(url, path) => {
                      setFormData({ ...formData, logoUrl: url, logoPath: path });
                    }}
                    onImageRemoved={() => {
                      setFormData({ ...formData, logoUrl: null, logoPath: null });
                    }}
                    currentImageUrl={formData.logoUrl}
                    currentImagePath={formData.logoPath}
                    folder="locations/logos"
                    maxSizeMB={5}
                  />
                </div>
              </div>

              {/* Website Field */}
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="facebookHandle">Facebook Handle</Label>
                  <Input
                    id="facebookHandle"
                    value={formData.facebookHandle}
                    onChange={(e) => setFormData({ ...formData, facebookHandle: e.target.value })}
                    placeholder="@facebookpage"
                  />
                </div>
                <div>
                  <Label htmlFor="instagramHandle">Instagram Handle</Label>
                  <Input
                    id="instagramHandle"
                    value={formData.instagramHandle}
                    onChange={(e) => setFormData({ ...formData, instagramHandle: e.target.value })}
                    placeholder="@instagrampage"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => handleSubmit(false)}
                  disabled={addLocationMutation.isPending}
                >
                  {addLocationMutation.isPending ? "Creating..." : "Create Location"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Location Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Location</DialogTitle>
              <DialogDescription>
                Update location details
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-name">Location Name *</Label>
                  <Input
                    id="edit-name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter location name"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-street">Street *</Label>
                  <Input
                    id="edit-street"
                    value={formData.street}
                    onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                    placeholder="Enter street address"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-city">City *</Label>
                  <Input
                    id="edit-city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Enter city"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-state">State *</Label>
                  <Input
                    id="edit-state"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="Enter state"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-zip">ZIP Code *</Label>
                  <Input
                    id="edit-zip"
                    value={formData.zip}
                    onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                    placeholder="Enter ZIP code"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-lat">Latitude</Label>
                  <Input
                    id="edit-lat"
                    type="number"
                    step="any"
                    value={formData.lat}
                    onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                    placeholder="Enter latitude"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-lng">Longitude</Label>
                  <Input
                    id="edit-lng"
                    type="number"
                    step="any"
                    value={formData.lng}
                    onChange={(e) => setFormData({ ...formData, lng: e.target.value })}
                    placeholder="Enter longitude"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="edit-owners">Owners</Label>
                  <Input
                    id="edit-owners"
                    value={formData.owners}
                    onChange={(e) => setFormData({ ...formData, owners: e.target.value })}
                    placeholder="Comma-separated owner emails"
                  />
                </div>
              </div>

              {/* Image Upload Section - Edit Dialog */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Location Image</Label>
                  <ImageUpload
                    onImageUploaded={(url, path) => {
                      setFormData({ ...formData, locationImageUrl: url, locationImagePath: path });
                    }}
                    onImageRemoved={() => {
                      setFormData({ ...formData, locationImageUrl: null, locationImagePath: null });
                    }}
                    currentImageUrl={formData.locationImageUrl}
                    currentImagePath={formData.locationImagePath}
                    folder="locations"
                    maxSizeMB={5}
                  />
                </div>
                <div>
                  <Label>Logo Image</Label>
                  <ImageUpload
                    onImageUploaded={(url, path) => {
                      setFormData({ ...formData, logoUrl: url, logoPath: path });
                    }}
                    onImageRemoved={() => {
                      setFormData({ ...formData, logoUrl: null, logoPath: null });
                    }}
                    currentImageUrl={formData.logoUrl}
                    currentImagePath={formData.logoPath}
                    folder="locations/logos"
                    maxSizeMB={5}
                  />
                </div>
              </div>

              {/* Website Field - Edit Dialog */}
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="edit-website">Website</Label>
                  <Input
                    id="edit-website"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-facebookHandle">Facebook Handle</Label>
                  <Input
                    id="edit-facebookHandle"
                    value={formData.facebookHandle}
                    onChange={(e) => setFormData({ ...formData, facebookHandle: e.target.value })}
                    placeholder="@facebookpage"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-instagramHandle">Instagram Handle</Label>
                  <Input
                    id="edit-instagramHandle"
                    value={formData.instagramHandle}
                    onChange={(e) => setFormData({ ...formData, instagramHandle: e.target.value })}
                    placeholder="@instagrampage"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => handleSubmit(true)}
                  disabled={updateLocationMutation.isPending}
                >
                  {updateLocationMutation.isPending ? "Updating..." : "Update Location"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </Layout>
    </AdminRoute>
  );
}