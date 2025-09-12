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

  // Process QR code result
  const processQRCode = async (code: string) => {
    if (!code || !code.trim()) {
      return;
    }

    // Only process codes that look like valid QR codes (contain actual content)
    const trimmedCode = code.trim();
    if (trimmedCode.length < 3) {
      return;
    }

    // Check if it's a valid QR code format (URL or direct code)
    const isValidFormat = trimmedCode.includes('/collect/') || 
                         trimmedCode.match(/^[A-Z0-9]{3,}$/i) ||
                         trimmedCode.startsWith('http');
    
    if (!isValidFormat) {
      return;
    }

    setIsSearching(true);
    
    try {
      // Extract QR code from URL if it's a full URL
      let qrCode = code.trim();
      
      // Check if it's a full URL ending with /collect/[QR_CODE]
      if (qrCode.includes('/collect/')) {
        const parts = qrCode.split('/collect/');
        if (parts.length === 2 && parts[1]) {
          qrCode = parts[1];
          console.log("Extracted QR code from URL:", qrCode, "from:", code);
        }
      }
      
      // Check if it's a URL with ?qr= parameter
      if (qrCode.includes('?qr=')) {
        const urlParams = new URLSearchParams(qrCode.split('?')[1]);
        const qrParam = urlParams.get('qr');
        if (qrParam) {
          qrCode = qrParam;
          console.log("Extracted QR code from URL parameter:", qrCode, "from:", code);
        }
      }
      
      console.log("Processing QR code:", qrCode);
      
      // Check if this is a reward QR code format: [item_qr_code]-R-[suffix]
      const rewardQRMatch = qrCode.match(/^(.+)-R-(.+)$/);
      
      if (rewardQRMatch) {
        console.log("QR Scanner: Detected reward QR code:", qrCode);
        const [, baseItemQR, suffix] = rewardQRMatch;
        console.log("QR Scanner: Base item QR:", baseItemQR, "Suffix:", suffix);
        
        // First, get the reward instance details
        const rewardResponse = await fetch(`/api/reward-instance/by-qr/${encodeURIComponent(qrCode)}`);
        
        if (!rewardResponse.ok) {
          if (rewardResponse.status === 404) {
            console.log("No reward instance found for QR code:", qrCode);
            toast({
              title: "Reward Not Found",
              description: "This reward QR code is not valid or has been removed.",
              variant: "destructive",
              duration: 5000,
            });
            return;
          }
          throw new Error(`Reward API error: ${rewardResponse.status}`);
        }
        
        const rewardInstance = await rewardResponse.json();
        console.log("QR Scanner: Reward instance found:", rewardInstance);
        
        // Now get the item details using the base item QR code
        const itemResponse = await fetch(`/api/items/by-qr/${encodeURIComponent(baseItemQR)}`);
        
        if (!itemResponse.ok) {
          if (itemResponse.status === 404) {
            toast({
              title: "Item Not Found",
              description: "The item associated with this reward QR code could not be found.",
              variant: "destructive",
              duration: 5000,
            });
            return;
          }
          throw new Error(`Item API error: ${itemResponse.status}`);
        }
        
        const item = await itemResponse.json();
        console.log("QR Scanner: Item found for reward:", item);
        
        if (item.id && item.locationId) {
          // Fetch locations to find the matching location
          const locationsResponse = await fetch("/api/locations");
          const locations = await locationsResponse.json();
          
          const location = locations.find((loc: any) => loc.locationId === item.locationId);
          
          if (location) {
            console.log("QR Scanner: Found matching location for reward:", location.name);
            // Pass the full reward QR code as the scannedQRCode parameter so the reward flow is triggered
            onItemFound(item, location, true, qrCode);
            onClose();
          } else {
            console.error("No location found for locationId:", item.locationId);
            toast({
              title: "Error",
              description: "Location data not found for this reward item.",
              variant: "destructive",
              duration: 5000,
            });
          }
        } else {
          console.error("Invalid item data for reward:", { 
            hasId: !!item.id, 
            hasLocationId: !!item.locationId,
            itemKeys: Object.keys(item)
          });
          toast({
            title: "Error",
            description: "Invalid item data received for reward. Please try again.",
            variant: "destructive",
            duration: 5000,
          });
        }
      } else {
        // Regular item QR code processing
        const response = await fetch(`/api/items/by-qr/${encodeURIComponent(qrCode)}`);
        
        if (!response.ok) {
          if (response.status === 404) {
            toast({
              title: "Item Not Found",
              description: "This QR code doesn't match any items in any collection.",
              variant: "destructive",
              duration: 5000,
            });
            return;
          }
          throw new Error(`Server error: ${response.status}`);
        }

        const item = await response.json();
        console.log("Item found - full response:", item);
        console.log("Item found - has id:", !!item.id);
        console.log("Item found - has locationId:", !!item.locationId);
        console.log("Item found - data structure:", Object.keys(item));
        
        if (item.id && item.locationId) {
          console.log("Successfully found item, now fetching location data");
          
          // Fetch locations to find the matching location
          const locationsResponse = await fetch("/api/locations");
          const locations = await locationsResponse.json();
          
          const location = locations.find((loc: any) => loc.locationId === item.locationId);
          
          if (location) {
            console.log("Found matching location:", location.name);
            onItemFound(item, location, true, qrCode);
            onClose();
          } else {
            console.error("No location found for locationId:", item.locationId);
            toast({
              title: "Error",
              description: "Location data not found for this item.",
              variant: "destructive",
              duration: 5000,
            });
          }
        } else {
          console.error("Invalid item data:", { 
            hasId: !!item.id, 
            hasLocationId: !!item.locationId,
            itemKeys: Object.keys(item)
          });
          toast({
            title: "Error",
            description: "Invalid item data received. Please try again.",
            variant: "destructive",
            duration: 5000,
          });
        }
      }
    } catch (error: any) {
      console.error("Error processing QR code:", error);
      toast({
        title: "Connection Error",
        description: "Unable to verify QR code. Please check your connection and try again.",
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
    }
    
    return () => {
      stopScanning();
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