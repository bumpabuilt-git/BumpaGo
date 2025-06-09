import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { QrCode, X } from "lucide-react";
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
  const [isSearching, setIsSearching] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const scannerElementId = "qr-scanner";

  // Process QR code from camera scan
  const processQRCode = async (code: string) => {
    if (!code.trim()) {
      toast({
        title: "Error",
        description: "QR code not detected.",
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
        description: error?.message || "The QR code you scanned doesn't match any items in the current hunt.",
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setIsSearching(false);
    }
  };

  const requestCameraPermission = async (): Promise<boolean> => {
    try {
      // Request camera permission explicitly
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      // Immediately stop the stream since we just needed permission
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (error) {
      console.error("Camera permission denied:", error);
      return false;
    }
  };

  const startCamera = async () => {
    try {
      setIsInitializing(true);
      
      // First check and request camera permissions
      const hasPermission = await requestCameraPermission();
      if (!hasPermission) {
        setIsInitializing(false);
        toast({
          title: "Camera Permission Required",
          description: "Please allow camera access to scan QR codes. You may need to refresh the page after granting permission.",
          variant: "destructive",
          duration: 8000,
        });
        return;
      }

      // Wait for DOM element to be ready
      const waitForElement = () => {
        return new Promise<void>((resolve) => {
          const checkElement = () => {
            const element = document.getElementById(scannerElementId);
            if (element) {
              resolve();
            } else {
              setTimeout(checkElement, 50);
            }
          };
          checkElement();
        });
      };

      await waitForElement();

      if (scannerRef.current) {
        try {
          scannerRef.current.clear();
        } catch (error) {
          // Silently handle cleanup errors
        }
      }

      setIsScanning(true);
      setIsInitializing(false);
      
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
      setIsInitializing(false);
      toast({
        title: "Camera Access Error",
        description: "Unable to access camera. Please check your camera permissions and try again.",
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
    onClose();
  };

  // Handle modal state changes
  useEffect(() => {
    if (isOpen) {
      // Reset states when modal opens
      setIsSearching(false);
      setIsInitializing(false);
      
      // Small delay to ensure DOM is ready
      setTimeout(() => {
        startCamera();
      }, 150);
    } else {
      // Cleanup when modal closes
      stopCamera();
      setIsSearching(false);
      setIsInitializing(false);
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Scan QR Code
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-center">
            {isInitializing ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Requesting camera access...
                </p>
                <div className="w-full max-w-sm mx-auto h-64 border rounded-lg flex items-center justify-center bg-muted">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy"></div>
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground mb-4">
                  Position the QR code within the camera view to scan automatically
                </p>
                <div
                  id={scannerElementId}
                  className="w-full max-w-sm mx-auto border rounded-lg overflow-hidden min-h-[250px]"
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
              </>
            )}
          </div>
        </div>

        {/* Cancel button */}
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
      </DialogContent>
    </Dialog>
  );
}