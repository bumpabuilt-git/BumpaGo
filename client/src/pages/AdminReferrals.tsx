import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Gift, Users, CheckCircle, Clock, TrendingUp, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import ModeratorRoute from "@/components/ModeratorRoute";
import Layout from "@/components/Layout";

interface ReferralData {
  id: string;
  referrerEmail: string;
  referredEmail: string;
  status: 'pending' | 'completed' | 'expired';
  createdAt: Date;
}

interface AdminReferralStats {
  totalPending: number;
  totalCompleted: number;
  totalReferrals: number;
  totalReferralsToday: number;
}

interface AdminReferralsResponse {
  referrals: ReferralData[];
  stats: AdminReferralStats;
}

export default function AdminReferrals() {
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");

  const { data, isLoading, error } = useQuery<AdminReferralsResponse>({
    queryKey: ['/api/admin/referrals'],
    queryFn: async () => {
      const response = await fetch('/api/admin/referrals');
      if (!response.ok) {
        throw new Error('Failed to fetch referral data');
      }
      return response.json();
    }
  });

  // Convert Eastern Time for display
  const toEasternTime = (date: Date) => {
    return new Date(date).toLocaleString("en-US", {
      timeZone: "America/New_York",
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Filter referrals based on search term
  const filteredReferrals = data?.referrals?.filter((referral) => {
    const term = searchTerm.toLowerCase();
    return (
      referral.referrerEmail.toLowerCase().includes(term) ||
      referral.referredEmail.toLowerCase().includes(term) ||
      referral.status.toLowerCase().includes(term) ||
      toEasternTime(new Date(referral.createdAt)).toLowerCase().includes(term)
    );
  }) || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800">Pending</Badge>;
      case 'completed':
        return <Badge variant="secondary" className="bg-green-100 text-green-800">Complete</Badge>;
      case 'expired':
        return <Badge variant="secondary" className="bg-gray-100 text-gray-800">Expired</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (error) {
    return (
      <ModeratorRoute>
        <Layout>
          <div className="p-6 max-w-4xl mx-auto">
            <div className="mb-6">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation("/admin")}
                className="text-navy hover:bg-navy/10"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Admin
              </Button>
            </div>
            <Card>
              <CardContent className="p-6">
                <p className="text-red-600">Error loading referral data. Please try again later.</p>
              </CardContent>
            </Card>
          </div>
        </Layout>
      </ModeratorRoute>
    );
  }

  return (
    <ModeratorRoute>
      <Layout>
        <div className="p-6 max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-navy mb-2">Referrals Management</h1>
            <p className="text-muted-foreground">
              View and manage user referrals and bonus raffle entries
            </p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Pending</CardTitle>
                <Clock className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {isLoading ? "..." : data?.stats.totalPending || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Awaiting first collection
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Complete</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {isLoading ? "..." : data?.stats.totalCompleted || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Bonus entries earned
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
                <Users className="h-4 w-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {isLoading ? "..." : data?.stats.totalReferrals || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  All time referrals
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Referrals Today</CardTitle>
                <TrendingUp className="h-4 w-4 text-orange-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {isLoading ? "..." : data?.stats.totalReferralsToday || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Eastern Time
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search referrals by referrer email, referred email, status, or date..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Referrals List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="h-5 w-5" />
                All Referrals {filteredReferrals.length > 0 && searchTerm && (
                  <span className="text-sm font-normal text-muted-foreground">
                    ({filteredReferrals.length} of {data?.referrals.length} shown)
                  </span>
                )}
              </CardTitle>
              <CardDescription>
                Complete list of all referrals ordered by newest first (Eastern Time)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="animate-pulse">
                      <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
                      <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                    </div>
                  ))}
                </div>
              ) : filteredReferrals.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {searchTerm ? "No referrals match your search" : "No referrals found"}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredReferrals.map((referral) => (
                    <div
                      key={referral.id}
                      className="border rounded-lg p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {getStatusBadge(referral.status)}
                          <span className="text-sm text-muted-foreground">
                            {toEasternTime(new Date(referral.createdAt))}
                          </span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium text-muted-foreground">Referrer:</span>
                          <div className="mt-1">{referral.referrerEmail}</div>
                        </div>
                        <div>
                          <span className="font-medium text-muted-foreground">New User:</span>
                          <div className="mt-1">{referral.referredEmail}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}