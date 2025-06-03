import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, User, Plus, Edit } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface Profile {
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  birthMonth?: number;
  birthDay?: number;
  isSelf: boolean;
  createdAt: string;
}

interface ManageCollectorsProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUid: string;
  currentProfileId?: number | null;
  onProfileAdded?: () => void;
}

export default function ManageCollectors({ isOpen, onClose, firebaseUid, currentProfileId, onProfileAdded }: ManageCollectorsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAddForm, setShowAddForm] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthMonth, setBirthMonth] = useState<number | undefined>(undefined);
  const [birthDay, setBirthDay] = useState<number | undefined>(undefined);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);

  // Get all profiles for this user
  const { data: profiles, isLoading: profilesLoading } = useQuery({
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
    refetchOnMount: true,
    refetchOnWindowFocus: false
  });

  // Get user data to ensure we have the user ID
  const { data: userData } = useQuery({
    queryKey: [`/api/users/${firebaseUid}`],
    enabled: isOpen && !!firebaseUid,
  });

  // Clear cache when modal opens to ensure fresh data
  useEffect(() => {
    if (isOpen && firebaseUid) {
      queryClient.removeQueries({ queryKey: ["/api/profiles/by-firebase"] });
      queryClient.invalidateQueries({ queryKey: ["/api/profiles/by-firebase", firebaseUid] });
    }
  }, [isOpen, firebaseUid, queryClient]);

  // Debug: Log the profiles data
  console.log("ManageHunters - profiles data:", profiles);

  const profileMutation = useMutation({
    mutationFn: async (profileData: { id?: number; userId: number; firstName: string; lastName: string; birthMonth?: number; birthDay?: number; isSelf: boolean }) => {
      if (profileData.id) {
        // Update existing profile
        return apiRequest("PATCH", `/api/profiles/${profileData.id}`, profileData);
      } else {
        // Create new profile
        return apiRequest("POST", `/api/profiles`, profileData);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profiles/by-firebase", firebaseUid] });
      setShowAddForm(false);
      setFirstName("");
      setLastName("");
      setBirthMonth(undefined);
      setBirthDay(undefined);
      setEditingProfile(null);
      toast({
        title: "Success",
        description: editingProfile ? "Collector profile updated successfully!" : "Collector profile created successfully!",
      });
      
      if (onProfileAdded) {
        onProfileAdded();
      }
    },
    onError: (error) => {
      console.error("Error with profile:", error);
      toast({
        title: "Error",
        description: editingProfile ? "Failed to update collector profile. Please try again." : "Failed to create collector profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAddHunterClick = () => {
    setEditingProfile(null);
    setFirstName("");
    setLastName("");
    setBirthMonth(undefined);
    setBirthDay(undefined);
    setShowAddForm(true);
  };

  const handleEditProfile = (profile: Profile) => {
    setEditingProfile(profile);
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setBirthMonth(profile.birthMonth);
    setBirthDay(profile.birthDay);
    setShowAddForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a first name.",
        variant: "destructive",
      });
      return;
    }

    const userId = (userData as any)?.id || profiles?.[0]?.userId;
    if (!userId) {
      toast({
        title: "Error",
        description: "Unable to determine user ID. Please try again.",
        variant: "destructive",
      });
      return;
    }

    profileMutation.mutate({
      id: editingProfile?.id,
      userId: userId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      birthMonth: birthMonth,
      birthDay: birthDay,
      isSelf: false,
    });
  };

  const handleClose = () => {
    setShowAddForm(false);
    setFirstName("");
    setLastName("");
    setBirthMonth(undefined);
    setBirthDay(undefined);
    setEditingProfile(null);
    onClose();
  };

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" }
  ];

  const days = Array.from({ length: 31 }, (_, i) => i + 1);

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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEditProfile(profile)}
                  className="h-8 w-8 p-0 text-gray-400 hover:text-gray-600"
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            )) : (
              <div className="text-center py-6">
                <User className="h-12 w-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">No collectors yet</p>
                <p className="text-gray-400 text-xs">Add your first collector to get started</p>
              </div>
            )}
          </div>

          {/* Add Hunter Button or Forms */}
          {!showAddForm ? (
            <Button
              onClick={handleAddHunterClick}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white border-0"
              style={{ backgroundColor: '#2563eb', color: 'white' }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Collector
            </Button>
          ) : (
            <Card className="p-4">
              <form onSubmit={handleSubmit} className="space-y-4">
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
                  <Label htmlFor="lastName">Last Initial</Label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Enter last initial"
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
                        {months.map((month) => (
                          <SelectItem key={month.value} value={month.value.toString()}>
                            {month.label}
                          </SelectItem>
                        ))}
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
                        {days.map((day) => (
                          <SelectItem key={day} value={day.toString()}>
                            {day}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex space-x-2">
                  <Button
                    type="submit"
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white border-0"
                    style={{ backgroundColor: '#2563eb', color: 'white' }}
                    disabled={profileMutation.isPending}
                  >
                    {profileMutation.isPending 
                      ? (editingProfile ? "Updating..." : "Creating...") 
                      : (editingProfile ? "Update Profile" : "Create Profile")
                    }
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