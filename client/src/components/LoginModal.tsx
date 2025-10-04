import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Eye, EyeOff, Mail, ArrowLeft } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useQRCode } from "@/contexts/QRCodeContext";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const [, setLocation] = useLocation();
  const { signUp, signIn, user } = useAuth();
  const { toast } = useToast();
  const { pendingItem, pendingQRCode, setPendingQRCode, setPendingItem } = useQRCode();
  const [authStep, setAuthStep] = useState<'email' | 'login' | 'age' | 'password' | 'complete' | 'profile' | 'forgot-password' | 'reset-sent'>('email');
  const [userExists, setUserExists] = useState(false);
  const [userStatus, setUserStatus] = useState<'new' | 'active' | null>(null);
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isOldEnough, setIsOldEnough] = useState(false);
  const [loginError, setLoginError] = useState("");
  
  // Profile creation fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [profileError, setProfileError] = useState("");

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setAuthStep('email');
      setUserExists(false);
      setUserStatus(null);
      setEmail("");
      setDateOfBirth("");
      setZipCode("");
      setPassword("");
      setConfirmPassword("");
      setLoading(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setIsOldEnough(false);
      setLoginError("");
      setFirstName("");
      setLastName("");
      setProfileError("");
    }
  }, [isOpen]);

  // Close modal and redirect when user is authenticated, but not during profile creation
  useEffect(() => {
    if (user && isOpen && authStep !== 'profile') {
      onClose();
      
      // Only navigate if we're not already on the home page
      const currentPath = window.location.pathname;
      
      if (currentPath !== '/') {
        // We're on a different page, navigate to home
        const qrParam = new URLSearchParams(window.location.search).get('qr');
        if (qrParam) {
          setLocation(`/?qr=${qrParam}`);
        } else {
          setLocation("/");
        }
      }
      
      console.log("LoginModal closed after auth - modal will reopen automatically if QR code is present");
    }
  }, [user, isOpen, onClose, setLocation, authStep]);

  // Handle email submission
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({
        title: "Email Required",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/users/check-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.exists) {
          setUserExists(true);
          // Check user status to determine next step
          if (data.user && data.user.status === "new") {
            // Returning guest user needs to complete account setup
            setUserStatus('new');
            setAuthStep('complete');
          } else {
            // Active user can log in directly
            setUserStatus('active');
            setAuthStep('login');
          }
        } else {
          setUserExists(false);
          setUserStatus(null);
          setAuthStep('age');
        }
      } else {
        throw new Error('Failed to check email');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to check email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle age verification
  const handleAgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateOfBirth) {
      toast({
        title: "Date of Birth Required",
        description: "Please enter your date of birth.",
        variant: "destructive",
      });
      return;
    }

    const birthDate = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    if (age >= 13) {
      setIsOldEnough(true);
      setAuthStep('password');
    } else {
      toast({
        title: "Age Restriction",
        description: "You must be at least 13 years old to create an account.",
        variant: "destructive",
      });
    }
  };

  // Handle login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      toast({
        title: "Password Required",
        description: "Please enter your password.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setLoginError(""); // Clear any previous error
    try {
      // Store QR code in localStorage before authenticating to preserve it through any redirects
      if (pendingQRCode) {
        localStorage.setItem('pendingQrCode', pendingQRCode);
        console.log("LoginModal: Stored QR code in localStorage before auth:", pendingQRCode);
      }
      
      await signIn(email, password);
      // Modal will close automatically via useEffect when user is set
    } catch (error: any) {
      setLoginError("The email or password you entered is incorrect. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Handle account completion for returning guest users
  const handleAccountCompletion = async (e: React.FormEvent) => {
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

    setLoading(true);
    try {
      // Store QR code in localStorage before authenticating to preserve it through any redirects
      if (pendingQRCode) {
        localStorage.setItem('pendingQrCode', pendingQRCode);
        console.log("LoginModal: Stored QR code in localStorage before account completion:", pendingQRCode);
      }
      
      // Create Firebase account for the returning guest user
      await signUp(email, password, dateOfBirth, undefined, zipCode);
      // Modal will close automatically via useEffect when user is set
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to complete account setup. Please try again.",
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
      // Store QR code in localStorage before authenticating to preserve it through any redirects
      if (pendingQRCode) {
        localStorage.setItem('pendingQrCode', pendingQRCode);
        console.log("LoginModal: Stored QR code in localStorage before signup:", pendingQRCode);
      }
      
      await signUp(email, password, dateOfBirth, undefined, zipCode);
      
      toast({
        title: "Account Created Successfully!",
        description: "Now let's create your first collector profile.",
        variant: "default",
      });
      
      // Move to profile creation step for new users
      setAuthStep('profile');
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

  // Handle profile creation
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setProfileError("Please enter both first and last name.");
      return;
    }

    setLoading(true);
    setProfileError("");

    try {
      // Extract birth month and day from dateOfBirth
      const birthDate = new Date(dateOfBirth);
      const birthMonth = birthDate.getMonth() + 1; // JavaScript months are 0-indexed
      const birthDay = birthDate.getDate();

      const profileData = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        birthMonth,
        birthDay,
        isSelf: true
      };

      const response = await fetch('/api/profiles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(profileData),
      });

      if (!response.ok) {
        throw new Error('Failed to create profile');
      }

      toast({
        title: "Profile Created!",
        description: `Welcome to BumpaGo, ${firstName}! Your collector profile is ready.`,
        variant: "default",
      });

      // Close modal and redirect to dashboard
      onClose();
      const qrParam = new URLSearchParams(window.location.search).get('qr');
      if (qrParam) {
        setLocation(`/?qr=${qrParam}`);
      } else {
        setLocation("/");
      }
      
    } catch (error: any) {
      setProfileError(error.message || "Failed to create profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Handle password reset
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast({
        title: "Email Required",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthStep('reset-sent');
      toast({
        title: "Reset Email Sent",
        description: "Check your email for password reset instructions.",
      });
    } catch (error: any) {
      console.error("Password reset error:", error);
      let errorMessage = "Failed to send reset email. Please try again.";
      
      if (error.code === "auth/user-not-found") {
        errorMessage = "No account found with this email address.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address.";
      } else if (error.code === "auth/too-many-requests") {
        errorMessage = "Too many requests. Please wait before trying again.";
      }
      
      toast({
        title: "Reset Failed",
        description: errorMessage,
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
    } else if (authStep === 'profile') {
      setAuthStep('password');
    } else if (authStep === 'forgot-password') {
      setAuthStep('login');
    } else if (authStep === 'reset-sent') {
      setAuthStep('login');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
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
          
          <DialogTitle className="text-2xl font-bold text-navy">
            {authStep === 'email' && 'Welcome to BumpaGo'}
            {authStep === 'login' && 'Welcome Back!'}
            {authStep === 'age' && 'Tell us about yourself'}
            {authStep === 'password' && 'Finalize Your Account'}
            {authStep === 'complete' && 'Welcome Back!'}
            {authStep === 'forgot-password' && 'Reset Your Password'}
            {authStep === 'reset-sent' && 'Check Your Email'}
          </DialogTitle>
          
          <p className="text-sm text-gray-600">
            {authStep === 'email' && 'Enter your email to get started'}
            {authStep === 'login' && 'Sign in to your account'}
            {authStep === 'age' && 'We need to verify your age'}
            {authStep === 'password' && 'We need these last few details from you'}
            {authStep === 'complete' && "Let's finish setting up your account"}
            {authStep === 'forgot-password' && 'Enter your email to receive reset instructions'}
            {authStep === 'reset-sent' && 'We\'ve sent you a password reset link'}
          </p>
        </DialogHeader>

        <div className="space-y-4">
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

              {loginError && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">
                  {loginError}
                </div>
              )}

              <div className="flex gap-2">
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

              <div className="text-center">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setAuthStep('forgot-password')}
                  className="text-sm text-blue-600 hover:text-blue-800"
                >
                  Forgot your password?
                </Button>
              </div>
            </form>
          )}

          {/* Age Verification Step */}
          {authStep === 'age' && (
            <form onSubmit={handleAgeSubmit} className="space-y-4">
              <div>
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  required
                  autoFocus
                />
                <p className="text-xs text-gray-500 mt-1">
                  You must be at least 13 years old to create an account
                </p>
              </div>

              <div className="flex gap-2">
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
                  Continue
                </Button>
              </div>
            </form>
          )}

          {/* Password Creation Step */}
          {authStep === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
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

              <div>
                <Label htmlFor="zipCode">Zip Code (Optional)</Label>
                <Input
                  id="zipCode"
                  type="text"
                  placeholder="Enter your zip code"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                />
                <p className="text-xs text-gray-500 mt-1">
                  We use this to personalize your experience
                </p>
              </div>

              <div className="flex gap-2">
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

          {/* Account Completion Step for Returning Guest Users */}
          {authStep === 'complete' && (
            <form onSubmit={handleAccountCompletion} className="space-y-4">
              <div>
                <Label htmlFor="zipCode">Zip Code (Optional)</Label>
                <Input
                  id="zipCode"
                  type="text"
                  placeholder="Enter your zip code"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  autoFocus
                />
                <p className="text-xs text-gray-500 mt-1">Used to personalize your experience</p>
              </div>

              <div>
                <Label htmlFor="password">Create Password *</Label>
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
                <Label htmlFor="confirmPassword">Confirm Password *</Label>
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

              <div className="flex gap-2">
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
                  disabled={loading || !password || !confirmPassword || password !== confirmPassword}
                  className="flex-1 bg-navy hover:bg-navy/90 text-white"
                >
                  {loading ? "Completing Account..." : "Complete Account"}
                </Button>
              </div>
            </form>
          )}

          {/* Profile Creation Step */}
          {authStep === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="text-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Create Your Collector Profile</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Let's set up your first collector profile to start hunting!
                </p>
              </div>

              <div>
                <Label htmlFor="firstName">First Name *</Label>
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
                <Label htmlFor="lastName">Last Name *</Label>
                <Input
                  id="lastName"
                  type="text"
                  placeholder="Enter your last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>

              {profileError && (
                <p className="text-red-500 text-sm">{profileError}</p>
              )}

              <div className="flex gap-2">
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
                  disabled={loading || !firstName.trim() || !lastName.trim()}
                  className="flex-1 bg-navy hover:bg-navy/90 text-white"
                >
                  {loading ? "Creating Profile..." : "Create Profile"}
                </Button>
              </div>
            </form>
          )}

          {/* Forgot Password Step */}
          {authStep === 'forgot-password' && (
            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={goBack}
                  className="flex-1"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-navy hover:bg-navy/90 text-white"
                >
                  {loading ? "Sending..." : "Send Reset Email"}
                </Button>
              </div>
            </form>
          )}

          {/* Reset Email Sent Step */}
          {authStep === 'reset-sent' && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                  <Mail className="h-6 w-6 text-green-600" />
                </div>
                <p className="text-sm text-gray-600">
                  We've sent password reset instructions to <strong>{email}</strong>
                </p>
              </div>
              
              <div className="text-center space-y-2">
                <p className="text-sm text-gray-600">
                  Click the link in your email to reset your password. The link will expire in 1 hour.
                </p>
                <p className="text-xs text-gray-500">
                  Didn't receive the email? Check your spam folder or try again.
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={goBack}
                  className="flex-1"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Login
                </Button>
                <Button
                  type="button"
                  onClick={() => setAuthStep('forgot-password')}
                  className="flex-1 bg-navy hover:bg-navy/90 text-white"
                >
                  Send Another Email
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}