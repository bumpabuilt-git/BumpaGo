import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trophy, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useEffect, useState } from "react";

interface CompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: number;
  huntId?: number | null;
}

export default function CompletionModal({ isOpen, onClose, profileId, huntId }: CompletionModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCompleted, setIsCompleted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Get hunt and items data
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
  });

  // Get the specific hunt or fall back to active hunt
  const activeHunt = huntId 
    ? hunts?.find?.((hunt: any) => hunt.id === huntId)
    : hunts?.find?.((hunt: any) => hunt.isActive) || hunts?.[0];

  // Check for existing raffle entries for this profile and hunt
  const { data: existingRaffleEntries } = useQuery({
    queryKey: [`/api/admin/raffle-entries?huntId=${activeHunt?.id}`],
    enabled: !!activeHunt?.id,
  });
  
  // Calculate non-exclusive items count for this specific hunt
  const huntItems = items?.filter?.((item: any) => item.huntId === activeHunt?.id) || [];
  const nonExclusiveItems = huntItems.filter((item: any) => !item.isExclusive);
  const nonExclusiveCount = nonExclusiveItems.length;

  console.log('CompletionModal - huntId:', huntId);
  console.log('CompletionModal - activeHunt:', activeHunt);
  console.log('CompletionModal - nonExclusiveCount:', nonExclusiveCount);

  // Check if this profile already has a raffle entry for this hunt
  const hasExistingEntry = existingRaffleEntries?.[0]?.entries?.some((entry: any) => 
    entry.profileId === profileId && entry.entryType === 'collection_complete'
  );

  // Hunt completion mutation - with comprehensive duplicate prevention
  const completeHuntMutation = useMutation({
    mutationFn: async () => {
      console.log('mutationFn called with:', { profileId, huntId: activeHunt?.id });
      
      // Prevent concurrent calls with processing state
      if (isProcessing) {
        console.log('Already processing completion, preventing concurrent call');
        return { success: true, message: 'Already processing' };
      }
      
      // Prevent duplicate raffle entries
      if (hasExistingEntry) {
        console.log('Raffle entry already exists for this profile and hunt, skipping creation');
        return { success: true, message: 'Already completed' };
      }
      
      // Set processing state to prevent concurrent calls
      setIsProcessing(true);
      
      try {
        const response = await apiRequest('POST', '/api/hunt/complete', {
          profileId: profileId,
          huntId: activeHunt?.id
        });
        console.log('API response received:', response);
        return response; // apiRequest already returns parsed JSON
      } catch (error) {
        console.error('Error in mutationFn:', error);
        throw error;
      } finally {
        setIsProcessing(false);
      }
    },
    onSuccess: (data) => {
      console.log('onSuccess called with:', data);
      setIsCompleted(true);
      // Invalidate all relevant queries to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ["/api/raffle/entries"] });
      queryClient.invalidateQueries({ queryKey: [`/api/admin/raffle-entries`] });
    },
    onError: (error: any) => {
      console.error('onError called with:', error);
      setIsProcessing(false);
      toast({
        title: "Error",
        description: error.message || "Failed to complete hunt",
        variant: "destructive",
      });
    }
  });

  // Format end date - we'll need to get this from the hunt data
  const formatEndDate = (dateString: string) => {
    if (!dateString) return "the collection deadline";
    // Parse the ISO date string and format it correctly
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      timeZone: 'UTC'
    });
  };

  // Auto-trigger hunt completion when modal opens
  useEffect(() => {
    if (isOpen && !isCompleted && !isProcessing && profileId && activeHunt?.id && !completeHuntMutation.isPending) {
      console.log('Auto-triggering hunt completion - profileId:', profileId, 'huntId:', activeHunt?.id);
      completeHuntMutation.mutate();
    }
  }, [isOpen, profileId, activeHunt?.id, isCompleted, isProcessing, completeHuntMutation]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsCompleted(false);
      setIsProcessing(false);
    }
  }, [isOpen]);

  if (completeHuntMutation.isPending) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md mx-auto">
          <div className="text-center">
            <div className="bg-gradient-to-r from-blue-400 to-blue-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
              <Trophy className="text-white h-10 w-10" />
            </div>
            
            <h2 className="font-display text-2xl text-gray-900 mb-2">Collection Complete!</h2>
            <p className="text-gray-600 mb-6">
              It looks like you've completed the {activeHunt?.name || 'collection'} collection! Please wait while we validate that.
            </p>
            
            <div className="flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (isCompleted) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md mx-auto">
          <div className="text-center">
            <div className="bg-gradient-to-r from-green-400 to-green-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="text-white h-10 w-10" />
            </div>
            
            <h2 className="font-display text-2xl text-gray-900 mb-2">Collection Complete!</h2>
            <p className="text-gray-600 mb-4">
              Congratulations! You've completed the {activeHunt?.name || 'collection'} collection!
            </p>
            
            {/* Only show validation section if hunt has grand prize */}
            {activeHunt?.hasGrandPrize && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                <p className="text-blue-800 font-semibold text-sm">
                  Bring your collection to Bumpa Built by {formatEndDate(activeHunt?.endDate)} to enter the Grand Prize drawing!
                </p>
              </div>
            )}
            
            <Button
              onClick={onClose}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              Continue Collecting
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto">
        <div className="text-center">
          <div className="bg-gradient-to-r from-amber-400 to-yellow-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
            <Trophy className="text-white h-10 w-10" />
          </div>
          
          <h2 className="font-display text-2xl text-gray-900 mb-2">Collection Complete!</h2>
          <p className="text-gray-600 mb-6">
            Congratulations! You've found all {nonExclusiveCount} items in the {activeHunt?.name || 'collection'} collection!
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
            <p className="text-blue-800 font-semibold text-sm">
              Processing your completion and sending confirmation email...
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}