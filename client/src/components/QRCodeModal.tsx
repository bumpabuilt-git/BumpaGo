import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QrCode, Scan } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: number;
  onItemFound: (item: any, location: any, fromQRScan?: boolean) => void;
}

export default function QRCodeModal({ isOpen, onClose, profileId, onItemFound }: QRCodeModalProps) {
  const { toast } = useToast();
  const [qrCode, setQrCode] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrCode.trim()) {
      toast({
        title: "Error",
        description: "Please enter a QR code.",
        variant: "destructive",
      });
      return;
    }

    setIsSearching(true);
    
    try {
      // First, find the item by QR code using the same pattern as other successful queries
      console.log("Searching for QR code:", qrCode.trim());
      const response = await fetch(`/api/items/by-qr/${qrCode.trim()}`);
      console.log("Response status:", response.status);
      console.log("Response headers:", Object.fromEntries(response.headers.entries()));
      
      if (!response.ok) {
        const errorText = await response.text();
        console.log("Error response text:", errorText);
        if (response.status === 404) {
          throw new Error('No item found with this QR code');
        }
        throw new Error('Failed to lookup QR code');
      }
      
      const responseText = await response.text();
      console.log("Raw response text:", responseText);
      
      let item;
      try {
        item = JSON.parse(responseText);
      } catch (parseError) {
        console.error("JSON parse error:", parseError);
        throw new Error('Invalid response format from server');
      }
      
      console.log("Parsed item:", item);

      if (!item || !item.id) {
        throw new Error('Invalid item data received');
      }

      // Check if this profile has already collected this item
      const collectionsResponse = await fetch(`/api/collections/${profileId}`);
      const collections = await collectionsResponse.json();
      const alreadyCollected = collections.some((collection: any) => collection.itemId === item.id);

      if (alreadyCollected) {
        toast({
          title: "Already Collected!",
          description: `You've already found the ${item.name}! Try scanning a different QR code to find more items.`,
          duration: 5000,
        });
        setQrCode("");
        setIsSearching(false);
        return;
      }

      // Check if this is an exclusive item with no remaining quantity
      if (item.isExclusive && item.quantityAvailable) {
        // Get all collections to calculate remaining quantity
        const allCollectionsResponse = await fetch('/api/admin/collections');
        const allCollections = await allCollectionsResponse.json();
        
        // Get all approved collections for this item
        const itemCollections = allCollections.filter((c: any) => c.itemId === item.id && c.photoStatus === "approved");
        
        // Remove duplicate collections by profileId (keep most recent per profile)
        const uniqueCollections = itemCollections.reduce((acc: any[], current: any) => {
          const existing = acc.find((c: any) => c.profileId === current.profileId);
          if (!existing) {
            acc.push(current);
          } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
            // Replace with more recent submission
            const index = acc.indexOf(existing);
            acc[index] = current;
          }
          return acc;
        }, []);
        
        const remainingQuantity = Math.max(0, item.quantityAvailable - uniqueCollections.length);

        if (remainingQuantity === 0) {
          toast({
            title: "Exclusive Item Unavailable",
            description: `Sorry! All ${item.name} exclusive items have been collected. There are none remaining.`,
            variant: "destructive",
            duration: 5000,
          });
          setQrCode("");
          setIsSearching(false);
          return;
        }
      }

      // Then, find the location for this item
      const locations = await fetch("/api/locations").then(res => res.json());
      console.log("Item locationId:", item.locationId);
      console.log("Available locations:", locations.map((l: any) => ({ id: l.id, name: l.name })));
      
      let location = locations.find((loc: any) => loc.id === item.locationId);

      if (!location) {
        // Fallback: use the first available location if no exact match
        location = locations[0];
        console.warn(`Location ID ${item.locationId} not found, using fallback location:`, location?.name);
        
        if (!location) {
          throw new Error('No locations available');
        }
      }

      // Close this modal and open the collection confirmation
      onClose();
      onItemFound(item, location, true);
      setQrCode("");
    } catch (error) {
      console.error("Error finding item:", error);
      console.error("Error message:", error?.message);
      console.error("Error stack:", error?.stack);
      toast({
        title: "Item Not Found",
        description: error?.message || "The QR code you entered doesn't match any items in the current hunt.",
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleClose = () => {
    setQrCode("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Scan QR Code
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="qrCode">Enter QR Code</Label>
            <Input
              id="qrCode"
              type="text"
              placeholder="Enter the code from the QR scanner"
              value={qrCode}
              onChange={(e) => setQrCode(e.target.value)}
              className="text-center text-lg font-mono"
              autoFocus
            />
          </div>

          <div className="flex justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSearching}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSearching || !qrCode.trim()}
              className="flex items-center gap-2 bg-navy hover:bg-navy/90 text-white"
            >
              <Scan className="h-4 w-4" />
              {isSearching ? "Searching..." : "Find Item"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}