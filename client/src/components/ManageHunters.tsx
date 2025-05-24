import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { User, Plus, UserCheck } from "lucide-react";

interface ManageHuntersProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: number;
  currentProfileId: number;
}

export default function ManageHunters({ isOpen, onClose, currentUserId, currentProfileId }: ManageHuntersProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAddForm, setShowAddForm] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  // Get all profiles for this user
  const { data: profiles } = useQuery({
    queryKey: ["/api/profiles/user", currentUserId],
    enabled: isOpen,
  });

  const addProfileMutation = useMutation({
    mutationFn: async (profileData: { userId: number; firstName: string; lastName: string; isSelf: boolean }) => {
      const result = await apiRequest("POST", "/api/profiles", profileData);
      return result.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profiles/user", currentUserId] });
      setShowAddForm(false);
      setFirstName("");
      setLastName("");
      toast({
        title: "Hunter Added!",
        description: "New hunter profile has been created successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create hunter profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAddHunter = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!firstName.trim() || !lastName.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter both first and last name.",
        variant: "destructive",
      });
      return;
    }

    addProfileMutation.mutate({
      userId: currentUserId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      isSelf: false,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Manage Hunters
          </DialogTitle>
          <DialogDescription>
            View and manage hunter profiles for your account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Current Hunters */}
          <div>
            <h3 className="text-lg font-semibold mb-3">Current Hunters</h3>
            <div className="grid gap-3">
              {profiles?.map((profile: any) => (
                <Card key={profile.id} className="relative">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="bg-blue-100 w-10 h-10 rounded-full flex items-center justify-center">
                          <User className="text-blue-600 h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="font-medium">
                            {profile.firstName} {profile.lastName}
                          </h4>
                          <p className="text-sm text-gray-500">
                            {profile.isSelf ? "Your profile" : "Hunter profile"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {profile.id === currentProfileId && (
                          <Badge variant="default" className="bg-green-100 text-green-800">
                            <UserCheck className="w-3 h-3 mr-1" />
                            Active
                          </Badge>
                        )}
                        {profile.isSelf && (
                          <Badge variant="secondary">
                            Account Owner
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Add New Hunter */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold">Add New Hunter</h3>
              {!showAddForm && (
                <Button
                  onClick={() => setShowAddForm(true)}
                  size="sm"
                  className="flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Hunter
                </Button>
              )}
            </div>

            {showAddForm && (
              <Card>
                <CardContent className="p-4">
                  <form onSubmit={handleAddHunter} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="firstName">First Name *</Label>
                        <Input
                          id="firstName"
                          type="text"
                          placeholder="Enter first name"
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
                          placeholder="Enter last name"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setShowAddForm(false);
                          setFirstName("");
                          setLastName("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={addProfileMutation.isPending}
                      >
                        {addProfileMutation.isPending ? "Adding..." : "Add Hunter"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}