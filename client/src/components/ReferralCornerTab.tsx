import { useState } from "react";
import { Gift } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ReferralShareContent } from "@/components/ReferralShareContent";

interface ReferralCornerTabProps {
  userId: number;
}

export default function ReferralCornerTab({ userId }: ReferralCornerTabProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      {/* Corner Tab - Fixed positioned like a book corner */}
      <div 
        className="fixed bottom-0 left-0 z-50 cursor-pointer group"
        onClick={() => setIsModalOpen(true)}
      >
        {/* Book corner fold effect - matches the reference image */}
        <div className="relative w-32 h-32">
          {/* Main triangular fold */}
          <div className="absolute bottom-0 left-0 w-0 h-0 border-l-[128px] border-l-transparent border-b-[128px] border-b-blue-600 group-hover:border-b-blue-700 transition-colors shadow-lg">
          </div>
          
          {/* Diagonal text along the fold */}
          <div className="absolute bottom-2 left-2 transform -rotate-45 origin-bottom-left">
            <div className="text-white font-bold text-sm tracking-wide whitespace-nowrap">
              TELL FRIENDS
            </div>
            <div className="text-white font-bold text-sm tracking-wide whitespace-nowrap -mt-1">
              WIN MORE
            </div>
          </div>
          
          {/* Small gift icon in corner */}
          <div className="absolute bottom-1 left-1 text-white">
            <Gift className="h-3 w-3" />
          </div>
        </div>
      </div>

      {/* Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5" />
              Refer Friends & Win More!
            </DialogTitle>
            <DialogDescription>
              Share your referral link with friends and earn bonus raffle entries when they join the scavenger hunt.
            </DialogDescription>
          </DialogHeader>
          
          <ReferralShareContent userId={userId} />
        </DialogContent>
      </Dialog>
    </>
  );
}