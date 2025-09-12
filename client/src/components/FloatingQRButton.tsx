import { useState } from "react";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import QRCodeModal from "@/components/QRCodeModal";
import CollectionConfirmationModal from "@/components/CollectionConfirmationModal";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export default function FloatingQRButton() {
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isCollectionModalOpen, setIsCollectionModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [selectedLocation, setSelectedLocation] = useState<any>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<number>(0);
  const [scannedRewardQRCode, setScannedRewardQRCode] = useState<string | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();

  // Get user profiles to determine the current profile
  const { data: profiles } = useQuery({
    queryKey: ["/api/profiles/by-firebase", user?.uid],
    queryFn: () => fetch(`/api/profiles/by-firebase/${user?.uid}`).then(res => res.json()),
    enabled: !!user?.uid,
  });

  // Get user data to access the database user ID
  const { data: userData } = useQuery({
    queryKey: ["/api/users", user?.uid],
    queryFn: () => fetch(`/api/users/${user?.uid}`).then(res => res.json()),
    enabled: !!user?.uid,
  });

  // Collection mutation
  const collectMutation = useMutation({
    mutationFn: async ({ profileId, itemId, withPhoto, rewardQRCode }: { profileId: number; itemId: number; withPhoto: boolean; rewardQRCode?: string }) => {
      const response = await fetch('/api/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          itemId,
          photoUrl: null,
          photoStatus: withPhoto ? 'pending' : 'approved'
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        if (errorData.error === 'ITEM_UNAVAILABLE') {
          throw new Error(errorData.message || 'This exclusive item has already been claimed by all available collectors');
        }
        throw new Error('Failed to create collection');
      }
      return response.json();
    },
    onSuccess: async (data, variables) => {
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/profiles/all'] });
      
      if (user) {
        queryClient.invalidateQueries({ queryKey: ['/api/users', user.uid] });
        queryClient.invalidateQueries({ queryKey: ['/api/profiles/by-firebase', user.uid] });
      }
      
      if (selectedProfileId) {
        queryClient.invalidateQueries({ queryKey: ['/api/collections', selectedProfileId] });
      }
      
      // Light cache invalidation - backend will recalculate in background
      console.log('Invalidating leaderboard cache after collection...');
      
      if (selectedItem?.huntId) {
        // Invalidate specific hunt leaderboard cache
        queryClient.invalidateQueries({ queryKey: [`/api/leaderboard/${selectedItem.huntId}`] });
        queryClient.invalidateQueries({ queryKey: [`/api/item-leaderboard/${selectedItem.huntId}`] });
      }
      
      // Also invalidate general leaderboard queries
      queryClient.invalidateQueries({ queryKey: ['/api/leaderboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/item-leaderboard'] });
      
      // Claim reward instance if this collection was triggered by a reward QR code
      if (variables.rewardQRCode && user) {
        try {
          console.log(`Claiming reward instance for QR: ${variables.rewardQRCode}`);
          const claimResponse = await fetch('/api/reward-instance/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              qrCode: variables.rewardQRCode,
              userId: userData?.id,
              profileId: variables.profileId
            })
          });
          
          if (claimResponse.ok) {
            const claimResult = await claimResponse.json();
            console.log('Reward instance claimed successfully:', claimResult);
            toast({
              title: "Reward Claimed!",
              description: "Your reward has been successfully claimed along with the item!",
            });
          } else {
            console.error('Failed to claim reward instance:', await claimResponse.text());
            toast({
              title: "Success!",
              description: "Item collected successfully! (Reward claiming encountered an issue)",
            });
          }
        } catch (error) {
          console.error('Error claiming reward instance:', error);
          toast({
            title: "Success!",
            description: "Item collected successfully! (Reward claiming encountered an issue)",
          });
        }
      } else {
        toast({
          title: "Success!",
          description: "Item collected successfully!",
        });
      }
      
      handleCloseCollectionModal();
    },
    onError: (error: any) => {
      toast({
        title: "Collection Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Don't show the button if user is not logged in or has no profiles
  if (!user || !profiles || profiles.length === 0) {
    return null;
  }

  // Use the first profile as default (could be enhanced to use selected profile)
  const currentProfile = profiles[0];

  const handleItemFound = (item: any, location: any, fromQRScan = true, scannedQRCode?: string) => {
    console.log("FloatingQRButton: Item found via QR scan:", item, "Location:", location, "QR Code:", scannedQRCode);
    
    // Check if the scanned QR code is a reward QR code (format: [item_qr_code]-R-[unique_suffix])
    let rewardQRCode = null;
    if (scannedQRCode && scannedQRCode.includes('-R-') && scannedQRCode.startsWith(item.qrCode)) {
      rewardQRCode = scannedQRCode;
      console.log("FloatingQRButton: Detected reward QR code:", rewardQRCode);
    }
    
    setSelectedItem(item);
    setSelectedLocation(location);
    setSelectedProfileId(currentProfile?.id || 0);
    setScannedRewardQRCode(rewardQRCode);
    setIsQRModalOpen(false);
    setIsCollectionModalOpen(true);
  };

  const handleCollect = (profileId: number, withPhoto: boolean) => {
    if (!selectedItem) return;
    
    collectMutation.mutate({
      profileId,
      itemId: selectedItem.id,
      withPhoto,
      rewardQRCode: scannedRewardQRCode || undefined
    });
  };

  const handleCloseCollectionModal = () => {
    setIsCollectionModalOpen(false);
    setSelectedItem(null);
    setSelectedLocation(null);
    setSelectedProfileId(0);
    setScannedRewardQRCode(null);
  };

  const handleCameraCapture = () => {
    // Handle camera capture if needed
    console.log("Camera capture requested");
  };

  const handleProfileChange = (profileId: number) => {
    setSelectedProfileId(profileId);
  };

  return (
    <>
      {/* Floating QR Button */}
      <Button
        onClick={() => setIsQRModalOpen(true)}
        className="fixed bottom-6 right-6 z-50 h-12 px-4 py-2 rounded-full shadow-lg bg-navy hover:bg-navy/90 text-white flex items-center gap-2"
        aria-label="Scan QR Code"
      >
        <QrCode className="h-4 w-4" />
        <span className="text-sm font-medium">Scan QR</span>
      </Button>

      {/* QR Scanner Modal */}
      <QRCodeModal
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
        profileId={currentProfile?.id || 0}
        onItemFound={handleItemFound}
      />

      {/* Collection Confirmation Modal */}
      <CollectionConfirmationModal
        isOpen={isCollectionModalOpen}
        onClose={handleCloseCollectionModal}
        item={selectedItem}
        location={selectedLocation}
        profileId={selectedProfileId}
        profiles={profiles || []}
        onCollect={handleCollect}
        onCameraCapture={handleCameraCapture}
        onProfileChange={handleProfileChange}
        isCollecting={collectMutation.isPending}
        fromQRScan={true}
      />
    </>
  );
}