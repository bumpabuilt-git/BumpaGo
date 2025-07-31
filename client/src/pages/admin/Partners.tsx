import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, User, Mail, Phone, MapPin, Globe, Facebook, Instagram, Calendar, Plus, MessageSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";
import { type PartnershipInquiry, type AddPartnershipNote, type UpdatePartnershipStatus } from "@shared/schema";

export default function Partners() {
  const [selectedInquiry, setSelectedInquiry] = useState<PartnershipInquiry | null>(null);
  const [newNote, setNewNote] = useState("");
  const [isAddingNote, setIsAddingNote] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  // Helper function to get auth headers
  const getAuthHeaders = async () => {
    if (!user) throw new Error('Not authenticated');
    const token = await user.getIdToken();
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
  };

  // Fetch partnership inquiries
  const { data: inquiries, isLoading } = useQuery({
    queryKey: ['/api/admin/partnership-inquiries'],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/admin/partnership-inquiries', { 
        headers 
      });
      if (!response.ok) {
        throw new Error('Failed to fetch partnership inquiries');
      }
      return response.json() as Promise<PartnershipInquiry[]>;
    },
    enabled: !!user, // Only run query when user is authenticated
  });

  // Add note mutation
  const addNoteMutation = useMutation({
    mutationFn: async ({ id, note }: { id: string; note: AddPartnershipNote }) => {
      const headers = await getAuthHeaders();
      const response = await fetch(`/api/admin/partnership-inquiries/${id}/notes`, {
        method: 'POST',
        headers,
        body: JSON.stringify(note),
      });
      if (!response.ok) throw new Error('Failed to add note');
      return response.json();
    },
    onSuccess: (updatedInquiry) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/partnership-inquiries'] });
      setSelectedInquiry(updatedInquiry); // Update selected inquiry with new data
      setNewNote("");
      setIsAddingNote(false);
      toast({ title: "Note added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add note", variant: "destructive" });
    }
  });

  // Update status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: UpdatePartnershipStatus }) => {
      const headers = await getAuthHeaders();
      const response = await fetch(`/api/admin/partnership-inquiries/${id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(status),
      });
      if (!response.ok) throw new Error('Failed to update status');
      return response.json();
    },
    onSuccess: (updatedInquiry) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/partnership-inquiries'] });
      setSelectedInquiry(updatedInquiry); // Update selected inquiry with new data
      toast({ title: "Status updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-blue-100 text-blue-800';
      case 'contacted': return 'bg-yellow-100 text-yellow-800';
      case 'confirmed': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const handleAddNote = () => {
    if (!selectedInquiry || !newNote.trim()) return;
    addNoteMutation.mutate({
      id: selectedInquiry.id.toString(),
      note: { content: newNote.trim() }
    });
  };

  const handleStatusUpdate = (status: string) => {
    if (!selectedInquiry) return;
    updateStatusMutation.mutate({
      id: selectedInquiry.id.toString(),
      status: { status: status as any }
    });
  };

  const formatDate = (date: Date | string) => {
    if (!date) return 'N/A';
    
    let d: Date;
    if (typeof date === 'string') {
      d = new Date(date);
    } else if (date instanceof Date) {
      d = date;
    } else {
      // Handle Firebase Timestamp or other date-like objects
      d = new Date(date);
    }
    
    // Check if date is valid
    if (isNaN(d.getTime())) {
      return 'Invalid Date';
    }
    
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">Loading partnership inquiries...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Partnership Applications</h1>
          <p className="text-gray-600 mt-2">Manage business partnership inquiries</p>
        </div>

        {/* Applications List */}
        <div className="grid gap-6">
          {inquiries && inquiries.length > 0 ? (
            inquiries.map((inquiry) => (
              <Card key={inquiry.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelectedInquiry(inquiry)}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-2">
                      <div className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-blue-600" />
                        {inquiry.businessName}
                      </div>
                      <div className="text-gray-600 flex items-center gap-2">
                        <User className="h-4 w-4" />
                        {inquiry.name}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge className={getStatusColor(inquiry.status)}>
                        {inquiry.status}
                      </Badge>
                      <span className="text-sm text-gray-500 flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {formatDate(inquiry.createdAt)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Partnership Applications</h3>
                <p className="text-gray-600">Partnership applications will appear here when submitted.</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Application Details Modal */}
        <Dialog open={!!selectedInquiry} onOpenChange={() => setSelectedInquiry(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            {selectedInquiry && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-xl">
                    <Building2 className="h-6 w-6 text-blue-600" />
                    {selectedInquiry.businessName}
                  </DialogTitle>
                  <DialogDescription>
                    Partnership Application Details
                  </DialogDescription>
                  <div className="flex justify-end mt-2">
                    <Badge className={getStatusColor(selectedInquiry.status)}>
                      {selectedInquiry.status}
                    </Badge>
                  </div>
                </DialogHeader>

                <div className="space-y-6">
                  {/* Contact Information */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-gray-900">Contact Information</h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="flex items-center gap-3">
                        <User className="h-5 w-5 text-gray-500" />
                        <div>
                          <p className="text-sm text-gray-600">Contact Name</p>
                          <p className="font-medium">{selectedInquiry.name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Mail className="h-5 w-5 text-gray-500" />
                        <div>
                          <p className="text-sm text-gray-600">Email</p>
                          <p className="font-medium">{selectedInquiry.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Phone className="h-5 w-5 text-gray-500" />
                        <div>
                          <p className="text-sm text-gray-600">Phone</p>
                          <p className="font-medium">{selectedInquiry.phone}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Calendar className="h-5 w-5 text-gray-500" />
                        <div>
                          <p className="text-sm text-gray-600">Submitted</p>
                          <p className="font-medium">{formatDate(selectedInquiry.createdAt)}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  {/* Business Information */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-gray-900">Business Information</h3>
                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Business Name</p>
                        <p className="font-medium">{selectedInquiry.businessName}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Address</p>
                        <p className="font-medium">
                          {selectedInquiry.street}<br />
                          {selectedInquiry.city}, {selectedInquiry.state} {selectedInquiry.zip}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Online Presence */}
                  {(selectedInquiry.website || selectedInquiry.facebookHandle || selectedInquiry.instagramHandle) && (
                    <>
                      <Separator />
                      <div>
                        <h3 className="text-lg font-semibold mb-3 text-gray-900">Online Presence</h3>
                        <div className="grid md:grid-cols-3 gap-4">
                          {selectedInquiry.website && (
                            <div className="flex items-center gap-3">
                              <Globe className="h-5 w-5 text-gray-500" />
                              <div>
                                <p className="text-sm text-gray-600">Website</p>
                                <a href={selectedInquiry.website} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:underline">
                                  {selectedInquiry.website}
                                </a>
                              </div>
                            </div>
                          )}
                          {selectedInquiry.facebookHandle && (
                            <div className="flex items-center gap-3">
                              <Facebook className="h-5 w-5 text-gray-500" />
                              <div>
                                <p className="text-sm text-gray-600">Facebook</p>
                                <a href={`https://facebook.com/${selectedInquiry.facebookHandle.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:underline">
                                  {selectedInquiry.facebookHandle}
                                </a>
                              </div>
                            </div>
                          )}
                          {selectedInquiry.instagramHandle && (
                            <div className="flex items-center gap-3">
                              <Instagram className="h-5 w-5 text-gray-500" />
                              <div>
                                <p className="text-sm text-gray-600">Instagram</p>
                                <a href={`https://instagram.com/${selectedInquiry.instagramHandle.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:underline">
                                  {selectedInquiry.instagramHandle}
                                </a>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  <Separator />

                  {/* Partnership Details */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-gray-900">Partnership Details</h3>
                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-gray-600 mb-2">Why do you want to partner with BumpaGo?</p>
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <p className="whitespace-pre-wrap">{selectedInquiry.partnershipReason}</p>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600 mb-2">Promotion Strategy</p>
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <p className="whitespace-pre-wrap">{selectedInquiry.promotionStrategy}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Separator />
                  
                  {/* Notes Section */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">Admin Notes</h3>
                      <Button
                        size="sm"
                        onClick={() => setIsAddingNote(true)}
                        disabled={isAddingNote}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add Note
                      </Button>
                    </div>
                    
                    {/* Add Note Form */}
                    {isAddingNote && (
                      <div className="mb-4 p-4 border rounded-lg bg-gray-50">
                        <Textarea
                          placeholder="Enter your note..."
                          value={newNote}
                          onChange={(e) => setNewNote(e.target.value)}
                          className="mb-3"
                          rows={3}
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={handleAddNote}
                            disabled={!newNote.trim() || addNoteMutation.isPending}
                          >
                            {addNoteMutation.isPending ? "Adding..." : "Add Note"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setIsAddingNote(false);
                              setNewNote("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    {/* Existing Notes */}
                    <div className="space-y-3">
                      {selectedInquiry.notes && selectedInquiry.notes.length > 0 ? (
                        selectedInquiry.notes.map((note) => (
                          <div key={note.id} className="bg-blue-50 p-4 rounded-lg border-l-4 border-blue-200">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <MessageSquare className="h-4 w-4 text-blue-600" />
                                <span className="text-sm font-medium text-blue-800">
                                  {note.createdBy}
                                </span>
                              </div>
                              <span className="text-sm text-gray-500">
                                {formatDate(note.createdAt)}
                              </span>
                            </div>
                            <p className="text-gray-800 whitespace-pre-wrap">{note.content}</p>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-8 text-gray-500">
                          <MessageSquare className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                          <p>No notes yet. Add the first note to track your communication.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-6 border-t">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-600">Status:</span>
                    <Select 
                      value={selectedInquiry.status} 
                      onValueChange={handleStatusUpdate}
                      disabled={updateStatusMutation.isPending}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="contacted">Contacted</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                      </SelectContent>
                    </Select>
                    {updateStatusMutation.isPending && (
                      <span className="text-sm text-gray-500">Updating...</span>
                    )}
                  </div>
                  <Button variant="outline" onClick={() => setSelectedInquiry(null)}>
                    Close
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}