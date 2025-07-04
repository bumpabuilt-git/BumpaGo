import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Trash2, Edit, GripVertical, Plus, ExternalLink, Eye, ArrowLeft } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { MenuLink, InsertMenuLink } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import ModeratorRoute from "@/components/ModeratorRoute";

export default function ManageMenuLinks() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [editingLink, setEditingLink] = useState<MenuLink | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [formData, setFormData] = useState<Partial<InsertMenuLink>>({
    text: "",
    url: "",
    order: 1,
    isActive: true
  });

  // Fetch menu links
  const { data: menuLinks = [], isLoading } = useQuery<MenuLink[]>({
    queryKey: ["/api/admin/menu-links"],
    staleTime: 0,
    gcTime: 0
  });

  // Create menu link mutation
  const createMutation = useMutation({
    mutationFn: (data: InsertMenuLink) => apiRequest("POST", "/api/admin/menu-links", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/menu-links"] });
      toast({ title: "Menu link created successfully" });
      setShowAddDialog(false);
      setFormData({ text: "", url: "", order: 1, isActive: true });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error creating menu link", 
        description: error.message || "Unknown error",
        variant: "destructive" 
      });
    }
  });

  // Update menu link mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }: Partial<MenuLink>) => 
      apiRequest("PUT", `/api/admin/menu-links/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/menu-links"] });
      toast({ title: "Menu link updated successfully" });
      setEditingLink(null);
    },
    onError: (error: any) => {
      toast({ 
        title: "Error updating menu link", 
        description: error.message || "Unknown error",
        variant: "destructive" 
      });
    }
  });

  // Delete menu link mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => 
      apiRequest("DELETE", `/api/admin/menu-links/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/menu-links"] });
      toast({ title: "Menu link deleted successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error deleting menu link", 
        description: error.message || "Unknown error",
        variant: "destructive" 
      });
    }
  });

  // Reorder menu links mutation
  const reorderMutation = useMutation({
    mutationFn: (linkIds: number[]) => 
      apiRequest("POST", "/api/admin/menu-links/reorder", { linkIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/menu-links"] });
      toast({ title: "Menu links reordered successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error reordering menu links", 
        description: error.message || "Unknown error",
        variant: "destructive" 
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.text || !formData.url) {
      toast({ 
        title: "Required fields missing", 
        description: "Please fill in both text and URL",
        variant: "destructive" 
      });
      return;
    }

    // URL validation
    try {
      new URL(formData.url);
    } catch {
      toast({ 
        title: "Invalid URL", 
        description: "Please enter a valid URL",
        variant: "destructive" 
      });
      return;
    }

    if (editingLink) {
      updateMutation.mutate({ ...editingLink, ...formData });
    } else {
      const newOrder = Math.max(...menuLinks.map(link => link.order), 0) + 1;
      createMutation.mutate({ ...formData, order: newOrder } as InsertMenuLink);
    }
  };

  const handleEdit = (link: MenuLink) => {
    setEditingLink(link);
    setFormData(link);
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this menu link?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleDragEnd = (result: any) => {
    if (!result.destination) return;

    const items = Array.from(menuLinks);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    const linkIds = items.map(item => item.id);
    reorderMutation.mutate(linkIds);
  };

  const openDialog = () => {
    setEditingLink(null);
    setFormData({ text: "", url: "", order: 1, isActive: true });
    setShowAddDialog(true);
  };

  const closeDialog = () => {
    setShowAddDialog(false);
    setEditingLink(null);
    setFormData({ text: "", url: "", order: 1, isActive: true });
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex justify-center items-center h-64">
          <div className="text-lg">Loading menu links...</div>
        </div>
      </div>
    );
  }

  return (
    <ModeratorRoute>
      <Layout>
        <div className="p-6 max-w-4xl mx-auto">
          {/* Back to Admin Tools Button */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin Tools
            </Button>
          </div>
          
          <div className="mb-6">
            <h1 className="text-3xl font-bold mb-2">Manage Menu Links</h1>
            <p className="text-gray-600">Configure external links that appear in the hamburger menu</p>
          </div>

      <div className="mb-6">
        <Button onClick={openDialog} className="flex items-center gap-2">
          <Plus size={16} />
          Add Menu Link
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Menu Links ({menuLinks.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {menuLinks.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No menu links configured. Add your first menu link above.
            </div>
          ) : (
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="menu-links">
                {(provided) => (
                  <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-3">
                    {menuLinks.map((link, index) => (
                      <Draggable key={link.id} draggableId={link.id.toString()} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`flex items-center gap-3 p-4 border rounded-lg bg-white ${
                              snapshot.isDragging ? 'shadow-lg' : 'shadow-sm'
                            }`}
                          >
                            <div {...provided.dragHandleProps} className="text-gray-400 hover:text-gray-600">
                              <GripVertical size={20} />
                            </div>
                            
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-medium">{link.text}</span>
                                <Badge variant={link.isActive ? "default" : "secondary"}>
                                  {link.isActive ? "Active" : "Inactive"}
                                </Badge>
                              </div>
                              <div className="text-sm text-gray-600 flex items-center gap-1">
                                <ExternalLink size={14} />
                                {link.url}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.open(link.url, '_blank')}
                                className="flex items-center gap-1"
                              >
                                <Eye size={14} />
                                Preview
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEdit(link)}
                                className="flex items-center gap-1"
                              >
                                <Edit size={14} />
                                Edit
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => handleDelete(link.id)}
                                className="flex items-center gap-1"
                              >
                                <Trash2 size={14} />
                                Delete
                              </Button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={showAddDialog || editingLink !== null} onOpenChange={closeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingLink ? "Edit Menu Link" : "Add Menu Link"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="text">Link Text</Label>
              <Input
                id="text"
                value={formData.text || ""}
                onChange={(e) => setFormData(prev => ({ ...prev, text: e.target.value }))}
                placeholder="e.g., Contact Us, Support"
                required
              />
            </div>
            
            <div>
              <Label htmlFor="url">URL</Label>
              <Input
                id="url"
                type="url"
                value={formData.url || ""}
                onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                placeholder="https://example.com"
                required
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="isActive"
                checked={formData.isActive || false}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isActive: checked }))}
              />
              <Label htmlFor="isActive">Active</Label>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={closeDialog}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}