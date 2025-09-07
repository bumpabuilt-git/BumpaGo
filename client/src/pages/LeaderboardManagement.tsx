import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, TrendingUp, Play, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface PopulationResult {
  huntId: number;
  huntName: string;
  entriesCount: number;
  status: 'success' | 'no_data' | 'error';
  error?: string;
}

interface PopulationResponse {
  success: boolean;
  message: string;
  results: PopulationResult[];
}

export default function LeaderboardManagement() {
  const [, setLocation] = useLocation();
  const [populationResults, setPopulationResults] = useState<PopulationResult[]>([]);
  const [itemLeaderboardResults, setItemLeaderboardResults] = useState<any>(null);
  const { toast } = useToast();

  const populateLeaderboardsMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/admin/leaderboard/populate'),
    onSuccess: (data: PopulationResponse) => {
      setPopulationResults(data.results);
      toast({
        title: "Leaderboard Population Complete",
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Population Failed",
        description: error.message || "Failed to populate leaderboards",
        variant: "destructive",
      });
    }
  });

  const handlePopulateLeaderboards = () => {
    setPopulationResults([]);
    populateLeaderboardsMutation.mutate();
  };

  // Item leaderboard testing mutation
  const testItemLeaderboardMutation = useMutation({
    mutationFn: (huntId: number) => apiRequest('GET', `/api/item-leaderboard/${huntId}`),
    onSuccess: (data: any, huntId: number) => {
      setItemLeaderboardResults({
        ...data,
        huntName: huntId === 1750130299679 ? 'Bumpa Box' : huntId === 1748225726194 ? 'Scoop and Seek' : `Hunt ${huntId}`
      });
      toast({
        title: "Item Leaderboard Test Complete",
        description: `Retrieved ${data.totalItems} items from the hunt`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Item Leaderboard Test Failed",
        description: error.message || "Failed to retrieve item leaderboard",
        variant: "destructive",
      });
    }
  });

  const testItemLeaderboard = (huntId: number, huntName: string) => {
    setItemLeaderboardResults(null);
    testItemLeaderboardMutation.mutate(huntId);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'no_data':
        return <AlertCircle className="h-5 w-5 text-yellow-600" />;
      case 'error':
        return <AlertCircle className="h-5 w-5 text-red-600" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'text-green-600';
      case 'no_data':
        return 'text-yellow-600';
      case 'error':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'success':
        return 'Successfully populated';
      case 'no_data':
        return 'No data to populate';
      case 'error':
        return 'Population failed';
      default:
        return status;
    }
  };

  return (
    <AdminRoute>
      <Layout>
        <div className="p-6 max-w-4xl mx-auto">
          {/* Back Button */}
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

          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <TrendingUp className="h-8 w-8 text-orange-600" />
              <h1 className="text-3xl font-bold text-gray-900">Leaderboard Management</h1>
            </div>
            <p className="text-gray-600">
              Manage and optimize leaderboard performance for all hunts.
            </p>
          </div>

          {/* Main Action Card */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Play className="h-5 w-5 text-orange-600" />
                Population Control
              </CardTitle>
              <CardDescription>
                Initialize or refresh leaderboard data for all hunts using existing collection data.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-medium text-blue-900 mb-2">How it works:</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Calculates rankings for all profiles across all hunts</li>
                    <li>• Stores pre-computed leaderboards for lightning-fast loading</li>
                    <li>• Automatically updates when collections are approved</li>
                    <li>• Improves leaderboard load time from 30+ seconds to under 1 second</li>
                  </ul>
                </div>
                
                <Button 
                  onClick={handlePopulateLeaderboards}
                  disabled={populateLeaderboardsMutation.isPending}
                  className="w-full bg-orange-600 hover:bg-orange-700 text-white"
                  size="lg"
                >
                  {populateLeaderboardsMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Populating Leaderboards...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Populate All Leaderboards
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Results Section */}
          {populationResults.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Population Results</CardTitle>
                <CardDescription>
                  Results from the latest leaderboard population process.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {populationResults.map((result) => (
                    <div key={result.huntId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(result.status)}
                        <div>
                          <h4 className="font-medium text-gray-900">{result.huntName}</h4>
                          <p className="text-sm text-gray-600">Hunt ID: {result.huntId}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-medium ${getStatusColor(result.status)}`}>
                          {getStatusText(result.status)}
                        </p>
                        <p className="text-sm text-gray-600">
                          {result.entriesCount} {result.entriesCount === 1 ? 'entry' : 'entries'}
                        </p>
                        {result.error && (
                          <p className="text-xs text-red-600 mt-1">{result.error}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Summary Stats */}
                <div className="mt-6 pt-4 border-t border-gray-200">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-2xl font-bold text-green-600">
                        {populationResults.filter(r => r.status === 'success').length}
                      </p>
                      <p className="text-sm text-gray-600">Successful</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-yellow-600">
                        {populationResults.filter(r => r.status === 'no_data').length}
                      </p>
                      <p className="text-sm text-gray-600">No Data</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-orange-600">
                        {populationResults.reduce((sum, r) => sum + r.entriesCount, 0)}
                      </p>
                      <p className="text-sm text-gray-600">Total Entries</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Item Leaderboard Testing Card */}
          <Card className="mt-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                Item Leaderboard Testing
              </CardTitle>
              <CardDescription>
                Test item leaderboard functionality to see which items are most collected within hunts. 
                Item leaderboards calculate in real-time, no pre-computation needed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button 
                    onClick={() => testItemLeaderboard(1750130299679, "Bumpa Box")}
                    disabled={testItemLeaderboardMutation.isPending}
                    variant="outline"
                    className="border-green-200 hover:bg-green-50"
                  >
                    {testItemLeaderboardMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4 mr-2" />
                    )}
                    Test Bumpa Box Items
                  </Button>
                  
                  <Button 
                    onClick={() => testItemLeaderboard(1748225726194, "Scoop and Seek")}
                    disabled={testItemLeaderboardMutation.isPending}
                    variant="outline"
                    className="border-green-200 hover:bg-green-50"
                  >
                    {testItemLeaderboardMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4 mr-2" />
                    )}
                    Test Scoop & Seek Items
                  </Button>
                </div>
                
                {itemLeaderboardResults && (
                  <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                    <h4 className="font-semibold text-green-900 mb-2">
                      Item Leaderboard Results for {itemLeaderboardResults.huntName}
                    </h4>
                    <div className="space-y-2">
                      {itemLeaderboardResults.items.map((item: any, index: number) => (
                        <div key={item.id} className="flex items-center justify-between py-2 px-3 bg-white rounded border">
                          <div className="flex items-center space-x-3">
                            <span className="text-sm font-medium text-gray-500">#{item.rank}</span>
                            {item.imageUrl && (
                              <img src={item.imageUrl} alt={item.name} className="w-8 h-8 rounded object-cover" />
                            )}
                            <div>
                              <p className="font-medium text-sm">{item.name}</p>
                              <p className="text-xs text-gray-500">
                                {item.isExclusive ? 'Exclusive' : 'Regular'} Item
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-sm">{item.collectionCount} collections</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Total items: {itemLeaderboardResults.totalItems} • Hunt ID: {itemLeaderboardResults.huntId}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Performance Info Card */}
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Performance Impact</CardTitle>
              <CardDescription>
                Understanding the leaderboard optimization benefits.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="text-center p-4 bg-red-50 border border-red-200 rounded-lg">
                  <h4 className="font-semibold text-red-900 mb-2">Before Optimization</h4>
                  <p className="text-3xl font-bold text-red-600 mb-1">30+ seconds</p>
                  <p className="text-sm text-red-700">Real-time calculations</p>
                </div>
                <div className="text-center p-4 bg-green-50 border border-green-200 rounded-lg">
                  <h4 className="font-semibold text-green-900 mb-2">After Optimization</h4>
                  <p className="text-3xl font-bold text-green-600 mb-1">&lt; 1 second</p>
                  <p className="text-sm text-green-700">Pre-computed rankings</p>
                </div>
              </div>
              <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h4 className="font-medium text-blue-900 mb-2">Automatic Updates</h4>
                <p className="text-sm text-blue-800">
                  Leaderboards are automatically updated in the background when collections are approved. 
                  No manual intervention required for day-to-day operations.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    </AdminRoute>
  );
}