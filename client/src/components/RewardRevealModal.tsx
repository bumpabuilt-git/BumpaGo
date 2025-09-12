import { Dialog, DialogContent, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, Gift, Sparkles, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateET } from "@/lib/dateUtils";

interface RewardRevealModalProps {
  isOpen: boolean;
  onClose: () => void;
  rewardTypeName: string;
  rewardDescription?: string;
  expirationDate?: Date | null;
}

export default function RewardRevealModal({
  isOpen,
  onClose,
  rewardTypeName,
  rewardDescription,
  expirationDate
}: RewardRevealModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 z-[110] bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogContent 
          className="fixed left-[50%] top-[50%] z-[111] grid w-full max-w-md translate-x-[-50%] translate-y-[-50%] gap-6 border-4 border-yellow-400 bg-gradient-to-br from-yellow-50 to-amber-50 p-6 shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg"
          data-testid="reward-reveal-modal"
        >
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none"
            data-testid="button-close-reward-reveal"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </button>

          <div className="flex flex-col items-center text-center space-y-6">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center shadow-lg">
                <Gift className="w-10 h-10 text-white" />
              </div>
              <Sparkles className="absolute -top-2 -right-2 w-6 h-6 text-yellow-500 animate-pulse" />
              <Sparkles className="absolute -bottom-1 -left-2 w-4 h-4 text-amber-500 animate-pulse delay-300" />
            </div>

            <div className="space-y-3">
              <h2 className="text-3xl font-bold text-amber-800 animate-bounce" data-testid="reward-reveal-title">
                🎉 Congratulations! 🎉
              </h2>
              
              <p className="text-lg font-semibold text-amber-700" data-testid="reward-reveal-subtitle">
                You've won:
              </p>

              <div className="bg-white/70 rounded-lg p-4 border-2 border-yellow-300">
                <p className="text-xl font-bold text-amber-800" data-testid="reward-reveal-name">
                  {rewardTypeName}
                </p>
                {rewardDescription && (
                  <p className="text-sm text-amber-600 mt-2" data-testid="reward-reveal-description">
                    {rewardDescription}
                  </p>
                )}
                {expirationDate && (
                  <div className="flex items-center justify-center gap-1 mt-3 text-amber-700">
                    <Clock className="w-4 h-4" />
                    <span className="text-sm font-medium" data-testid="reward-reveal-expiration">
                      Expires: {formatDateET(expirationDate, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                )}
              </div>

              <p className="text-sm text-amber-600" data-testid="reward-reveal-instructions">
                Your reward has been automatically claimed and will be processed shortly!
              </p>
            </div>

            <Button
              onClick={onClose}
              className="w-full font-semibold bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-white shadow-lg transform transition-transform hover:scale-105"
              data-testid="button-awesome"
            >
              Awesome! 🎊
            </Button>
          </div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}