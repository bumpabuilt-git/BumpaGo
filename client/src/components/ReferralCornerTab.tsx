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
        {/* Book corner fold effect - rotated triangle */}
        <div className="relative w-32 h-32">
          {/* Main triangular fold - white triangle with outline */}
          <div 
            className="absolute bottom-0 left-0 w-32 h-32 bg-white border border-gray-300 group-hover:bg-gray-50 transition-colors shadow-md"
            style={{
              clipPath: 'polygon(0% 100%, 100% 100%, 0% 0%)'
            }}
          >
          </div>
          
          {/* Diagonal text along the fold */}
          <div className="absolute bottom-12 left-6 transform rotate-45 origin-bottom-left">
            <div className="text-navy font-bold text-sm tracking-wide whitespace-nowrap">
              TELL FRIENDS
            </div>
            <div className="text-navy font-bold text-sm tracking-wide whitespace-nowrap -mt-1">
              WIN MORE
            </div>
          </div>
          
          {/* Small gift icon in corner */}
          <div className="absolute bottom-2 left-2 text-navy">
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