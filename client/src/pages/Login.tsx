import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useQRCode } from "@/contexts/QRCodeContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { MapPin, Eye, EyeOff, Calendar } from "lucide-react";
import Layout from "@/components/Layout";
import { useQuery } from "@tanstack/react-query";


export default function Login() {
  const [, setLocation] = useLocation();
  const { signUp, signIn } = useAuth();
  const { toast } = useToast();
  const { pendingItem, pendingQRCode, setPendingQRCode, setPendingItem } = useQRCode();
  const [isSignUp, setIsSignUp] = useState(true); // Default to signup form
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [signupStep, setSignupStep] = useState(1); // 1: email + DOB, 2: password fields
  const [isOldEnough, setIsOldEnough] = useState(false);

  // Fetch content settings to get the current main image URL
  const { data: contentSettings } = useQuery<{
    mainImageUrl: string;
    lastUpdated: string;
  }>({
    queryKey: ['/api/content/settings'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Determine which image URL to use (only from database)
  const getMainImageUrl = () => {
    // Always use the content settings URL, whether it's a Firebase Storage URL or default asset
    return contentSettings?.mainImageUrl || "/src/assets/Untitled design (7).png";
  };

  // Helper function to preserve QR code in URL when changing modes/steps
  const preserveQRInUrl = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrCode = urlParams.get('qr');
    if (qrCode) {
      return `?qr=${qrCode}`;
    }
    return '';
  };

  // Check for QR code in URL when login component loads
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    
    if (qrFromUrl && !pendingItem) {
      // Store the QR code for later processing
      setPendingQRCode(qrFromUrl);
      
      // Fetch item information to show on login screen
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
      
      // Keep the QR parameter in the URL - don't clear it
    }
  }, [setPendingQRCode, setPendingItem, pendingItem]);

  // Function to check if user is 13 or older
  const checkAge = (birthDate: string) => {
    if (!birthDate) return false;
    const today = new Date();
    const birth = new Date(birthDate);
    const age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      return age - 1 >= 13;
    }
    return age >= 13;
  };

  // Handle date of birth change
  const handleDateOfBirthChange = (value: string) => {
    setDateOfBirth(value);
    setIsOldEnough(checkAge(value));
  };

  // Handle continue from step 1 to step 2
  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !dateOfBirth) {
      toast({
        title: "Missing Information",
        description: "Please enter both email and date of birth.",
        variant: "destructive",
      });
      return;
    }

    if (!isOldEnough) {
      toast({
        title: "Age Requirement",
        description: "You must be 13 years or older to use BumpaGo.",
        variant: "destructive",
      });
      return;
    }

    setSignupStep(2);
    // Update URL to preserve QR code when moving to step 2
    const qrParam = preserveQRInUrl();
    if (qrParam) {
      window.history.replaceState({}, '', `/login${qrParam}`);
    }
  };

  // Check if email already exists and switch to login if it does
  const checkEmailExists = async (emailToCheck: string) => {
    if (!emailToCheck || !isSignUp) return;
    
    try {
      const response = await fetch('/api/auth/check-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: emailToCheck }),
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.exists) {
          // Email exists, switch to login mode
          setIsSignUp(false);
          setSignupStep(1);
          toast({
            title: "Account Found",
            description: "We found your account! Please sign in with your password.",
          });
        }
      }
    } catch (error) {
      // Silently fail - don't show error to user for this UX check
      console.log("Email check failed:", error);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({
        title: "Missing Information",
        description: "Please enter both email and password.",
        variant: "destructive",
      });
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "Passwords do not match. Please try again.",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      if (isSignUp) {
        // Get QR code from context or URL to pass to signup
        const urlParams = new URLSearchParams(window.location.search);
        const qrFromUrl = urlParams.get('qr');
        const qrCode = pendingQRCode || qrFromUrl;
        await signUp(email, password, dateOfBirth, qrCode);
        toast({
          title: "Account Created!",
          description: "Please check your email to verify your account before continuing.",
        });
        // New users stay on login page - email verification will handle the redirect
        // Don't redirect to onboarding yet - let email verification complete first
      } else {
        await signIn(email, password);
        // For existing users, give a moment for auth state to update, then let the app handle routing
        setTimeout(() => {
          // If we're still on login page after a delay, something went wrong
          if (window.location.pathname === '/') {
            // Fallback redirect to dashboard for existing users
            if (pendingItem) {
              setLocation(`/dashboard?qr=${pendingItem.qrCode}`);
            } else {
              setLocation("/dashboard");
            }
          }
        }, 1000);
      }
    } catch (error: any) {
      const message = error.code === 'auth/email-already-in-use' 
        ? "An account with this email already exists. Try signing in instead."
        : error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password'
        ? "Invalid email or password. Please check your credentials."
        : error.code === 'auth/weak-password'
        ? "Password should be at least 6 characters long."
        : error.code === 'auth/invalid-email'
        ? "Please enter a valid email address."
        : "Authentication failed. Please try again.";
      
      toast({
        title: isSignUp ? "Sign Up Failed" : "Sign In Failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout 
      beforeContent={
        <div className="w-full flex justify-center">
          <div className="w-full max-w-4xl">
            <img 
              src={getMainImageUrl()} 
              alt="Adventure Awaits - Kids on a scavenger hunt" 
              className="w-full h-auto block"
            />
          </div>
        </div>
      }
    >
      <div className="flex flex-col items-center justify-center p-4 min-h-[calc(100vh-400px)]">
        
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            
            {/* Show congratulatory message for QR code scan */}
            {pendingItem && (
              <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center justify-center mb-3">
                  {pendingItem.imageUrl && (
                    <img 
                      src={pendingItem.imageUrl} 
                      alt={pendingItem.name}
                      className="w-16 h-16 object-cover rounded-lg mr-3"
                    />
                  )}
                  <div className="text-left">
                    <h3 className="font-semibold text-green-800">Congrats on finding the {pendingItem.name}!</h3>
                    <p className="text-sm text-green-600">Please login or sign-up to log your collection.</p>
                  </div>
                </div>
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Sign-in form for existing users */}
            {!isSignUp && (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                
                <div>
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4 text-gray-500" />
                      ) : (
                        <Eye className="h-4 w-4 text-gray-500" />
                      )}
                    </Button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-navy hover:bg-navy/90 text-white py-4 h-auto"
                >
                  Continue Collecting
                </Button>
              </form>
            )}

            {/* Sign-up form - Step 1: Email and Date of Birth */}
            {isSignUp && signupStep === 1 && (
              <form onSubmit={handleContinue} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={(e) => checkEmailExists(e.target.value)}
                    required
                  />
                </div>
                
                <div>
                  <Label htmlFor="dateOfBirth">
                    Date of Birth
                  </Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => handleDateOfBirthChange(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    className="text-gray-500"
                    required
                  />
                  <p className="text-sm text-gray-600 mt-1">
                    Users of BumpaGo must be 13 years or older
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={loading || !isOldEnough}
                  className="w-full bg-navy hover:bg-navy/90 text-white py-4 h-auto disabled:opacity-50"
                >
                  Continue
                </Button>
              </form>
            )}

            {/* Sign-up form - Step 2: Password Fields */}
            {isSignUp && signupStep === 2 && (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4 text-gray-500" />
                      ) : (
                        <Eye className="h-4 w-4 text-gray-500" />
                      )}
                    </Button>
                  </div>
                </div>

                <div>
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4 text-gray-500" />
                      ) : (
                        <Eye className="h-4 w-4 text-gray-500" />
                      )}
                    </Button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-navy hover:bg-navy/90 text-white py-4 h-auto"
                >
                  Join the Adventure
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSignupStep(1)}
                  className="w-full"
                >
                  Back
                </Button>
              </form>
            )}

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setSignupStep(1);
                  setEmail("");
                  setDateOfBirth("");
                  setPassword("");
                  setConfirmPassword("");
                  // Update URL to preserve QR code
                  const qrParam = preserveQRInUrl();
                  if (qrParam) {
                    window.history.replaceState({}, '', `/login${qrParam}`);
                  }
                }}
                className="text-navy hover:text-navy/80 text-sm font-medium"
              >
                {isSignUp 
                  ? "Already have an account? Sign in" 
                  : "Need an account? Sign up"}
              </button>
            </div>
          </CardContent>
        </Card>

        {/* SEO-friendly content section */}
        <section className="max-w-md mx-auto mt-12 mb-8 px-4">
          <div className="text-center space-y-6">
            <h2 className="text-2xl font-bold text-navy">What is BumpaGo?</h2>
            
            <p className="text-gray-700 leading-relaxed">
              BumpaGo is a family-friendly scavenger hunt where you visit local businesses, 
              discover hidden 3D-printed minis, and collect them all to earn rewards and prizes.
            </p>
            
            <div className="bg-gray-50 rounded-lg p-6 text-left">
              <h3 className="font-semibold text-navy mb-4">Key Features:</h3>
              <ul className="space-y-3 text-gray-700">
                <li className="flex items-start">
                  <span className="text-navy font-bold mr-3">•</span>
                  <span>Scan QR codes at participating locations</span>
                </li>
                <li className="flex items-start">
                  <span className="text-navy font-bold mr-3">•</span>
                  <span>Collect unique digital miniatures</span>
                </li>
                <li className="flex items-start">
                  <span className="text-navy font-bold mr-3">•</span>
                  <span>Complete hunts to unlock rewards and enter raffles</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}