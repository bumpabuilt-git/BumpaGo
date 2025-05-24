import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { HardHat, MapPin, User, Users, Eye, EyeOff } from "lucide-react";

export default function Login() {
  const [, setLocation] = useLocation();
  const { user, signUp, signIn } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState<"auth" | "profile" | "name">("auth");
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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

    try {
      setLoading(true);
      if (isSignUp) {
        await signUp(email, password);
        toast({
          title: "Account Created!",
          description: "Welcome to Bumpa Built! Now let's set up your profile.",
        });
      } else {
        await signIn(email, password);
        // Check if user already has a profile
        setLocation("/dashboard");
        return;
      }
      setStep("profile");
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

  const handleProfileChoice = async (isSelf: boolean) => {
    if (isSelf) {
      await createProfile(true);
    } else {
      setStep("name");
    }
  };

  const createProfile = async (isSelf: boolean) => {
    try {
      setLoading(true);
      
      const profileData = {
        firebaseUid: user?.uid || "",
        linkedToUserId: isSelf ? null : user?.uid,
        firstName: isSelf ? "Hunter" : firstName,
        lastName: isSelf ? user?.email?.split('@')[0] || "User" : lastName,
        isSelf,
      };

      await apiRequest("POST", "/api/profiles", profileData);
      
      toast({
        title: "Welcome to Bumpa Built!",
        description: "Your hunter profile has been created. Let's start collecting!",
      });
      
      setLocation("/dashboard");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProfile = () => {
    if (!firstName.trim() || !lastName.trim()) {
      toast({
        title: "Required Fields",
        description: "Please enter both first and last name.",
        variant: "destructive",
      });
      return;
    }
    createProfile(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-8">
          <div className="text-center mb-8">
            <div className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
              <MapPin className="text-blue-600 h-8 w-8" />
            </div>
            <h1 className="font-display text-3xl text-gray-900 mb-2">Bumpa Built</h1>
            <p className="text-gray-600">Your construction scavenger hunt adventure!</p>
          </div>

          {step === "auth" && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  {isSignUp ? "Create Account" : "Welcome Back"}
                </h2>
                <p className="text-gray-600 text-sm">
                  {isSignUp ? "Sign up to start your hunt" : "Sign in to continue your adventure"}
                </p>
              </div>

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
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 h-auto"
                >
                  <HardHat className="mr-2 h-5 w-5" />
                  {isSignUp ? "Create Account & Start Hunt" : "Sign In & Continue Hunt"}
                </Button>
              </form>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                >
                  {isSignUp 
                    ? "Already have an account? Sign in" 
                    : "Need an account? Sign up"}
                </button>
              </div>
            </div>
          )}

          {step === "profile" && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-center text-gray-900">
                Who's this hunt for?
              </h2>
              
              <div className="space-y-3">
                <Button
                  onClick={() => handleProfileChoice(true)}
                  disabled={loading}
                  variant="outline"
                  className="w-full py-4 h-auto border-2 border-blue-200 hover:border-blue-500 hover:bg-blue-50 text-blue-700"
                >
                  <User className="mr-2 h-5 w-5" />
                  For Me
                </Button>
                
                <Button
                  onClick={() => handleProfileChoice(false)}
                  disabled={loading}
                  variant="outline"
                  className="w-full py-4 h-auto border-2 border-gray-200 hover:border-gray-400 hover:bg-gray-50 text-gray-700"
                >
                  <Users className="mr-2 h-5 w-5" />
                  For Someone Else
                </Button>
              </div>
            </div>
          )}

          {step === "name" && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-center text-gray-900">
                Enter Hunter's Name
              </h2>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    type="text"
                    placeholder="First Name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    type="text"
                    placeholder="Last Name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
                <Button
                  onClick={handleCreateProfile}
                  disabled={loading || !firstName.trim() || !lastName.trim()}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  Create Hunter Profile
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}