import { createContext, useContext, useState, ReactNode } from "react";

interface QRCodeContextType {
  pendingQRCode: string | null;
  pendingItem: any | null;
  setPendingQRCode: (qrCode: string | null) => void;
  setPendingItem: (item: any | null) => void;
  clearPendingData: () => void;
}

const QRCodeContext = createContext<QRCodeContextType | undefined>(undefined);

export function QRCodeProvider({ children }: { children: ReactNode }) {
  const [pendingQRCode, setPendingQRCode] = useState<string | null>(null);
  const [pendingItem, setPendingItem] = useState<any | null>(null);

  const clearPendingData = () => {
    setPendingQRCode(null);
    setPendingItem(null);
  };

  return (
    <QRCodeContext.Provider
      value={{
        pendingQRCode,
        pendingItem,
        setPendingQRCode,
        setPendingItem,
        clearPendingData,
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