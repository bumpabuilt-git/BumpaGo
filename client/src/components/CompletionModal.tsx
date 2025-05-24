import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Trophy, Mail, Share2 } from "lucide-react";

interface CompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: number;
}

export default function CompletionModal({ isOpen, onClose, profileId }: CompletionModalProps) {
  const { toast } = useToast();
  const [rewardCode, setRewardCode] = useState<string>("");

  const completionMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/hunt/complete", { profileId });
    },
    onSuccess: async (response) => {
      const data = await response.json();
      setRewardCode(data.rewardCode);
      
      toast({
        title: "Hunt Completed!",
        description: "Your reward email has been sent!",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to process completion. Please contact support.",
        variant: "destructive",
      });
    },
  });

  const handleComplete = () => {
    completionMutation.mutate();
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "I completed the Bumpa Built Scavenger Hunt!",
          text: "Just completed all 8 construction challenges in the Bumpa Built hunt! 🏗️",
          url: window.location.origin,
        });
      } catch (error) {
        // User cancelled or share failed
      }
    } else {
      // Fallback - copy to clipboard
      const shareText = "Just completed the Bumpa Built Scavenger Hunt! 🏗️ Join the construction adventure at " + window.location.origin;
      await navigator.clipboard.writeText(shareText);
      
      toast({
        title: "Copied to clipboard!",
        description: "Share text has been copied to your clipboard.",
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto">
        <div className="text-center">
          <div className="bg-gradient-to-r from-amber-400 to-yellow-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
            <Trophy className="text-white h-10 w-10" />
          </div>
          
          <h2 className="font-display text-2xl text-gray-900 mb-2">Hunt Complete!</h2>
          <p className="text-gray-600 mb-6">
            Congratulations! You've found all 8 construction items. Your reward is on the way!
          </p>
          
          {rewardCode ? (
            <Badge className="bg-amber-50 border border-amber-200 text-amber-800 text-lg py-2 px-4 mb-6">
              Reward Code: {rewardCode}
            </Badge>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
              <p className="text-amber-800 font-semibold mb-2">Get Your Reward!</p>
              <Button 
                onClick={handleComplete}
                disabled={completionMutation.isPending}
                className="bg-amber-500 hover:bg-amber-600 text-white"
              >
                <Mail className="mr-2 h-4 w-4" />
                {completionMutation.isPending ? "Processing..." : "Send Reward Email"}
              </Button>
            </div>
          )}
          
          <div className="space-y-3">
            <Button
              onClick={handleShare}
              className="w-full bg-primary-500 hover:bg-primary-600 text-white"
            >
              <Share2 className="mr-2 h-4 w-4" />
              Share Achievement
            </Button>
            <Button
              onClick={onClose}
              variant="outline"
              className="w-full"
            >
              Continue Hunting
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
