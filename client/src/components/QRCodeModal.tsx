import { useState, useRef, useEffect } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: number;
  onItemFound: (item: any, location: any, fromQRScan?: boolean, scannedQRCode?: string) => void;
}

interface Camera {
  id: string;
  label: string;
}

export default function QRCodeModal({ isOpen, onClose, profileId, onItemFound }: QRCodeModalProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isSearching, setIsSearching] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [availableCameras, setAvailableCameras] = useState<Camera[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false); // Prevent duplicate processing
  const scannerElementId = "qr-scanner";

  // Get available cameras and select the best default
  const initializeCameras = async () => {
    try {
      const cameras = await Html5Qrcode.getCameras();
      console.log("Available cameras:", cameras);
      
      const cameraList = cameras.map(camera => ({
        id: camera.id,
        label: camera.label || `Camera ${camera.id}`
      }));
      
      setAvailableCameras(cameraList);
      
      // Find back camera first, then any camera
      const backCamera = cameraList.find(cam => 
        cam.label.toLowerCase().includes('back') || 
        cam.label.toLowerCase().includes('rear') ||
        cam.label.toLowerCase().includes('environment')
      );
      
      const defaultCamera = backCamera || cameraList[0];
      if (defaultCamera) {
        setSelectedCameraId(defaultCamera.id);
        return defaultCamera.id;
      }
    } catch (error) {
      console.error("Error getting cameras:", error);
    }
    return null;
  };

  // Start scanning with selected camera
  const startScanning = async (cameraId: string) => {
    try {
      setIsScanning(true);
      
      // Initialize scanner
      scannerRef.current = new Html5Qrcode(scannerElementId);
      
      // Start scanning
      await scannerRef.current.start(
        cameraId,
        {
          fps: 10,
          qrbox: function(viewfinderWidth, viewfinderHeight) {
            // Since container is now square, use consistent sizing
            const size = Math.min(viewfinderWidth, viewfinderHeight);
            const qrboxSize = Math.floor(size * 0.85); // 85% of the container size
            return {
              width: qrboxSize,
              height: qrboxSize
            };
          },
          aspectRatio: 1.0
        },
        (decodedText: string) => {
          // Prevent duplicate processing while already processing a scan
          if (processingRef.current) {
            console.log("Already processing a QR code, ignoring duplicate scan");
            return;
          }
          
          processingRef.current = true;
          console.log("QR Code scanned:", decodedText);
          stopScanning();
          processQRCode(decodedText);
        },
        (errorMessage: string) => {
          // Ignore scan errors - they happen constantly during scanning
        }
      );
      
      console.log("Scanner started successfully with camera:", cameraId);
    } catch (error: any) {
      console.error("Error starting scanner:", error);
      setIsScanning(false);
      
      toast({
        title: "Camera Error",
        description: "Unable to start camera. Please check permissions and try again.",
        variant: "destructive",
        duration: 5000,
      });
    }
  };

  // Stop scanning
  const stopScanning = async () => {
    try {
      if (scannerRef.current && isScanning) {
        await scannerRef.current.stop();
        scannerRef.current.clear();
        scannerRef.current = null;
      }
    } catch (error) {
      console.error("Error stopping scanner:", error);
    }
    setIsScanning(false);
  };

  // Switch to different camera
  const switchCamera = async (cameraId: string) => {
    console.log("Switching to camera:", cameraId);
    setSelectedCameraId(cameraId);
    
    if (isScanning) {
      await stopScanning();
      // Small delay to ensure cleanup completes
      setTimeout(() => {
        startScanning(cameraId);
      }, 100);
    }
  };

  // Process QR code by fetching item data and calling onItemFound
  const processQRCode = async (code: string) => {
    if (!code || !code.trim()) {
      return;
    }

    // Only process codes that look like valid QR codes (contain actual content)
    let trimmedCode = code.trim();
    if (trimmedCode.length < 3) {
      return;
    }

    // Handle QR codes that start with "URL:" prefix
    if (trimmedCode.startsWith('URL:')) {
      trimmedCode = trimmedCode.substring(4);
      console.log("Stripped URL prefix, actual code:", trimmedCode);
    }

    // Check if it's a valid QR code format (URL or direct code)
    const isValidFormat = trimmedCode.includes('/collect/') || 
                         trimmedCode.match(/^[A-Z0-9-]{3,}$/i) ||
                         trimmedCode.startsWith('http');
    
    if (!isValidFormat) {
      console.log("Invalid QR code format, ignoring:", trimmedCode);
      return;
    }

    console.log("QR Code scanned:", trimmedCode);
    setIsSearching(true);
    
    try {
      // Extract the raw QR code from various formats
      let rawQRCode = trimmedCode;
      
      if (trimmedCode.startsWith('http://') || trimmedCode.startsWith('https://')) {
        const url = new URL(trimmedCode);
        // Extract from /collect/CODE path
        if (url.pathname.includes('/collect/')) {
          const parts = url.pathname.split('/collect/');
          if (parts.length === 2 && parts[1]) {
            rawQRCode = parts[1];
          }
        }
        // Extract from ?qr= parameter
        else {
          const qrParam = url.searchParams.get('qr');
          if (qrParam) {
            rawQRCode = qrParam;
          }
        }
      }
      // Extract from /collect/ path
      else if (trimmedCode.startsWith('/collect/')) {
        const parts = trimmedCode.split('/collect/');
        if (parts.length === 2 && parts[1]) {
          rawQRCode = parts[1];
        }
      }
      
      console.log("Extracted raw QR code:", rawQRCode);
      
      // Check if this is a reward QR code format: [item_qr_code]-R-[suffix]
      const rewardQRMatch = rawQRCode.match(/^(.+)-R-(.+)$/);
      let actualQRCode = rawQRCode;
      let isRewardQR = false;
      
      if (rewardQRMatch) {
        // Extract the base item QR code (before -R-)
        const [, baseItemQR] = rewardQRMatch;
        console.log("Detected reward QR code. Base item QR:", baseItemQR);
        actualQRCode = baseItemQR;
        isRewardQR = true;
      }
      
      // Fetch item data using the base QR code (or regular QR code if not a reward)
      const response = await fetch(`/api/items/by-qr/${encodeURIComponent(actualQRCode)}`);
      
      if (!response.ok) {
        throw new Error('Item not found for this QR code');
      }
      
      const item = await response.json();
      console.log("Found item:", item);
      
      // Fetch location data
      const locationsResponse = await fetch("/api/locations");
      const locations = await locationsResponse.json();
      let location = locations.find((loc: any) => loc.locationId === item.locationId);
      
      if (!location) {
        location = locations[0];
        console.warn(`Location ID ${item.locationId} not found, using fallback:`, location?.name);
      }
      
      // Call onItemFound with the fetched data
      // Pass the original rawQRCode (which includes -R- suffix if it's a reward QR)
      onItemFound(item, location, true, rawQRCode);
      
      // Close the modal
      onClose();
      
    } catch (error: any) {
      console.error("Error processing QR code:", error);
      toast({
        title: "Item Not Found",
        description: error.message || "Unable to find item for this QR code. Please try again.",
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setIsSearching(false);
    }
  };

  // Handle modal close
  const handleClose = async () => {
    await stopScanning();
    onClose();
  };

  // Initialize when modal opens
  useEffect(() => {
    if (isOpen) {
      processingRef.current = false; // Reset processing flag when modal opens
      const initialize = async () => {
        const defaultCameraId = await initializeCameras();
        if (defaultCameraId) {
          // Small delay to ensure DOM is ready
          setTimeout(() => {
            startScanning(defaultCameraId);
          }, 100);
        }
      };
      initialize();
    } else {
      stopScanning();
      processingRef.current = false; // Reset when modal closes
    }
    
    return () => {
      stopScanning();
      processingRef.current = false;
    };
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Scan QR Code</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Position the QR code within the camera view
            </p>
            
            {/* Camera Selector */}
            {availableCameras.length > 1 && (
              <div className="mb-4">
                <label htmlFor="camera-select" className="block text-sm font-medium mb-2">
                  Camera ({availableCameras.length} available)
                </label>
                <select
                  id="camera-select"
                  value={selectedCameraId}
                  onChange={(e) => switchCamera(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={isSearching}
                >
                  {availableCameras.map((camera) => (
                    <option key={camera.id} value={camera.id}>
                      {camera.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            
            {/* Scanner Container */}
            <div className="relative w-full max-w-sm mx-auto border rounded-lg overflow-hidden">
              <div
                id={scannerElementId}
                className="w-full aspect-square"
                style={{ minHeight: '300px', maxHeight: '400px' }}
              />
              
              {/* Loading overlay */}
              {isSearching && (
                <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-10">
                  <div className="text-center text-white">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2"></div>
                    <p className="text-sm">Processing QR code...</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Cancel button */}
        <div className="flex justify-center">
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