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

  const initializeScanner = async (skipPermissionCheck = false) => {
    try {
      setIsInitializing(true);

      // Check camera permissions first unless skipped
      if (!skipPermissionCheck) {
        console.log("Checking camera permissions...");
        
        // Check if getUserMedia is supported
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error("Camera access not supported in this browser");
        }

        // Request camera permission with timeout
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("Camera permission request timed out")), 8000);
        });
        
        const mediaPromise = navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' } 
        });
        
        try {
          const stream = await Promise.race([mediaPromise, timeoutPromise]);
          console.log("Camera access granted - proceeding to initialize scanner");
          stream.getTracks().forEach(track => track.stop());
        } catch (permError: any) {
          console.error("Camera permission error:", permError);
          setIsInitializing(false);
          
          let errorMessage = "Camera access was denied or timed out. Please check your browser settings and allow camera access for this site.";
          if (permError.name === 'NotFoundError') {
            errorMessage = "No camera found on this device.";
          } else if (permError.name === 'NotReadableError') {
            errorMessage = "Camera is being used by another application.";
          }

          toast({
            title: "Camera Permission Required",
            description: errorMessage,
            variant: "destructive",
            duration: 10000,
            action: (
              <Button
                variant="outline"
                size="sm"
                onClick={() => initializeScanner(true)}
              >
                Try Anyway
              </Button>
            ),
          });
          return;
        }
      }

      // Wait for DOM element to be ready
      let attempts = 0;
      let element = null;
      while (attempts < 30) {
        element = document.getElementById(scannerElementId);
        if (element) {
          console.log("Scanner element found after", attempts, "attempts");
          break;
        }
        console.log("Waiting for scanner element, attempt", attempts + 1);
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
      }

      if (!element) {
        console.error("Scanner element not found after 30 attempts");
        throw new Error("Scanner element not found. Please try closing and reopening the scanner.");
      }

      // Cleanup existing scanner
      if (scannerRef.current) {
        try {
          scannerRef.current.clear();
        } catch (error) {
          // Silently handle cleanup errors
        }
      }

      setIsScanning(true);
      setIsInitializing(false);
      
      // Create new scanner instance
      scannerRef.current = new Html5QrcodeScanner(
        scannerElementId,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.777778,
          rememberLastUsedCamera: true,
          showTorchButtonIfSupported: true,
          showZoomSliderIfSupported: false,
          defaultZoomValueIfSupported: 2,
          videoConstraints: {
            facingMode: "environment" // Default to back camera
          }
        },
        false
      );

      // Start scanning
      console.log("Starting QR scanner render...");
      scannerRef.current.render(
        (decodedText: string) => {
          console.log("QR Code scanned:", decodedText);
          stopCamera();
          setTimeout(() => {
            processQRCode(decodedText);
          }, 100);
        },
        (errorMessage: string) => {
          // Don't log every scan error, just silently continue
        }
      );
      console.log("QR scanner render completed");
      
      // Hide the built-in stop button and fix dropdown after a short delay
      setTimeout(() => {
        const stopButtons = document.querySelectorAll('#html5-qrcode-button-camera-stop, #html5-qrcode-button-stop-scanning, button[onclick*="stop"]');
        stopButtons.forEach(button => {
          if (button instanceof HTMLElement) {
            button.style.display = 'none';
          }
        });

        // Fix camera dropdown visibility
        const cameraSelects = document.querySelectorAll('select[id*="html5-qrcode-select-camera"], #html5-qrcode-anchor-scan-type-change select');
        cameraSelects.forEach(select => {
          if (select instanceof HTMLSelectElement) {
            select.style.zIndex = '9999';
            select.style.position = 'relative';
            // Force a re-render of the dropdown
            const value = select.value;
            select.style.display = 'none';
            setTimeout(() => {
              select.style.display = 'block';
              select.value = value;
            }, 50);
          }
        });
      }, 500);
    } catch (error: any) {
      console.error("Error initializing scanner:", error);
      setIsScanning(false);
      setIsInitializing(false);
      toast({
        title: "Camera Error",
        description: error.message || "Unable to initialize camera. Please check your device and browser settings.",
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
        initializeScanner();
      }, 100);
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
              <div className="space-y-2 mb-4">
                <p className="text-sm text-muted-foreground">
                  Starting camera...
                </p>
                <p className="text-xs text-muted-foreground">
                  Please allow camera access when prompted by your browser
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground mb-4">
                Position the QR code within the camera view to scan automatically
              </p>
            )}
            
            <div className="relative w-full max-w-sm mx-auto border rounded-lg overflow-hidden min-h-[250px]">
              {isInitializing && (
                <div className="absolute inset-0 flex items-center justify-center bg-muted z-10">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy"></div>
                </div>
              )}
              <div
                id={scannerElementId}
                className="w-full h-full min-h-[250px] [&_button]:hidden [&_#html5-qrcode-button-camera-stop]:hidden [&_#html5-qrcode-button-stop-scanning]:hidden"
              />
            </div>
            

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