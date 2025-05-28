import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useQRCode } from "@/contexts/QRCodeContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { User } from "lucide-react";
import Layout from "@/components/Layout";

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const { pendingQRCode, pendingItem, clearPendingData, setPendingQRCode, setPendingItem } = useQRCode();
  const [step, setStep] = useState(1);
  const [huntingFor, setHuntingFor] = useState<'self' | 'other' | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [zipcode, setZipcode] = useState("");
  const [profileFirstName, setProfileFirstName] = useState("");
  const [profileLastName, setProfileLastName] = useState("");
  const [loading, setLoading] = useState(false);

  // Check for QR code in URL when onboarding component loads
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    
    if (qrFromUrl && !pendingItem) {
      // Store the QR code for later processing
      setPendingQRCode(qrFromUrl);
      
      // Fetch item information
      const fetchItemInfo = async () => {
        try {
          const response = await fetch(`/api/items/by-qr/${qrFromUrl}`);
          if (response.ok) {
            const item = await response.json();
            setPendingItem(item);
          }
        } catch (error) {
          console.error("Error fetching item info for QR code:", error);
        }
      };
      
      fetchItemInfo();
      
      // Clear the URL parameter to avoid repeated processing
      window.history.replaceState({}, '', '/onboarding');
    }
  }, [setPendingQRCode, setPendingItem, pendingItem]);

  const handleUserDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!firstName.trim() || !lastName.trim() || !zipcode.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    if (!/^\d{5}(-\d{4})?$/.test(zipcode)) {
      toast({
        title: "Invalid Zipcode",
        description: "Please enter a valid 5-digit zipcode.",
        variant: "destructive",
      });
      return;
    }

    setStep(2);
  };

  const handleFinalSubmit = async () => {
    if (huntingFor === 'other' && (!profileFirstName.trim() || !profileLastName.trim())) {
      toast({
        title: "Missing Information",
        description: "Please enter the hunter's first and last name.",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      
      // Create or update user document with onboarding details
      let currentUser;
      console.log('Starting onboarding for Firebase UID:', user?.uid);
      
      // First try to get existing user
      try {
        const userResponse = await fetch(`/api/users/${user?.uid}`);
        console.log('User lookup response status:', userResponse.status);
        
        if (userResponse.ok) {
          currentUser = await userResponse.json();
          console.log('Found existing user:', currentUser);
          
          // Update existing user with onboarding details
          const updateData = {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            zipcode: zipcode.trim(),
          };
          
          console.log('Updating existing user with data:', updateData);
          const updateResponse = await apiRequest("PUT", `/api/users/${currentUser.id}`, updateData);
          
          if (updateResponse.ok) {
            currentUser = await updateResponse.json();
            console.log('User updated successfully:', currentUser);
          } else {
            const updateErrorText = await updateResponse.text();
            console.error('Failed to update user:', updateResponse.status, updateErrorText);
            throw new Error(`Failed to update user: ${updateErrorText}`);
          }
        } else if (userResponse.status === 404) {
          console.log('User not found - creating new user document');
          // Create new user document
          const userData = {
            firebaseUid: user?.uid || "",
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: user?.email || "",
            zipcode: zipcode.trim(),
          };

          console.log('Creating new user with data:', userData);
          const userResult = await apiRequest("POST", "/api/users", userData);
          currentUser = await userResult.json();
          console.log('User created successfully:', currentUser);
        } else {
          const errorText = await userResponse.text();
          console.error('Failed to fetch user:', userResponse.status, errorText);
          throw new Error(`Failed to fetch user: ${errorText}`);
        }
      } catch (error) {
        console.error('Error during user creation/update:', error);
        throw error; // Re-throw to trigger error toast
      }

      // Create profile with appropriate name based on who is hunting
      const profileData = {
        userId: currentUser.id,
        firstName: huntingFor === 'self' ? firstName.trim() : profileFirstName.trim(),
        lastName: huntingFor === 'self' ? lastName.trim() : profileLastName.trim(),
        isSelf: huntingFor === 'self',
      };

      const profileResult = await apiRequest("POST", "/api/profiles", profileData);
      const createdProfile = await profileResult.json();
      
      // Process pending QR code scan if exists
      if (pendingQRCode && pendingItem) {
        try {
          const collectionData = {
            profileId: createdProfile.id,
            itemId: pendingItem.id,
            photoUrl: null,
            photoStatus: "approved",
            sharedToSocial: false,
            socialPlatforms: [],
          };

          await apiRequest("POST", "/api/collections", collectionData);
          
          toast({
            title: `Welcome to BumpaGo!`,
            description: `Profile created and ${pendingItem.name} has been added to your collection!`,
          });
          
          // Clear the pending data
          clearPendingData();
        } catch (error) {
          console.error("Error collecting pending item:", error);
          toast({
            title: "Welcome to BumpaGo!",
            description: `Profile created! You can now scan QR codes to collect items.`,
          });
        }
      } else {
        toast({
          title: "Welcome to BumpaGo!",
          description: `${huntingFor === 'self' ? 'Your' : 'The hunter\'s'} profile has been created. Let's start the scavenger hunt adventure!`,
        });
      }
      
      setLocation("/dashboard");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create your profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="flex items-center justify-center p-4 min-h-[calc(100vh-200px)]">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl text-gray-900">Welcome to BumpaGo!</CardTitle>
            <CardDescription>
              {step === 1 
                ? "Let's start by getting your account information." 
                : "Now, who will be doing the scavenger hunt?"
              }
            </CardDescription>
          </CardHeader>
        
        <CardContent>
          {step === 1 && (
            <form onSubmit={handleUserDetailsSubmit} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="firstName">Your First Name *</Label>
                  <Input
                    id="firstName"
                    type="text"
                    placeholder="Enter your first name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
                
                <div>
                  <Label htmlFor="lastName">Your Last Name *</Label>
                  <Input
                    id="lastName"
                    type="text"
                    placeholder="Enter your last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
                
                <div>
                  <Label htmlFor="zipcode">Zipcode *</Label>
                  <Input
                    id="zipcode"
                    type="text"
                    placeholder="12345"
                    value={zipcode}
                    onChange={(e) => setZipcode(e.target.value)}
                    maxLength={10}
                    required
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    We use this to personalize your hunt experience
                  </p>
                </div>
              </div>

              
              <Button 
                type="submit" 
                className="w-full bg-navy hover:bg-navy/90 text-white py-4 h-auto"
              >
                Continue
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold mb-4">Who will be hunting?</h3>
                <div className="space-y-3">
                  <Button
                    type="button"
                    variant={huntingFor === 'self' ? 'default' : 'outline'}
                    className={`w-full justify-start ${huntingFor === 'self' ? 'bg-navy hover:bg-navy/90 text-white' : 'border-navy text-navy hover:bg-navy/5'}`}
                    onClick={() => setHuntingFor('self')}
                  >
                    <User className="w-4 h-4 mr-2" />
                    I am hunting
                  </Button>
                  <Button
                    type="button"
                    variant={huntingFor === 'other' ? 'default' : 'outline'}
                    className={`w-full justify-start ${huntingFor === 'other' ? 'bg-navy hover:bg-navy/90 text-white' : 'border-navy text-navy hover:bg-navy/5'}`}
                    onClick={() => setHuntingFor('other')}
                  >
                    <User className="w-4 h-4 mr-2" />
                    Someone else is hunting
                  </Button>
                </div>
              </div>

              {huntingFor === 'other' && (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="profileFirstName">Collector's First Name *</Label>
                    <Input
                      id="profileFirstName"
                      type="text"
                      placeholder="Enter collector's first name"
                      value={profileFirstName}
                      onChange={(e) => setProfileFirstName(e.target.value)}
                      required
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="profileLastName">Collector's Last Name *</Label>
                    <Input
                      id="profileLastName"
                      type="text"
                      placeholder="Enter collector's last name"
                      value={profileLastName}
                      onChange={(e) => setProfileLastName(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="flex space-x-2">
                <Button 
                  type="button"
                  variant="outline"
                  className="flex-1 border-navy text-navy hover:bg-navy/5"
                  onClick={() => setStep(1)}
                >
                  Back
                </Button>
                <Button 
                  type="button"
                  className="flex-1 bg-navy hover:bg-navy/90 text-white"
                  disabled={!huntingFor || loading}
                  onClick={handleFinalSubmit}
                >
                  {loading ? "Creating Profile..." : "Start Hunt Adventure"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
        </Card>
      </div>
    </Layout>
  );
}