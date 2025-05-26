import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useProfiles } from "@/hooks/useProfiles";
import { apiRequest } from "@/lib/queryClient";
import { shareToSocial } from "@/lib/social";
import { ArrowLeft, Star, Camera, Check, Facebook, Instagram } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export default function Collection() {
  const { qrCode } = useParams();
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: profile } = useProfiles(user?.uid);
  const [selectedProfile, setSelectedProfile] = useState<string>("self");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch item by QR code
  const { data: item, isLoading: itemLoading } = useQuery({
    queryKey: ["/api/items/by-qr", qrCode],
    queryFn: () => fetch(`/api/items/by-qr/${qrCode}`).then(res => res.json()),
    enabled: !!qrCode,
  });

  // Fetch location by item's locationId
  const { data: location, isLoading: locationLoading } = useQuery({
    queryKey: ["/api/locations", item?.locationId],
    queryFn: async () => {
      if (!item?.locationId) return null;
      
      // Get all locations and find the one that matches
      const locations = await fetch("/api/locations").then(res => res.json());
      let location = locations.find((loc: any) => loc.locationId === item.locationId);
      
      if (!location) {
        // Fallback: use the first available location if no exact match
        location = locations[0];
        console.warn(`Location ID ${item.locationId} not found, using fallback location:`, location?.name);
      }
      
      return location;
    },
    enabled: !!item?.locationId,
  });

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setPhotoFile(file);
    }
  };

  const handleSubmitCollection = async () => {
    if (!item || !profile) return;

    try {
      setLoading(true);

      // Create collection record
      const collectionData = {
        profileId: profile.id,
        itemId: item.id,
        photoUrl: null,
        photoStatus: "approved" as const,
        sharedToSocial: false,
        socialPlatforms: [],
      };

      console.log("Creating collection with data:", collectionData);

      const result = await apiRequest("POST", "/api/collections", collectionData);
      console.log("Collection created:", result);

      // Invalidate cache to refresh the dashboard
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collections"] });

      toast({
        title: "Item Collected!",
        description: "Item added to your collection!",
      });

      setLocation("/dashboard");
    } catch (error: any) {
      console.error("Error collecting item:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to submit collection. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSocialShare = async (platform: "facebook" | "instagram") => {
    if (!item || !location) return;

    try {
      const shareData = {
        text: `Just found the ${item.name} at ${location.name} in the Bumpa Built scavenger hunt! 🏗️ #BumpaBuilt #ScavengerHunt`,
        url: window.location.origin,
      };

      await shareToSocial(platform, shareData);
      
      toast({
        title: "Shared Successfully!",
        description: `Posted to ${platform}. You've earned bonus raffle entries!`,
      });
    } catch (error) {
      toast({
        title: "Share Failed",
        description: "Unable to share to social media. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (itemLoading || locationLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading item...</p>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="p-8 text-center">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Invalid QR Code</h2>
            <p className="text-gray-600 mb-6">This QR code doesn't match any collection items.</p>
            <Button onClick={() => setLocation("/dashboard")}>
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="px-4 py-4 flex items-center space-x-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/dashboard")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Found Item!</h1>
            <p className="text-sm text-gray-500">{location?.name || "Loading location..."}</p>
          </div>
        </div>
      </header>

      <div className="p-4 space-y-6">
        {/* Item Found Card */}
        <Card>
          <CardContent className="p-6 text-center">
            <div className="bg-emerald-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
              <Star className="text-emerald-600 h-8 w-8" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Congratulations!</h2>
            <p className="text-gray-600 mb-4">
              You found the {item.name}! Add it to your collection.
            </p>
            
            {item.description && (
              <div className="bg-gray-100 rounded-xl p-4 mb-4">
                <p className="text-sm text-gray-700">{item.description}</p>
              </div>
            )}

            {/* Show item image if available */}
            {item.imageUrl && (
              <div className="w-full mb-4">
                <img 
                  src={item.imageUrl} 
                  alt={item.name}
                  className="w-full h-48 object-cover rounded-xl border-4 border-green-500"
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Profile Selection */}
        <Card>
          <CardContent className="p-4">
            <h3 className="font-semibold text-gray-900 mb-3">Collection for:</h3>
            <RadioGroup value={selectedProfile} onValueChange={setSelectedProfile}>
              <div className="flex items-center space-x-3 p-3 rounded-xl border border-gray-200 hover:bg-gray-50">
                <RadioGroupItem value="self" id="self" />
                <Label htmlFor="self" className="flex items-center space-x-2 cursor-pointer">
                  <span className="font-medium text-gray-900">Your Collection</span>
                </Label>
              </div>
            </RadioGroup>
          </CardContent>
        </Card>



        {/* Action Buttons */}
        <div className="space-y-4">
          <Button
            onClick={handleSubmitCollection}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 h-auto font-semibold"
          >
            <Check className="mr-2 h-5 w-5" />
            {loading ? "Adding..." : "Add to Collection"}
          </Button>

          {/* Social Sharing */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Share Your Success</h3>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  onClick={() => handleSocialShare("facebook")}
                  className="bg-blue-600 hover:bg-blue-700 text-white py-3 h-auto"
                >
                  <Facebook className="mr-2 h-4 w-4" />
                  Facebook
                </Button>
                <Button
                  onClick={() => handleSocialShare("instagram")}
                  className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white py-3 h-auto"
                >
                  <Instagram className="mr-2 h-4 w-4" />
                  Instagram
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-2 text-center">
                Get bonus raffle entries for sharing!
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
