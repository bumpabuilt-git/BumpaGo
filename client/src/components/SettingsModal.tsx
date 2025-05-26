import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProfile: any;
}

// List of pseudonyms from attached file
const PSEUDONYM_NAMES = [
  "SpicyRaccoon", "SnappyLlama", "SpicyLlama", "CozyFox", "FuzzySloth", "WhistlingLlama",
  "SneakyRaccoon", "TinyNarwhal", "BubblyRaccoon", "GentleDragon", "GlitterMoose", "NimbleStingray",
  "SillyPlatypus", "CheekyChameleon", "LoopyFox", "BubblyPenguin", "ChillySquid", "CuriousNarwhal",
  "BubblyGiraffe", "ChillyPenguin", "JumpyBear", "GrumpyBeaver", "PuffyNarwhal", "MellowDragon",
  "SpicyOwl", "JumpyFox", "SpottedOtter", "TwistyKoala", "PuffyOtter", "SillyBadger",
  "MysticStingray", "CuriousRaccoon", "JumpyGoose", "WackyPlatypus", "CuriousTurtle", "JumpyCrab",
  "CuriousGiraffe", "ZanyHedgehog", "LazyTurtle", "MellowKoala", "TrickyChameleon", "SnappyFerret",
  "SecretFox", "CheekyBear", "SecretGoose", "ChillyTurtle", "TwistyUnicorn", "ChillyCorgi",
  "WackyDragon", "GentleCorgi", "PeppyCrab", "SecretHedgehog", "WhistlingYak", "SillyPenguin",
  "SnappyUnicorn", "TrickySquid", "NimbleOwl", "TinySloth", "ZanyGiraffe", "SneakyShark",
  "TinyWalrus", "TwistyDragon", "SneakyYak", "CozyHedgehog", "JumpyOwl", "WhistlingFerret",
  "SpottedSquid", "WackyHedgehog", "TinyShark", "CozyUnicorn", "JumpyPenguin", "WackyTurtle",
  "SneakyCrab", "BubblyUnicorn", "TinyCorgi", "GentleNarwhal", "SpottedBadger", "SecretRaccoon",
  "MellowWalrus", "JumpyRaccoon", "PuffyYak", "SecretPlatypus", "BouncyOtter", "CozyOwl",
  "CuriousLlama", "BouncyCorgi", "TinyTurtle", "SillyGiraffe", "GrumpyStingray", "TwistyHedgehog",
  "CozyFerret", "MysticSloth", "SpicyCorgi", "MellowRaccoon", "GlitterWalrus", "FuzzyBadger",
  "GlitterCorgi", "ChillyOwl", "TinyOwl", "PuffyBear"
];

const generateUniquePseudonym = async (): Promise<string> => {
  // Get a random name from the list
  const randomName = PSEUDONYM_NAMES[Math.floor(Math.random() * PSEUDONYM_NAMES.length)];
  
  // Generate a random 3-digit number
  const randomNumber = Math.floor(Math.random() * 900) + 100; // 100-999
  
  const pseudonym = `${randomName}${randomNumber}`;
  
  // Check if this pseudonym is already taken
  try {
    const response = await fetch(`/api/admin/profiles/check-pseudonym/${encodeURIComponent(pseudonym)}`);
    const { isAvailable } = await response.json();
    
    if (isAvailable) {
      return pseudonym;
    } else {
      // If not available, try again recursively
      return generateUniquePseudonym();
    }
  } catch (error) {
    console.error('Error checking pseudonym availability:', error);
    return pseudonym; // Return anyway if check fails
  }
};

export default function SettingsModal({ isOpen, onClose, currentProfile }: SettingsModalProps) {
  const [displayPreference, setDisplayPreference] = useState(
    currentProfile?.displayNamePreference || "full_name"
  );
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateProfileMutation = useMutation({
    mutationFn: async (data: { displayNamePreference: string; pseudonym?: string }) => {
      console.log('Sending update request with data:', data);
      
      const response = await fetch(`/api/admin/profiles/${currentProfile.id}/display-preference`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Response error:', errorText);
        throw new Error(`Failed to update display preference: ${errorText}`);
      }
      
      const responseText = await response.text();
      console.log('Response text:', responseText);
      
      if (!responseText) {
        throw new Error('Empty response from server');
      }
      
      try {
        return JSON.parse(responseText);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        throw new Error('Invalid JSON response from server');
      }
    },
    onSuccess: () => {
      toast({
        title: "Settings Updated",
        description: "Your display preference has been saved successfully.",
      });
      
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/profiles'] });
      queryClient.invalidateQueries({ queryKey: ['/api/leaderboard'] });
      
      onClose();
    },
    onError: (error) => {
      console.error('Error updating display preference:', error);
      toast({
        title: "Error",
        description: "Failed to update display preference. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = async () => {
    try {
      let pseudonym = currentProfile?.pseudonym;
      
      // If switching to anonymous and no pseudonym exists, generate one
      if (displayPreference === "anonymous" && !pseudonym) {
        pseudonym = await generateUniquePseudonym();
      }
      
      await updateProfileMutation.mutateAsync({
        displayNamePreference: displayPreference,
        pseudonym: displayPreference === "anonymous" ? pseudonym : undefined,
      });
      
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  };

  const getDisplayNamePreview = () => {
    const firstName = currentProfile?.firstName || "First";
    const lastName = currentProfile?.lastName || "Last";
    const pseudonym = currentProfile?.pseudonym || "ExampleName123";
    
    switch (displayPreference) {
      case "full_name":
        return `${firstName} ${lastName}`;
      case "first_last_initial":
        return `${firstName} ${lastName.charAt(0)}.`;
      case "first_name":
        return firstName;
      case "anonymous":
        return pseudonym;
      default:
        return `${firstName} ${lastName}`;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">
            Settings
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          <div>
            <Label className="text-base font-medium text-gray-900 mb-3 block">
              Leaderboard Display Name
            </Label>
            <p className="text-sm text-gray-600 mb-4">
              Choose how your name appears on the leaderboard and in public rankings.
            </p>
            
            <RadioGroup
              value={displayPreference}
              onValueChange={setDisplayPreference}
              className="space-y-3"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="full_name" id="full_name" />
                <Label htmlFor="full_name" className="cursor-pointer">
                  Full Name
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="first_last_initial" id="first_last_initial" />
                <Label htmlFor="first_last_initial" className="cursor-pointer">
                  First Name + Last Initial
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="first_name" id="first_name" />
                <Label htmlFor="first_name" className="cursor-pointer">
                  First Name Only
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="anonymous" id="anonymous" />
                <Label htmlFor="anonymous" className="cursor-pointer">
                  Anonymous
                </Label>
              </div>
            </RadioGroup>
            
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">
                <strong>Preview:</strong> {getDisplayNamePreview()}
              </p>
            </div>
          </div>
          
          <div className="flex space-x-3">
            <Button
              onClick={onClose}
              variant="outline"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={updateProfileMutation.isPending}
              className="flex-1 bg-navy hover:bg-navy/90 text-white"
            >
              {updateProfileMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}