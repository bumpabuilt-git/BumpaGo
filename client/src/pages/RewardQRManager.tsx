import React, { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  ArrowLeft, Plus, Trash2, Package, Gift, AlertCircle, Download
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import ModeratorRoute from "@/components/ModeratorRoute";
import Layout from "@/components/Layout";

interface Item {
  id: number;
  name: string;
  qrCode: string;
  hasReward: boolean;
}

interface RewardType {
  id: number;
  itemId: number;
  name: string;
  description: string;
  quantityAvailable: number;
  isActive: boolean;
}

interface RewardInstance {
  id: number;
  itemId: number;
  rewardTypeId: number;
  codeSuffix: string;
  qrCodeFull: string;
  status: string;
  batchId?: string;
  createdAt: Date;
  claimedAt?: Date;
}

interface RewardInstanceStats {
  totalInstances: number;
  unclaimedInstances: number;
  claimedInstances: number;
  voidInstances: number;
}

export default function RewardQRManager() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [generateQuantity, setGenerateQuantity] = useState<number>(1);
  const [generateBatchId, setGenerateBatchId] = useState<string>("");

  // Fetch all items with rewards enabled
  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
    select: (data: Item[]) => data.filter(item => item.hasReward),
  });

  // Fetch reward types for selected item
  const { data: rewardTypes } = useQuery({
    queryKey: ["/api/admin/reward-types/item", selectedItemId],
    queryFn: () => selectedItemId ? fetch(`/api/admin/reward-types/item/${selectedItemId}`).then(res => res.json()) : [],
    enabled: !!selectedItemId,
  });

  // Fetch reward instances for selected item
  const { data: rewardInstances = [], error: instancesError } = useQuery({
    queryKey: ["/api/admin/reward-instances/item", selectedItemId],
    queryFn: async () => {
      if (!selectedItemId) return [];
      try {
        const res = await fetch(`/api/admin/reward-instances/item/${selectedItemId}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }
        const data = await res.json();
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Failed to fetch reward instances:', error);
        return [];
      }
    },
    enabled: !!selectedItemId,
  });

  // Fetch reward instance stats for selected item
  const { data: instanceStats } = useQuery({
    queryKey: ["/api/admin/reward-instances/stats", selectedItemId],
    queryFn: () => selectedItemId ? fetch(`/api/admin/reward-instances/stats/${selectedItemId}`).then(res => res.json()) : null,
    enabled: !!selectedItemId,
  });

  // Generate reward instances mutation
  const generateInstancesMutation = useMutation({
    mutationFn: async (data: { itemId: number; rewardTypeId: number; quantity: number; batchId?: string }) => {
      return apiRequest("/api/admin/reward-instances/generate", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Reward instances generated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances/item", selectedItemId] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances/stats", selectedItemId] });
      setShowGenerateDialog(false);
      setGenerateQuantity(1);
      setGenerateBatchId("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate reward instances",
        variant: "destructive",
      });
    },
  });

  // Delete reward instance mutation
  const deleteInstanceMutation = useMutation({
    mutationFn: async (instanceId: number) => {
      return apiRequest(`/api/admin/reward-instances/${instanceId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Reward instance deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances/item", selectedItemId] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances/stats", selectedItemId] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete reward instance",
        variant: "destructive",
      });
    },
  });

  // Calculate total required instances vs existing
  const totalRequiredInstances = rewardTypes?.reduce((total: number, type: RewardType) => 
    total + (type.isActive ? type.quantityAvailable : 0), 0
  ) || 0;
  
  const totalExistingInstances = instanceStats?.totalInstances || 0;
  const instancesNeeded = Math.max(0, totalRequiredInstances - totalExistingInstances);

  const selectedItem = items?.find(item => item.id === selectedItemId);

  const handleGenerateInstances = () => {
    if (!selectedItemId || !rewardTypes?.length) return;
    
    // For now, use the first active reward type
    const activeRewardType = rewardTypes.find((type: RewardType) => type.isActive);
    if (!activeRewardType) {
      toast({
        title: "Error",
        description: "No active reward types found for this item",
        variant: "destructive",
      });
      return;
    }

    generateInstancesMutation.mutate({
      itemId: selectedItemId,
      rewardTypeId: activeRewardType.id,
      quantity: generateQuantity,
      batchId: generateBatchId || undefined,
    });
  };

  return (
    <ModeratorRoute>
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-6">
            <Button
              variant="outline"
              onClick={() => setLocation("/admin")}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Admin
            </Button>
            
            <h1 className="text-3xl font-bold">Reward QR Manager</h1>
            <div /> {/* Spacer for center alignment */}
          </div>

          {/* Item Selection */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="h-5 w-5" />
                Select Item with Rewards
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="item-select">Item</Label>
                  <Select
                    value={selectedItemId?.toString() || ""}
                    onValueChange={(value) => setSelectedItemId(parseInt(value))}
                  >
                    <SelectTrigger data-testid="select-item">
                      <SelectValue placeholder="Select an item with rewards enabled" />
                    </SelectTrigger>
                    <SelectContent>
                      {items?.map((item: Item) => (
                        <SelectItem key={item.id} value={item.id.toString()}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                {selectedItem && (
                  <div className="text-sm text-gray-600">
                    <strong>Item QR Code:</strong> {selectedItem.qrCode}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Instance Statistics */}
          {selectedItemId && instanceStats && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Instance Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold">{totalRequiredInstances}</div>
                    <div className="text-sm text-gray-600">Required</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold">{totalExistingInstances}</div>
                    <div className="text-sm text-gray-600">Existing</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold">{instanceStats.unclaimedInstances}</div>
                    <div className="text-sm text-gray-600">Unclaimed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold">{instanceStats.claimedInstances}</div>
                    <div className="text-sm text-gray-600">Claimed</div>
                  </div>
                </div>
                
                {instancesNeeded > 0 && (
                  <div className="mt-4 p-4 bg-orange-50 border border-orange-200 rounded-lg">
                    <div className="flex items-center gap-2 text-orange-700">
                      <AlertCircle className="h-4 w-4" />
                      <span className="font-medium">
                        {instancesNeeded} additional instance{instancesNeeded !== 1 ? 's' : ''} needed
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          {selectedItemId && (
            <div className="mb-6 flex gap-4">
              <Button 
                onClick={() => setShowGenerateDialog(true)}
                className="flex items-center gap-2"
                data-testid="button-generate-qrs"
              >
                <Plus className="h-4 w-4" />
                Generate Reward QRs
              </Button>
              
              {rewardInstances && rewardInstances.length > 0 && (
                <Button 
                  variant="outline"
                  className="flex items-center gap-2"
                  data-testid="button-export-csv"
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </Button>
              )}
            </div>
          )}

          {/* Reward Instances List */}
          {selectedItemId && rewardInstances && (
            <Card>
              <CardHeader>
                <CardTitle>Reward Instances ({rewardInstances.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {rewardInstances.length === 0 ? (
                  <div className="text-center py-8">
                    <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                      No reward instances yet
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 mb-4">
                      Generate reward instances to create unique QR codes for this item.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {rewardInstances.map((instance: RewardInstance) => (
                      <div 
                        key={instance.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                        data-testid={`instance-${instance.id}`}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">{instance.qrCodeFull}</span>
                            <Badge 
                              variant={instance.status === 'unclaimed' ? 'outline' : 
                                     instance.status === 'claimed' ? 'default' : 'secondary'}
                            >
                              {instance.status}
                            </Badge>
                            {instance.batchId && (
                              <Badge variant="outline">
                                Batch: {instance.batchId}
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            Created: {new Date(instance.createdAt).toLocaleString()}
                            {instance.claimedAt && (
                              <span> • Claimed: {new Date(instance.claimedAt).toLocaleString()}</span>
                            )}
                          </div>
                        </div>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteInstanceMutation.mutate(instance.id)}
                          disabled={deleteInstanceMutation.isPending || instance.status === 'claimed'}
                          data-testid={`button-delete-${instance.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Generate Instances Dialog */}
          <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Generate Reward QR Codes</DialogTitle>
                <DialogDescription>
                  Create unique QR codes for reward instances
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    type="number"
                    min="1"
                    max="1000"
                    value={generateQuantity}
                    onChange={(e) => setGenerateQuantity(parseInt(e.target.value) || 1)}
                    data-testid="input-quantity"
                  />
                </div>
                
                <div>
                  <Label htmlFor="batchId">Batch ID (Optional)</Label>
                  <Input
                    id="batchId"
                    placeholder="e.g., BATCH-001"
                    value={generateBatchId}
                    onChange={(e) => setGenerateBatchId(e.target.value)}
                    data-testid="input-batch-id"
                  />
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowGenerateDialog(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleGenerateInstances}
                    disabled={generateInstancesMutation.isPending}
                    data-testid="button-confirm-generate"
                  >
                    {generateInstancesMutation.isPending ? "Generating..." : "Generate"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}