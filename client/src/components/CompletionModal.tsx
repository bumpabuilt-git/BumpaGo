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
  const [rewardCode, setRewardCode] = useState<string>("");
  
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
  
  // Calculate non-exclusive items count for this specific hunt
  const huntItems = items?.filter?.((item: any) => item.huntId === activeHunt?.id) || [];
  const nonExclusiveItems = huntItems.filter((item: any) => !item.isExclusive);
  const nonExclusiveCount = nonExclusiveItems.length;

  console.log('CompletionModal - huntId:', huntId);
  console.log('CompletionModal - activeHunt:', activeHunt);
  console.log('CompletionModal - nonExclusiveCount:', nonExclusiveCount);

  // Hunt completion mutation
  const completeHuntMutation = useMutation({
    mutationFn: async () => {
      console.log('mutationFn called with:', { profileId, huntId: activeHunt?.id });
      try {
        const response = await apiRequest('POST', '/api/hunt/complete', {
          profileId: profileId,
          huntId: activeHunt?.id
        });
        console.log('API response received:', response);
        const jsonData = await response.json();
        console.log('JSON data:', jsonData);
        return jsonData;
      } catch (error) {
        console.error('Error in mutationFn:', error);
        throw error;
      }
    },
    onSuccess: (data) => {
      console.log('onSuccess called with:', data);
      setRewardCode(data.rewardCode);
      setIsCompleted(true);
      toast({
        title: "Collection Complete!",
        description: `Congratulations! Collection completion email has been sent automatically.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/hunt/completions"] });
    },
    onError: (error: any) => {
      console.error('onError called with:', error);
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
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  // Auto-trigger hunt completion when modal opens
  useEffect(() => {
    if (isOpen && !isCompleted && profileId && activeHunt?.id && !completeHuntMutation.isPending) {
      console.log('Auto-triggering hunt completion - profileId:', profileId, 'huntId:', activeHunt?.id);
      completeHuntMutation.mutate();
    }
  }, [isOpen, profileId, activeHunt?.id, isCompleted, completeHuntMutation]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsCompleted(false);
      setRewardCode("");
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
            
            <h2 className="font-display text-2xl text-gray-900 mb-2">Processing Collection...</h2>
            <p className="text-gray-600 mb-6">
              Generating your reward code and sending confirmation email...
            </p>
            
            <div className="flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (isCompleted && rewardCode) {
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
            
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4">
              <p className="text-green-800 font-semibold text-sm mb-2">
                ✅ Confirmation email sent automatically
              </p>
              <p className="text-green-700 text-sm">
                Your reward code: <span className="font-mono font-bold">{rewardCode}</span>
              </p>
            </div>
            
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
              <p className="text-blue-800 font-semibold text-sm">
                Bring your collection to Bumpa Built by {formatEndDate(activeHunt?.endDate)} to enter the Grand Prize drawing!
              </p>
            </div>
            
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