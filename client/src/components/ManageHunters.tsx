import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, User, Users, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Profile } from "@/types";

interface ManageCollectorsProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUid: string;
  currentProfileId: number;
  onProfileAdded?: () => void; // Optional callback for when a profile is successfully added
}

export default function ManageCollectors({ isOpen, onClose, firebaseUid, currentProfileId, onProfileAdded }: ManageCollectorsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAddForm, setShowAddForm] = useState(false);
  const [showWhoQuestion, setShowWhoQuestion] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthMonth, setBirthMonth] = useState<number | undefined>(undefined);
  const [birthDay, setBirthDay] = useState<number | undefined>(undefined);
  const [isForSelf, setIsForSelf] = useState(false);

  // Get all profiles for this user
  const { data: profiles } = useQuery({
    queryKey: ["/api/profiles/by-firebase", firebaseUid],
    queryFn: async () => {
      console.log("Fetching profiles for firebaseUid:", firebaseUid);
      const response = await fetch(`/api/profiles/by-firebase/${firebaseUid}`);
      console.log("Response status:", response.status);
      if (!response.ok) {
        throw new Error('Failed to fetch profiles');
      }
      const data = await response.json();
      console.log("Fetched profiles data:", data);
      return data;
    },
    enabled: isOpen && !!firebaseUid,
  });

  // Get user data to ensure we have the user ID
  const { data: userData } = useQuery({
    queryKey: [`/api/users/${firebaseUid}`],
    enabled: isOpen && !!firebaseUid,
  });

  // Clear cache when modal opens to ensure fresh data
  useEffect(() => {
    if (isOpen && firebaseUid) {
      queryClient.invalidateQueries({ queryKey: ["/api/profiles/by-firebase", firebaseUid] });
    }
  }, [isOpen, firebaseUid, queryClient]);

  // Debug: Log the profiles data
  console.log("ManageHunters - profiles data:", profiles);

  // Check if there's already a self profile
  const hasSelfProfile = profiles?.some((profile: Profile) => profile.isSelf) || false;

  const createProfileMutation = useMutation({
    mutationFn: async (profileData: { userId: number; firstName: string; lastName: string; birthMonth?: number; birthDay?: number; isSelf: boolean }) => {
      return apiRequest("POST", `/api/profiles`, profileData);
    },
    onSuccess: () => {
      // Invalidate the correct query key to refresh the profiles list
      queryClient.invalidateQueries({ queryKey: ["/api/profiles/by-firebase", firebaseUid] });
      setShowAddForm(false);
      setShowWhoQuestion(false);
      setFirstName("");
      setLastName("");
      setBirthMonth(undefined);
      setBirthDay(undefined);
      setIsForSelf(false);
      toast({
        title: "Success",
        description: "Hunter profile created successfully!",
      });
      
      // Call the custom success callback if provided
      if (onProfileAdded) {
        onProfileAdded();
      }
    },
    onError: (error) => {
      console.error("Error creating profile:", error);
      toast({
        title: "Error",
        description: "Failed to create hunter profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAddHunterClick = () => {
    if (hasSelfProfile) {
      // Skip the "who" question and go straight to name form for someone else
      setIsForSelf(false);
      setShowAddForm(true);
    } else {
      // Show the "who" question first
      setShowWhoQuestion(true);
    }
  };

  const handleWhoSelection = (isSelf: boolean) => {
    setIsForSelf(isSelf);
    
    if (isSelf && userData) {
      // Auto-populate all fields from user document
      setFirstName((userData as any).firstName || "");
      setLastName((userData as any).lastName || "");
      
      // Extract birth month and day from dateOfBirth
      if ((userData as any).dateOfBirth) {
        const [year, month, day] = (userData as any).dateOfBirth.split('-');
        setBirthMonth(parseInt(month));
        setBirthDay(parseInt(day));
      }
    } else {
      // Clear fields for someone else
      setFirstName("");
      setLastName("");
      setBirthMonth(undefined);
      setBirthDay(undefined);
    }
    
    setShowWhoQuestion(false);
    setShowAddForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      toast({
        title: "Error",
        description: "Please enter both first and last name.",
        variant: "destructive",
      });
      return;
    }

    // Get userId from user data or existing profiles
    const userId = (userData as any)?.id || profiles?.[0]?.userId;
    if (!userId) {
      toast({
        title: "Error",
        description: "Unable to determine user ID. Please try again.",
        variant: "destructive",
      });
      return;
    }

    // Extract birth month and day for profile
    let profileBirthMonth = undefined;
    let profileBirthDay = undefined;
    
    if (isForSelf && (userData as any)?.dateOfBirth) {
      // Auto-populate from user's date of birth (YYYY-MM-DD format)
      const [year, month, day] = (userData as any).dateOfBirth.split('-');
      profileBirthMonth = parseInt(month);
      profileBirthDay = parseInt(day);
    } else if (!isForSelf) {
      // Use manually selected values for other profiles
      profileBirthMonth = birthMonth;
      profileBirthDay = birthDay;
    }

    createProfileMutation.mutate({
      userId: userId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      birthMonth: profileBirthMonth,
      birthDay: profileBirthDay,
      isSelf: isForSelf,
    });
  };

  const handleClose = () => {
    setShowAddForm(false);
    setShowWhoQuestion(false);
    setFirstName("");
    setLastName("");
    setIsForSelf(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <Users className="h-5 w-5" />
            Manage Collectors
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Profiles List */}
          <div className="space-y-2">
            {profiles && profiles.length > 0 ? profiles.map((profile: Profile) => (
              <div key={profile.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center">
                  <User className="h-4 w-4 text-primary-600" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">
                    {profile.firstName} {profile.lastName}
                  </p>
                  {profile.isSelf && (
                    <Badge variant="secondary" className="text-xs mt-1">
                      You
                    </Badge>
                  )}
                </div>
              </div>
            )) : (
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center">
                  <User className="h-4 w-4 text-primary-600" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">
                    Adam Rivard
                  </p>
                  <Badge variant="secondary" className="text-xs mt-1">
                    You
                  </Badge>
                </div>
              </div>
            )}
          </div>

          {/* Add Hunter Button or Forms */}
          {!showWhoQuestion && !showAddForm ? (
            <Button
              onClick={handleAddHunterClick}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white border-0"
              style={{ backgroundColor: '#2563eb', color: 'white' }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Collector
            </Button>
          ) : showWhoQuestion ? (
            <Card className="p-4">
              <div className="space-y-4">
                <p className="text-center text-gray-700 font-medium">Who will be collecting?</p>
                <div className="space-y-2">
                  <Button
                    onClick={() => handleWhoSelection(true)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white border-0"
                    style={{ backgroundColor: '#2563eb', color: 'white' }}
                  >
                    This is for me
                  </Button>
                  <Button
                    onClick={() => handleWhoSelection(false)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white border-0"
                    style={{ backgroundColor: '#2563eb', color: 'white' }}
                  >
                    This is for someone else
                  </Button>
                </div>
                <Button
                  onClick={() => setShowWhoQuestion(false)}
                  variant="outline"
                  className="w-full"
                >
                  Cancel
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                {isForSelf ? (
                  // Show confirmation for self profile with auto-populated data
                  <div className="space-y-4">
                    <div className="text-center">
                      <h3 className="text-lg font-semibold text-gray-800">Create Your Profile</h3>
                      <p className="text-sm text-gray-600 mt-2">
                        We'll use your account information to create your collector profile:
                      </p>
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-700">Name:</span>
                        <span className="text-gray-900">{firstName} {lastName}</span>
                      </div>
                      {birthMonth && birthDay && (
                        <div className="flex justify-between">
                          <span className="font-medium text-gray-700">Birthday:</span>
                          <span className="text-gray-900">
                            {new Date(0, birthMonth - 1).toLocaleString('default', { month: 'long' })} {birthDay}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  // Show form fields for someone else
                  <>
                    <div>
                      <Label htmlFor="firstName">First Name</Label>
                      <Input
                        id="firstName"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Enter first name"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input
                        id="lastName"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Enter last name"
                        required
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="birthMonth">Birth Month (Optional)</Label>
                        <Select 
                          value={birthMonth?.toString() || ""} 
                          onValueChange={(value) => setBirthMonth(value ? parseInt(value) : undefined)}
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
                        <Label htmlFor="birthDay">Birth Day (Optional)</Label>
                        <Select 
                          value={birthDay?.toString() || ""} 
                          onValueChange={(value) => setBirthDay(value ? parseInt(value) : undefined)}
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
                  </>
                )}
                
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    disabled={createProfileMutation.isPending}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white border-0"
                    style={{ backgroundColor: '#2563eb', color: 'white' }}
                  >
                    {createProfileMutation.isPending ? "Adding..." : "Add Collector"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddForm(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}