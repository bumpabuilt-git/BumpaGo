import { useState } from "react";
import { Gift } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
        className="fixed bottom-0 left-0 z-50 cursor-pointer transform origin-bottom-left"
        onClick={() => setIsModalOpen(true)}
      >
        {/* Book corner fold effect */}
        <div className="relative">
          {/* Main corner triangle */}
          <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-blue-700 relative transform rotate-45 translate-x-7 translate-y-7 shadow-lg hover:from-blue-700 hover:to-blue-800 transition-colors">
            {/* Inner corner for depth */}
            <div className="absolute inset-1 bg-gradient-to-br from-blue-500 to-blue-600"></div>
          </div>
          
          {/* Text content - positioned over the corner */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-xs font-medium transform -rotate-45 translate-x-2 translate-y-2">
            <Gift className="h-4 w-4 mb-1" />
            <div className="text-center leading-tight">
              <div>Tell Friends</div>
              <div>Win More</div>
            </div>
          </div>
          
          {/* Hover effect overlay */}
          <div className="absolute inset-0 bg-white/10 opacity-0 hover:opacity-100 transition-opacity rounded-br-lg"></div>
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
          </DialogHeader>
          
          <ReferralShareContent userId={userId} />
        </DialogContent>
      </Dialog>
    </>
  );
}