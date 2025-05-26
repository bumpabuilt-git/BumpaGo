import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, MapPin, Camera, Share2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface CollectionConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: any;
  location: any;
  profileId: number;
}

export default function CollectionConfirmationModal({ 
  isOpen, 
  onClose, 
  item, 
  location, 
  profileId 
}: CollectionConfirmationModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all locations to find the correct one
  const { data: locations } = useQuery({
    queryKey: ["/api/locations"],
    enabled: isOpen && !!item
  });

  // Find the correct location using the same logic as CollectionGrid
  const actualLocation = locations?.find((loc: any) => loc.locationId === item?.locationId) || 
                         locations?.[0] || // Fallback to first location if no match
                         location; // Final fallback to passed location

  if (actualLocation && actualLocation.locationId !== item?.locationId) {
    console.log(`Location ID ${item?.locationId} not found, using fallback location:`, actualLocation.name);
  }

  const collectItemMutation = useMutation({
    mutationFn: async () => {
      const collectionData = {
        profileId: profileId,
        itemId: item.id,
        photoUrl: null,
        photoStatus: "approved",
        sharedToSocial: false,
        socialPlatforms: [],
        reviewedBy: null
      };
      console.log("Creating collection with data:", collectionData);
      return apiRequest("POST", "/api/collections", collectionData);
    },
    onSuccess: () => {
      // Invalidate collections cache to refresh the UI
      queryClient.invalidateQueries({ queryKey: ["/api/collections", profileId] });
      // Also invalidate all collections cache for exclusive item quantity calculations
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collections"] });
      
      toast({
        title: "Item Collected!",
        description: `You found the ${item.name}! Great job!`,
        duration: 5000,
      });
      onClose();
    },
    onError: (error) => {
      console.error("Error collecting item:", error);
      toast({
        title: "Collection Failed",
        description: "There was an error recording your find. Please try again.",
        variant: "destructive",
        duration: 5000,
      });
    },
  });

  const handleConfirmCollection = () => {
    collectItemMutation.mutate();
  };

  if (!item || !location) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-green-600">
            🎉 Item Found!
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Item Image */}
          <div className="flex justify-center">
            <div className="w-32 h-32 bg-gray-100 rounded-lg flex items-center justify-center border-2 border-dashed border-gray-300">
              {item.imageUrl ? (
                <img 
                  src={item.imageUrl} 
                  alt={item.name}
                  className="w-full h-full object-cover rounded-lg"
                />
              ) : (
                <div className="text-center text-gray-500">
                  <div className="text-2xl mb-1">📦</div>
                  <div className="text-xs">No Image</div>
                </div>
              )}
            </div>
          </div>

          {/* Success Message */}
          <div className="text-center space-y-2">
            <h3 className="font-semibold text-lg">
              You found the {item.name}!
            </h3>
            <div className="flex items-center justify-center gap-1 text-gray-600">
              <MapPin className="h-4 w-4" />
              <span>at {actualLocation?.name || 'Unknown Location'}</span>
            </div>
            {item.description && (
              <p className="text-sm text-gray-500 italic">
                {item.description}
              </p>
            )}
          </div>

          {/* Placeholder sections */}
          <div className="space-y-3 py-2 border-t border-gray-200">
            <div className="flex items-center gap-2 text-gray-400">
              <Camera className="h-4 w-4" />
              <span className="text-sm">Photo uploads coming soon</span>
            </div>
            <div className="flex items-center gap-2 text-gray-400">
              <Share2 className="h-4 w-4" />
              <span className="text-sm">Social sharing coming soon</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={collectItemMutation.isPending}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmCollection}
              disabled={collectItemMutation.isPending}
              className="flex-1 flex items-center gap-2"
            >
              <Check className="h-4 w-4" />
              {collectItemMutation.isPending ? "Recording..." : "Confirm Collection"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}