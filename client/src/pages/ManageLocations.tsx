import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ArrowLeft, MapPin, Plus, Search, Edit, QrCode } from "lucide-react";
import type { Location, InsertLocation } from "@shared/schema";

export default function ManageLocations() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);

  const [formData, setFormData] = useState<Partial<InsertLocation>>({
    name: "",
    address: "",
    latitude: "",
    longitude: "",
    itemName: "",
    itemDescription: "",
    qrCode: "",
    isActive: true,
  });

  // Fetch all locations with auto-refresh
  const { data: locations, isLoading } = useQuery({
    queryKey: ["/api/locations"],
    enabled: !!user,
    refetchInterval: 30000, // Auto-refresh every 30 seconds
    refetchIntervalInBackground: true,
  });

  // Filter and sort locations
  const filteredLocations = useMemo(() => {
    if (!locations) return [];
    
    const filtered = locations.filter((location: Location) => {
      if (!searchTerm) return true;
      const searchLower = searchTerm.toLowerCase();
      
      // Handle address field which might be an object or string
      const addressText = typeof location.address === 'string' ? location.address : 
                         typeof location.address === 'object' && location.address ? 
                         `${location.address.street || ''} ${location.address.city || ''} ${location.address.state || ''} ${location.address.zip || ''}`.trim() :
                         '';
      
      return (
        location.name?.toLowerCase().includes(searchLower) ||
        addressText.toLowerCase().includes(searchLower) ||
        location.itemName?.toLowerCase().includes(searchLower) ||
        location.itemDescription?.toLowerCase().includes(searchLower) ||
        location.qrCode?.toLowerCase().includes(searchLower)
      );
    });

    // Sort alphabetically by name
    return filtered.sort((a: Location, b: Location) => 
      (a.name || "").localeCompare(b.name || "")
    );
  }, [locations, searchTerm]);

  // Add location mutation
  const addLocationMutation = useMutation({
    mutationFn: async (data: InsertLocation) => {
      return apiRequest("/api/admin/locations", "POST", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      setShowAddDialog(false);
      setFormData({
        name: "",
        address: "",
        latitude: "",
        longitude: "",
        itemName: "",
        itemDescription: "",
        qrCode: "",
        isActive: true,
      });
      toast({
        title: "Success",
        description: "Location added successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add location",
        variant: "destructive",
      });
    },
  });

  // Update location mutation
  const updateLocationMutation = useMutation({
    mutationFn: async (data: { id: number; updates: Partial<Location> }) => {
      return apiRequest(`/api/admin/locations/${data.id}`, "PATCH", data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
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

  const handleAddLocation = () => {
    if (!formData.name || !formData.address || !formData.itemName || !formData.qrCode) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    addLocationMutation.mutate(formData as InsertLocation);
  };

  const handleEditLocation = (location: Location) => {
    setSelectedLocation(location);
    setFormData({
      name: location.name,
      address: location.address,
      latitude: location.latitude,
      longitude: location.longitude,
      itemName: location.itemName,
      itemDescription: location.itemDescription,
      qrCode: location.qrCode,
      isActive: location.isActive,
    });
    setShowEditDialog(true);
  };

  const handleUpdateLocation = () => {
    if (!selectedLocation || !formData.name || !formData.address || !formData.itemName || !formData.qrCode) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    updateLocationMutation.mutate({
      id: selectedLocation.id,
      updates: formData as Partial<Location>,
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLocation('/admin')}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Admin
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              Manage Locations
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Configure hunt locations and items
            </p>
          </div>
        </div>

        {/* Search and Add Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search locations by name, address, item, or QR code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button onClick={() => setShowAddDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add New Location
          </Button>
        </div>

        {/* Locations List */}
        <Card>
          <CardHeader>
            <CardTitle>All Locations ({filteredLocations?.length || 0})</CardTitle>
            <CardDescription>
              Click on a location to edit its details
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                <p className="text-gray-500 mt-2">Loading locations...</p>
              </div>
            ) : filteredLocations && filteredLocations.length > 0 ? (
              <div className="space-y-4">
                {filteredLocations.map((location: Location) => (
                  <Card 
                    key={location.id} 
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => handleEditLocation(location)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold text-lg">{location.name}</h3>
                            <Badge variant={location.isActive ? "default" : "secondary"}>
                              {location.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                            <div>
                              <p className="text-gray-600 dark:text-gray-400">
                                <MapPin className="inline h-4 w-4 mr-1" />
                                {typeof location.address === 'string' ? location.address : 
                                 typeof location.address === 'object' && location.address ? 
                                 `${location.address.street || ''} ${location.address.city || ''} ${location.address.state || ''} ${location.address.zip || ''}`.trim() :
                                 'No address provided'}
                              </p>
                              <p className="text-gray-600 dark:text-gray-400">
                                <QrCode className="inline h-4 w-4 mr-1" />
                                {location.qrCode}
                              </p>
                            </div>
                            <div>
                              <p className="font-medium">{location.itemName}</p>
                              {location.itemDescription && (
                                <p className="text-gray-600 dark:text-gray-400">
                                  {location.itemDescription}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                        <Edit className="h-4 w-4 text-gray-400" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <MapPin className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">
                  {searchTerm ? "No locations found matching your search" : "No locations configured yet"}
                </p>
                {!searchTerm && (
                  <Button 
                    className="mt-4" 
                    onClick={() => setShowAddDialog(true)}
                  >
                    Add Your First Location
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Location Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add New Location</DialogTitle>
              <DialogDescription>
                Create a new hunt location with item details
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Location Name *</Label>
                  <Input
                    id="name"
                    value={formData.name || ""}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Community Center Plaza"
                  />
                </div>
                <div>
                  <Label htmlFor="qrCode">QR Code *</Label>
                  <Input
                    id="qrCode"
                    value={formData.qrCode || ""}
                    onChange={(e) => setFormData({ ...formData, qrCode: e.target.value })}
                    placeholder="LOC_CC_001"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="address">Address *</Label>
                <Input
                  id="address"
                  value={formData.address || ""}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="123 Main Street, City, State 12345"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="latitude">Latitude</Label>
                  <Input
                    id="latitude"
                    value={formData.latitude || ""}
                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                    placeholder="41.7658"
                  />
                </div>
                <div>
                  <Label htmlFor="longitude">Longitude</Label>
                  <Input
                    id="longitude"
                    value={formData.longitude || ""}
                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                    placeholder="-72.6734"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="itemName">Item Name *</Label>
                <Input
                  id="itemName"
                  value={formData.itemName || ""}
                  onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                  placeholder="Bronze Statue"
                />
              </div>
              <div>
                <Label htmlFor="itemDescription">Item Description</Label>
                <Textarea
                  id="itemDescription"
                  value={formData.itemDescription || ""}
                  onChange={(e) => setFormData({ ...formData, itemDescription: e.target.value })}
                  placeholder="A beautiful bronze statue commemorating local history..."
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="isActive">Status</Label>
                <Select
                  value={formData.isActive ? "active" : "inactive"}
                  onValueChange={(value) => setFormData({ ...formData, isActive: value === "active" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleAddLocation}
                disabled={addLocationMutation.isPending}
              >
                {addLocationMutation.isPending ? "Adding..." : "Add Location"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Location Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit Location</DialogTitle>
              <DialogDescription>
                Update location and item details
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-name">Location Name *</Label>
                  <Input
                    id="edit-name"
                    value={formData.name || ""}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Community Center Plaza"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-qrCode">QR Code *</Label>
                  <Input
                    id="edit-qrCode"
                    value={formData.qrCode || ""}
                    onChange={(e) => setFormData({ ...formData, qrCode: e.target.value })}
                    placeholder="LOC_CC_001"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="edit-address">Address *</Label>
                <Input
                  id="edit-address"
                  value={formData.address || ""}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="123 Main Street, City, State 12345"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-latitude">Latitude</Label>
                  <Input
                    id="edit-latitude"
                    value={formData.latitude || ""}
                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                    placeholder="41.7658"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-longitude">Longitude</Label>
                  <Input
                    id="edit-longitude"
                    value={formData.longitude || ""}
                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                    placeholder="-72.6734"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="edit-itemName">Item Name *</Label>
                <Input
                  id="edit-itemName"
                  value={formData.itemName || ""}
                  onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                  placeholder="Bronze Statue"
                />
              </div>
              <div>
                <Label htmlFor="edit-itemDescription">Item Description</Label>
                <Textarea
                  id="edit-itemDescription"
                  value={formData.itemDescription || ""}
                  onChange={(e) => setFormData({ ...formData, itemDescription: e.target.value })}
                  placeholder="A beautiful bronze statue commemorating local history..."
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="edit-isActive">Status</Label>
                <Select
                  value={formData.isActive ? "active" : "inactive"}
                  onValueChange={(value) => setFormData({ ...formData, isActive: value === "active" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleUpdateLocation}
                disabled={updateLocationMutation.isPending}
              >
                {updateLocationMutation.isPending ? "Updating..." : "Update Location"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}