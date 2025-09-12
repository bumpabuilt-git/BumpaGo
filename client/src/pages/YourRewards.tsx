import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Gift, User, Calendar, Clock } from "lucide-react";
import { format } from "date-fns";

interface ClaimedReward {
  id: number;
  qrCodeFull: string;
  status: string;
  claimedAt: Date | null;
  expirationDate: Date | null;
  rewardName: string;
  rewardDescription: string;
  itemName: string;
  profileName: string;
}

export default function YourRewards() {
  const { user } = useAuth();

  // Get current user data to get the user ID
  const { data: currentUser } = useQuery({
    queryKey: [`/api/users/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  // Get user's claimed rewards
  const { data: claimedRewards = [], isLoading } = useQuery<ClaimedReward[]>({
    queryKey: [`/api/reward-instance/user-rewards/${currentUser?.id}`],
    enabled: !!currentUser?.id,
  });

  const formatDate = (date: Date | null) => {
    if (!date) return "No date";
    return format(new Date(date), "MMM d, yyyy 'at' h:mm a");
  };

  const isExpired = (expirationDate: Date | null) => {
    if (!expirationDate) return false;
    return new Date() > new Date(expirationDate);
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading your rewards...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3 mb-2">
            <Gift className="h-8 w-8 text-amber-600" />
            Your Rewards
          </h1>
          <p className="text-gray-600">
            View all the rewards you've collected during your scavenger hunt adventures.
          </p>
        </div>

        {claimedRewards.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Gift className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-700 mb-2">No Rewards Yet</h3>
              <p className="text-gray-500">
                You haven't claimed any rewards yet. Keep exploring and collecting items to earn rewards!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {claimedRewards.map((reward) => (
              <Card key={reward.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                <CardHeader className="bg-gradient-to-r from-amber-50 to-yellow-50 border-b">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Gift className="h-5 w-5 text-amber-600" />
                    {reward.rewardName}
                  </CardTitle>
                  <CardDescription>{reward.rewardDescription}</CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  {/* Item Information */}
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <span className="font-medium text-gray-700">From collecting:</span>
                    <span className="font-semibold text-gray-900">{reward.itemName}</span>
                  </div>

                  {/* Profile Information */}
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-gray-500" />
                    <span className="text-gray-600">Collected by:</span>
                    <span className="font-medium text-gray-900">{reward.profileName}</span>
                  </div>

                  {/* Claimed Date */}
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-gray-500" />
                    <span className="text-gray-600">Claimed:</span>
                    <span className="font-medium text-gray-900">
                      {formatDate(reward.claimedAt)}
                    </span>
                  </div>

                  {/* Expiration Date */}
                  {reward.expirationDate && (
                    <div className="flex items-center gap-2 text-sm">
                      <Clock className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">Expires:</span>
                      <span 
                        className={`font-medium ${
                          isExpired(reward.expirationDate) 
                            ? 'text-red-600' 
                            : 'text-gray-900'
                        }`}
                      >
                        {formatDate(reward.expirationDate)}
                      </span>
                    </div>
                  )}

                  {/* Status Badge */}
                  <div className="flex items-center justify-between pt-4 border-t">
                    <span className="text-sm text-gray-600">Status:</span>
                    <Badge 
                      variant={
                        reward.status === 'claimed' 
                          ? isExpired(reward.expirationDate) 
                            ? 'destructive' 
                            : 'default' 
                          : 'secondary'
                      }
                      data-testid={`badge-status-${reward.id}`}
                    >
                      {reward.status === 'claimed' && isExpired(reward.expirationDate)
                        ? 'Expired'
                        : reward.status === 'claimed'
                        ? 'Ready to Use'
                        : reward.status}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {claimedRewards.length > 0 && (
          <div className="mt-8 text-center text-sm text-gray-500">
            <p>You have collected {claimedRewards.length} reward{claimedRewards.length !== 1 ? 's' : ''}!</p>
          </div>
        )}
      </div>
    </Layout>
  );
}