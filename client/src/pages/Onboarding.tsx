import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { MapPin, User } from "lucide-react";

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [zipcode, setZipcode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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

    try {
      setLoading(true);
      
      // First create the user document
      const userData = {
        firebaseUid: user?.uid || "",
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: user?.email || "",
        zipcode: zipcode.trim(),
      };

      const userResult = await apiRequest("POST", "/api/users", userData);
      const createdUser = await userResult.json();

      // Then create a profile for this user (themselves)
      const profileData = {
        userId: createdUser.id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        isSelf: true,
      };

      await apiRequest("POST", "/api/profiles", profileData);
      
      toast({
        title: "Welcome to Bumpa Built!",
        description: "Your profile has been created. Let's start your scavenger hunt adventure!",
      });
      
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
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
            <MapPin className="text-blue-600 h-8 w-8" />
          </div>
          <CardTitle className="text-2xl text-gray-900">Welcome to Bumpa Built!</CardTitle>
          <CardDescription>
            Let's set up your hunter profile to get started with your construction scavenger hunt adventure.
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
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

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <User className="text-blue-600 h-5 w-5 mt-0.5" />
                <div>
                  <h3 className="font-medium text-blue-900">Your Information</h3>
                  <p className="text-sm text-blue-700 mt-1">
                    Email: {user?.email}
                  </p>
                  <p className="text-xs text-blue-600 mt-2">
                    This information will be used to create your hunter profile and track your progress.
                  </p>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 h-auto"
            >
              {loading ? "Creating Profile..." : "Start My Hunt Adventure"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}