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
  const { data: profiles, isLoading: profilesLoading, isFetching: profilesFetching } = useQuery({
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
    // Check if user already has 4 profiles
    if (profiles && profiles.length >= 4) {
      toast({
        title: "Profile Limit Reached",
        description: "You can have a maximum of 4 collector profiles per user.",
        variant: "destructive",
      });
      return;
    }
    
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

    // Check profile limit when creating a new profile (not editing)
    if (!editingProfile && profiles && profiles.length >= 4) {
      toast({
        title: "Profile Limit Reached",
        description: "You can have a maximum of 4 collector profiles per user.",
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
      <DialogContent className="sm:max-w-md bg-white border-2 border-[#173075] rounded-xl shadow-xl">
        <DialogHeader className="pb-4 border-b border-gray-200">
          <DialogTitle className="flex items-center gap-3 text-xl font-bold text-[#173075]">
            <Users className="h-6 w-6 text-[#173075]" />
            Manage Collectors
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Profiles List */}
          <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
            {profiles && profiles.length > 0 ? profiles.map((profile: Profile) => (
              <div key={profile.id} className="flex items-center gap-3 p-4 bg-[#f8fafc] border border-gray-200 rounded-xl hover:border-[#173075] transition-colors">
                <div className="h-10 w-10 rounded-full bg-[#173075] flex items-center justify-center">
                  <User className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-[#173075] text-lg">
                    {profile.firstName} {profile.lastName}
                  </p>
                  {profile.isSelf && (
                    <Badge variant="secondary" className="text-xs mt-1 bg-[#173075] text-white hover:bg-[#173075]">
                      You
                    </Badge>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEditProfile(profile)}
                  className="h-9 w-9 p-0 text-[#173075] hover:text-white hover:bg-[#173075] border border-[#173075] rounded-lg transition-colors"
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            )) : (
              <div className="text-center py-8 bg-[#f8fafc] border-2 border-dashed border-gray-300 rounded-xl">
                <User className="h-16 w-16 text-[#173075] mx-auto mb-4" />
                <p className="text-[#173075] text-lg font-semibold">No collectors yet</p>
                <p className="text-gray-600 text-sm mt-1">Add your first collector to get started</p>
              </div>
            )}
          </div>

          {/* Add Hunter Button or Forms */}
          {!showAddForm ? (
            <div className="space-y-2">
              <Button
                onClick={handleAddHunterClick}
                disabled={profilesLoading || profilesFetching || profileMutation.isPending || (profiles && profiles.length >= 4)}
                className="w-full bg-[#173075] hover:bg-[#173075]/90 text-white border-0 font-semibold text-lg py-3 rounded-xl transition-colors shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="button-add-collector"
              >
                <Plus className="mr-2 h-5 w-5" />
                {profilesLoading || profilesFetching || profileMutation.isPending ? "Loading..." : "Add Collector"}
              </Button>
              {profiles && profiles.length >= 4 && !profilesFetching && (
                <p className="text-sm text-gray-600 text-center">
                  Maximum of 4 collector profiles per user
                </p>
              )}
            </div>
          ) : (
            <Card className="p-6 border-2 border-[#173075] rounded-xl shadow-lg bg-white">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <Label htmlFor="firstName" className="text-[#173075] font-semibold text-sm">First Name</Label>
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Enter first name"
                    required
                    className="mt-2 border-2 border-gray-300 focus:border-[#173075] focus:ring-[#173075] rounded-lg"
                  />
                </div>
                <div>
                  <Label htmlFor="lastName" className="text-[#173075] font-semibold text-sm">Last Initial</Label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Enter last initial"
                    className="mt-2 border-2 border-gray-300 focus:border-[#173075] focus:ring-[#173075] rounded-lg"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="birthMonth" className="text-[#173075] font-semibold text-sm">Birth Month (Optional)</Label>
                    <Select 
                      value={birthMonth?.toString() || ""} 
                      onValueChange={(value) => setBirthMonth(value ? parseInt(value) : undefined)}
                    >
                      <SelectTrigger className="mt-2 border-2 border-gray-300 focus:border-[#173075] focus:ring-[#173075] rounded-lg">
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
                    <Label htmlFor="birthDay" className="text-[#173075] font-semibold text-sm">Birth Day (Optional)</Label>
                    <Select 
                      value={birthDay?.toString() || ""} 
                      onValueChange={(value) => setBirthDay(value ? parseInt(value) : undefined)}
                    >
                      <SelectTrigger className="mt-2 border-2 border-gray-300 focus:border-[#173075] focus:ring-[#173075] rounded-lg">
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

                <div className="flex space-x-3 pt-2">
                  <Button
                    type="submit"
                    className="flex-1 bg-[#173075] hover:bg-[#173075]/90 text-white border-0 font-semibold py-3 rounded-lg transition-colors shadow-md"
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
                    className="flex-1 border-2 border-[#173075] text-[#173075] hover:bg-[#173075] hover:text-white font-semibold py-3 rounded-lg transition-colors"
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