import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";

interface CompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: number;
  huntId?: number | null;
}

export default function CompletionModal({ isOpen, onClose, profileId, huntId }: CompletionModalProps) {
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
              Bring your collection to Bumpa Built by {formatEndDate(activeHunt?.endDate)} to enter the Grand Prize drawing!
            </p>
          </div>
          
          <div className="space-y-3">
            <Button
              onClick={onClose}
              className="w-full bg-primary-500 hover:bg-primary-600 text-white"
            >
              Continue Collecting
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}