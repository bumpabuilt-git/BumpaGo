import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Building2, User, Mail, Phone, MapPin, Globe, Facebook, Instagram, Calendar } from "lucide-react";
import Layout from "@/components/Layout";
import { type PartnershipInquiry } from "@shared/schema";

export default function Partners() {
  const [selectedInquiry, setSelectedInquiry] = useState<PartnershipInquiry | null>(null);

  // Fetch partnership inquiries
  const { data: inquiries, isLoading } = useQuery({
    queryKey: ['/api/admin/partnership-inquiries'],
    queryFn: async () => {
      const response = await fetch('/api/admin/partnership-inquiries');
      if (!response.ok) {
        throw new Error('Failed to fetch partnership inquiries');
      }
      return response.json() as Promise<PartnershipInquiry[]>;
    }
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'new': return 'bg-blue-100 text-blue-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'approved': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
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
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <CardTitle className="text-xl text-gray-900 flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-blue-600" />
                        {inquiry.businessName}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-2 text-base">
                        <User className="h-4 w-4" />
                        {inquiry.name}
                      </CardDescription>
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
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      {inquiry.email}
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4" />
                      {inquiry.phone}
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      {inquiry.city}, {inquiry.state} {inquiry.zip}
                    </div>
                    {inquiry.website && (
                      <div className="flex items-center gap-2">
                        <Globe className="h-4 w-4" />
                        {inquiry.website}
                      </div>
                    )}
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
                  <DialogDescription className="flex items-center justify-between">
                    <span>Partnership Application Details</span>
                    <Badge className={getStatusColor(selectedInquiry.status)}>
                      {selectedInquiry.status}
                    </Badge>
                  </DialogDescription>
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
                                <p className="font-medium">{selectedInquiry.facebookHandle}</p>
                              </div>
                            </div>
                          )}
                          {selectedInquiry.instagramHandle && (
                            <div className="flex items-center gap-3">
                              <Instagram className="h-5 w-5 text-gray-500" />
                              <div>
                                <p className="text-sm text-gray-600">Instagram</p>
                                <p className="font-medium">{selectedInquiry.instagramHandle}</p>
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

                  {selectedInquiry.notes && (
                    <>
                      <Separator />
                      <div>
                        <h3 className="text-lg font-semibold mb-3 text-gray-900">Admin Notes</h3>
                        <div className="bg-yellow-50 p-4 rounded-lg">
                          <p className="whitespace-pre-wrap">{selectedInquiry.notes}</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-6 border-t">
                  <Button variant="outline" onClick={() => setSelectedInquiry(null)}>
                    Close
                  </Button>
                  <Button>
                    Manage Application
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