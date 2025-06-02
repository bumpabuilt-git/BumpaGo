import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, CheckCircle, Circle } from "lucide-react";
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
}

export default function CollectionValidation() {
  const [, setLocation] = useLocation();
  const [selectedHuntId, setSelectedHuntId] = useState<string>("");
  const { toast } = useToast();

  // Fetch hunts for the dropdown
  const { data: hunts, isLoading: huntsLoading } = useQuery({
    queryKey: ['/api/admin/hunts'],
  });

  // Fetch raffle entries for the selected hunt
  const { data: raffleEntries, isLoading: entriesLoading } = useQuery({
    queryKey: ['/api/admin/raffle-entries', selectedHuntId],
    enabled: !!selectedHuntId,
  });

  // Mutation to validate an entry
  const validateEntryMutation = useMutation({
    mutationFn: async (entryId: string) => {
      const response = await apiRequest(`/api/admin/raffle-entries/${entryId}/validate`, {
        method: 'PATCH',
      });
      if (!response.ok) {
        throw new Error('Failed to validate entry');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Entry Validated",
        description: "Collection completion has been verified successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/raffle-entries', selectedHuntId] });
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

  const handleValidateEntry = (entryId: string) => {
    validateEntryMutation.mutate(entryId);
  };

  // Filter entries to show only collection completion entries for the selected hunt
  const collectionEntries = raffleEntries?.filter((entry: RaffleEntry) => 
    entry.entryType === 'collection_complete' && 
    entry.huntId && 
    entry.huntId.toString() === selectedHuntId
  ) || [];

  // Debug logging
  console.log('Collection Validation - raffleEntries:', raffleEntries);
  console.log('Collection Validation - selectedHuntId:', selectedHuntId);
  console.log('Collection Validation - filtered collectionEntries:', collectionEntries);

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
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  Collection Validation
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                  Verify completed collections for raffle eligibility
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {/* Hunt Selection */}
            <Card>
              <CardHeader>
                <CardTitle>Select Collection to Validate</CardTitle>
                <CardDescription>
                  Choose a hunt to view and validate completion entries
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Select value={selectedHuntId} onValueChange={setSelectedHuntId}>
                  <SelectTrigger className="w-full max-w-md">
                    <SelectValue placeholder="Select a hunt..." />
                  </SelectTrigger>
                  <SelectContent>
                    {huntsLoading ? (
                      <SelectItem value="loading" disabled>Loading hunts...</SelectItem>
                    ) : (
                      hunts?.map((hunt: Hunt) => (
                        <SelectItem key={hunt.id} value={hunt.id.toString()}>
                          {hunt.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Collection Entries */}
            {selectedHuntId && (
              <Card>
                <CardHeader>
                  <CardTitle>Collection Completion Entries</CardTitle>
                  <CardDescription>
                    Entries requiring validation for raffle eligibility
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {entriesLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy mx-auto mb-4"></div>
                        <p className="text-gray-600 dark:text-gray-400">Loading entries...</p>
                      </div>
                    </div>
                  ) : collectionEntries.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-gray-600 dark:text-gray-400">
                        No collection completion entries found for this hunt.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {collectionEntries.map((entry: RaffleEntry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between p-4 border rounded-lg bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                        >
                          <div className="flex-1">
                            <p className="font-medium text-gray-900 dark:text-gray-100">
                              {entry.userFirstName} {entry.userLastName}: {entry.profileFirstName} {entry.profileLastName}
                            </p>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              Submitted: {new Date(entry.submittedAt).toLocaleDateString()}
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
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}