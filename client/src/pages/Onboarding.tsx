import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useQRCode } from "@/contexts/QRCodeContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const [profileBirthMonth, setProfileBirthMonth] = useState<number | undefined>(undefined);
  const [profileBirthDay, setProfileBirthDay] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [needsUserInfo, setNeedsUserInfo] = useState(false);
  const [hasProfiles, setHasProfiles] = useState(false);
  const [urlQRCode, setUrlQRCode] = useState<string | null>(null);

  // Capture QR code from URL when component loads
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    if (qrFromUrl) {
      console.log("Onboarding: Captured QR from URL:", qrFromUrl);
      setUrlQRCode(qrFromUrl);
    }
  }, []);

  // Check user info and profile status when component loads
  useEffect(() => {
    const checkUserStatus = async () => {
      if (!user?.uid) return;

      try {
        // Get current user data and profile status simultaneously
        const [userResponse, profileResponse] = await Promise.all([
          fetch(`/api/users/${user.uid}`),
          fetch(`/api/profiles/by-firebase/${user.uid}`)
        ]);

        let userData = null;
        let needsInfo = false;
        let userHasProfiles = false;

        if (userResponse.ok) {
          userData = await userResponse.json();
          setCurrentUser(userData);
          
          // Check if user info is complete
          needsInfo = !userData.firstName?.trim() || !userData.lastName?.trim() || !userData.zipcode?.trim();
          setNeedsUserInfo(needsInfo);
          
          // Pre-populate form if user has existing data
          if (userData.firstName) setFirstName(userData.firstName);
          if (userData.lastName) setLastName(userData.lastName);
          if (userData.zipcode) setZipcode(userData.zipcode);
        }

        if (profileResponse.ok) {
          const profiles = await profileResponse.json();
          userHasProfiles = profiles.length > 0;
          setHasProfiles(userHasProfiles);
        }

        // Determine which step to show based on user info completeness and profile existence
        if (!needsInfo && !userHasProfiles) {
          // User info complete but no profiles - skip to profile creation
          console.log('User info complete, no profiles - showing profile creation step');
          setStep(2);
        } else if (needsInfo) {
          // User info incomplete - start with user info step
          console.log('User info incomplete - showing user info step');
          setStep(1);
        } else {
          // User info complete and has profiles - shouldn't be here, but default to step 1
          console.log('User info complete, has profiles - showing user info step');
          setStep(1);
        }

      } catch (error) {
        console.error("Error checking user status:", error);
      }
    };

    checkUserStatus();
  }, [user?.uid]);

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
      
      // Keep the QR parameter in URL to preserve it throughout onboarding
      // Don't clear URL here as we need the QR code for final redirection
    }
  }, [setPendingQRCode, setPendingItem, pendingItem]);

  const handleUserDetailsSubmit = async (e: React.FormEvent) => {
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

    // If user info needs updating, update it first
    if (needsUserInfo && currentUser) {
      try {
        setLoading(true);
        
        const updateData = {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          zipcode: zipcode.trim(),
        };
        
        const updateResponse = await apiRequest("PUT", `/api/users/${currentUser.id}`, updateData);
        
        if (!updateResponse.ok) {
          const updateErrorText = await updateResponse.text();
          console.error('Failed to update user:', updateResponse.status, updateErrorText);
          throw new Error(`Failed to update user information`);
        }
        
        toast({
          title: "Information Updated",
          description: "Your user information has been successfully updated.",
        });
        
        setNeedsUserInfo(false);
        
        // If user already has profiles, redirect to dashboard
        if (hasProfiles) {
          const qrParam = pendingQRCode ? `?qr=${pendingQRCode}` : '';
          setLocation(`/dashboard${qrParam}`);
          return;
        }
        
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to update your information. Please try again.",
          variant: "destructive",
        });
        return;
      } finally {
        setLoading(false);
      }
    }

    // Move to profile creation step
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
      
      // Use QR code from URL (more reliable than context)
      const qrCodeForRedirect = urlQRCode || pendingQRCode;
      console.log("Onboarding: QR code for redirect:", qrCodeForRedirect, "from URL:", urlQRCode, "from context:", pendingQRCode);
      
      // Extract birth month and day for profile
      let birthMonth = undefined;
      let birthDay = undefined;
      
      if (huntingFor === 'self' && currentUser.dateOfBirth) {
        // Auto-populate from user's date of birth (YYYY-MM-DD format)
        const [year, month, day] = currentUser.dateOfBirth.split('-');
        birthMonth = parseInt(month);
        birthDay = parseInt(day);
      } else if (huntingFor === 'other') {
        // Use manually selected values for other profiles
        birthMonth = profileBirthMonth;
        birthDay = profileBirthDay;
      }
      
      // Create profile with appropriate name based on who is hunting
      const profileData = {
        userId: currentUser.id,
        firstName: huntingFor === 'self' ? firstName.trim() : profileFirstName.trim(),
        lastName: huntingFor === 'self' ? lastName.trim() : profileLastName.trim(),
        birthMonth,
        birthDay,
        isSelf: huntingFor === 'self',
      };

      const profileResult = await apiRequest("POST", "/api/profiles", profileData);
      const createdProfile = await profileResult.json();
      
      // Process pending QR code scan if exists
      if (qrCodeForRedirect && pendingItem) {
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
          
          clearPendingData();
          
          // Redirect with QR code preserved
          const qrParam = qrCodeForRedirect ? `?qr=${qrCodeForRedirect}` : '';
          console.log("Onboarding: Redirecting with QR (success):", qrParam);
          setLocation(`/dashboard${qrParam}`);
          return;
        } catch (error) {
          console.error("Error collecting pending item:", error);
          toast({
            title: "Welcome to BumpaGo!",
            description: `Profile created! You can now scan QR codes to collect items.`,
          });
          // Still redirect with QR code even if collection failed
          const qrParam = qrCodeForRedirect ? `?qr=${qrCodeForRedirect}` : '';
          console.log("Onboarding: Redirecting with QR (error):", qrParam);
          setLocation(`/dashboard${qrParam}`);
          return;
        }
      } else {
        toast({
          title: "Welcome to BumpaGo!",
          description: `${huntingFor === 'self' ? 'Your' : 'The hunter\'s'} profile has been created. Let's start the scavenger hunt adventure!`,
        });
      }
      
      // Final redirect (for cases without pending items)
      const qrParam = qrCodeForRedirect ? `?qr=${qrCodeForRedirect}` : '';
      console.log("Onboarding: Redirecting with QR (final):", qrParam);
      setLocation(`/dashboard${qrParam}`);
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
            <CardTitle className="text-2xl font-black text-navy">
              {step === 1 ? "Welcome to BumpaGo!" : "Let's add your first collector!"}
            </CardTitle>
            <CardDescription className="text-gray-600">
              {step === 1 
                ? (needsUserInfo 
                  ? "Please update your account information to continue." 
                  : "Let's start by getting your account information."
                )
                : "Who is the first collector you'd like to add? Don't worry you can add more later!"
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
                disabled={loading}
              >
                {loading ? "Updating..." : (needsUserInfo ? "Update User Info" : "Continue")}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <div className="space-y-3">
                  <Button
                    type="button"
                    variant={huntingFor === 'self' ? 'default' : 'outline'}
                    className={`w-full justify-start ${huntingFor === 'self' ? 'bg-navy hover:bg-navy/90 text-white' : 'border-navy text-navy hover:bg-navy/5'}`}
                    onClick={() => setHuntingFor('self')}
                  >
                    <User className="w-4 h-4 mr-2" />
                    Me!
                  </Button>
                  <Button
                    type="button"
                    variant={huntingFor === 'other' ? 'default' : 'outline'}
                    className={`w-full justify-start ${huntingFor === 'other' ? 'bg-navy hover:bg-navy/90 text-white' : 'border-navy text-navy hover:bg-navy/5'}`}
                    onClick={() => setHuntingFor('other')}
                  >
                    <User className="w-4 h-4 mr-2" />
                    Someone else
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
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="profileBirthMonth">Birth Month (Optional)</Label>
                      <Select 
                        value={profileBirthMonth?.toString() || ""} 
                        onValueChange={(value) => setProfileBirthMonth(value ? parseInt(value) : undefined)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select month" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">January</SelectItem>
                          <SelectItem value="2">February</SelectItem>
                          <SelectItem value="3">March</SelectItem>
                          <SelectItem value="4">April</SelectItem>
                          <SelectItem value="5">May</SelectItem>
                          <SelectItem value="6">June</SelectItem>
                          <SelectItem value="7">July</SelectItem>
                          <SelectItem value="8">August</SelectItem>
                          <SelectItem value="9">September</SelectItem>
                          <SelectItem value="10">October</SelectItem>
                          <SelectItem value="11">November</SelectItem>
                          <SelectItem value="12">December</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div>
                      <Label htmlFor="profileBirthDay">Birth Day (Optional)</Label>
                      <Select 
                        value={profileBirthDay?.toString() || ""} 
                        onValueChange={(value) => setProfileBirthDay(value ? parseInt(value) : undefined)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select day" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                            <SelectItem key={day} value={day.toString()}>
                              {day}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              <Button 
                type="button"
                className="w-full bg-navy hover:bg-navy/90 text-white font-medium"
                disabled={!huntingFor || loading}
                onClick={handleFinalSubmit}
              >
                {loading ? "Creating Profile..." : "Start Collecting"}
              </Button>
            </div>
          )}
        </CardContent>
        </Card>
      </div>
    </Layout>
  );
}