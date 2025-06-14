import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/Layout";
import { useAuth } from "@/contexts/AuthContext";
import { Bell, Settings } from "lucide-react";

interface EmailPreferences {
  itemCollectionConfirmation: boolean;
  collectionCompletion: boolean;
  exclusiveItemReleases: boolean;
  newCollectionReleased: boolean;
  leaderboardUpdates: boolean;
  announcements: boolean;
}

interface User {
  id: number;
  email: string;
  emailPreferences: EmailPreferences;
}

export function Preferences() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: userData, isLoading } = useQuery<User>({
    queryKey: [`/api/users/${user?.uid}`],
    enabled: !!user?.uid,
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: async (preferences: EmailPreferences) => {
      const response = await fetch(`/api/users/${user?.uid}/preferences`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailPreferences: preferences }),
      });
      if (!response.ok) throw new Error('Failed to update preferences');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Preferences Updated",
        description: "Your email notification preferences have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.uid}`] });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update preferences. Please try again.",
      });
    },
  });

  const handlePreferenceChange = (key: keyof EmailPreferences, value: boolean) => {
    if (!userData?.emailPreferences) return;
    
    const updatedPreferences = {
      ...userData.emailPreferences,
      [key]: value,
    };
    
    updatePreferencesMutation.mutate(updatedPreferences);
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">Loading preferences...</div>
        </div>
      </Layout>
    );
  }

  const preferences = userData?.emailPreferences || {
    itemCollectionConfirmation: true,
    collectionCompletion: true,
    exclusiveItemReleases: true,
    newCollectionReleased: true,
    leaderboardUpdates: true,
    announcements: true,
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="flex items-center gap-3 mb-8">
          <Settings className="h-8 w-8 text-navy" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Preferences</h1>
            <p className="text-gray-600 mt-1">Manage your account settings and notifications</p>
          </div>
        </div>

        {/* Account Information */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-600">Email Address</Label>
              <p className="text-base font-medium text-gray-900">{userData?.email || 'Not available'}</p>
            </div>
          </CardContent>
        </Card>

        {/* Email Notifications Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Email Notifications
            </CardTitle>
            <CardDescription>
              Choose which email notifications you'd like to receive from BumpaGo
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            
            {/* Item Collection Confirmation */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="itemCollectionConfirmation" className="text-base font-medium">
                  Item Collection Confirmation
                </Label>
                <p className="text-sm text-gray-600">
                  Get notified when you successfully collect a new item
                </p>
              </div>
              <Switch
                id="itemCollectionConfirmation"
                checked={preferences.itemCollectionConfirmation}
                onCheckedChange={(checked) => handlePreferenceChange('itemCollectionConfirmation', checked)}
                disabled={updatePreferencesMutation.isPending}
              />
            </div>

            <Separator />

            {/* Collection Completion */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="collectionCompletion" className="text-base font-medium">
                  Collection Completion
                </Label>
                <p className="text-sm text-gray-600">
                  Get notified when you complete a collection or hunt
                </p>
              </div>
              <Switch
                id="collectionCompletion"
                checked={preferences.collectionCompletion}
                onCheckedChange={(checked) => handlePreferenceChange('collectionCompletion', checked)}
                disabled={updatePreferencesMutation.isPending}
              />
            </div>

            <Separator />

            {/* Exclusive Item Releases */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="exclusiveItemReleases" className="text-base font-medium">
                  Exclusive Item Releases
                </Label>
                <p className="text-sm text-gray-600">
                  Be the first to know about limited edition and exclusive items
                </p>
              </div>
              <Switch
                id="exclusiveItemReleases"
                checked={preferences.exclusiveItemReleases}
                onCheckedChange={(checked) => handlePreferenceChange('exclusiveItemReleases', checked)}
                disabled={updatePreferencesMutation.isPending}
              />
            </div>

            <Separator />

            {/* New Collection Released */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="newCollectionReleased" className="text-base font-medium">
                  New Collection Released
                </Label>
                <p className="text-sm text-gray-600">
                  Get notified when new hunts and collections become available
                </p>
              </div>
              <Switch
                id="newCollectionReleased"
                checked={preferences.newCollectionReleased}
                onCheckedChange={(checked) => handlePreferenceChange('newCollectionReleased', checked)}
                disabled={updatePreferencesMutation.isPending}
              />
            </div>

            <Separator />

            {/* Leaderboard Updates */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="leaderboardUpdates" className="text-base font-medium">
                  Leaderboard Updates
                </Label>
                <p className="text-sm text-gray-600">
                  Get weekly updates about your ranking and achievements
                </p>
              </div>
              <Switch
                id="leaderboardUpdates"
                checked={preferences.leaderboardUpdates}
                onCheckedChange={(checked) => handlePreferenceChange('leaderboardUpdates', checked)}
                disabled={updatePreferencesMutation.isPending}
              />
            </div>

            <Separator />

            {/* Announcements */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="announcements" className="text-base font-medium">
                  Announcements
                </Label>
                <p className="text-sm text-gray-600">
                  Receive important announcements and updates from BumpaGo
                </p>
              </div>
              <Switch
                id="announcements"
                checked={preferences.announcements}
                onCheckedChange={(checked) => handlePreferenceChange('announcements', checked)}
                disabled={updatePreferencesMutation.isPending}
              />
            </div>

          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}