import React, { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  ArrowLeft, Plus, Search, Edit, Trash2, Package, 
  MapPin, QrCode, Calendar, Eye, EyeOff, Play
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import ImageUpload from "@/components/ImageUpload";
import ModeratorRoute from "@/components/ModeratorRoute";
import Layout from "@/components/Layout";
import CollectionConfirmationModal from "@/components/CollectionConfirmationModal";
import { useAuth } from "@/contexts/AuthContext";

interface Hunt {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date;
}

interface Location {
  id: number;
  locationId: string;
  name: string;
  street: string;
  city: string;
  state: string;
}

interface Item {
  id: number;
  huntId: number;
  locationId: string;
  name: string;
  description: string;
  qrCode: string;
  imageUrl?: string | null;
  imagePath?: string | null;
  status: string; // active, inactive, scheduled
  isExclusive: boolean;
  quantityAvailable: number | null;
  scheduledReleaseDate?: Date | null;
  showLocationForScheduled?: boolean; // Toggle for showing location on scheduled items
  mysteryMode?: boolean; // Hide details until collected
  hasMultipleQRs?: boolean; // Enable multi-QR reward system
  qrGenerationStatus?: string; // QR generation status
  createdAt: Date;
  huntName?: string;
  locationName?: string;
}

interface ItemFormData {
  huntId: number | null;
  locationId: string | null;
  name: string;
  description: string;
  qrCode: string;
  imageUrl?: string | null;
  imagePath?: string | null;
  status: string;
  isExclusive: boolean;
  quantityAvailable?: number | null;
  scheduledReleaseDate?: string | null; // ISO string for form input
  releaseType: "now" | "schedule"; // Form control
  showLocationForScheduled?: boolean; // Toggle for showing location on scheduled items
  mysteryMode?: boolean; // Hide details until collected
  hasMultipleQRs?: boolean; // Enable multi-QR reward system
}

export default function ManageItems() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewItem, setPreviewItem] = useState<Item | null>(null);
  const [previewLocation, setPreviewLocation] = useState<Location | null>(null);
  const [formData, setFormData] = useState<ItemFormData>({
    huntId: null,
    locationId: null,
    name: "",
    description: "",
    qrCode: "",
    imageUrl: null,
    imagePath: null,
    status: "active",
    isExclusive: false,
    quantityAvailable: null,
    scheduledReleaseDate: null,
    releaseType: "now", // Default to "Release Now"
    showLocationForScheduled: false, // Default to not showing location for scheduled items
    mysteryMode: false, // Default to showing item details
    hasMultipleQRs: false, // Default to single QR code
  });

  // Fetch all items
  const { data: items, isLoading, error } = useQuery({
    queryKey: ["/api/admin/items"],
    staleTime: 0,
  });
  
  // Debug: Log loading state and data
  React.useEffect(() => {
    console.log("ManageItems: Loading state:", isLoading);
    console.log("ManageItems: Error state:", error);
    console.log("ManageItems: Items data:", items);
    
    if (items) {
      console.log("Frontend: All items received:", items);
      const itemsWithImages = items.filter((item: any) => item.imageUrl || item.imagePath);
      console.log("Frontend: Items with images:", itemsWithImages.length);
      if (itemsWithImages.length > 0) {
        console.log("Frontend: Sample item with image:", itemsWithImages[0]);
      }
    }
  }, [items, isLoading, error]);

  // Fetch all hunts for dropdown
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  // Fetch all locations for dropdown
  const { data: locations } = useQuery({
    queryKey: ["/api/admin/locations"],
  });

  // Get user profiles for preview modal
  const { data: profiles } = useQuery({
    queryKey: ["/api/profiles/by-firebase", user?.uid],
    queryFn: () => fetch(`/api/profiles/by-firebase/${user?.uid}`).then(res => res.json()),
    enabled: !!user?.uid,
  });

  // Helper functions to get hunt and location names
  const getHuntName = (huntId: number) => {
    const hunt = hunts?.find((h: Hunt) => h.id === huntId);
    return hunt ? hunt.name : `Hunt ${huntId}`;
  };

  const getLocationName = (locationId: string) => {
    const location = locations?.find((l: Location) => l.locationId === locationId);
    return location ? location.name : `Location ${locationId}`;
  };

  // Preview modal functions
  const openPreviewModal = (item: Item) => {
    const itemLocation = locations?.find((l: Location) => l.locationId === item.locationId);
    setPreviewItem(item);
    setPreviewLocation(itemLocation || null);
    setShowPreviewModal(true);
  };

  const closePreviewModal = () => {
    setShowPreviewModal(false);
    setPreviewItem(null);
    setPreviewLocation(null);
  };

  // Mock collection functions for preview (no actual collection happens)
  const mockCollect = () => {
    toast({
      title: "Preview Mode",
      description: "This is a preview - no actual collection was made.",
    });
    closePreviewModal();
  };

  const mockCameraCapture = () => {
    toast({
      title: "Preview Mode",
      description: "Camera capture is disabled in preview mode.",
    });
  };

  const mockProfileChange = () => {
    // No action needed for preview
  };

  // Add item mutation
  const addItemMutation = useMutation({
    mutationFn: async (itemData: ItemFormData) => {
      return await apiRequest("POST", "/api/admin/items", itemData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/items"] });
      setShowAddDialog(false);
      resetForm();
      toast({
        title: "Success",
        description: "Item created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create item",
        variant: "destructive",
      });
    },
  });

  // Update item mutation
  const updateItemMutation = useMutation({
    mutationFn: async ({ itemId, updates }: { itemId: number; updates: Partial<ItemFormData> }) => {
      return await apiRequest("PUT", `/api/admin/items/${itemId}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/items"] });
      setShowEditDialog(false);
      resetForm();
      toast({
        title: "Success",
        description: "Item updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update item",
        variant: "destructive",
      });
    },
  });

  // Delete item mutation
  const deleteItemMutation = useMutation({
    mutationFn: async (itemId: number) => {
      return await apiRequest("DELETE", `/api/admin/items/${itemId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/items"] });
      toast({
        title: "Success",
        description: "Item deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete item",
        variant: "destructive",
      });
    },
  });

  // Helper function to get Eastern Time offset in minutes
  const getEasternTimeOffset = (date: Date) => {
    // Create a date in UTC and Eastern Time to calculate offset
    const utcTime = date.getTime();
    const easternTime = new Date(date.toLocaleString("en-US", {timeZone: "America/New_York"})).getTime();
    return Math.round((easternTime - utcTime) / (1000 * 60));
  };

  const resetForm = () => {
    setFormData({
      huntId: null,
      locationId: null,
      name: "",
      description: "",
      qrCode: "",
      imageUrl: null,
      imagePath: null,
      status: "active",
      isExclusive: false,
      quantityAvailable: null,
      scheduledReleaseDate: null,
      releaseType: "now",
      showLocationForScheduled: false,
      mysteryMode: false,
      hasMultipleQRs: false,
    });
    setSelectedItem(null);
    setIsEditing(false);
  };

  const handleSubmit = async () => {
    if (!formData.huntId || !formData.locationId || !formData.name.trim() || (!formData.hasMultipleQRs && !formData.qrCode.trim())) {
      toast({
        title: "Error",
        description: !formData.hasMultipleQRs ? "Please fill in all required fields" : "Please fill in all required fields (QR code not required for Multi-QR mode)",
        variant: "destructive",
      });
      return;
    }

    // Prepare the data for submission
    let submissionData = { ...formData };
    
    // Handle Eastern Time conversion for scheduled release dates
    if (formData.status === "scheduled" && formData.scheduledReleaseDate) {
      // The datetime-local input gives us a string like "2025-06-13T15:36"
      // We need to treat this as Eastern Time and convert to UTC for storage
      const inputDateTime = formData.scheduledReleaseDate; // e.g., "2025-06-13T15:36"
      
      // Create a temporary date object from the input (will be in local timezone)
      const tempDate = new Date(inputDateTime);
      
      // Format this date as if it were in Eastern Time, then create a new Date in UTC
      // that represents the same wall clock time in Eastern Time
      const easternYear = tempDate.getFullYear();
      const easternMonth = tempDate.getMonth();
      const easternDate = tempDate.getDate();
      const easternHours = tempDate.getHours();
      const easternMinutes = tempDate.getMinutes();
      
      // Create a date object that represents the Eastern Time moment in UTC
      const easternMoment = new Date();
      easternMoment.setFullYear(easternYear, easternMonth, easternDate);
      easternMoment.setHours(easternHours, easternMinutes, 0, 0);
      
      // Now adjust for Eastern Time offset
      const easternOffsetMinutes = getEasternTimeOffset(easternMoment);
      const utcDateTime = new Date(easternMoment.getTime() + (easternOffsetMinutes * 60 * 1000));
      
      submissionData.scheduledReleaseDate = utcDateTime.toISOString();
      
      console.log("Eastern Time conversion:", {
        originalInput: formData.scheduledReleaseDate,
        easternMoment: easternMoment.toISOString(),
        easternOffsetMinutes,
        utcDateTime: utcDateTime.toISOString(),
        verifyEasternDisplay: utcDateTime.toLocaleString("en-US", {timeZone: "America/New_York"})
      });
    }

    console.log("=== FRONTEND ITEM SUBMIT DEBUG ===");
    console.log("Form data being submitted:", JSON.stringify(submissionData, null, 2));
    console.log("Selected location ID:", submissionData.locationId);
    console.log("Available locations:", locations?.map((loc: any) => ({ id: loc.id, name: loc.name })));

    if (isEditing && selectedItem) {
      console.log("Updating item:", selectedItem.id);
      updateItemMutation.mutate({ itemId: selectedItem.id, updates: submissionData });
    } else {
      console.log("Creating new item");
      addItemMutation.mutate(submissionData);
    }
  };

  const openEditDialog = (item: Item) => {
    setSelectedItem(item);
    setIsEditing(true);
    
    // Handle Firebase Timestamp conversion for scheduled release date
    let scheduledDateString = null;
    if (item.scheduledReleaseDate) {
      try {
        let date;
        // Check if it's a Firebase Timestamp object
        if (item.scheduledReleaseDate._seconds) {
          date = new Date(item.scheduledReleaseDate._seconds * 1000);
        } else {
          date = new Date(item.scheduledReleaseDate);
        }
        
        if (!isNaN(date.getTime())) {
          // Convert UTC timestamp to Eastern Time for display in the form
          // Get the Eastern Time string representation
          const easternTimeString = date.toLocaleString("en-US", {
            timeZone: "America/New_York",
            year: "numeric",
            month: "2-digit", 
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
          });
          
          // Convert "MM/DD/YYYY, HH:mm" to "YYYY-MM-DDTHH:mm" format for datetime-local input
          const [datePart, timePart] = easternTimeString.split(", ");
          const [month, day, year] = datePart.split("/");
          scheduledDateString = `${year}-${month}-${day}T${timePart}`;
        }
      } catch (error) {
        console.error('Error converting scheduled release date:', error);
      }
    }
    
    setFormData({
      huntId: item.huntId,
      locationId: item.locationId,
      name: item.name,
      description: item.description,
      qrCode: item.qrCode,
      imageUrl: item.imageUrl || null,
      imagePath: item.imagePath || null,
      status: item.status,
      isExclusive: item.isExclusive || false,
      quantityAvailable: item.quantityAvailable || null,
      scheduledReleaseDate: scheduledDateString,
      releaseType: item.status === "scheduled" ? "schedule" : "now",
      showLocationForScheduled: (item as any).showLocationForScheduled || false,
      mysteryMode: (item as any).mysteryMode || false,
      hasMultipleQRs: (item as any).hasMultipleQRs || false,
    });
    setShowEditDialog(true);
  };

  const openAddDialog = () => {
    resetForm();
    setShowAddDialog(true);
  };

  const generateQRCode = () => {
    const randomCode = Math.random().toString(36).substring(2, 12).toUpperCase();
    setFormData({ ...formData, qrCode: `QR${randomCode}` });
  };

  // Filter items based on search term
  const filteredItems = items?.filter((item: Item) => {
    const term = searchTerm.toLowerCase();
    const huntName = getHuntName(item.huntId).toLowerCase();
    const locationName = getLocationName(item.locationId).toLowerCase();
    
    return (
      item.name.toLowerCase().includes(term) ||
      item.description?.toLowerCase().includes(term) ||
      item.qrCode.toLowerCase().includes(term) ||
      huntName.includes(term) ||
      locationName.includes(term)
    );
  }) || [];

  if (isLoading) {
    return (
      <ModeratorRoute>
        <Layout>
          <div className="flex items-center justify-center min-h-96">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy mx-auto mb-4"></div>
              <p className="text-gray-600 dark:text-gray-400">Loading items...</p>
            </div>
          </div>
        </Layout>
      </ModeratorRoute>
    );
  }

  return (
    <ModeratorRoute>
      <Layout>
        <div className="p-6 max-w-7xl mx-auto">
          {/* Navigation Header */}
          <div className="flex items-center justify-between mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            
            <Button onClick={openAddDialog} className="flex items-center gap-2 bg-navy hover:bg-navy/90">
              <Plus className="h-4 w-4" />
              Add Item
            </Button>
          </div>

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search items by name, description, QR code, hunt, or location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Items List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item: Item) => (
            <Card key={item.id} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="space-y-3">
                  <div>
                    <CardTitle className="text-lg">
                      {item.name}
                    </CardTitle>
                    <Badge variant={item.status === "active" ? "default" : item.status === "scheduled" ? "outline" : "secondary"} className="mt-2">
                      {item.status === "active" ? (
                        <>
                          <Eye className="h-3 w-3 mr-1" />
                          Active
                        </>
                      ) : item.status === "scheduled" ? (
                        <>
                          <Calendar className="h-3 w-3 mr-1" />
                          Scheduled
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3 mr-1" />
                          Inactive
                        </>
                      )}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openPreviewModal(item)}
                      title="Preview item"
                    >
                      <Play className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditDialog(item)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deleteItemMutation.mutate(item.id)}
                      disabled={deleteItemMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-gray-500" />
                    <span className="font-mono">{item.qrCode}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-gray-500" />
                    <span>{getHuntName(item.huntId)}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-gray-500" />
                    <span>{getLocationName(item.locationId)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredItems.length === 0 && !isLoading && (
          <div className="text-center py-12">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              {searchTerm ? "No items found" : "No items yet"}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              {searchTerm 
                ? "Try adjusting your search terms"
                : "Create your first hunt item to get started"
              }
            </p>
            {!searchTerm && (
              <Button onClick={openAddDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Item
              </Button>
            )}
          </div>
        )}

        {/* Add Item Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Item</DialogTitle>
              <DialogDescription>
                Create a new item for your scavenger hunt
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="add-hunt">Hunt *</Label>
                  <Select
                    value={formData.huntId?.toString() || ""}
                    onValueChange={(value) => setFormData({ ...formData, huntId: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select hunt" />
                    </SelectTrigger>
                    <SelectContent>
                      {hunts?.map((hunt: Hunt) => (
                        <SelectItem key={hunt.id} value={hunt.id.toString()}>
                          {hunt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="add-location">Location *</Label>
                  <Select
                    value={formData.locationId || ""}
                    onValueChange={(value) => setFormData({ ...formData, locationId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select location" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations?.map((location: Location) => (
                        <SelectItem key={location.locationId} value={location.locationId}>
                          {location.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="add-name">Item Name *</Label>
                <Input
                  id="add-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter item name"
                />
              </div>

              <div>
                <Label htmlFor="add-description">Description</Label>
                <Input
                  id="add-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter item description"
                />
              </div>

              <div>
                <Label htmlFor="add-qr-system">QR Code System</Label>
                <Select
                  value={formData.hasMultipleQRs ? "true" : "false"}
                  onValueChange={(value) => setFormData({ ...formData, hasMultipleQRs: value === "true" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">Single QR Code</SelectItem>
                    <SelectItem value="true">Multi-QR Rewards System 🎁</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {!formData.hasMultipleQRs ? (
                <div>
                  <Label htmlFor="add-qrcode">QR Code *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="add-qrcode"
                      value={formData.qrCode}
                      onChange={(e) => setFormData({ ...formData, qrCode: e.target.value })}
                      placeholder="Enter QR code"
                    />
                    <Button type="button" variant="outline" onClick={generateQRCode}>
                      Generate
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    ℹ️ <strong>Multi-QR Mode:</strong> QR codes will be generated separately using the reward management system. Leave the QR code field empty for multi-QR items.
                  </p>
                </div>
              )}

              <div>
                <Label>Item Image</Label>
                <ImageUpload
                  onImageUploaded={(url, path) => {
                    setFormData({ ...formData, imageUrl: url, imagePath: path });
                  }}
                  onImageRemoved={() => {
                    setFormData({ ...formData, imageUrl: null, imagePath: null });
                  }}
                  currentImageUrl={formData.imageUrl}
                  currentImagePath={formData.imagePath}
                  folder="items"
                  maxSizeMB={5}
                />
              </div>

              <div>
                <Label htmlFor="add-status">Item Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => {
                    setFormData({ 
                      ...formData, 
                      status: value as "active" | "inactive" | "scheduled",
                      releaseType: value === "scheduled" ? "schedule" : "now"
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                  </SelectContent>
                </Select>

                {formData.status === "scheduled" && (
                  <div>
                    <Label htmlFor="add-scheduled-date">Scheduled Release Date & Time (Eastern Time)</Label>
                    <Input
                      id="add-scheduled-date"
                      type="datetime-local"
                      value={formData.scheduledReleaseDate || ""}
                      onChange={(e) => setFormData({ ...formData, scheduledReleaseDate: e.target.value })}
                      min={new Date().toISOString().slice(0, 16)}
                    />
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="add-exclusive">Exclusive Item</Label>
                <Select
                  value={formData.isExclusive.toString()}
                  onValueChange={(value) => setFormData({ ...formData, isExclusive: value === "true" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">Regular Item</SelectItem>
                    <SelectItem value="true">Exclusive Item ⭐</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.isExclusive && (
                <div>
                  <Label htmlFor="add-quantity">Available Quantity</Label>
                  <Input
                    id="add-quantity"
                    type="number"
                    min="1"
                    value={formData.quantityAvailable || ""}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      quantityAvailable: e.target.value ? parseInt(e.target.value) : null 
                    })}
                    placeholder="Enter available quantity"
                  />
                </div>
              )}

              <div>
                <Label htmlFor="add-mystery-mode">Mystery Mode</Label>
                <Select
                  value={formData.mysteryMode ? "true" : "false"}
                  onValueChange={(value) => setFormData({ ...formData, mysteryMode: value === "true" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">Show Item Details</SelectItem>
                    <SelectItem value="true">Hide Details Until Collected 🔍</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(formData.mysteryMode || formData.status === "scheduled") && (
                <div>
                  <Label htmlFor="add-show-location">Location Display for Hidden Items</Label>
                  <Select
                    value={formData.showLocationForScheduled ? "true" : "false"}
                    onValueChange={(value) => setFormData({ ...formData, showLocationForScheduled: value === "true" })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="false">Show "TBD" (Mystery Mode)</SelectItem>
                      <SelectItem value="true">Show Actual Location</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={addItemMutation.isPending}
                >
                  {addItemMutation.isPending ? "Creating..." : "Add Item"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Item Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Item</DialogTitle>
              <DialogDescription>
                Update item details and settings
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-hunt">Hunt *</Label>
                  <Select
                    value={formData.huntId?.toString() || ""}
                    onValueChange={(value) => setFormData({ ...formData, huntId: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select hunt" />
                    </SelectTrigger>
                    <SelectContent>
                      {hunts?.map((hunt: Hunt) => (
                        <SelectItem key={hunt.id} value={hunt.id.toString()}>
                          {hunt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="edit-location">Location *</Label>
                  <Select
                    value={formData.locationId || ""}
                    onValueChange={(value) => setFormData({ ...formData, locationId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select location" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations?.map((location: Location) => (
                        <SelectItem key={location.locationId} value={location.locationId}>
                          {location.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="edit-name">Item Name *</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter item name"
                />
              </div>

              <div>
                <Label htmlFor="edit-description">Description</Label>
                <Input
                  id="edit-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter item description"
                />
              </div>

              <div>
                <Label htmlFor="edit-qr-system">QR Code System</Label>
                <Select
                  value={formData.hasMultipleQRs ? "true" : "false"}
                  onValueChange={(value) => setFormData({ ...formData, hasMultipleQRs: value === "true" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">Single QR Code</SelectItem>
                    <SelectItem value="true">Multi-QR Rewards System 🎁</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {!formData.hasMultipleQRs ? (
                <div>
                  <Label htmlFor="edit-qrcode">QR Code *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="edit-qrcode"
                      value={formData.qrCode}
                      onChange={(e) => setFormData({ ...formData, qrCode: e.target.value })}
                      placeholder="Enter QR code"
                    />
                    <Button type="button" variant="outline" onClick={generateQRCode}>
                      Generate
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    ℹ️ <strong>Multi-QR Mode:</strong> QR codes will be generated separately using the reward management system. Leave the QR code field empty for multi-QR items.
                  </p>
                </div>
              )}

              <div>
                <Label>Item Image</Label>
                <ImageUpload
                  onImageUploaded={(url, path) => {
                    setFormData({ ...formData, imageUrl: url, imagePath: path });
                  }}
                  onImageRemoved={() => {
                    setFormData({ ...formData, imageUrl: null, imagePath: null });
                  }}
                  currentImageUrl={formData.imageUrl}
                  currentImagePath={formData.imagePath}
                  folder="items"
                  maxSizeMB={5}
                />
              </div>

              <div>
                <Label htmlFor="edit-status">Item Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => {
                    setFormData({ 
                      ...formData, 
                      status: value as "active" | "inactive" | "scheduled",
                      releaseType: value === "scheduled" ? "schedule" : "now"
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                  </SelectContent>
                </Select>

                {formData.status === "scheduled" && (
                  <div className="mt-4">
                    <Label htmlFor="edit-scheduled-date">Scheduled Release Date & Time (Eastern Time)</Label>
                    <Input
                      id="edit-scheduled-date"
                      type="datetime-local"
                      value={formData.scheduledReleaseDate || ""}
                      onChange={(e) => setFormData({ ...formData, scheduledReleaseDate: e.target.value })}
                      min={new Date().toISOString().slice(0, 16)}
                    />
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="edit-exclusive">Exclusive Item</Label>
                <Select
                  value={formData.isExclusive.toString()}
                  onValueChange={(value) => setFormData({ ...formData, isExclusive: value === "true" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">Regular Item</SelectItem>
                    <SelectItem value="true">Exclusive Item ⭐</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.isExclusive && (
                <div>
                  <Label htmlFor="edit-quantity">Available Quantity</Label>
                  <Input
                    id="edit-quantity"
                    type="number"
                    min="1"
                    value={formData.quantityAvailable || ""}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      quantityAvailable: e.target.value ? parseInt(e.target.value) : null 
                    })}
                    placeholder="Enter available quantity"
                  />
                </div>
              )}

              <div>
                <Label htmlFor="edit-mystery-mode">Mystery Mode</Label>
                <Select
                  value={formData.mysteryMode ? "true" : "false"}
                  onValueChange={(value) => setFormData({ ...formData, mysteryMode: value === "true" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">Show Item Details</SelectItem>
                    <SelectItem value="true">Hide Details Until Collected 🔍</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(formData.mysteryMode || formData.status === "scheduled") && (
                <div>
                  <Label htmlFor="edit-show-location">Location Display for Hidden Items</Label>
                  <Select
                    value={formData.showLocationForScheduled ? "true" : "false"}
                    onValueChange={(value) => setFormData({ ...formData, showLocationForScheduled: value === "true" })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="false">Show "TBD" (Mystery Mode)</SelectItem>
                      <SelectItem value="true">Show Actual Location</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={updateItemMutation.isPending}
                >
                  {updateItemMutation.isPending ? "Updating..." : "Update Item"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        </div>

        {/* Preview Collection Modal */}
        <CollectionConfirmationModal
          isOpen={showPreviewModal}
          onClose={closePreviewModal}
          item={previewItem}
          location={previewLocation}
          profileId={profiles?.[0]?.id || 0}
          profiles={profiles || []}
          onCollect={mockCollect}
          onCameraCapture={mockCameraCapture}
          onProfileChange={mockProfileChange}
          isCollecting={false}
          fromQRScan={false}
          isPreviewMode={true}
        />
      </Layout>
    </ModeratorRoute>
  );
}