import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/Layout";
import { useAuth } from "@/contexts/AuthContext";
import { reauthenticateUser, updateUserEmail } from "@/lib/firebase";
import { Bell, Settings, ShieldCheck, UserX, Mail, Edit3, X, Check } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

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
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [guestEmail, setGuestEmail] = useState<string | null>(null);
  
  // Email change state
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");

  // Check for token and email in URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    const email = urlParams.get('email');
    
    console.log('Preferences: Checking URL parameters');
    console.log('Token present:', !!token);
    console.log('Email present:', !!email);
    
    if (token && email) {
      console.log('Preferences: Entering guest mode');
      setIsGuestMode(true);
      setGuestToken(token);
      setGuestEmail(email);
    } else {
      console.log('Preferences: No valid token/email, staying in auth mode');
    }
  }, []);

  // Query for authenticated users
  const { data: userData, isLoading: isLoadingAuth } = useQuery<User>({
    queryKey: [`/api/users/${user?.uid}`],
    enabled: !!user?.uid && !isGuestMode,
  });

  // Query for guest users with token
  const { data: guestData, isLoading: isLoadingGuest, error: guestError } = useQuery({
    queryKey: [`/api/guest-preferences`, guestToken, guestEmail],
    queryFn: async () => {
      console.log('Guest preferences query - token:', guestToken ? 'present' : 'missing');
      console.log('Guest preferences query - email:', guestEmail);
      
      const response = await fetch(`/api/guest-preferences?token=${encodeURIComponent(guestToken!)}&email=${encodeURIComponent(guestEmail!)}`);
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Guest preferences fetch error:', response.status, errorText);
        throw new Error(`Failed to load preferences: ${response.status}`);
      }
      const data = await response.json();
      console.log('Guest preferences data loaded:', data);
      return data;
    },
    enabled: isGuestMode && !!guestToken && !!guestEmail,
    retry: false,
  });

  const isLoading = isGuestMode ? isLoadingGuest : isLoadingAuth;

  // Mutation for authenticated users
  const updateAuthPreferencesMutation = useMutation({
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

  // Mutation for guest users
  const updateGuestPreferencesMutation = useMutation({
    mutationFn: async (preferences: EmailPreferences) => {
      const response = await fetch(`/api/guest-preferences`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          token: guestToken,
          email: guestEmail,
          emailPreferences: preferences 
        }),
      });
      if (!response.ok) throw new Error('Failed to update preferences');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Preferences Updated",
        description: "Your email notification preferences have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/guest-preferences`, guestToken, guestEmail] });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update preferences. Please try again.",
      });
    },
  });

  // Email change mutation
  const changeEmailMutation = useMutation({
    mutationFn: async ({ userId, newEmail, currentPassword }: { userId: number; newEmail: string; currentPassword: string }) => {
      // First, reauthenticate with Firebase Auth
      console.log("Step 1: Reauthenticating with Firebase Auth...");
      await reauthenticateUser(currentPassword);
      
      // Send verification email to new address (Firebase will handle the verification)
      console.log("Step 2: Sending verification email to new address...");
      await updateUserEmail(newEmail);
      
      // Note: Database update will happen after user clicks verification link
      // Firebase will automatically update the email in their system after verification
      return { message: "Verification email sent" };
    },
    onSuccess: () => {
      toast({
        title: "Verification Email Sent",
        description: `Please check your email at ${newEmail} and click the verification link to complete the email change. Your account will remain accessible with your current email until verification is complete.`,
      });
      setIsEditingEmail(false);
      setNewEmail("");
      setCurrentPassword("");
    },
    onError: (error: any) => {
      console.error("Email change error:", error);
      let errorMessage = "Please check your current password and try again.";
      
      if (error?.code === "auth/invalid-email") {
        errorMessage = "The email address is not valid.";
      } else if (error?.code === "auth/email-already-in-use") {
        errorMessage = "This email address is already in use by another account.";
      } else if (error?.code === "auth/requires-recent-login") {
        errorMessage = "Please sign out and sign back in, then try again.";
      } else if (error?.code === "auth/wrong-password") {
        errorMessage = "The current password is incorrect.";
      }
      
      toast({
        variant: "destructive",
        title: "Failed to Send Verification Email",
        description: errorMessage,
      });
    },
  });

  const updatePreferencesMutation = isGuestMode ? updateGuestPreferencesMutation : updateAuthPreferencesMutation;

  const handlePreferenceChange = (key: keyof EmailPreferences, value: boolean) => {
    const currentData = isGuestMode ? guestData : userData;
    if (!currentData?.emailPreferences) return;
    
    const updatedPreferences = {
      ...currentData.emailPreferences,
      [key]: value,
    };
    
    updatePreferencesMutation.mutate(updatedPreferences);
  };

  const handleStartEmailEdit = () => {
    setIsEditingEmail(true);
    setNewEmail(currentData?.email || "");
    setCurrentPassword("");
  };

  const handleCancelEmailEdit = () => {
    setIsEditingEmail(false);
    setNewEmail("");
    setCurrentPassword("");
  };

  const handleSubmitEmailChange = () => {
    if (!userData?.id || !newEmail || !currentPassword) return;
    
    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      toast({
        variant: "destructive",
        title: "Invalid Email",
        description: "Please enter a valid email address.",
      });
      return;
    }

    if (newEmail === currentData?.email) {
      toast({
        variant: "destructive",
        title: "No Change",
        description: "The new email is the same as your current email.",
      });
      return;
    }

    changeEmailMutation.mutate({
      userId: userData.id,
      newEmail,
      currentPassword
    });
  };

  console.log('Preferences render - isGuestMode:', isGuestMode);
  console.log('Preferences render - user present:', !!user);
  console.log('Preferences render - isLoading:', isLoading);
  console.log('Preferences render - guestData:', guestData);
  console.log('Preferences render - guestError:', guestError);

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">Loading preferences...</div>
        </div>
      </Layout>
    );
  }

  // Handle guest mode errors
  if (isGuestMode && guestError) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Alert className="border-red-200 bg-red-50 text-red-900">
            <AlertDescription>
              Unable to load preferences. The link may be expired or invalid. Please request a new link.
            </AlertDescription>
          </Alert>
        </div>
      </Layout>
    );
  }

  // Handle missing authentication for non-guest mode
  if (!isGuestMode && !user) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Alert>
            <AlertDescription>
              Please log in to access your preferences.
            </AlertDescription>
          </Alert>
        </div>
      </Layout>
    );
  }

  const currentData = isGuestMode ? guestData : userData;
  const preferences = currentData?.emailPreferences || {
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
        {isGuestMode && (
          <Alert className="mb-6">
            <ShieldCheck className="h-4 w-4" />
            <AlertDescription>
              You're managing preferences as a guest using a secure link. Changes will be saved to your account.
            </AlertDescription>
          </Alert>
        )}
        
        <div className="flex items-center gap-3 mb-8">
          <Settings className="h-8 w-8 text-navy" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Preferences</h1>
            <p className="text-gray-600 mt-1">Manage your account settings and notifications</p>
            {isGuestMode && (
              <span className="text-sm bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded-full inline-flex items-center gap-1 mt-2">
                <UserX className="h-3 w-3" />
                Guest Access
              </span>
            )}
          </div>
        </div>

        {/* Account Information */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Account Information
            </CardTitle>
            <CardDescription>
              {isGuestMode ? "View your account email" : "Manage your account email address"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!isEditingEmail ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-600">Email Address</Label>
                  <div className="flex items-center justify-between">
                    <p className="text-base font-medium text-gray-900">{currentData?.email || 'Not available'}</p>
                    {!isGuestMode && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleStartEmailEdit}
                        className="ml-4"
                      >
                        <Edit3 className="h-4 w-4 mr-2" />
                        Change Email
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Alert>
                  <ShieldCheck className="h-4 w-4" />
                  <AlertDescription>
                    To change your email address, you must confirm your current password. A verification email will be sent to your new address to complete the change.
                  </AlertDescription>
                </Alert>
                
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="newEmail">New Email Address</Label>
                    <Input
                      id="newEmail"
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="Enter your new email address"
                      disabled={changeEmailMutation.isPending}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword">Current Password</Label>
                    <Input
                      id="currentPassword"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your current password"
                      disabled={changeEmailMutation.isPending}
                    />
                  </div>
                  
                  <div className="flex gap-2 pt-2">
                    <Button
                      onClick={handleSubmitEmailChange}
                      disabled={!newEmail || !currentPassword || changeEmailMutation.isPending}
                      className="flex-1"
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      {changeEmailMutation.isPending ? 'Sending...' : 'Send Verification Email'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleCancelEmailEdit}
                      disabled={changeEmailMutation.isPending}
                      className="flex-1"
                    >
                      <X className="h-4 w-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
            )}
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