import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash2, Search, Ticket, Users } from "lucide-react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import AdminRoute from "@/components/AdminRoute";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface RaffleEntry {
  id: string;
  profileName: string;
  entryType: string;
  validated: boolean;
  timestamp: Date | string;
}

interface GroupedEntry {
  userEmail: string;
  entries: RaffleEntry[];
}

export default function RaffleEntryModeration() {
  const [, setLocation] = useLocation();
  const [selectedHuntId, setSelectedHuntId] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [deleteEntry, setDeleteEntry] = useState<{ id: string; profileName: string; entryType: string } | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch hunts for the dropdown
  const { data: hunts, isLoading: huntsLoading } = useQuery({
    queryKey: ['/api/admin/hunts'],
  });

  // Fetch raffle entries for selected hunt
  const { data: raffleEntries, isLoading: entriesLoading } = useQuery({
    queryKey: [`/api/admin/raffle-entries/${selectedHuntId}`],
    enabled: !!selectedHuntId,
    staleTime: 0, // Always consider data stale for real-time admin operations
    gcTime: 0, // Don't cache for admin moderation (garbage collection time)
  });

  // Filter raffle entries based on search term
  const filteredEntries = useMemo(() => {
    if (!raffleEntries || !Array.isArray(raffleEntries) || !searchTerm.trim()) return raffleEntries;
    
    return raffleEntries.filter((userGroup: any) => 
      userGroup.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      userGroup.entries.some((entry: any) => 
        `${entry.profileFirstName} ${entry.profileLastName}`.toLowerCase().includes(searchTerm.toLowerCase())
      )
    );
  }, [raffleEntries, searchTerm]);

  // Delete raffle entry mutation
  const deleteEntryMutation = useMutation({
    mutationFn: async (entryId: string) => {
      console.log("=== FRONTEND DELETE MUTATION ===");
      console.log("Attempting to delete entry ID:", entryId);
      console.log("API URL:", `/api/admin/raffle-entries/${entryId}`);
      
      const response = await apiRequest("DELETE", `/api/admin/raffle-entries/${entryId}`);
      console.log("Delete API response:", response);
      return response;
    },
    onSuccess: async (data) => {
      console.log("Delete mutation successful:", data);
      console.log("Invalidating query key:", `/api/admin/raffle-entries/${selectedHuntId}`);
      
      // Clear all related cache entries
      await queryClient.invalidateQueries({ queryKey: [`/api/admin/raffle-entries/${selectedHuntId}`] });
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/raffle-entries"] });
      
      // Force immediate refetch to ensure UI updates
      await queryClient.refetchQueries({ 
        queryKey: [`/api/admin/raffle-entries/${selectedHuntId}`],
        type: 'active'
      });
      
      toast({
        title: "Success",
        description: "Raffle entry deleted successfully",
      });
      setDeleteEntry(null);
    },
    onError: (error: any) => {
      console.error("Delete mutation failed:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete raffle entry",
        variant: "destructive",
      });
    },
  });

  const formatEntryType = (entryType: string) => {
    switch (entryType) {
      case 'collection_complete':
        return 'Collection Complete';
      case 'referral_bonus':
        return 'Referral';
      default:
        return entryType;
    }
  };

  const formatDateTime = (timestamp: Date | string) => {
    return new Date(timestamp).toLocaleString();
  };

  const handleDeleteEntry = (entry: { id: string; profileName: string; entryType: string }) => {
    setDeleteEntry(entry);
  };

  const confirmDelete = () => {
    if (deleteEntry) {
      console.log("Deleting entry with ID:", deleteEntry.id, "type:", typeof deleteEntry.id);
      deleteEntryMutation.mutate(deleteEntry.id);
    }
  };

  return (
    <AdminRoute>
      <Layout>
        <div className="container mx-auto p-6">
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => setLocation("/admin")}
              className="mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Admin
            </Button>
            <h1 className="text-3xl font-bold mb-2">Raffle Entry Moderation</h1>
            <p className="text-gray-600">Manage raffle entries by collection</p>
          </div>

          {/* Hunt Selection */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Ticket className="w-5 h-5" />
                Select Collection
              </CardTitle>
              <CardDescription>
                Choose a collection to view and moderate its raffle entries
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Select
                value={selectedHuntId}
                onValueChange={setSelectedHuntId}
                disabled={huntsLoading}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue placeholder={huntsLoading ? "Loading collections..." : "Select a collection"} />
                </SelectTrigger>
                <SelectContent>
                  {hunts && Array.isArray(hunts) && hunts.map((hunt: any) => (
                    <SelectItem key={hunt.id} value={hunt.id.toString()}>
                      {hunt.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Raffle Entries */}
          {selectedHuntId && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Ticket className="h-5 w-5" />
                  Raffle Entries
                </CardTitle>
                <CardDescription>
                  All raffle entries for the selected collection, grouped by user
                </CardDescription>
              </CardHeader>
              <CardContent>
                {entriesLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p>Loading raffle entries...</p>
                  </div>
                ) : raffleEntries && Array.isArray(raffleEntries) && raffleEntries.length > 0 ? (
                  <>
                    {/* Search Bar */}
                    <div className="mb-6">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                        <Input
                          type="text"
                          placeholder="Search by email or participant name..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="pl-10 w-full max-w-md"
                        />
                      </div>
                      {searchTerm && (
                        <p className="text-sm text-gray-500 mt-2">
                          {filteredEntries?.length || 0} of {raffleEntries.length} entries shown
                        </p>
                      )}
                    </div>
                    
                    {filteredEntries && Array.isArray(filteredEntries) && filteredEntries.length > 0 ? (
                      <div className="space-y-6">
                        {filteredEntries.map((group: GroupedEntry) => (
                          <div key={group.userEmail} className="border rounded-lg p-4">
                            <div className="flex items-center gap-2 mb-3">
                              <Users className="h-4 w-4 text-blue-600" />
                              <h3 className="font-semibold text-lg">{group.userEmail}</h3>
                              <span className="text-sm text-gray-500">
                                ({group.entries.length} {group.entries.length === 1 ? 'entry' : 'entries'})
                              </span>
                            </div>
                            
                            <div className="grid gap-3">
                              {group.entries.map((entry) => (
                                <div key={entry.id} className="flex items-center justify-between p-3 bg-gray-50 rounded border">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-4">
                                      <div>
                                        <p className="font-medium">{entry.profileName}</p>
                                        <p className="text-sm text-gray-600">
                                          {formatEntryType(entry.entryType)}
                                          {entry.validated ? (
                                            <span className="ml-2 text-green-600 text-xs">✓ Validated</span>
                                          ) : (
                                            <span className="ml-2 text-yellow-600 text-xs">⚠ Pending</span>
                                          )}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                          {formatDateTime(entry.timestamp)}
                                        </p>
                                        <p className="text-xs text-gray-400 font-mono">
                                          Doc ID: {entry.id}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                  
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => handleDeleteEntry({
                                      id: entry.id,
                                      profileName: entry.profileName,
                                      entryType: formatEntryType(entry.entryType)
                                    })}
                                    className="flex items-center gap-2"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    Delete
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <Ticket className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-500">No matching entries found</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8">
                    <Ticket className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No raffle entries found for this collection</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Delete Confirmation Modal */}
          {deleteEntry && (
            <AlertDialog open={!!deleteEntry} onOpenChange={() => setDeleteEntry(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Raffle Entry</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete the {deleteEntry.entryType} entry for {deleteEntry.profileName}?
                    This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel onClick={() => setDeleteEntry(null)}>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={confirmDelete}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    Delete Entry
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </Layout>
    </AdminRoute>
  );
}