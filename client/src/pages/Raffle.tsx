import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Gift, Dice1 } from "lucide-react";

export default function Raffle() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDrawing, setIsDrawing] = useState(false);

  const { data: raffleStats } = useQuery({
    queryKey: ["/api/raffle/stats"],
  });

  const { data: previousWinners } = useQuery({
    queryKey: ["/api/raffle/winners"],
  });

  const runRaffleMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/raffle/draw", {});
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["/api/raffle/winners"] });
      queryClient.invalidateQueries({ queryKey: ["/api/raffle/stats"] });
      
      response.json().then((data) => {
        toast({
          title: "Winner Selected!",
          description: `${data.winner.firstName} ${data.winner.lastName} has won with ${data.totalEntries} entries!`,
        });
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to run raffle. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleRunRaffle = async () => {
    setIsDrawing(true);
    
    // Add some visual drama
    setTimeout(() => {
      runRaffleMutation.mutate();
      setIsDrawing(false);
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="px-4 py-4">
          <h1 className="text-xl font-semibold text-gray-900">Raffle Management</h1>
          <p className="text-sm text-gray-500">Select winners from completed hunters</p>
        </div>
      </header>

      <div className="p-4 space-y-6">
        {/* Raffle Stats */}
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-primary-600">
                {raffleStats?.completedHunters || 0}
              </p>
              <p className="text-sm text-gray-600">Completed Hunters</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-emerald-600">
                {raffleStats?.totalEntries || 0}
              </p>
              <p className="text-sm text-gray-600">Total Entries</p>
            </CardContent>
          </Card>
        </div>

        {/* Run Raffle */}
        <Card>
          <CardContent className="p-6 text-center">
            <Gift className="text-primary-600 h-16 w-16 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Ready to Draw Winner?</h2>
            <p className="text-gray-600 mb-6">
              All hunters with bonus entries from social shares will have increased chances.
            </p>
            
            <Button
              onClick={handleRunRaffle}
              disabled={isDrawing || runRaffleMutation.isPending}
              className="bg-gradient-to-r from-primary-500 to-purple-600 hover:from-primary-600 hover:to-purple-700 text-white px-8 py-4 h-auto text-lg font-semibold transform hover:scale-105 transition-all duration-200"
            >
              {isDrawing ? (
                <>
                  <div className="animate-spin mr-2">
                    <Dice1 className="h-6 w-6" />
                  </div>
                  Drawing Winner...
                </>
              ) : (
                <>
                  <Dice1 className="mr-2 h-6 w-6" />
                  Draw Winner
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Previous Winners */}
        <Card>
          <div className="p-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Previous Winners</h3>
          </div>
          
          {previousWinners?.length === 0 ? (
            <CardContent className="p-8 text-center">
              <p className="text-gray-600">No winners yet. Run your first raffle!</p>
            </CardContent>
          ) : (
            <div className="divide-y divide-gray-200">
              {previousWinners?.map((winner: any) => (
                <div key={winner.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">
                      {winner.profile?.firstName} {winner.profile?.lastName}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(winner.drawnAt).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-emerald-600">{winner.prize}</p>
                    <p className="text-xs text-gray-500">
                      {winner.totalEntries} entries ({winner.bonusEntries} bonus)
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
