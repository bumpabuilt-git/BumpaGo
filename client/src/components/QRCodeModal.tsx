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
  onItemFound: (item: any, location: any) => void;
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
      // First, find the item by QR code
      console.log("Searching for QR code:", qrCode.trim());
      const itemResponse = await fetch(`/api/items/by-qr/${qrCode.trim()}`);
      console.log("Item response status:", itemResponse.status);
      
      if (!itemResponse.ok) {
        throw new Error('Item not found');
      }
      
      const responseText = await itemResponse.text();
      console.log("Raw response:", responseText.substring(0, 200));
      
      let item;
      try {
        item = JSON.parse(responseText);
        console.log("Found item:", item);
      } catch (parseError) {
        console.error("JSON parse error:", parseError);
        console.error("Response was not JSON:", responseText.substring(0, 100));
        throw new Error('Server returned invalid response format');
      }

      if (!item || !item.id) {
        throw new Error('Invalid item data received');
      }

      // Then, find the location for this item
      const locationResponse = await fetch(`/api/locations`);
      if (!locationResponse.ok) {
        throw new Error('Failed to fetch locations');
      }
      const locations = await locationResponse.json();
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
      onItemFound(item, location);
      setQrCode("");
    } catch (error) {
      console.error("Error finding item:", error);
      console.error("Error message:", error?.message);
      console.error("Error stack:", error?.stack);
      toast({
        title: "Item Not Found",
        description: error?.message || "The QR code you entered doesn't match any items in the current hunt.",
        variant: "destructive",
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
              className="flex items-center gap-2"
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