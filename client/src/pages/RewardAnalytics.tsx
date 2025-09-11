import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, BarChart3, TrendingUp, Gift, Target, Calendar, Download } from "lucide-react";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";

interface AnalyticsData {
  totalInstances: number;
  claimedInstances: number;
  redeemedInstances: number;
  redemptionRate: number;
  topRewardTypes: Array<{
    id: number;
    name: string;
    rewardValue: string;
    instanceCount: number;
    claimedCount: number;
    redeemedCount: number;
  }>;
  topItems: Array<{
    id: number;
    name: string;
    instanceCount: number;
    claimedCount: number;
    redeemedCount: number;
  }>;
  dailyStats: Array<{
    date: string;
    claimed: number;
    redeemed: number;
  }>;
  recentActivity: Array<{
    id: number;
    type: 'claimed' | 'redeemed';
    profileId: number;
    itemName: string;
    rewardTypeName: string;
    qrCode: string;
    timestamp: string;
  }>;
}

export default function RewardAnalytics() {
  const [, setLocation] = useLocation();
  const [timeRange, setTimeRange] = useState("30");
  const [selectedHunt, setSelectedHunt] = useState("all");

  // Fetch analytics data
  const { data: analytics, isLoading } = useQuery({
    queryKey: ["/api/admin/reward-analytics", timeRange, selectedHunt],
    queryFn: async () => {
      const params = new URLSearchParams({
        timeRange,
        huntId: selectedHunt === "all" ? "" : selectedHunt
      });
      const response = await fetch(`/api/admin/reward-analytics?${params}`);
      if (!response.ok) throw new Error("Failed to fetch analytics");
      return response.json();
    }
  });

  // Fetch hunts for filter
  const { data: hunts = [] } = useQuery({
    queryKey: ["/api/hunts"],
    queryFn: async () => {
      const response = await fetch("/api/hunts");
      if (!response.ok) throw new Error("Failed to fetch hunts");
      return response.json();
    }
  });

  const handleExportReport = async () => {
    try {
      const params = new URLSearchParams({
        timeRange,
        huntId: selectedHunt === "all" ? "" : selectedHunt
      });
      
      const response = await fetch(`/api/admin/reward-analytics/export?${params}`, {
        method: 'GET'
      });
      
      if (!response.ok) throw new Error("Failed to export report");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reward-analytics-${timeRange}days.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export failed:", error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getPercentage = (value: number, total: number) => {
    if (total === 0) return "0%";
    return `${Math.round((value / total) * 100)}%`;
  };

  if (isLoading || !analytics) {
    return (
      <AdminRoute>
        <Layout>
          <div className="p-6 max-w-6xl mx-auto">
            <div className="text-center py-8">Loading analytics...</div>
          </div>
        </Layout>
      </AdminRoute>
    );
  }

  return (
    <AdminRoute>
      <Layout>
        <div className="p-6 max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10 mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
            
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                  <BarChart3 className="h-8 w-8 text-emerald-600" />
                  Reward Analytics
                </h1>
                <p className="text-gray-600 mt-1">
                  Track reward performance and user engagement
                </p>
              </div>
              
              <Button variant="outline" onClick={handleExportReport} data-testid="button-export-report">
                <Download className="h-4 w-4 mr-2" />
                Export Report
              </Button>
            </div>
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Filters</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <div className="flex-1">
                  <Select value={timeRange} onValueChange={setTimeRange}>
                    <SelectTrigger data-testid="select-time-range">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7">Last 7 Days</SelectItem>
                      <SelectItem value="30">Last 30 Days</SelectItem>
                      <SelectItem value="90">Last 90 Days</SelectItem>
                      <SelectItem value="365">Last Year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex-1">
                  <Select value={selectedHunt} onValueChange={setSelectedHunt}>
                    <SelectTrigger data-testid="select-hunt">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Hunts</SelectItem>
                      {hunts.map((hunt: any) => (
                        <SelectItem key={hunt.id} value={hunt.id.toString()}>
                          {hunt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Instances</p>
                    <p className="text-2xl font-bold" data-testid="text-total-instances">{analytics.totalInstances}</p>
                  </div>
                  <Gift className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Claimed</p>
                    <p className="text-2xl font-bold text-green-600" data-testid="text-claimed-count">{analytics.claimedInstances}</p>
                    <p className="text-xs text-gray-500">
                      {getPercentage(analytics.claimedInstances, analytics.totalInstances)}
                    </p>
                  </div>
                  <Target className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Redeemed</p>
                    <p className="text-2xl font-bold text-purple-600" data-testid="text-redeemed-count">{analytics.redeemedInstances}</p>
                    <p className="text-xs text-gray-500">
                      {getPercentage(analytics.redeemedInstances, analytics.claimedInstances)} of claimed
                    </p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Redemption Rate</p>
                    <p className="text-2xl font-bold text-orange-600" data-testid="text-redemption-rate">
                      {analytics.redemptionRate.toFixed(1)}%
                    </p>
                    <p className="text-xs text-gray-500">Of claimed rewards</p>
                  </div>
                  <Calendar className="h-8 w-8 text-orange-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Top Reward Types */}
            <Card>
              <CardHeader>
                <CardTitle>Top Reward Types</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.topRewardTypes.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No reward types data available
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Reward Type</TableHead>
                        <TableHead>Instances</TableHead>
                        <TableHead>Claimed</TableHead>
                        <TableHead>Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analytics.topRewardTypes.map((type) => (
                        <TableRow key={type.id} data-testid={`row-reward-type-${type.id}`}>
                          <TableCell>
                            <div>
                              <p className="font-medium" data-testid={`text-reward-name-${type.id}`}>{type.name}</p>
                              <p className="text-sm text-gray-500">{type.rewardValue}</p>
                            </div>
                          </TableCell>
                          <TableCell data-testid={`text-instances-${type.id}`}>{type.instanceCount}</TableCell>
                          <TableCell data-testid={`text-claimed-${type.id}`}>{type.claimedCount}</TableCell>
                          <TableCell data-testid={`text-rate-${type.id}`}>
                            {getPercentage(type.claimedCount, type.instanceCount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Top Items */}
            <Card>
              <CardHeader>
                <CardTitle>Top Items</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.topItems.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No items data available
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead>Instances</TableHead>
                        <TableHead>Claimed</TableHead>
                        <TableHead>Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analytics.topItems.map((item) => (
                        <TableRow key={item.id} data-testid={`row-item-${item.id}`}>
                          <TableCell data-testid={`text-item-name-${item.id}`}>{item.name}</TableCell>
                          <TableCell data-testid={`text-item-instances-${item.id}`}>{item.instanceCount}</TableCell>
                          <TableCell data-testid={`text-item-claimed-${item.id}`}>{item.claimedCount}</TableCell>
                          <TableCell data-testid={`text-item-rate-${item.id}`}>
                            {getPercentage(item.claimedCount, item.instanceCount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {analytics.recentActivity.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No recent activity found
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Reward</TableHead>
                      <TableHead>QR Code</TableHead>
                      <TableHead>Profile</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analytics.recentActivity.map((activity) => (
                      <TableRow key={activity.id} data-testid={`row-activity-${activity.id}`}>
                        <TableCell>
                          <Badge 
                            variant={activity.type === 'claimed' ? 'default' : 'secondary'}
                            data-testid={`badge-type-${activity.id}`}
                          >
                            {activity.type}
                          </Badge>
                        </TableCell>
                        <TableCell data-testid={`text-activity-item-${activity.id}`}>{activity.itemName}</TableCell>
                        <TableCell data-testid={`text-activity-reward-${activity.id}`}>{activity.rewardTypeName}</TableCell>
                        <TableCell>
                          <code className="text-sm bg-gray-100 px-2 py-1 rounded" data-testid={`text-activity-qr-${activity.id}`}>
                            {activity.qrCode}
                          </code>
                        </TableCell>
                        <TableCell data-testid={`text-activity-profile-${activity.id}`}>Profile {activity.profileId}</TableCell>
                        <TableCell data-testid={`text-activity-time-${activity.id}`}>{formatTime(activity.timestamp)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </Layout>
    </AdminRoute>
  );
}