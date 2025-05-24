import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { HardHat, MapPin, User, Users } from "lucide-react";

export default function Login() {
  const [, setLocation] = useLocation();
  const { user, signInAnonymous } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState<"auth" | "profile" | "name">("auth");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleAnonymousSignIn = async () => {
    try {
      setLoading(true);
      await signInAnonymous();
      setStep("profile");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to sign in. Please try again.",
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
        firstName: isSelf ? "Anonymous" : firstName,
        lastName: isSelf ? "Hunter" : lastName,
        isSelf,
      };

      await apiRequest("POST", "/api/profiles", profileData);
      
      toast({
        title: "Welcome to Bumpa Built!",
        description: "Your hunter profile has been created.",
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
    <div className="min-h-screen bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-8">
          <div className="text-center mb-8">
            <div className="bg-primary-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
              <MapPin className="text-primary-600 h-8 w-8" />
            </div>
            <h1 className="font-display text-3xl text-gray-900 mb-2">Bumpa Built</h1>
            <p className="text-gray-600">Your construction adventure awaits!</p>
          </div>

          {step === "auth" && (
            <div className="space-y-6">
              <Button
                onClick={handleAnonymousSignIn}
                disabled={loading}
                className="w-full bg-primary-500 hover:bg-primary-600 text-white py-4 h-auto"
              >
                <HardHat className="mr-2 h-5 w-5" />
                Start Anonymous Hunt
              </Button>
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
                  className="w-full py-4 h-auto border-2 border-primary-200 hover:border-primary-500 hover:bg-primary-50 text-primary-700"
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
                <Input
                  type="text"
                  placeholder="First Name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full"
                />
                <Input
                  type="text"
                  placeholder="Last Name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full"
                />
                <Button
                  onClick={handleCreateProfile}
                  disabled={loading || !firstName.trim() || !lastName.trim()}
                  className="w-full bg-primary-500 hover:bg-primary-600"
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
