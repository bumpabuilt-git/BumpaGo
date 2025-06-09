import { createContext, useContext, useState, ReactNode, useEffect, useCallback } from "react";
import { useAuth } from "./AuthContext";

interface QRCodeContextType {
  pendingQRCode: string | null;
  pendingItem: any | null;
  pendingModalData: any | null;
  setPendingQRCode: (qrCode: string | null) => void;
  setPendingItem: (item: any | null) => void;
  setPendingModalData: (data: any | null) => void;
  clearPendingData: () => void;
  processQRCodeImmediately: (qrCode: string) => Promise<void>;
}

const QRCodeContext = createContext<QRCodeContextType | undefined>(undefined);

export function QRCodeProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [pendingQRCode, setPendingQRCode] = useState<string | null>(null);
  const [pendingItem, setPendingItem] = useState<any | null>(null);
  const [pendingModalData, setPendingModalData] = useState<any | null>(null);
  const [processedQRCodes, setProcessedQRCodes] = useState<Set<string>>(new Set());

  const processQRCodeImmediately = useCallback(async (qrCode: string) => {
    // Prevent duplicate processing
    if (processedQRCodes.has(qrCode)) {
      console.log("QRCodeContext: QR code already processed, skipping:", qrCode);
      return;
    }
    
    try {
      console.log("QRCodeContext: Processing QR code immediately:", qrCode);
      
      // Mark as processed immediately
      setProcessedQRCodes(prev => new Set(prev.add(qrCode)));
      
      // Fetch item data
      const response = await fetch(`/api/items/by-qr/${qrCode}`);
      if (!response.ok) {
        throw new Error('Item not found');
      }
      
      const item = await response.json();
      console.log("QRCodeContext: Found item:", item);
      
      // Fetch locations
      const locationsResponse = await fetch("/api/locations");
      const locations = await locationsResponse.json();
      let location = locations.find((loc: any) => loc.locationId === item.locationId);
      
      if (!location) {
        location = locations[0];
        console.warn(`Location ID ${item.locationId} not found, using fallback:`, location?.name);
      }
      
      // Store modal data to trigger modal immediately
      setPendingModalData({
        item,
        location,
        qrCode
      });
      
    } catch (error) {
      console.error("QRCodeContext: Error processing QR code:", error);
    }
  }, [processedQRCodes, setPendingModalData]);

  // Disable automatic QR processing in context to prevent refresh conflicts
  // Dashboard will handle QR processing directly
  useEffect(() => {
    console.log("QRCodeContext: Automatic QR processing disabled to prevent refresh conflicts");
  }, []);

  const clearPendingData = () => {
    setPendingQRCode(null);
    setPendingItem(null);
    setPendingModalData(null);
    // Clear processed QR codes to allow re-scanning
    setProcessedQRCodes(new Set());
    // Clear localStorage
    localStorage.removeItem('pendingQrCode');
  };

  return (
    <QRCodeContext.Provider
      value={{
        pendingQRCode,
        pendingItem,
        pendingModalData,
        setPendingQRCode,
        setPendingItem,
        setPendingModalData,
        clearPendingData,
        processQRCodeImmediately,
      }}
    >
      {children}
    </QRCodeContext.Provider>
  );
}

export function useQRCode() {
  const context = useContext(QRCodeContext);
  if (context === undefined) {
    throw new Error("useQRCode must be used within a QRCodeProvider");
  }
  return context;
}