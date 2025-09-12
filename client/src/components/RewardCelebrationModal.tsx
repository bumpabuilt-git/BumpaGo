import { Dialog, DialogContent, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, Gift, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface RewardCelebrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLetsGo: () => void;
  rewardTypeName: string;
  isClaimed: boolean;
}

export default function RewardCelebrationModal({
  isOpen,
  onClose,
  onLetsGo,
  rewardTypeName,
  isClaimed
}: RewardCelebrationModalProps) {
  const handleLetsGo = () => {
    if (isClaimed) {
      onClose(); // Close everything if already claimed
    } else {
      onLetsGo(); // Show collection modal
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 z-[100] bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogContent 
          className={cn(
            "fixed left-[50%] top-[50%] z-[101] grid w-full max-w-md translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
            isClaimed ? "border-orange-200 bg-orange-50" : "border-green-200 bg-green-50"
          )}
          data-testid="reward-celebration-modal"
        >
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground"
            data-testid="button-close-reward-modal"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </button>

          <div className="flex flex-col items-center text-center space-y-4">
            <div className={cn(
              "w-16 h-16 rounded-full flex items-center justify-center",
              isClaimed ? "bg-orange-100" : "bg-green-100"
            )}>
              {isClaimed ? (
                <AlertTriangle className={cn("w-8 h-8", "text-orange-600")} />
              ) : (
                <Gift className={cn("w-8 h-8", "text-green-600")} />
              )}
            </div>

            <div className="space-y-2">
              <h2 className={cn(
                "text-2xl font-bold",
                isClaimed ? "text-orange-800" : "text-green-800"
              )} data-testid="reward-modal-title">
                {isClaimed ? "Already Claimed!" : "You've Won a Prize!"}
              </h2>
              
              <p className={cn(
                "text-lg font-medium",
                isClaimed ? "text-orange-700" : "text-green-700"
              )} data-testid="reward-type-name">
                {rewardTypeName}
              </p>

              <p className={cn(
                "text-sm",
                isClaimed ? "text-orange-600" : "text-green-600"
              )} data-testid="reward-modal-description">
                {isClaimed 
                  ? "This reward has already been claimed. You can still collect this item for your collection!"
                  : "Complete collecting this item to claim your prize!"
                }
              </p>
            </div>

            <Button
              onClick={handleLetsGo}
              className={cn(
                "w-full font-semibold",
                isClaimed 
                  ? "bg-orange-600 hover:bg-orange-700 text-white" 
                  : "bg-green-600 hover:bg-green-700 text-white"
              )}
              data-testid="button-lets-go"
            >
              {isClaimed ? "Continue Collecting" : "Let's Go!"}
            </Button>
          </div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}