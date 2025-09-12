import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Search, CheckCircle, Gift, User, Mail, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Layout from "@/components/Layout";
import ModeratorRoute from "@/components/ModeratorRoute";
import { formatDateET } from "@/lib/dateUtils";

interface RewardInstance {
  id: number;
  qrCodeFull: string;
  status: string;
  claimedAt: string | null; // API returns ISO strings, not Date objects
  expirationDate: string | null; // API returns ISO strings, not Date objects
  rewardName: string;
  rewardDescription: string;
  itemName: string;
  profileName: string;
  userEmail: string;
  userId: number | null;
  profileId: number | null;
}

export default function RedeemRewards() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [emailFilter, setEmailFilter] = useState("");

  // Get all reward instances
  const { data: allRewards = [], isLoading, error, refetch } = useQuery<RewardInstance[]>({
    queryKey: ["/api/admin/reward-instances/all"],
    staleTime: 0,
    gcTime: 0
  });

  // Redeem mutation
  const redeemMutation = useMutation({
    mutationFn: (rewardId: number) => apiRequest("PUT", `/api/admin/reward-instances/${rewardId}/redeem`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances/all"] });
      toast({ title: "Reward redeemed successfully" });
      refetch();
    },
    onError: (error: any) => {
      toast({ 
        title: "Error redeeming reward", 
        description: error.message || "Unknown error",
        variant: "destructive" 
      });
    }
  });

  // Filter rewards by email (exclude "Not claimed" entries when filtering by email)
  const filteredRewards = allRewards.filter(reward => 
    emailFilter === "" || (
      reward.userEmail !== "Not claimed" && 
      reward.userEmail.toLowerCase().includes(emailFilter.toLowerCase())
    )
  );

  const formatDate = (date: string | null) => {
    if (!date) return "No date";
    return formatDateET(date, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const isExpired = (expirationDate: string | null) => {
    if (!expirationDate) return false;
    return new Date() > new Date(expirationDate);
  };

  const handleRedeem = (rewardId: number) => {
    redeemMutation.mutate(rewardId);
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      unclaimed: { 
        color: "bg-gray-100 text-gray-700 border-gray-300",
        label: "Unclaimed"
      },
      claimed: { 
        color: "bg-blue-100 text-blue-700 border-blue-300",
        label: "Claimed"
      },
      redeemed: { 
        color: "bg-green-100 text-green-700 border-green-300",
        label: "Redeemed"
      },
      void: { 
        color: "bg-red-100 text-red-700 border-red-300",
        label: "Void"
      }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.unclaimed;
    
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full border ${config.color}`}>
        {config.label}
      </span>
    );
  };

  if (isLoading) {
    return (
      <ModeratorRoute>
        <Layout>
          <div className="container mx-auto px-4 py-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading claimed rewards...</p>
            </div>
          </div>
        </Layout>
      </ModeratorRoute>
    );
  }

  if (error) {
    return (
      <ModeratorRoute>
        <Layout>
          <div className="container mx-auto px-4 py-8">
            <div className="mb-6">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation("/admin")}
                className="text-navy hover:bg-navy/10"
                data-testid="button-back-to-admin"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Admin
              </Button>
            </div>
            <Card className="text-center py-12">
              <CardContent>
                <div className="text-red-500 mb-4">
                  <Gift className="h-16 w-16 mx-auto mb-4" />
                </div>
                <h3 className="text-xl font-semibold text-gray-700 mb-2">Error Loading Rewards</h3>
                <p className="text-gray-500 mb-4">
                  Failed to load claimed rewards. Please try again.
                </p>
                <Button onClick={() => refetch()} data-testid="button-retry">
                  Try Again
                </Button>
              </CardContent>
            </Card>
          </div>
        </Layout>
      </ModeratorRoute>
    );
  }

  return (
    <ModeratorRoute>
      <Layout>
        <div className="container mx-auto px-4 py-8">
          {/* Header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10"
              data-testid="button-back-to-admin"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3 mb-2">
              <Gift className="h-8 w-8 text-green-600" />
              Redeem Rewards
            </h1>
            <p className="text-gray-600">
              View all reward instances and redeem claimed rewards for users.
            </p>
          </div>

          {/* Search Bar */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Search className="h-5 w-5" />
                Filter by Email
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <Input
                    placeholder="Enter user email to filter..."
                    value={emailFilter}
                    onChange={(e) => setEmailFilter(e.target.value)}
                    data-testid="input-email-filter"
                  />
                </div>
                {emailFilter && (
                  <Button
                    variant="outline"
                    onClick={() => setEmailFilter("")}
                    data-testid="button-clear-filter"
                  >
                    Clear Filter
                  </Button>
                )}
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Showing {filteredRewards.length} of {allRewards.length} reward instances
              </p>
            </CardContent>
          </Card>

          {/* Rewards List */}
          {filteredRewards.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <Gift className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">
                  {emailFilter ? "No Matching Rewards" : "No Reward Instances"}
                </h3>
                <p className="text-gray-500">
                  {emailFilter 
                    ? `No claimed rewards found for email containing "${emailFilter}".`
                    : "There are no claimed rewards available for redemption yet."
                  }
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredRewards.map((reward) => (
                <Card key={reward.id} className="overflow-hidden">
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-center">
                      {/* Reward Info */}
                      <div className="lg:col-span-2">
                        <div className="space-y-2">
                          <h3 className="font-semibold text-lg text-gray-900 flex items-center gap-2">
                            <Gift className="h-5 w-5 text-amber-600" />
                            {reward.rewardName}
                          </h3>
                          <p className="text-gray-600 text-sm">{reward.rewardDescription}</p>
                          <div className="flex items-center gap-2 text-sm text-gray-500">
                            <span className="font-medium">From collecting:</span>
                            <span className="font-semibold text-gray-700">{reward.itemName}</span>
                          </div>
                        </div>
                      </div>

                      {/* User Info */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <Mail className="h-4 w-4 text-gray-500" />
                          <span className="font-medium text-gray-900">{reward.userEmail}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-600">{reward.profileName}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Calendar className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-600">
                            {reward.claimedAt ? `Claimed: ${formatDate(reward.claimedAt)}` : "Not claimed yet"}
                          </span>
                        </div>
                        {reward.expirationDate && (
                          <div className="text-sm">
                            <span className="text-gray-500">Expires: </span>
                            <span 
                              className={`font-medium ${
                                isExpired(reward.expirationDate) 
                                  ? 'text-red-600' 
                                  : 'text-gray-700'
                              }`}
                            >
                              {formatDate(reward.expirationDate)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Status & Action */}
                      <div className="flex flex-col items-center gap-3">
                        {getStatusBadge(reward.status)}
                        
                        {reward.status === 'claimed' && (
                          <Button
                            onClick={() => handleRedeem(reward.id)}
                            disabled={redeemMutation.isPending || isExpired(reward.expirationDate)}
                            className="bg-green-600 hover:bg-green-700 text-white"
                            data-testid={`button-redeem-${reward.id}`}
                          >
                            {redeemMutation.isPending ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                Redeeming...
                              </>
                            ) : (
                              <>
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Redeem
                              </>
                            )}
                          </Button>
                        )}
                        
                        {reward.status === 'redeemed' && (
                          <div className="text-center">
                            <CheckCircle className="h-6 w-6 text-green-600 mx-auto mb-1" />
                            <span className="text-sm text-green-600 font-medium">Redeemed</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </Layout>
    </ModeratorRoute>
  );
}