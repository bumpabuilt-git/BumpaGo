import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { useQRCode } from "../contexts/QRCodeContext";
import Layout from "../components/Layout";

export default function Login() {
  const [, setLocation] = useLocation();
  const { signUp, signIn, user } = useAuth();
  const { toast } = useToast();
  const { pendingItem, pendingQRCode, setPendingQRCode, setPendingItem } = useQRCode();
  const [authStep, setAuthStep] = useState<'email' | 'login' | 'age' | 'password'>('email');
  const [userExists, setUserExists] = useState(false);
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isOldEnough, setIsOldEnough] = useState(false);
  const [autoSendVerification, setAutoSendVerification] = useState(false);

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

  // Check for QR code, expired parameter, and email verification success in URL when login component loads
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    const expiredFromUrl = urlParams.get('expired');
    const emailVerifiedFromUrl = urlParams.get('emailVerified');
    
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
    }

    // If user successfully verified their email, show success message
    if (emailVerifiedFromUrl === 'true') {
      // Show appropriate message based on authentication status
      if (user) {
        toast({
          title: "Email Verified Successfully!",
          description: "Your email has been verified. You can now continue with onboarding.",
          variant: "default",
        });
      } else {
        toast({
          title: "Email Verified Successfully!",
          description: "Your email has been verified. You can now log in to your account.",
          variant: "default",
        });
      }
      
      // Clear the verification parameter from URL
      const newUrl = window.location.pathname + (qrFromUrl ? `?qr=${qrFromUrl}` : '');
      window.history.replaceState({}, '', newUrl);
    }

    // If user arrived with expired link, show message and prepare for auto-send
    if (expiredFromUrl === 'true') {
      toast({
        title: "Verification Link Expired",
        description: "Your email verification link has expired. Please enter your email to receive a new one.",
        variant: "destructive",
      });
      // Set a flag to auto-send verification email when user submits email
      setAutoSendVerification(true);
    }
  }, [setPendingQRCode, setPendingItem, pendingItem, toast]);

  // Focus the email field when component mounts or when returning to email step
  useEffect(() => {
    if (authStep === 'email') {
      const timer = setTimeout(() => {
        const emailInput = document.getElementById('email');
        if (emailInput) {
          emailInput.focus();
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [authStep]);

  // Focus email field when page becomes visible (for navigation from menu)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && authStep === 'email') {
        setTimeout(() => {
          const emailInput = document.getElementById('email');
          if (emailInput) {
            emailInput.focus();
          }
        }, 150);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Also focus when component first loads
    if (authStep === 'email') {
      setTimeout(() => {
        const emailInput = document.getElementById('email');
        if (emailInput) {
          emailInput.focus();
        }
      }, 200);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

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

  // Handle email submission - check if user exists and route accordingly
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({
        title: "Missing Information",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch('/api/auth/check-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.exists) {
          // Check if user arrived with expired link
          const urlParams = new URLSearchParams(window.location.search);
          const expiredFromUrl = urlParams.get('expired');
          
          if (autoSendVerification) {
            // Automatically send new verification email for expired link
            try {
              const qrCode = urlParams.get('qr');
              const verificationResponse = await fetch('/api/auth/send-validation-code-by-email', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ 
                  email: email,
                  qrCode: qrCode 
                }),
              });
              
              if (verificationResponse.ok) {
                toast({
                  title: "New Verification Email Sent",
                  description: "We've sent you a new verification email. Please check your inbox and click the link to continue.",
                  variant: "default",
                });
                
                // Clear the auto-send flag
                setAutoSendVerification(false);
                
                // Set auth step to show email verification dialog will appear
                setUserExists(true);
                setAuthStep('login');
              } else {
                throw new Error('Failed to send verification email');
              }
            } catch (verificationError) {
              console.error('Error sending verification email:', verificationError);
              toast({
                title: "Error",
                description: "Failed to send new verification email. Please try again.",
                variant: "destructive",
              });
              setUserExists(true);
              setAuthStep('login');
            }
          } else {
            // Normal flow - user exists, go to login step
            setUserExists(true);
            setAuthStep('login');
          }
        } else {
          // User doesn't exist, go to age verification
          setUserExists(false);
          setAuthStep('age');
        }
      } else {
        throw new Error('Failed to check email');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Unable to verify email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle age verification for new users
  const handleAgeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateOfBirth) {
      toast({
        title: "Missing Information",
        description: "Please enter your date of birth.",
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

    setAuthStep('password');
  };

  // Handle login for existing users
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({
        title: "Missing Information",
        description: "Please enter both email and password.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      await signIn(email, password);
      const qrParam = new URLSearchParams(window.location.search).get('qr');
      if (qrParam) {
        setLocation(`/dashboard?qr=${qrParam}`);
      } else {
        setLocation("/dashboard");
      }
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error.message || "Invalid email or password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle signup password creation
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || !confirmPassword) {
      toast({
        title: "Missing Information",
        description: "Please enter and confirm your password.",
        variant: "destructive",
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "Passwords do not match. Please try again.",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters long.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      await signUp(email, password, dateOfBirth);
      
      // Show success message and reset form to email step for verification
      toast({
        title: "Account Created Successfully!",
        description: "Please check your email for a verification link to continue.",
        variant: "default",
      });
      
      // Reset to email step to allow user to see verification status
      setAuthStep('email');
      setPassword('');
      setConfirmPassword('');
      
    } catch (error: any) {
      toast({
        title: "Signup Failed",
        description: error.message || "Failed to create account. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Go back to previous step
  const goBack = () => {
    if (authStep === 'login' || authStep === 'age') {
      setAuthStep('email');
    } else if (authStep === 'password') {
      setAuthStep('age');
    }
  };

  return (
    <Layout>
      <div className="min-h-screen flex flex-col">
        {/* Main Image Section */}
        <div className="w-full">
          <img
            src={getMainImageUrl()}
            alt="BumpaGo Adventure"
            className="w-full h-auto max-w-4xl mx-auto"
          />
        </div>

        {/* Login Form Section */}
        <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center space-y-2">
            {pendingItem && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm font-medium text-blue-900">
                  You're about to collect: <span className="font-bold">{pendingItem.name}</span>
                </p>
                <p className="text-xs text-blue-700 mt-1">
                  Complete your login to add this to your collection!
                </p>
              </div>
            )}
            
            <CardTitle className="text-2xl font-bold text-navy">
              {authStep === 'email' && 'Welcome to BumpaGo'}
              {authStep === 'login' && 'Welcome Back!'}
              {authStep === 'age' && 'Tell us about yourself'}
              {authStep === 'password' && 'Create your password'}
            </CardTitle>
            
            <CardDescription>
              {authStep === 'email' && 'Enter your email to get started'}
              {authStep === 'login' && 'Sign in to your account'}
              {authStep === 'age' && 'We need to verify your age'}
              {authStep === 'password' && 'Secure your new account'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Email Step */}
            {authStep === 'email' && (
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-navy hover:bg-navy/90 text-white py-4 h-auto"
                >
                  {loading ? "Checking..." : "Login / Sign Up"}
                </Button>
              </form>
            )}

            {/* Login Step */}
            {authStep === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    disabled
                    className="bg-gray-50"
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
                      autoFocus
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

                <div className="text-right">
                  <Link href="/forgot-password">
                    <Button
                      type="button"
                      variant="link"
                      className="text-sm text-navy hover:text-navy/80 p-0 h-auto"
                    >
                      Forgot your password?
                    </Button>
                  </Link>
                </div>

                <div className="flex space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={goBack}
                    className="flex-1"
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="flex-1 bg-navy hover:bg-navy/90 text-white"
                  >
                    {loading ? "Signing In..." : "Sign In"}
                  </Button>
                </div>
              </form>
            )}

            {/* Age Verification Step */}
            {authStep === 'age' && (
              <form onSubmit={handleAgeSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    disabled
                    className="bg-gray-50"
                  />
                </div>

                <div>
                  <Label htmlFor="dateOfBirth">Date of Birth</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => handleDateOfBirthChange(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    className="text-gray-500"
                    required
                    autoFocus
                  />
                  <p className="text-sm text-gray-600 mt-1">
                    Users of BumpaGo must be 13 years or older
                  </p>
                </div>

                <div className="flex space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={goBack}
                    className="flex-1"
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    disabled={!isOldEnough}
                    className="flex-1 bg-navy hover:bg-navy/90 text-white disabled:opacity-50"
                  >
                    Continue
                  </Button>
                </div>
              </form>
            )}

            {/* Password Creation Step */}
            {authStep === 'password' && (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    disabled
                    className="bg-gray-50"
                  />
                </div>

                <div>
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create a password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoFocus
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

                <div className="flex space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={goBack}
                    className="flex-1"
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="flex-1 bg-navy hover:bg-navy/90 text-white"
                  >
                    {loading ? "Creating Account..." : "Create Account"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* SEO Content Section */}
      <section className="mt-4 px-6 max-w-xl mx-auto text-center text-sm text-gray-700">
        <h2 className="text-2xl font-bold text-navy mb-2">What is BumpaGo?</h2>
        <p className="mb-4">
          BumpaGo is a family-friendly scavenger hunt app that turns everyday outings into epic adventures. Kids collect hidden 3D-printed miniatures from local businesses while parents track their progress and join in on the fun.
        </p>

        <h3 className="text-2xl font-bold text-navy mb-1">How it Works</h3>
        <ul className="list-disc text-left pl-5 mb-4">
          <li>Use the app to discover where all the minis are hiding</li>
          <li>Scan a QR code at each stop to log your finds</li>
          <li>Track your family's collection and see how you stack up on the leaderboard</li>
          <li>Complete the hunt to unlock rewards and enter to win the Bumpa Built Party!</li>
        </ul>

        <h3 className="text-2xl font-bold text-navy mb-1">Race for Exclusives</h3>
        <p>
          Be the first to know when limited-edition minis are dropped! You'll get notified when exclusive items are released — but you'll have to act fast before they're gone.
        </p>
      </section>
      
      </div>
    </Layout>
  );
}