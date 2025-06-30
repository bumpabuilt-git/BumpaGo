import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { ArrowLeft, CheckCircle, Circle, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import ModeratorRoute from "@/components/ModeratorRoute";
import Layout from "@/components/Layout";
import { useLocation } from "wouter";

interface Hunt {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date;
}

interface RaffleEntry {
  id: string;
  huntId: number;
  profileId: number;
  entryType: string;
  validated: boolean;
  submittedAt: Date;
  profileFirstName: string;
  profileLastName: string;
  userFirstName: string;
  userLastName: string;
  userEmail: string;
}

export default function CollectionValidation() {
  const [, setLocation] = useLocation();
  const [selectedHuntId, setSelectedHuntId] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch hunts for the dropdown
  const { data: hunts, isLoading: huntsLoading } = useQuery({
    queryKey: ['/api/admin/hunts'],
  });

  // Fetch raffle entries for the selected hunt
  const { data: raffleEntries, isLoading: entriesLoading } = useQuery({
    queryKey: [`/api/admin/raffle-entries?huntId=${selectedHuntId}`],
    enabled: !!selectedHuntId,
    staleTime: 0, // Always consider data stale for real-time admin operations
    gcTime: 0, // Don't cache for admin moderation (garbage collection time)
  });

  // Fetch all collections to detect completed profiles without raffle entries
  const { data: allCollections, isLoading: collectionsLoading } = useQuery({
    queryKey: ['/api/admin/collections'],
    enabled: !!selectedHuntId,
  });

  // Fetch all items to determine completion requirements
  const { data: allItems, isLoading: itemsLoading } = useQuery({
    queryKey: ['/api/admin/items'],
    enabled: !!selectedHuntId,
  });

  // Fetch all profiles to get profile information
  const { data: allProfiles, isLoading: profilesLoading } = useQuery({
    queryKey: ['/api/admin/profiles'],
    enabled: !!selectedHuntId,
  });

  // Fetch all users to get email information
  const { data: allUsers, isLoading: usersLoading } = useQuery({
    queryKey: ['/api/admin/users'],
    enabled: !!selectedHuntId,
  });

  // Mutation to validate an entry
  const validateEntryMutation = useMutation({
    mutationFn: async (entryId: string) => {
      console.log("Validating entry with ID:", entryId);
      return apiRequest('PATCH', `/api/admin/raffle-entries/${entryId}/validate`, { validated: true });
    },
    onSuccess: () => {
      toast({
        title: "Entry Validated",
        description: "Collection completion has been verified successfully.",
      });
      // Invalidate with aggressive cache settings for real-time updates
      queryClient.invalidateQueries({ 
        queryKey: [`/api/admin/raffle-entries?huntId=${selectedHuntId}`],
        refetchType: 'active'
      });
      queryClient.refetchQueries({ 
        queryKey: [`/api/admin/raffle-entries?huntId=${selectedHuntId}`]
      });
    },
    onError: (error) => {
      toast({
        title: "Validation Failed",
        description: "Failed to validate the entry. Please try again.",
        variant: "destructive",
      });
      console.error('Validation error:', error);
    },
  });

  // Mutation to add a raffle entry for completed profiles
  const addRaffleEntryMutation = useMutation({
    mutationFn: async ({ profileId, huntId }: { profileId: number; huntId: number }) => {
      console.log("Adding raffle entry for profile:", profileId, "hunt:", huntId);
      return apiRequest('POST', '/api/admin/raffle-entries', {
        profileId,
        huntId,
        entryType: 'collection_complete',
        validated: false
      });
    },
    onSuccess: () => {
      toast({
        title: "Raffle Entry Added",
        description: "Collection completion raffle entry has been created successfully.",
      });
      // Invalidate cache to refresh the display
      queryClient.invalidateQueries({ 
        queryKey: [`/api/admin/raffle-entries?huntId=${selectedHuntId}`],
        refetchType: 'active'
      });
      queryClient.refetchQueries({ 
        queryKey: [`/api/admin/raffle-entries?huntId=${selectedHuntId}`]
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Add Entry",
        description: "Failed to create raffle entry. Please try again.",
        variant: "destructive",
      });
      console.error('Add raffle entry error:', error);
    },
  });



  const handleValidateEntry = (entryId: string) => {
    validateEntryMutation.mutate(entryId);
  };

  const handleAddRaffleEntry = (profileId: number, huntId: number) => {
    addRaffleEntryMutation.mutate({ profileId, huntId });
  };



  // Helper function to detect completed profiles
  const getCompletedProfiles = () => {
    if (!selectedHuntId || !Array.isArray(allCollections) || !Array.isArray(allItems) || !Array.isArray(allProfiles) || !Array.isArray(allUsers)) return [];

    const huntIdNum = parseInt(selectedHuntId);
    
    // Get non-exclusive items for this hunt
    const huntItems = allItems.filter((item: any) => 
      item.huntId === huntIdNum && !item.isExclusive && item.isActive
    );

    if (huntItems.length === 0) return [];

    // Group collections by profile for this hunt
    const profileCollections: { [profileId: number]: any[] } = {};
    
    allCollections.forEach((collection: any) => {
      if (collection.photoStatus === 'approved') {
        const item = allItems.find((item: any) => item.id === collection.itemId);
        if (item && item.huntId === huntIdNum && !item.isExclusive) {
          if (!profileCollections[collection.profileId]) {
            profileCollections[collection.profileId] = [];
          }
          profileCollections[collection.profileId].push(collection);
        }
      }
    });

    // Check which profiles have completed the hunt
    const completedProfiles = [];
    for (const profileIdStr in profileCollections) {
      const profileId = parseInt(profileIdStr);
      const collections = profileCollections[profileId];
      
      // Remove duplicates (keep most recent per item)
      const uniqueCollections = collections.reduce((acc: any[], current: any) => {
        const existing = acc.find((c: any) => c.itemId === current.itemId);
        if (!existing) {
          acc.push(current);
        } else if (new Date(current.submittedAt._seconds * 1000).getTime() > new Date(existing.submittedAt._seconds * 1000).getTime()) {
          const index = acc.indexOf(existing);
          acc[index] = current;
        }
        return acc;
      }, []);

      // Check if profile has collected all required items
      if (uniqueCollections.length >= huntItems.length) {
        const profile = Array.isArray(allProfiles) ? allProfiles.find((p: any) => p.id === profileId) : null;
        if (profile) {
          // Find the user for this profile to get email
          const user = Array.isArray(allUsers) ? allUsers.find((u: any) => u.id === profile.userId) : null;
          completedProfiles.push({
            profileId,
            profile,
            user,
            completedAt: Math.max(...uniqueCollections.map((c: any) => 
              new Date(c.submittedAt._seconds * 1000).getTime()
            ))
          });
        }
      }
    }

    return completedProfiles;
  };

  // Get completed profiles
  const completedProfiles = getCompletedProfiles();

  // Filter entries to show only collection completion entries for the selected hunt
  // Group by profileId to avoid duplicates from multiple entry types
  const collectionEntries = Array.isArray(raffleEntries) 
    ? raffleEntries.filter((entry: RaffleEntry) => 
        entry.entryType === 'collection_complete' && 
        entry.huntId && 
        entry.huntId.toString() === selectedHuntId
      ) 
    : [];

  // Remove duplicate profiles - prioritize unvalidated entries for admin action
  const uniqueCollectionEntries = collectionEntries.reduce((acc: RaffleEntry[], current: RaffleEntry) => {
    const existingIndex = acc.findIndex(entry => entry.profileId === current.profileId);
    if (existingIndex === -1) {
      acc.push(current);
    } else {
      const existing = acc[existingIndex];
      // Priority: Show unvalidated entries first (they need admin action)
      // If current is unvalidated and existing is validated, replace with current
      // If both have same validation status, keep the more recent one
      if (!current.validated && existing.validated) {
        acc[existingIndex] = current;
      } else if (current.validated === existing.validated) {
        // Same validation status, keep more recent
        const currentTime = new Date(current.submittedAt).getTime();
        const existingTime = new Date(existing.submittedAt).getTime();
        if (currentTime > existingTime) {
          acc[existingIndex] = current;
        }
      }
      // If current is validated and existing is unvalidated, keep existing (unvalidated)
    }
    return acc;
  }, []);

  // Debug logging
  console.log("Collection Validation - DEBUG: raffleEntries array:", Array.isArray(raffleEntries) ? raffleEntries : "Not an array");
  console.log("Collection Validation - DEBUG: selectedHuntId:", selectedHuntId);
  console.log("Collection Validation - DEBUG: collectionEntries found:", collectionEntries.length);
  console.log("Collection Validation - DEBUG: uniqueCollectionEntries found:", uniqueCollectionEntries.length);
  if (Array.isArray(raffleEntries) && raffleEntries.length > 0) {
    console.log("Collection Validation - DEBUG: sample raffle entry structure:", raffleEntries[0]);
  }

  // Combine completed profiles with existing raffle entries
  const allCompletions = [
    // Existing raffle entries (deduplicated by profile)
    ...uniqueCollectionEntries.map((entry: RaffleEntry) => ({
      type: 'raffle_entry' as const,
      entry,
      profileId: entry.profileId,
      hasRaffleEntry: true,
      completedAt: new Date(entry.submittedAt).getTime()
    })),
    // Completed profiles without raffle entries
    ...completedProfiles
      .filter((cp) => !uniqueCollectionEntries.some((entry: RaffleEntry) => entry.profileId === cp.profileId))
      .map((cp) => ({
        type: 'completed_profile' as const,
        profile: cp.profile,
        user: cp.user,
        profileId: cp.profileId,
        hasRaffleEntry: false,
        completedAt: cp.completedAt
      }))
  ].sort((a, b) => b.completedAt - a.completedAt);

  // Filter completions based on search term
  const filteredCompletions = allCompletions.filter((completion) => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    
    if (completion.type === 'raffle_entry') {
      const entry = completion.entry;
      const email = entry.userEmail?.toLowerCase() || '';
      const profileName = `${entry.profileFirstName} ${entry.profileLastName}`.toLowerCase();
      return email.includes(searchLower) || profileName.includes(searchLower);
    } else {
      // completed_profile type
      const profile = completion.profile;
      const user = completion.user;
      const email = user?.email?.toLowerCase() || '';
      const profileName = `${profile.firstName} ${profile.lastName}`.toLowerCase();
      return email.includes(searchLower) || profileName.includes(searchLower);
    }
  });

  // Debug logging
  console.log('Collection Validation - raffleEntries:', raffleEntries);
  console.log('Collection Validation - selectedHuntId:', selectedHuntId);
  console.log('Collection Validation - filtered collectionEntries:', collectionEntries);
  console.log('Collection Validation - completedProfiles:', completedProfiles);
  console.log('Collection Validation - allCompletions:', allCompletions);

  return (
    <ModeratorRoute>
      <Layout>
        <div className="p-6 max-w-7xl mx-auto">
          {/* Navigation Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocation('/admin')}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Admin
              </Button>
            </div>
          </div>

          <div className="space-y-6">
            {/* Hunt Selection and Collection Entries Combined */}
            <Card>
              <CardHeader>
                <CardTitle>Select Collection to Validate</CardTitle>
                <CardDescription>
                  Choose a hunt to view and validate completion entries
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Select value={selectedHuntId} onValueChange={setSelectedHuntId}>
                  <SelectTrigger className="w-full max-w-md">
                    <SelectValue placeholder="Select a hunt..." />
                  </SelectTrigger>
                  <SelectContent>
                    {huntsLoading ? (
                      <SelectItem value="loading" disabled>Loading hunts...</SelectItem>
                    ) : Array.isArray(hunts) ? (
                      hunts.map((hunt: Hunt) => (
                        <SelectItem key={hunt.id} value={hunt.id.toString()}>
                          {hunt.name}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-hunts" disabled>No hunts available</SelectItem>
                    )}
                  </SelectContent>
                </Select>

                {/* Search Bar */}
                {selectedHuntId && (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      placeholder="Search by email or profile name..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 max-w-md"
                    />
                  </div>
                )}

                {/* Collection Entries */}
                {selectedHuntId && (
                  <div>
                    {(entriesLoading || collectionsLoading || itemsLoading || profilesLoading || usersLoading) ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="text-center">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy mx-auto mb-4"></div>
                          <p className="text-gray-600 dark:text-gray-400">Loading completion data...</p>
                        </div>
                      </div>
                    ) : filteredCompletions.length === 0 ? (
                      <div className="text-center py-8">
                        <p className="text-gray-600 dark:text-gray-400">
                          {searchTerm ? `No collection completions found matching "${searchTerm}".` : "No collection completions found for this hunt."}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredCompletions.map((completion, index) => {
                          if (completion.type === 'raffle_entry') {
                            const entry = completion.entry;
                            return (
                              <div
                                key={`raffle-${entry.id}`}
                                className="flex items-center justify-between p-4 border rounded-lg bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                              >
                                <div className="flex-1">
                                  <p className="font-medium text-gray-900 dark:text-gray-100">
                                    {entry.userEmail} : {entry.profileFirstName} {entry.profileLastName}
                                  </p>
                                  <p className="text-sm text-gray-600 dark:text-gray-400">
                                    Submitted: {new Date(entry.submittedAt).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                                  </p>
                                </div>
                                <Button
                                  onClick={() => handleValidateEntry(entry.id)}
                                  disabled={validateEntryMutation.isPending}
                                  variant={entry.validated ? "default" : "outline"}
                                  className={
                                    entry.validated
                                      ? "bg-green-600 hover:bg-green-700 text-white"
                                      : "bg-navy hover:bg-navy/90 text-white"
                                  }
                                >
                                  {entry.validated ? (
                                    <>
                                      <CheckCircle className="h-4 w-4 mr-2" />
                                      Verified
                                    </>
                                  ) : (
                                    <>
                                      <Circle className="h-4 w-4 mr-2" />
                                      Verify
                                    </>
                                  )}
                                </Button>
                              </div>
                            );
                          } else {
                            // Completed profile without raffle entry
                            const profile = completion.profile;
                            const user = completion.user;
                            const userEmail = user?.email || 'No email found';
                            return (
                              <div
                                key={`profile-${completion.profileId}`}
                                className="flex items-center justify-between p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-700"
                              >
                                <div className="flex-1">
                                  <p className="font-medium text-gray-900 dark:text-gray-100">
                                    {userEmail} : {profile.firstName} {profile.lastName}
                                  </p>
                                  <p className="text-sm text-yellow-700 dark:text-yellow-300">
                                    Collection completed but missing raffle entry
                                  </p>
                                  <p className="text-sm text-gray-600 dark:text-gray-400">
                                    Completed: {new Date(completion.completedAt).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                                  </p>
                                </div>
                                <Button
                                  onClick={() => handleAddRaffleEntry(completion.profileId, Number(selectedHuntId))}
                                  disabled={addRaffleEntryMutation.isPending}
                                  variant="outline"
                                  className="bg-blue-600 hover:bg-blue-700 text-white border-blue-600"
                                >
                                  {addRaffleEntryMutation.isPending ? (
                                    "Adding..."
                                  ) : (
                                    "Add Raffle Entry"
                                  )}
                                </Button>
                              </div>
                            );
                          }
                        })}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}