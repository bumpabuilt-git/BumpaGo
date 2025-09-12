import { Dialog, DialogContent, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, Gift, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface RewardRevealModalProps {
  isOpen: boolean;
  onClose: () => void;
  rewardTypeName: string;
  profileName: string;
}

export default function RewardRevealModal({
  isOpen,
  onClose,
  rewardTypeName,
  profileName
}: RewardRevealModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 z-[100] bg-black/20 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogContent 
          className="fixed left-[50%] top-[50%] z-[101] grid w-full max-w-md translate-x-[-50%] translate-y-[-50%] gap-4 border-4 border-purple-500 bg-white p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg"
          data-testid="reward-reveal-modal"
        >
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground"
            data-testid="button-close-reveal-modal"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </button>

          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-purple-100 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-purple-600" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-purple-800" data-testid="reveal-modal-title">
                Prize Revealed!
              </h2>
              
              <p className="text-lg font-medium text-purple-700" data-testid="revealed-reward-type">
                {rewardTypeName}
              </p>

              <p className="text-sm text-purple-600" data-testid="reveal-modal-description">
                {profileName} has claimed this reward!
              </p>
            </div>

            <Button
              onClick={onClose}
              className="w-full font-semibold bg-purple-600 hover:bg-purple-700 text-white"
              data-testid="button-claim-complete"
            >
              Awesome!
            </Button>
          </div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}