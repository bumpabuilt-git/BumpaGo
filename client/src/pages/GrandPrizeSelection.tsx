import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Trophy, Users, Ticket } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";
import { useLocation } from "wouter";

interface Hunt {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  startDate: Date | null;
  endDate: Date | null;
  hasGrandPrize: boolean;
  createdAt: Date;
}

interface EligibilityData {
  totalValidatedEntries: number;
  eligibleProfiles: number;
  totalEligibleEntries: number;
  profiles: {
    profileId: number;
    profileName: string;
    entryCount: number;
  }[];
}

interface Winner {
  id: number;
  huntId: number;
  userId: number;
  profileId: number;
  winningRaffleEntryId: string;
  totalEligibleEntries: number;
  selectionTimestamp: Date;
  selectedBy: number;
}

export default function GrandPrizeSelection() {
  const [, setLocation] = useLocation();
  const [selectedHuntId, setSelectedHuntId] = useState<string>("");
  const [isSelecting, setIsSelecting] = useState(false);
  const [winnerAnimation, setWinnerAnimation] = useState({
    isRunning: false,
    currentName: "",
    finalWinner: null as any,
    timestamp: 0
  });
  const [animationTick, setAnimationTick] = useState(0); // Force re-renders
  const [displayName, setDisplayName] = useState(""); // Separate state for display
  const { toast } = useToast();

  // Sync displayName with winnerAnimation.currentName to force re-renders
  useEffect(() => {
    if (winnerAnimation.isRunning && winnerAnimation.currentName) {
      setDisplayName(winnerAnimation.currentName);
    }
  }, [winnerAnimation.currentName, winnerAnimation.timestamp]);

  // Fetch hunts for the dropdown
  const { data: hunts, isLoading: huntsLoading } = useQuery({
    queryKey: ['/api/admin/hunts'],
  });

  // Fetch eligibility data for selected hunt
  const { data: eligibilityData, isLoading: eligibilityLoading } = useQuery({
    queryKey: [`/api/admin/grand-prize-eligibility/${selectedHuntId}`],
    enabled: !!selectedHuntId,
  });

  // Fetch existing winners for selected hunt
  const { data: existingWinners, isLoading: winnersLoading } = useQuery({
    queryKey: [`/api/admin/grand-prize-winners?huntId=${selectedHuntId}`],
    enabled: !!selectedHuntId,
  });

  // Filter hunts to only show those with grand prizes
  const huntsWithGrandPrizes = Array.isArray(hunts) 
    ? hunts.filter((hunt: Hunt) => hunt.hasGrandPrize === true)
    : [];

  // Mutation to select winner
  const selectWinnerMutation = useMutation({
    mutationFn: async (huntId: number) => {
      return apiRequest('POST', '/api/admin/grand-prize-winners/select', { huntId });
    },
    onSuccess: (data: any) => {
      console.log("Selection success data:", data);
      const winner = data.winner;
      
      if (!winner) {
        toast({
          title: "Selection Error",
          description: "No winner data received from server",
          variant: "destructive",
        });
        return;
      }
      
      const winnerProfile = eligibilityData?.profiles.find(p => p.profileId === winner.profileId);
      
      if (winnerProfile) {
        // Start the scrolling animation
        startWinnerAnimation(eligibilityData?.profiles || [], winnerProfile);
      } else {
        toast({
          title: "Profile Error",
          description: "Cannot find winner profile data",
          variant: "destructive",
        });
      }
      
      queryClient.invalidateQueries({ queryKey: [`/api/admin/grand-prize-winners?huntId=${selectedHuntId}`] });
    },
    onError: (error: any) => {
      toast({
        title: "Selection Failed",
        description: error.message || "Failed to select grand prize winner. Please try again.",
        variant: "destructive",
      });
      setIsSelecting(false);
    },
  });

  // Mutation to clear winner (for testing)
  const clearWinnerMutation = useMutation({
    mutationFn: async (huntId: number) => {
      return apiRequest('DELETE', `/api/admin/grand-prize-winners/${huntId}`, {});
    },
    onSuccess: (data: any) => {
      toast({
        title: "Winner Cleared",
        description: data.message || "Winner has been cleared successfully",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/admin/grand-prize-winners?huntId=${selectedHuntId}`] });
    },
    onError: (error: any) => {
      toast({
        title: "Clear Failed",
        description: error.message || "Failed to clear winner. Please try again.",
        variant: "destructive",
      });
    },
  });

  const startWinnerAnimation = (profiles: any[], finalWinner: any) => {
    console.log("Starting winner animation with", profiles.length, "profiles");
    setIsSelecting(true);
    
    let currentIndex = 0;
    
    // Start animation with first profile name immediately visible
    setWinnerAnimation({
      isRunning: true,
      currentName: profiles[0]?.profileName || "",
      finalWinner: null,
      timestamp: Date.now()
    });
    
    console.log("Initial animation state set, first name:", profiles[0]?.profileName);

    const animationDuration = 10000; // 10 seconds
    const initialSpeed = 1000; // Initial interval in ms (1 second - much slower start)
    const finalSpeed = 8000; // Final interval in ms (8 seconds - much slower end)
    let currentSpeed = initialSpeed;
    
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = elapsed / animationDuration;
      
      console.log(`Animation progress: ${(progress * 100).toFixed(1)}%`);
      
      if (progress >= 1) {
        // Animation complete - show final winner
        console.log("Animation complete, showing final winner:", finalWinner.profileName);
        setWinnerAnimation({
          isRunning: false,
          currentName: finalWinner.profileName,
          finalWinner: finalWinner,
          timestamp: Date.now()
        });
        setIsSelecting(false);
        
        toast({
          title: "Grand Prize Winner Selected!",
          description: `Congratulations to ${finalWinner.profileName}!`,
        });
        
        return;
      }
      
      // Update speed - gradually slow down towards the end
      const speedProgress = Math.min(progress * 1.5, 1);
      currentSpeed = initialSpeed + (finalSpeed - initialSpeed) * speedProgress;
      
      // Update current name - cycle through all profiles more frequently
      currentIndex = (currentIndex + 1) % profiles.length;
      const newName = profiles[currentIndex].profileName;
      console.log(`Updating to profile: ${newName} (index ${currentIndex})`);
      
      // Force state update with complete new object to ensure re-render
      setWinnerAnimation({
        isRunning: true,
        currentName: newName,
        finalWinner: null,
        timestamp: Date.now()
      });
      
      // Force component re-render
      setAnimationTick(prev => prev + 1);
      
      setTimeout(animate, currentSpeed);
    };
    
    // Start the animation after a brief delay to ensure UI is ready
    setTimeout(animate, 100);
  };

  const handleSelectWinner = () => {
    if (!selectedHuntId) return;
    
    selectWinnerMutation.mutate(Number(selectedHuntId));
  };

  const handleClearWinner = () => {
    if (!selectedHuntId) return;
    
    clearWinnerMutation.mutate(Number(selectedHuntId));
  };

  const selectedHunt = huntsWithGrandPrizes.find(h => h.id.toString() === selectedHuntId);
  const hasExistingWinner = existingWinners && existingWinners.length > 0;

  return (
    <AdminRoute>
      <Layout>
        <div className="p-6 max-w-4xl mx-auto">
          {/* Navigation Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={() => setLocation("/admin")}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Admin
              </Button>
              <div>
                <h1 className="text-2xl font-bold">Grand Prize Winner Selection</h1>
                <p className="text-gray-600">Select grand prize winners for completed collections</p>
              </div>
            </div>
          </div>

          {/* Hunt Selection */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                Select Collection
              </CardTitle>
              <CardDescription>
                Choose a collection with grand prizes to select a winner
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Collection</label>
                  <Select value={selectedHuntId} onValueChange={setSelectedHuntId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a collection..." />
                    </SelectTrigger>
                    <SelectContent>
                      {huntsWithGrandPrizes.map((hunt: Hunt) => (
                        <SelectItem key={hunt.id} value={hunt.id.toString()}>
                          {hunt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedHunt && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h3 className="font-medium text-blue-900">{selectedHunt.name}</h3>
                    <p className="text-blue-700 text-sm mt-1">{selectedHunt.description}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Existing Winner Display */}
          {hasExistingWinner && (
            <Card className="mb-6 border-green-200 bg-green-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-800">
                  <Trophy className="h-5 w-5" />
                  Grand Prize Winner Selected
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 p-6 bg-gradient-to-r from-green-100 to-emerald-100 rounded-lg border-2 border-green-300">
                  <div className="text-center">
                    <h3 className="text-2xl font-bold text-green-800 mb-4">🎉 Congratulations! 🎉</h3>
                    <div className="text-3xl font-bold text-green-900 mb-2">
                      {existingWinners[0]?.profileFirstName} {existingWinners[0]?.profileLastName}
                    </div>
                    <div className="text-lg text-green-700 mb-2">
                      Grand Prize Winner!
                    </div>
                    <div className="text-sm text-green-600">
                      User: {existingWinners[0]?.userEmail}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-green-600 text-center mb-4">
                  Selected on: {new Date(existingWinners[0].selectionTimestamp).toLocaleDateString()} at {new Date(existingWinners[0].selectionTimestamp).toLocaleTimeString()}
                </p>
                
                {/* Clear Winner Button for Testing */}
                <div className="flex justify-center">
                  <Button
                    onClick={handleClearWinner}
                    disabled={clearWinnerMutation.isPending}
                    variant="outline"
                    className="border-red-300 text-red-600 hover:bg-red-50"
                  >
                    {clearWinnerMutation.isPending ? "Clearing..." : "Clear Winner (Testing)"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Eligibility Information */}
          {selectedHuntId && eligibilityData && !hasExistingWinner && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Eligibility Information
                </CardTitle>
                <CardDescription>
                  Overview of eligible profiles and raffle entries
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">{eligibilityData.eligibleProfiles}</div>
                    <div className="text-sm text-gray-600">Eligible Profiles</div>
                  </div>
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">{eligibilityData.totalEligibleEntries}</div>
                    <div className="text-sm text-gray-600">Total Raffle Entries</div>
                  </div>
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">
                      {eligibilityData.totalEligibleEntries > 0 ? Math.round((1 / eligibilityData.totalEligibleEntries) * 100 * 100) / 100 : 0}%
                    </div>
                    <div className="text-sm text-gray-600">Chance per Entry</div>
                  </div>
                </div>

                {eligibilityData.profiles.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-3">Eligible Profiles:</h4>
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {eligibilityData.profiles.map((profile) => (
                        <div key={profile.profileId} className="p-3 bg-white rounded border">
                          <div className="flex justify-between items-start">
                            <span className="font-medium">{profile.profileName}</span>
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <Ticket className="h-4 w-4" />
                              {profile.entryCount} {profile.entryCount === 1 ? 'entry' : 'entries'}
                            </div>
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {profile.entryTypeDisplay}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Winner Selection */}
          {selectedHuntId && eligibilityData && !hasExistingWinner && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5" />
                  Winner Selection
                </CardTitle>
                <CardDescription>
                  Click to randomly select the grand prize winner
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Winner Animation Display */}
                {winnerAnimation.isRunning && (
                  <div key={`animation-${animationTick}`} className="mb-6 p-8 bg-gradient-to-r from-yellow-100 to-orange-100 rounded-lg border-2 border-yellow-300">
                    <div className="text-center">
                      <h3 className="text-2xl font-bold text-yellow-800 mb-4">Selecting Winner...</h3>
                      <div key={`name-${animationTick}`} className="text-4xl font-bold text-yellow-900 min-h-[3rem] flex items-center justify-center animate-pulse bg-white rounded p-2 shadow-md">
                        {displayName || winnerAnimation.currentName || "Loading..."}
                      </div>
                      <div className="mt-4">
                        <div className="animate-spin h-8 w-8 border-4 border-yellow-600 border-t-transparent rounded-full mx-auto"></div>
                      </div>
                      <div className="mt-2 text-sm text-yellow-700">
                        Animation tick: {animationTick}
                      </div>
                    </div>
                  </div>
                )}

                {/* Final Winner Display */}
                {winnerAnimation.finalWinner && !winnerAnimation.isRunning && (
                  <div className="mb-6 p-8 bg-gradient-to-r from-green-100 to-emerald-100 rounded-lg border-2 border-green-300">
                    <div className="text-center">
                      <h3 className="text-2xl font-bold text-green-800 mb-4">🎉 Congratulations! 🎉</h3>
                      <div className="text-4xl font-bold text-green-900 mb-2">
                        {winnerAnimation.finalWinner.profileName}
                      </div>
                      <div className="text-lg text-green-700">
                        Grand Prize Winner!
                      </div>
                    </div>
                  </div>
                )}

                {/* Selection Button */}
                {eligibilityData.eligibleProfiles > 0 ? (
                  <Button
                    onClick={handleSelectWinner}
                    disabled={isSelecting || selectWinnerMutation.isPending}
                    className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600 text-white font-bold py-4 text-lg"
                  >
                    {isSelecting ? "Selecting Winner..." : "Select Grand Prize Winner"}
                  </Button>
                ) : (
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-gray-600">No eligible profiles found for this collection.</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Profiles must have validated collection completion entries to be eligible.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </Layout>
    </AdminRoute>
  );
}