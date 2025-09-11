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
  const [scannedQRCode, setScannedQRCode] = useState<string>('');
  const [isMultiQRScan, setIsMultiQRScan] = useState<boolean>(false);
  const { user } = useAuth();
  const { toast } = useToast();

  // Get user profiles to determine the current profile
  const { data: profiles } = useQuery({
    queryKey: ["/api/profiles/by-firebase", user?.uid],
    queryFn: () => fetch(`/api/profiles/by-firebase/${user?.uid}`).then(res => res.json()),
    enabled: !!user?.uid,
  });

  // Collection mutation
  const collectMutation = useMutation({
    mutationFn: async ({ profileId, itemId, withPhoto }: { profileId: number; itemId: number; withPhoto: boolean }) => {
      const response = await fetch('/api/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          itemId,
          photoUrl: null,
          photoStatus: withPhoto ? 'pending' : 'approved',
          qrCode: scannedQRCode,
          isMultiQRScan: isMultiQRScan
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
    onSuccess: (data, variables) => {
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
      
      toast({
        title: "Success!",
        description: "Item collected successfully!",
      });
      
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

  const handleItemFound = (item: any, location: any, fromQRScan = true) => {
    console.log("FloatingQRButton: Item found via QR scan:", item, "Location:", location);
    
    // Extract multi-QR context if present
    const multiQRContext = item._multiQRContext;
    const qrCode = multiQRContext?.scannedQRCode || item.qrCode || '';
    const isMultiQR = !!multiQRContext;
    
    console.log("Multi-QR context:", multiQRContext);
    console.log("Scanned QR code:", qrCode);
    console.log("Is multi-QR scan:", isMultiQR);
    
    setSelectedItem(item);
    setSelectedLocation(location);
    setSelectedProfileId(currentProfile?.id || 0);
    setScannedQRCode(qrCode);
    setIsMultiQRScan(isMultiQR);
    setIsQRModalOpen(false);
    setIsCollectionModalOpen(true);
  };

  const handleCollect = (profileId: number, withPhoto: boolean) => {
    if (!selectedItem) return;
    
    collectMutation.mutate({
      profileId,
      itemId: selectedItem.id,
      withPhoto
    });
  };

  const handleCloseCollectionModal = () => {
    setIsCollectionModalOpen(false);
    setSelectedItem(null);
    setSelectedLocation(null);
    setSelectedProfileId(0);
    setScannedQRCode('');
    setIsMultiQRScan(false);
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