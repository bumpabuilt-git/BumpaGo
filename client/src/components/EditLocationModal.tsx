import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/queryClient";
import ImageUpload from "@/components/ImageUpload";
import type { Location } from "@shared/schema";

interface EditLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  location: Location;
}

export default function EditLocationModal({ isOpen, onClose, location }: EditLocationModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Get current user data to get their user ID for cache invalidation
  const { data: currentUser } = useQuery({
    queryKey: [`/api/users/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  const [formData, setFormData] = useState({
    name: location.name || "",
    street: location.street || "",
    city: location.city || "",
    state: location.state || "",
    zip: location.zip || "",
    phoneNumber: location.phoneNumber || "",
    website: location.website || "",
    facebookHandle: location.facebookHandle || "",
    instagramHandle: location.instagramHandle || "",
  });

  // Separate state for images (since they need special handling)
  const [locationImageUrl, setLocationImageUrl] = useState(location.locationImageUrl || null);
  const [locationImagePath, setLocationImagePath] = useState(location.locationImagePath || null);
  const [logoUrl, setLogoUrl] = useState(location.logoUrl || null);
  const [logoPath, setLogoPath] = useState(location.logoPath || null);

  const updateLocationMutation = useMutation({
    mutationFn: async (updates: Partial<Location>) => {
      const response = await fetch(`/api/admin/locations/${location.locationId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Update failed' }));
        throw new Error(errorData.message || 'Failed to update location');
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Location updated successfully",
      });
      
      // Invalidate queries to refresh the data
      if (currentUser?.id) {
        queryClient.invalidateQueries({ queryKey: [`/api/users/${currentUser.id}/locations`] });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      
      onClose();
    },
    onError: (error: any) => {
      console.error("Error updating location:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update location",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    // Validate required fields
    if (!formData.name.trim() || !formData.street.trim() || !formData.city.trim() || !formData.state.trim() || !formData.zip.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all required fields (name, street, city, state, zip)",
        variant: "destructive",
      });
      return;
    }

    updateLocationMutation.mutate({
      name: formData.name,
      street: formData.street,
      city: formData.city,
      state: formData.state,
      zip: formData.zip,
      phoneNumber: formData.phoneNumber || null,
      website: formData.website || null,
      facebookHandle: formData.facebookHandle || null,
      instagramHandle: formData.instagramHandle || null,
      locationImageUrl: locationImageUrl,
      locationImagePath: locationImagePath,
      logoUrl: logoUrl,
      logoPath: logoPath,
      lastUpdated: new Date().toISOString() as any,
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Location</DialogTitle>
          <DialogDescription>
            Update the location details below.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="name">Business Name *</Label>
            <Input
              id="name"
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange("name", e.target.value)}
              placeholder="Business name"
            />
          </div>

          <div>
            <Label htmlFor="street">Street Address *</Label>
            <Input
              id="street"
              type="text"
              value={formData.street}
              onChange={(e) => handleInputChange("street", e.target.value)}
              placeholder="123 Main St"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="city">City *</Label>
              <Input
                id="city"
                type="text"
                value={formData.city}
                onChange={(e) => handleInputChange("city", e.target.value)}
                placeholder="City"
              />
            </div>
            <div>
              <Label htmlFor="state">State *</Label>
              <Input
                id="state"
                type="text"
                value={formData.state}
                onChange={(e) => handleInputChange("state", e.target.value)}
                placeholder="CT"
                maxLength={2}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="zip">ZIP Code *</Label>
            <Input
              id="zip"
              type="text"
              value={formData.zip}
              onChange={(e) => handleInputChange("zip", e.target.value)}
              placeholder="06071"
            />
          </div>

          <div>
            <Label htmlFor="phoneNumber">Phone Number</Label>
            <Input
              id="phoneNumber"
              type="tel"
              value={formData.phoneNumber}
              onChange={(e) => handleInputChange("phoneNumber", e.target.value)}
              placeholder="(860) 123-4567"
            />
          </div>

          <div>
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              type="url"
              value={formData.website}
              onChange={(e) => handleInputChange("website", e.target.value)}
              placeholder="https://example.com"
            />
          </div>

          <div>
            <Label htmlFor="facebookHandle">Facebook Handle</Label>
            <Input
              id="facebookHandle"
              type="text"
              value={formData.facebookHandle}
              onChange={(e) => handleInputChange("facebookHandle", e.target.value)}
              placeholder="@YourBusiness"
            />
          </div>

          <div>
            <Label htmlFor="instagramHandle">Instagram Handle</Label>
            <Input
              id="instagramHandle"
              type="text"
              value={formData.instagramHandle}
              onChange={(e) => handleInputChange("instagramHandle", e.target.value)}
              placeholder="@YourBusiness"
            />
          </div>

          {/* Image Upload Sections */}
          <div className="space-y-4 pt-4 border-t">
            <div>
              <Label>Location Banner Image</Label>
              <p className="text-sm text-gray-600 mb-2">
                Upload a banner image for your location (recommended: 1200x400px)
              </p>
              <ImageUpload
                onImageUploaded={(url, path) => {
                  setLocationImageUrl(url);
                  setLocationImagePath(path);
                }}
                onImageRemoved={() => {
                  setLocationImageUrl(null);
                  setLocationImagePath(null);
                }}
                currentImageUrl={locationImageUrl}
                currentImagePath={locationImagePath}
                folder="location-banners"
                maxSizeMB={10}
              />
            </div>

            <div>
              <Label>Business Logo</Label>
              <p className="text-sm text-gray-600 mb-2">
                Upload your business logo (recommended: square format, 200x200px)
              </p>
              <ImageUpload
                onImageUploaded={(url, path) => {
                  setLogoUrl(url);
                  setLogoPath(path);
                }}
                onImageRemoved={() => {
                  setLogoUrl(null);
                  setLogoPath(null);
                }}
                currentImageUrl={logoUrl}
                currentImagePath={logoPath}
                folder="location-logos"
                maxSizeMB={5}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={updateLocationMutation.isPending}
            >
              {updateLocationMutation.isPending ? "Updating..." : "Update Location"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}