import { useState, useEffect } from "react";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import QRCodeModal from "@/components/QRCodeModal";
import CollectionConfirmationModal from "@/components/CollectionConfirmationModal";
import RewardCelebrationModal from "@/components/RewardCelebrationModal";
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
  const [showRewardModal, setShowRewardModal] = useState(false);
  const [rewardData, setRewardData] = useState<{rewardTypeName: string, isClaimed: boolean} | null>(null);
  const [pendingCollectionData, setPendingCollectionData] = useState<{item: any, location: any, rewardQRCode: string} | null>(null);
  const [hasReopenedModal, setHasReopenedModal] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  // Get user profiles to determine the current profile
  const { data: profiles, isLoading: profilesLoading } = useQuery<any[]>({
    queryKey: [`/api/profiles/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  // Reopen collection modal after authentication if it was open before
  useEffect(() => {
    const pendingModalItem = localStorage.getItem('pendingCollectionModalItem');
    const pendingModalLocation = localStorage.getItem('pendingCollectionModalLocation');
    
    if (user && profiles && profiles.length > 0 && pendingModalItem && pendingModalLocation && !hasReopenedModal) {
      console.log("FloatingQRButton: Reopening collection modal after authentication");
      try {
        setSelectedItem(JSON.parse(pendingModalItem));
        setSelectedLocation(JSON.parse(pendingModalLocation));
        setSelectedProfileId(profiles[0].id);
        setIsCollectionModalOpen(true);
        setHasReopenedModal(true);
        
        // Clear the pending flags
        localStorage.removeItem('pendingCollectionModalItem');
        localStorage.removeItem('pendingCollectionModalLocation');
      } catch (error) {
        console.error("Error reopening collection modal:", error);
        localStorage.removeItem('pendingCollectionModalItem');
        localStorage.removeItem('pendingCollectionModalLocation');
      }
    }
  }, [user, profiles, hasReopenedModal]);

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
              userId: user.uid, // Firebase document name for user
              profileId: variables.profileId // Profile document name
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

  // Don't show the button if authenticated user has no profiles (after loading)
  if (user && !profilesLoading && (!profiles || profiles.length === 0)) {
    return null;
  }

  // Use the first profile as default (could be enhanced to use selected profile)
  const currentProfile = profiles?.[0] || null;

  const handleItemFound = async (item: any, location: any, fromQRScan = true, scannedQRCode?: string) => {
    console.log("FloatingQRButton: Item found via QR scan:", item, "Location:", location, "QR Code:", scannedQRCode);
    
    // Check if the scanned QR code is a reward QR code (format: [item_qr_code]-R-[unique_suffix])
    if (scannedQRCode) {
      const rewardQRMatch = scannedQRCode.match(/^(.+)-R-(.+)$/);
      
      if (rewardQRMatch) {
        console.log("FloatingQRButton: Detected reward QR code from camera scan:", scannedQRCode);
        const [, baseItemQR, suffix] = rewardQRMatch;
        
        try {
          // Get the reward instance details
          const rewardResponse = await fetch(`/api/reward-instance/by-qr/${encodeURIComponent(scannedQRCode)}`);
          
          if (!rewardResponse.ok) {
            if (rewardResponse.status === 404) {
              console.log("No reward instance found for QR code:", scannedQRCode);
              toast({
                title: "Reward Not Found",
                description: "This reward QR code is not valid or has been removed.",
                variant: "destructive",
              });
              setIsQRModalOpen(false);
              return;
            }
            throw new Error(`Server error: ${rewardResponse.status}`);
          }
          
          const rewardDataResponse = await rewardResponse.json();
          console.log("Found reward data:", rewardDataResponse);
          
          const { instance: rewardInstance, rewardType } = rewardDataResponse;
          const isClaimed = rewardInstance.status === 'claimed';
          
          // Record first scan timestamp
          try {
            await fetch('/api/reward-instance/first-scan', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ qrCode: scannedQRCode }),
            });
            console.log(`First scan recorded for reward QR: ${scannedQRCode}`);
          } catch (error) {
            console.error('Failed to record first scan:', error);
          }
          
          // Show reward celebration modal first
          setRewardData({
            rewardTypeName: rewardType.name,
            isClaimed
          });
          
          // Store pending collection data
          setPendingCollectionData({
            item: item,
            location: location,
            rewardQRCode: scannedQRCode
          });
          
          // Close QR scanner and show reward modal
          setIsQRModalOpen(false);
          setShowRewardModal(true);
          return;
        } catch (error) {
          console.error("Error processing reward QR code:", error);
          toast({
            title: "Error",
            description: "Failed to process reward QR code. Please try again.",
            variant: "destructive",
          });
          setIsQRModalOpen(false);
          return;
        }
      }
    }
    
    // Regular (non-reward) QR code processing
    setSelectedItem(item);
    setSelectedLocation(location);
    setSelectedProfileId(currentProfile?.id || 0);
    setScannedRewardQRCode(null);
    setIsQRModalOpen(false);
    setIsCollectionModalOpen(true);
    
    // Store modal state in localStorage if user is not authenticated
    if (!user) {
      console.log("FloatingQRButton: Storing collection modal state in localStorage for unauthenticated user");
      localStorage.setItem('pendingCollectionModalItem', JSON.stringify(item));
      localStorage.setItem('pendingCollectionModalLocation', JSON.stringify(location));
    }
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
    setHasReopenedModal(false); // Reset for next time
    
    // Clear pending modal state from localStorage
    localStorage.removeItem('pendingCollectionModalItem');
    localStorage.removeItem('pendingCollectionModalLocation');
  };

  const handleCameraCapture = () => {
    // Open QR scanner modal
    console.log("Camera capture requested - opening QR scanner");
    
    // Clear any pending modal state to allow scanning a new QR code
    localStorage.removeItem('pendingCollectionModalItem');
    localStorage.removeItem('pendingCollectionModalLocation');
    
    setIsQRModalOpen(true);
  };

  const handleProfileChange = (profileId: number) => {
    setSelectedProfileId(profileId);
  };

  // Reward modal handlers
  const handleRewardModalClose = () => {
    setShowRewardModal(false);
    setRewardData(null);
    setPendingCollectionData(null);
  };

  const handleRewardLetsGo = () => {
    setShowRewardModal(false);
    
    if (pendingCollectionData) {
      // Show collection confirmation modal with the stored data
      setSelectedItem(pendingCollectionData.item);
      setSelectedLocation(pendingCollectionData.location);
      setSelectedProfileId(currentProfile?.id || 0);
      setScannedRewardQRCode(pendingCollectionData.rewardQRCode);
      setIsCollectionModalOpen(true);
    }
  };

  return (
    <>
      {/* Floating QR Button */}
      <Button
        onClick={() => {
          // Clear any pending modal state to allow scanning a new QR code
          localStorage.removeItem('pendingCollectionModalItem');
          localStorage.removeItem('pendingCollectionModalLocation');
          setIsQRModalOpen(true);
        }}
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

      {/* Reward Celebration Modal */}
      <RewardCelebrationModal
        isOpen={showRewardModal}
        onClose={handleRewardModalClose}
        onLetsGo={handleRewardLetsGo}
        rewardTypeName={rewardData?.rewardTypeName || ''}
        isClaimed={rewardData?.isClaimed || false}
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