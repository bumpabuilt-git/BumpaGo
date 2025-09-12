import React, { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  ArrowLeft, Plus, Trash2, Package, Gift, AlertCircle, Download, Edit2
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { rewardTypeFormSchema, type RewardTypeFormData } from "@shared/schema";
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
  firstScannedAt?: Date;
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
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingReward, setEditingReward] = useState<RewardType | null>(null);

  // Form setup
  const form = useForm<RewardTypeFormData>({
    resolver: zodResolver(rewardTypeFormSchema),
    defaultValues: {
      itemId: selectedItemId || 1,
      name: "",
      description: "",
      quantityAvailable: 1,
      expirationDate: "",
      isActive: true,
    },
  });

  const resetForm = () => {
    form.reset({
      itemId: selectedItemId || 1,
      name: "",
      description: "",
      quantityAvailable: 1,
      expirationDate: "",
      isActive: true,
    });
  };

  // Update form when selectedItemId changes
  useEffect(() => {
    if (selectedItemId) {
      form.setValue('itemId', selectedItemId);
    }
  }, [selectedItemId, form]);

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
    mutationFn: async (data: { itemId: number; rewardTypeId: number; quantity: number }) => {
      return await apiRequest("POST", "/api/admin/reward-instances/generate", data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Reward instances generated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances/item", selectedItemId] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances/stats", selectedItemId] });
      setShowGenerateDialog(false);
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
      return await apiRequest("DELETE", `/api/admin/reward-instances/${instanceId}`);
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

  // Add reward type mutation
  const addRewardMutation = useMutation({
    mutationFn: async (rewardData: RewardTypeFormData) => {
      return await apiRequest("POST", "/api/admin/reward-types", rewardData);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Reward type created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types/item", selectedItemId] });
      setShowAddDialog(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create reward type",
        variant: "destructive",
      });
    },
  });

  // Edit reward type mutation
  const editRewardMutation = useMutation({
    mutationFn: async (rewardData: RewardTypeFormData) => {
      return await apiRequest("PUT", `/api/admin/reward-types/${editingReward?.id}`, rewardData);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Reward type updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types/item", selectedItemId] });
      setShowEditDialog(false);
      setEditingReward(null);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update reward type",
        variant: "destructive",
      });
    },
  });

  // Delete reward type mutation
  const deleteRewardMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/admin/reward-types/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Reward type deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types/item", selectedItemId] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete reward type",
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

  // Reward type handler functions
  const handleAddReward = (data: RewardTypeFormData) => {
    addRewardMutation.mutate({ ...data, itemId: selectedItemId || data.itemId });
  };

  const handleEditReward = (data: RewardTypeFormData) => {
    editRewardMutation.mutate(data);
  };

  const openEditDialog = (reward: RewardType) => {
    setEditingReward(reward);
    
    // Format expiration date for HTML date input (YYYY-MM-DD)
    let formattedExpirationDate = "";
    if ((reward as any).expirationDate) {
      const date = new Date((reward as any).expirationDate);
      if (!isNaN(date.getTime())) {
        formattedExpirationDate = date.toISOString().split('T')[0];
      }
    }
    
    form.reset({
      itemId: reward.itemId,
      name: reward.name,
      description: reward.description,
      quantityAvailable: reward.quantityAvailable,
      expirationDate: formattedExpirationDate,
      isActive: reward.isActive,
    });
    setShowEditDialog(true);
  };

  const handleDeleteReward = (id: number) => {
    if (confirm("Are you sure you want to delete this reward type?")) {
      deleteRewardMutation.mutate(id);
    }
  };

  const handleExportCSV = () => {
    if (!rewardInstances || !rewardTypes || !selectedItem) return;

    // Create CSV header
    const csvHeader = 'QR Code,Reward Type,Reward Description,Status,Created Date,Claimed Date\n';
    
    // Create CSV rows
    const csvRows = rewardInstances.map((instance: RewardInstance) => {
      const rewardType = rewardTypes.find((type: RewardType) => type.id === instance.rewardTypeId);
      const rewardTypeName = rewardType?.name || 'Unknown';
      const rewardTypeDescription = rewardType?.description || 'No description';
      const createdDate = new Date(instance.createdAt).toLocaleDateString();
      const claimedDate = instance.claimedAt ? new Date(instance.claimedAt).toLocaleDateString() : 'Not claimed';
      
      // Escape any commas or quotes in the data
      const escapeCSV = (str: string) => {
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      return [
        escapeCSV(instance.qrCodeFull),
        escapeCSV(rewardTypeName),
        escapeCSV(rewardTypeDescription),
        escapeCSV(instance.status),
        escapeCSV(createdDate),
        escapeCSV(claimedDate)
      ].join(',');
    }).join('\n');

    // Combine header and rows
    const csvContent = csvHeader + csvRows;

    // Create and download the file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${selectedItem.name}_reward_qr_codes_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Export Complete",
      description: `CSV file with ${rewardInstances.length} QR codes has been downloaded`,
    });
  };

  const handleGenerateInstances = async () => {
    if (!selectedItemId || !rewardTypes?.length || instancesNeeded <= 0) return;
    
    const activeRewardTypes = rewardTypes.filter((type: RewardType) => type.isActive);
    if (!activeRewardTypes.length) {
      toast({
        title: "Error",
        description: "No active reward types found for this item",
        variant: "destructive",
      });
      return;
    }

    try {
      // Generate instances for each active reward type based on their quantity
      for (const rewardType of activeRewardTypes) {
        const existingForType = rewardInstances.filter(instance => instance.rewardTypeId === rewardType.id).length;
        const neededForType = Math.max(0, rewardType.quantityAvailable - existingForType);
        
        if (neededForType > 0) {
          await generateInstancesMutation.mutateAsync({
            itemId: selectedItemId,
            rewardTypeId: rewardType.id,
            quantity: neededForType,
          });
        }
      }
    } catch (error) {
      console.error('Failed to generate instances:', error);
    }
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
            
            <h1 className="text-3xl font-bold">Rewards Manager</h1>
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

          {/* Reward Types Overview */}
          {selectedItemId && (
            <Card className="mb-6">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Reward Types for {selectedItem?.name}</CardTitle>
                  <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
                    <DialogTrigger asChild>
                      <Button className="bg-navy hover:bg-navy/90" size="sm" data-testid="button-add-reward">
                        <Plus className="h-4 w-4 mr-2" />
                        Add Reward
                      </Button>
                    </DialogTrigger>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {rewardTypes && rewardTypes.length > 0 ? (
                  <div className="space-y-4">
                    {rewardTypes.map((rewardType: RewardType) => {
                    const instancesForType = rewardInstances.filter(instance => instance.rewardTypeId === rewardType.id);
                    const existingForType = instancesForType.length;
                    const claimedForType = instancesForType.filter(instance => instance.status === 'claimed').length;
                    const unclaimedForType = instancesForType.filter(instance => instance.status === 'unclaimed').length;
                    const neededForType = Math.max(0, rewardType.quantityAvailable - existingForType);
                    
                    return (
                      <div key={rewardType.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <h3 className="font-medium">{rewardType.name}</h3>
                            <p className="text-sm text-gray-600">{rewardType.description}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={rewardType.isActive ? "default" : "secondary"}>
                              {rewardType.isActive ? "Active" : "Inactive"}
                            </Badge>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditDialog(rewardType)}
                              data-testid={`button-edit-reward-${rewardType.id}`}
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-4 gap-3 mt-3">
                          <div className="text-center">
                            <div className="text-lg font-bold">{rewardType.quantityAvailable}</div>
                            <div className="text-xs text-gray-600">Required</div>
                          </div>
                          <div className="text-center">
                            <div className="text-lg font-bold">{existingForType}</div>
                            <div className="text-xs text-gray-600">Generated</div>
                          </div>
                          <div className="text-center">
                            <div className="text-lg font-bold text-green-600">{claimedForType}</div>
                            <div className="text-xs text-gray-600">Claimed</div>
                          </div>
                          <div className="text-center">
                            <div className="text-lg font-bold text-orange-600">
                              {neededForType}
                            </div>
                            <div className="text-xs text-gray-600">Needed</div>
                          </div>
                        </div>
                        
                        {neededForType > 0 && rewardType.isActive && (
                          <div className="mt-2 text-xs text-orange-600">
                            ⚠️ {neededForType} more QR code{neededForType !== 1 ? 's' : ''} needed for this reward
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Gift className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                      No reward types yet
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 mb-4">
                      Create your first reward type to start generating reward instances for this item.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}


          {/* Action Buttons */}
          {selectedItemId && (
            <div className="mb-6 flex gap-4">
              <Button 
                onClick={() => instancesNeeded > 0 ? setShowGenerateDialog(true) : handleGenerateInstances()}
                disabled={instancesNeeded <= 0}
                className="flex items-center gap-2"
                data-testid="button-generate-qrs"
              >
                <Plus className="h-4 w-4" />
                {instancesNeeded > 0 ? `Generate ${instancesNeeded} Reward QRs` : "All QRs Generated"}
              </Button>
              
              {rewardInstances && rewardInstances.length > 0 && (
                <Button 
                  variant="outline"
                  onClick={handleExportCSV}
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
                    {rewardInstances.map((instance: RewardInstance) => {
                      const rewardType = rewardTypes?.find((type: RewardType) => type.id === instance.rewardTypeId);
                      
                      return (
                        <div 
                          key={instance.id}
                          className="flex items-center justify-between p-3 border rounded-lg"
                          data-testid={`instance-${instance.id}`}
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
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
                            
                            {rewardType && (
                              <div className="flex items-center gap-2 mb-1">
                                <Gift className="h-3 w-3 text-orange-500" />
                                <span className="text-sm font-medium text-orange-700">
                                  {rewardType.name}
                                </span>
                              </div>
                            )}
                            
                            <div className="text-xs text-gray-500 space-y-1">
                              <div>Created: {new Date(instance.createdAt).toLocaleString()}</div>
                              {instance.firstScannedAt && (
                                <div>Scanned: {new Date(instance.firstScannedAt).toLocaleString()}</div>
                              )}
                              {instance.claimedAt && (
                                <div>Claimed: {new Date(instance.claimedAt).toLocaleString()}</div>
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
                      );
                    })}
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
                  Generate {instancesNeeded} unique QR codes to match the required reward quantities for this item
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="text-sm font-medium text-blue-800">Generation Summary</div>
                  <div className="text-sm text-blue-700 mt-1">
                    • Required instances: {totalRequiredInstances}
                  </div>
                  <div className="text-sm text-blue-700">
                    • Existing instances: {totalExistingInstances}
                  </div>
                  <div className="text-sm text-blue-700 font-medium">
                    • Will generate: {instancesNeeded} new instances
                  </div>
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
                    {generateInstancesMutation.isPending ? "Generating..." : `Generate ${instancesNeeded} QR Codes`}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Add Reward Dialog */}
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Add New Reward Type</DialogTitle>
                <DialogDescription>
                  Create a new reward type for {selectedItem?.name || "the selected item"}
                </DialogDescription>
              </DialogHeader>
              
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleAddReward)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reward Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter reward name" {...field} data-testid="input-reward-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Describe the reward" 
                            {...field} 
                            rows={3}
                            data-testid="textarea-reward-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="quantityAvailable"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity Available</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            min="1"
                            placeholder="Enter quantity" 
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                            data-testid="input-reward-quantity"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="expirationDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expiration Date (Optional)</FormLabel>
                        <FormControl>
                          <Input 
                            type="date" 
                            {...field} 
                            data-testid="input-reward-expiration"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                        <div className="space-y-0.5">
                          <FormLabel>Active</FormLabel>
                          <div className="text-sm text-gray-600">
                            Enable this reward type
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-reward-active"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end space-x-2 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowAddDialog(false)}
                      data-testid="button-cancel-add"
                    >
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={addRewardMutation.isPending}
                      data-testid="button-submit-add"
                    >
                      {addRewardMutation.isPending ? "Creating..." : "Create Reward"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>

          {/* Edit Reward Dialog */}
          <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Edit Reward Type</DialogTitle>
                <DialogDescription>
                  Update the reward type details
                </DialogDescription>
              </DialogHeader>
              
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleEditReward)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reward Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter reward name" {...field} data-testid="input-edit-reward-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Describe the reward" 
                            {...field} 
                            rows={3}
                            data-testid="textarea-edit-reward-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="quantityAvailable"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity Available</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            min="1"
                            placeholder="Enter quantity" 
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                            data-testid="input-edit-reward-quantity"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="expirationDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expiration Date (Optional)</FormLabel>
                        <FormControl>
                          <Input 
                            type="date" 
                            {...field} 
                            data-testid="input-edit-reward-expiration"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                        <div className="space-y-0.5">
                          <FormLabel>Active</FormLabel>
                          <div className="text-sm text-gray-600">
                            Enable this reward type
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-edit-reward-active"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end space-x-2 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowEditDialog(false)}
                      data-testid="button-cancel-edit"
                    >
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={editRewardMutation.isPending}
                      data-testid="button-submit-edit"
                    >
                      {editRewardMutation.isPending ? "Updating..." : "Update Reward"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}