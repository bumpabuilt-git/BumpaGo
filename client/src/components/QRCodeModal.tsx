import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QrCode, Camera, Keyboard, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Html5QrcodeScanner } from "html5-qrcode";
import { useLocation } from "wouter";

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: number;
  onItemFound: (item: any, location: any, fromQRScan?: boolean) => void;
}

export default function QRCodeModal({ isOpen, onClose, profileId, onItemFound }: QRCodeModalProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [qrCode, setQrCode] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [scanMode, setScanMode] = useState<'camera' | 'manual'>('camera');
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const scannerElementId = "qr-scanner";

  // Process QR code from either manual input or camera scan
  const processQRCode = async (code: string) => {
    if (!code.trim()) {
      toast({
        title: "Error",
        description: "Please enter a QR code.",
        variant: "destructive",
      });
      return;
    }

    // Extract QR code from URL if it's a full URL
    let qrCodeValue = code.trim();
    if (qrCodeValue.includes('/collect/')) {
      // Extract the QR code from URLs like https://bumpago.com/collect/QR6QOI2DCYQ6
      const parts = qrCodeValue.split('/collect/');
      if (parts.length > 1) {
        qrCodeValue = parts[1];
        console.log("Extracted QR code from URL:", qrCodeValue);
      }
    }

    setIsSearching(true);
    
    try {
      // Validate that the QR code exists by checking the API
      console.log("Validating QR code:", qrCodeValue);
      const response = await fetch(`/api/items/by-qr/${qrCodeValue}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('No item found with this QR code');
        }
        throw new Error('Failed to lookup QR code');
      }
      
      const item = await response.json();
      console.log("Found item:", item);

      if (!item || !item.id) {
        throw new Error('Invalid item data received');
      }

      // Check for exclusive item availability
      if (item.isExclusive && item.quantityAvailable) {
        const allCollectionsResponse = await fetch('/api/admin/collections');
        const allCollections = await allCollectionsResponse.json();
        const collectionsForThisItem = allCollections.filter((c: any) => c.itemId === item.id && c.photoStatus === "approved");
        const remainingQuantity = Math.max(0, item.quantityAvailable - collectionsForThisItem.length);

        if (remainingQuantity === 0) {
          toast({
            title: "Exclusive Item Unavailable",
            description: `Sorry! All ${item.name} exclusive items have been collected. There are none remaining.`,
            variant: "destructive",
            duration: 5000,
          });
          return;
        }
      }

      // Close this modal and redirect to the new dashboard with QR parameter
      handleClose();
      
      // Get current URL parameters to preserve hunt selection
      const currentParams = new URLSearchParams(window.location.search);
      const huntParam = currentParams.get('hunt');
      
      // Build new URL with QR parameter
      let newUrl = '/';
      const newParams = new URLSearchParams();
      if (huntParam) {
        newParams.set('hunt', huntParam);
      }
      newParams.set('qr', qrCodeValue);
      
      if (newParams.toString()) {
        newUrl += '?' + newParams.toString();
      }
      
      console.log("Redirecting to:", newUrl);
      setLocation(newUrl);
      
      // Force a page refresh to ensure URL parameters are processed correctly
      setTimeout(() => {
        window.location.href = newUrl;
      }, 100);
      
    } catch (error: any) {
      console.error("Error finding item:", error);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await processQRCode(qrCode);
  };

  const startCamera = async () => {
    try {
      if (scannerRef.current) {
        try {
          scannerRef.current.clear();
        } catch (error) {
          // Silently handle cleanup errors
        }
      }

      setIsScanning(true);
      
      // Create new scanner instance with optimized settings
      scannerRef.current = new Html5QrcodeScanner(
        scannerElementId,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.777778,
          rememberLastUsedCamera: true, // Remember camera choice
          showTorchButtonIfSupported: true, // Show flashlight if available
          showZoomSliderIfSupported: false,
          defaultZoomValueIfSupported: 2
        },
        false
      );

      // Start scanning
      scannerRef.current.render(
        (decodedText: string) => {
          console.log("QR Code scanned:", decodedText);
          stopCamera();
          // Small delay to ensure camera cleanup before redirect
          setTimeout(() => {
            processQRCode(decodedText);
          }, 100);
        },
        (errorMessage: string) => {
          // Don't log every scan error, just silently continue
        }
      );
    } catch (error) {
      console.error("Error starting camera:", error);
      setIsScanning(false);
      // Automatically switch to manual mode if camera fails
      setScanMode('manual');
      toast({
        title: "Camera Access Error",
        description: "Unable to access camera. Please try manual entry.",
        variant: "destructive",
      });
    }
  };

  const stopCamera = () => {
    if (scannerRef.current) {
      try {
        scannerRef.current.clear();
      } catch (error) {
        // Silently handle cleanup errors
        console.log("Camera cleanup completed");
      }
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  const handleClose = () => {
    stopCamera();
    setQrCode("");
    onClose();
  };

  const switchToManual = () => {
    stopCamera();
    setScanMode('manual');
  };

  const switchToCamera = () => {
    setScanMode('camera');
    setQrCode("");
  };

  // Combined effect to handle modal state changes
  useEffect(() => {
    if (isOpen) {
      // Reset states when modal opens
      setScanMode('camera');
      setQrCode("");
      setIsSearching(false);
      
      // Small delay to ensure DOM is ready and state is set
      setTimeout(() => {
        startCamera();
      }, 150);
    } else {
      // Cleanup when modal closes
      stopCamera();
      setScanMode('camera'); // Reset to camera mode for next time
      setQrCode("");
      setIsSearching(false);
    }
  }, [isOpen]);

  // Handle scan mode changes when modal is already open
  useEffect(() => {
    if (isOpen && scanMode === 'camera') {
      // Only start camera if we're switching to camera mode while modal is open
      setTimeout(() => {
        startCamera();
      }, 100);
    } else if (scanMode === 'manual') {
      stopCamera();
    }
  }, [scanMode]); // Only depend on scanMode, not isOpen

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Scan QR Code
          </DialogTitle>
        </DialogHeader>

        {/* Mode Toggle Buttons */}
        <div className="flex gap-2 mb-4">
          <Button
            type="button"
            variant={scanMode === 'camera' ? 'default' : 'outline'}
            onClick={switchToCamera}
            className="flex items-center gap-2 flex-1"
            disabled={isSearching}
          >
            <Camera className="h-4 w-4" />
            Camera
          </Button>
          <Button
            type="button"
            variant={scanMode === 'manual' ? 'default' : 'outline'}
            onClick={switchToManual}
            className="flex items-center gap-2 flex-1"
            disabled={isSearching}
          >
            <Keyboard className="h-4 w-4" />
            Manual
          </Button>
        </div>

        {scanMode === 'camera' ? (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Position the QR code within the camera view to scan automatically
              </p>
              <div
                id={scannerElementId}
                className="w-full max-w-sm mx-auto border rounded-lg overflow-hidden"
              />
              {isScanning && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={stopCamera}
                  className="mt-4"
                >
                  <X className="h-4 w-4 mr-2" />
                  Stop Camera
                </Button>
              )}
            </div>
          </div>
        ) : (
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
            
            <div className="flex gap-3 justify-end">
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
                <QrCode className="h-4 w-4" />
                {isSearching ? "Searching..." : "Find Item"}
              </Button>
            </div>
          </form>
        )}

        {/* Common cancel button for camera mode */}
        {scanMode === 'camera' && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSearching}
            >
              Cancel
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}