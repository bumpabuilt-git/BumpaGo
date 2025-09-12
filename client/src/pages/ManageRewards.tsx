import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ArrowLeft, Plus, Package, Edit2, Trash2, Search, Gift, Calendar } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { rewardTypeFormSchema, type RewardTypeFormData } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDateET } from "@/lib/dateUtils";
import Layout from "@/components/Layout";
import ModeratorRoute from "@/components/ModeratorRoute";

interface RewardType {
  id: number;
  itemId: number;
  name: string;
  description: string;
  quantityAvailable: number;
  expirationDate: Date | null;
  isActive: boolean;
  createdAt: Date;
}

interface Item {
  id: number;
  name: string;
  status: string;
  hasReward: boolean;
}

export default function ManageRewards() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingReward, setEditingReward] = useState<RewardType | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Form setup
  const form = useForm<RewardTypeFormData>({
    resolver: zodResolver(rewardTypeFormSchema),
    defaultValues: {
      itemId: 0,
      name: "",
      description: "",
      quantityAvailable: 1,
      expirationDate: "",
      isActive: true,
    },
  });

  const resetForm = () => {
    form.reset({
      itemId: 0,
      name: "",
      description: "",
      quantityAvailable: 1,
      expirationDate: "",
      isActive: true,
    });
  };

  // Fetch reward types
  const { data: rewardTypes, isLoading } = useQuery({
    queryKey: ["/api/admin/reward-types"],
  });

  // Fetch items with rewards
  const { data: itemsWithRewards } = useQuery({
    queryKey: ["/api/admin/items-with-rewards"],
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
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete reward type",
        variant: "destructive",
      });
    },
  });

  const handleAddReward = (data: RewardTypeFormData) => {
    addRewardMutation.mutate(data);
  };

  const handleEditReward = (data: RewardTypeFormData) => {
    editRewardMutation.mutate(data);
  };

  const openEditDialog = (reward: RewardType) => {
    setEditingReward(reward);
    
    // Debug the expiration date format
    console.log('Debug: reward.expirationDate raw:', reward.expirationDate);
    console.log('Debug: reward.expirationDate type:', typeof reward.expirationDate);
    
    let formattedDate = "";
    if (reward.expirationDate) {
      // Handle different date formats that might come from the API
      const date = new Date(reward.expirationDate);
      console.log('Debug: converted to Date:', date);
      console.log('Debug: date.toISOString():', date.toISOString());
      console.log('Debug: date.toDateString():', date.toDateString());
      
      // Extract just the date part in Eastern Time to avoid timezone conversion
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      formattedDate = `${year}-${month}-${day}`;
      console.log('Debug: final formatted date:', formattedDate);
    }
    
    form.reset({
      itemId: reward.itemId,
      name: reward.name,
      description: reward.description,
      quantityAvailable: reward.quantityAvailable,
      expirationDate: formattedDate,
      isActive: reward.isActive,
    });
    setShowEditDialog(true);
  };

  const handleDeleteReward = (id: number) => {
    if (confirm("Are you sure you want to delete this reward type?")) {
      deleteRewardMutation.mutate(id);
    }
  };

  // Get item name for display
  const getItemName = (itemId: number) => {
    const item = itemsWithRewards?.find((item: Item) => item.id === itemId);
    return item?.name || `Item ${itemId}`;
  };

  // Filter reward types based on search term
  const filteredRewards = rewardTypes?.filter((reward: RewardType) => {
    const itemName = getItemName(reward.itemId).toLowerCase();
    const searchLower = searchTerm.toLowerCase();
    
    return reward.name.toLowerCase().includes(searchLower) ||
           reward.description.toLowerCase().includes(searchLower) ||
           itemName.includes(searchLower);
  }) || [];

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
              className="text-navy hover:bg-navy/10 mb-4"
              data-testid="button-back-admin"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
            
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-navy">Manage Rewards</h1>
                <p className="text-gray-600 mt-1">Configure reward types for collectible items</p>
              </div>
              
              <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
                <DialogTrigger asChild>
                  <Button className="bg-navy hover:bg-navy/90" data-testid="button-add-reward">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Reward
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Add New Reward Type</DialogTitle>
                    <DialogDescription>
                      Create a new reward type for an item with rewards enabled
                    </DialogDescription>
                  </DialogHeader>
                  
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleAddReward)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="itemId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Item</FormLabel>
                            <Select onValueChange={(value) => field.onChange(parseInt(value))} value={field.value?.toString()}>
                              <FormControl>
                                <SelectTrigger data-testid="select-item">
                                  <SelectValue placeholder="Select an item" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {itemsWithRewards?.map((item: Item) => (
                                  <SelectItem key={item.id} value={item.id.toString()}>
                                    {item.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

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
            </div>
          </div>

          {/* Search */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search rewards..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-rewards"
              />
            </div>
          </div>

          {/* Rewards List */}
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="text-gray-500">Loading rewards...</div>
            </div>
          ) : filteredRewards.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-8">
                <Gift className="h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No rewards found</h3>
                <p className="text-gray-500 text-center">
                  {rewardTypes?.length === 0 ? 
                    "Get started by creating your first reward type." :
                    "No rewards match your search criteria."
                  }
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredRewards.map((reward: RewardType) => (
                <Card key={reward.id} className="hover:shadow-md transition-shadow">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Gift className="h-5 w-5 text-orange-500" />
                        {reward.name}
                        {!reward.isActive && (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </CardTitle>
                      <CardDescription>
                        Item: {getItemName(reward.itemId)}
                      </CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(reward)}
                        data-testid={`button-edit-reward-${reward.id}`}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteReward(reward.id)}
                        className="text-red-600 hover:text-red-700"
                        data-testid={`button-delete-reward-${reward.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-600 mb-4">{reward.description}</p>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Package className="h-4 w-4" />
                        <span>Quantity: {reward.quantityAvailable}</span>
                      </div>
                      {reward.expirationDate && (
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          <span>Expires: {formatDateET(reward.expirationDate, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                        </div>
                      )}
                      <div>
                        Created: {new Date(reward.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Edit Dialog */}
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
                    name="itemId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Item</FormLabel>
                        <Select onValueChange={(value) => field.onChange(parseInt(value))} value={field.value?.toString()}>
                          <FormControl>
                            <SelectTrigger data-testid="select-edit-item">
                              <SelectValue placeholder="Select an item" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {itemsWithRewards?.map((item: Item) => (
                              <SelectItem key={item.id} value={item.id.toString()}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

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