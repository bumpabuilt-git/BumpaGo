import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, Edit, Trash2, Plus } from "lucide-react";
import Layout from "@/components/Layout";
import { useToast } from "@/hooks/use-toast";
import type { Location } from "@shared/schema";

interface LocationFormData {
  name: string;
  description: string;
  address: string;
  contactInfo: string;
  qrCode: string;
}

export default function ManageLocations() {
  const [isEditing, setIsEditing] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [formData, setFormData] = useState<LocationFormData>({
    name: "",
    description: "",
    address: "",
    contactInfo: "",
    qrCode: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all locations for admin view
  const { data: locations = [], isLoading } = useQuery<Location[]>({
    queryKey: ["/api/admin/locations"],
  });

  const createLocationMutation = useMutation({
    mutationFn: (locationData: LocationFormData) => 
      fetch("/api/admin/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(locationData),
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to create location: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: () => {
      toast({ title: "Location created successfully" });
      setIsEditing(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["/api/admin/locations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create location",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const updateLocationMutation = useMutation({
    mutationFn: ({ id, ...locationData }: LocationFormData & { id: string }) => 
      fetch(`/api/admin/locations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(locationData),
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to update location: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: () => {
      toast({ title: "Location updated successfully" });
      setIsEditing(false);
      setEditingLocation(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["/api/admin/locations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update location",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const deleteLocationMutation = useMutation({
    mutationFn: (id: string) => 
      fetch(`/api/admin/locations/${id}`, {
        method: "DELETE",
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to delete location: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: () => {
      toast({ title: "Location deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/locations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to delete location",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      address: "",
      contactInfo: "",
      qrCode: "",
    });
  };

  const handleEdit = (location: Location) => {
    setEditingLocation(location);
    setFormData({
      name: location.name,
      description: "", // No description field in current schema
      address: `${location.street}, ${location.city}, ${location.state} ${location.zip}`,
      contactInfo: location.phoneNumber || "",
      qrCode: location.locationId,
    });
    setIsEditing(true);
  };

  const handleCreate = () => {
    setEditingLocation(null);
    resetForm();
    setIsEditing(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingLocation) {
      updateLocationMutation.mutate({ id: editingLocation.id.toString(), ...formData });
    } else {
      createLocationMutation.mutate(formData);
    }
  };

  const handleDelete = (location: Location) => {
    if (confirm(`Are you sure you want to delete "${location.name}"? This action cannot be undone.`)) {
      deleteLocationMutation.mutate(location.id.toString());
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto p-6">
          <div className="flex justify-center items-center h-64">
            <div className="text-lg">Loading locations...</div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto p-6">
        <div className="mb-6 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold mb-2">Manage Locations</h1>
            <p className="text-gray-600">
              Create, edit, and manage all locations
            </p>
          </div>
          <Button onClick={handleCreate} className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add New Location
          </Button>
        </div>

        {isEditing && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>
                {editingLocation ? "Edit Location" : "Create New Location"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Name</label>
                    <Input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">QR Code</label>
                    <Input
                      type="text"
                      value={formData.qrCode}
                      onChange={(e) => setFormData({ ...formData, qrCode: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Description</label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Address</label>
                  <Input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Contact Info</label>
                  <Input
                    type="text"
                    value={formData.contactInfo}
                    onChange={(e) => setFormData({ ...formData, contactInfo: e.target.value })}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    disabled={createLocationMutation.isPending || updateLocationMutation.isPending}
                  >
                    {editingLocation ? "Update Location" : "Create Location"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setEditingLocation(null);
                      resetForm();
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {locations.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No Locations Found
              </h3>
              <p className="text-gray-600">
                Create your first location to get started.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {locations.map((location) => (
              <Card key={location.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <MapPin className="h-5 w-5 text-gray-500" />
                      <div>
                        <CardTitle>{location.name}</CardTitle>
                        <p className="text-sm text-gray-600">ID: {location.locationId}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(location)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(location)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-500 mb-1">📍 {location.street}, {location.city}, {location.state} {location.zip}</p>
                  {location.phoneNumber && (
                    <p className="text-sm text-gray-500">📞 {location.phoneNumber}</p>
                  )}
                  {location.website && (
                    <p className="text-sm text-gray-500">🌐 {location.website}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}