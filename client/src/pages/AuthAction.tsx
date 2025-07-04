import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { confirmPasswordReset, verifyPasswordResetCode, applyActionCode } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Eye, EyeOff, CheckCircle, AlertCircle, KeyRound, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Layout from "../components/Layout";

export default function AuthAction() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [email, setEmail] = useState("");
  const [actionCode, setActionCode] = useState("");
  const [actionMode, setActionMode] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // Get the action parameters from URL
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get("oobCode");
    const mode = urlParams.get("mode");

    if (!code || !mode) {
      setError("Invalid or missing action code. Please use the link from your email.");
      setIsVerifying(false);
      return;
    }

    setActionCode(code);
    setActionMode(mode);

    // Handle different action modes
    if (mode === "resetPassword") {
      // Verify the reset code and get the email
      verifyPasswordResetCode(auth, code)
        .then((email) => {
          setEmail(email);
          setIsVerifying(false);
        })
        .catch((error) => {
          console.error("Error verifying reset code:", error);
          setError("Invalid or expired password reset link. Please request a new one.");
          setIsVerifying(false);
        });
    } else if (mode === "verifyEmail") {
      // Apply the email verification action
      applyActionCode(auth, code)
        .then(async () => {
          // Email verification successful, now sync with database
          try {
            const user = auth.currentUser;
            if (user) {
              const response = await fetch('/api/users/sync-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ firebaseUid: user.uid }),
              });
              
              if (response.ok) {
                const result = await response.json();
                console.log('Email synced with database:', result);
              } else {
                console.error('Failed to sync email with database');
              }
            }
          } catch (syncError) {
            console.error('Error syncing email with database:', syncError);
            // Don't fail the verification process if sync fails
          }
          
          setSuccess(true);
          setIsVerifying(false);
          toast({
            title: "Email Updated Successfully",
            description: "Your email address has been verified and updated in your account!",
          });
        })
        .catch((error) => {
          console.error("Error verifying email:", error);
          setError("Invalid or expired email verification link.");
          setIsVerifying(false);
        });
    } else {
      setError("Unsupported action type.");
      setIsVerifying(false);
    }
  }, [toast]);

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();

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

    setIsLoading(true);
    try {
      await confirmPasswordReset(auth, actionCode, password);
      setSuccess(true);
      toast({
        title: "Password Reset Successful",
        description: "Your password has been updated. You can now sign in with your new password.",
      });
    } catch (error: any) {
      console.error("Error resetting password:", error);
      let errorMessage = "Failed to reset password. Please try again.";
      
      if (error.code === "auth/expired-action-code") {
        errorMessage = "This reset link has expired. Please request a new password reset.";
      } else if (error.code === "auth/invalid-action-code") {
        errorMessage = "Invalid reset link. Please request a new password reset.";
      } else if (error.code === "auth/weak-password") {
        errorMessage = "Password is too weak. Please choose a stronger password.";
      }
      
      toast({
        title: "Reset Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isVerifying) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-md w-full space-y-8">
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy mx-auto mb-4"></div>
                  <p className="text-gray-600">Verifying your request...</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-md w-full space-y-8">
            <Card>
              <CardHeader className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                  <AlertCircle className="h-6 w-6 text-red-600" />
                </div>
                <CardTitle className="text-xl text-gray-900">Action Failed</CardTitle>
              </CardHeader>
              <CardContent className="text-center space-y-4">
                <p className="text-gray-600">{error}</p>
                <Button 
                  onClick={() => setLocation("/login")}
                  className="w-full bg-navy hover:bg-navy/90"
                >
                  Go to Login
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  if (success) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-md w-full space-y-8">
            <Card>
              <CardHeader className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <CardTitle className="text-xl text-gray-900">
                  {actionMode === "resetPassword" ? "Password Reset Complete" : "Email Verified"}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center space-y-4">
                <p className="text-gray-600">
                  {actionMode === "resetPassword" 
                    ? "Your password has been successfully reset. You can now sign in with your new password."
                    : "Your email has been successfully verified. You can now use all features of BumpaGo."
                  }
                </p>
                <Button 
                  onClick={() => setLocation("/login")}
                  className="w-full bg-navy hover:bg-navy/90"
                >
                  Sign In to BumpaGo
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  // Password reset form
  if (actionMode === "resetPassword") {
    return (
      <Layout>
        <div className="flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100">
                <KeyRound className="h-6 w-6 text-blue-600" />
              </div>
              <CardTitle className="text-2xl text-gray-900">Reset Your Password</CardTitle>
              <CardDescription>
                Enter a new password for <strong>{email}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div>
                  <Label htmlFor="password">New Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter new password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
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
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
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
                  disabled={isLoading}
                  className="w-full bg-navy hover:bg-navy/90"
                >
                  {isLoading ? "Updating Password..." : "Reset Password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
        </div>
      </Layout>
    );
  }

  return null;
}