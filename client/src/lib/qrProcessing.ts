/**
 * Shared QR code processing utility
 * Consolidates reward detection, API calls, and result structuring
 */

export type QRProcessResult = 
  | { type: 'reward'; rewardData: { rewardTypeName: string; isClaimed: boolean }; item: any; location: any; rewardQRCode: string }
  | { type: 'regular'; item: any; location: any }
  | { type: 'error'; error: string; errorTitle?: string };

interface ProcessQRCodeOptions {
  qrCode: string;
  items: any[];
  locations: any[];
}

/**
 * Process a QR code and determine if it's a reward or regular item
 * Returns structured result for the caller to handle UI transitions
 */
export async function processQRCodeScan(
  options: ProcessQRCodeOptions
): Promise<QRProcessResult> {
  const { qrCode, items, locations } = options;

  // Check if this is a reward QR code format: [item_qr_code]-R-[suffix]
  const rewardQRMatch = qrCode.match(/^(.+)-R-(.+)$/);

  if (rewardQRMatch) {
    // This is a reward QR code
    const [, baseItemQR, suffix] = rewardQRMatch;
    console.log("Detected reward QR code:", qrCode);
    console.log("Base item QR:", baseItemQR, "Suffix:", suffix);

    try {
      // First, get the reward instance details
      const rewardResponse = await fetch(`/api/reward-instance/by-qr/${encodeURIComponent(qrCode)}`);

      if (!rewardResponse.ok) {
        if (rewardResponse.status === 404) {
          return {
            type: 'error',
            errorTitle: 'Reward Not Found',
            error: 'This reward QR code is not valid or has been removed.'
          };
        }
        throw new Error(`Server error: ${rewardResponse.status}`);
      }

      const rewardData = await rewardResponse.json();
      console.log("Found reward data:", rewardData);

      const { instance: rewardInstance, rewardType } = rewardData;

      // Now fetch the base item using the parsed QR code
      const itemResponse = await fetch(`/api/items/by-qr/${encodeURIComponent(baseItemQR)}`);

      if (!itemResponse.ok) {
        return {
          type: 'error',
          errorTitle: 'Item Not Found',
          error: 'The item associated with this reward is no longer available.'
        };
      }

      const foundItem = await itemResponse.json();

      // Find the location for this item
      const foundLocation = locations.find((location: any) => location.locationId === foundItem.locationId);

      if (!foundLocation) {
        return {
          type: 'error',
          errorTitle: 'Location Not Found',
          error: "We couldn't find the location for this item."
        };
      }

      // Check if reward is already claimed
      const isClaimed = rewardInstance.status === 'claimed';

      // Record first scan timestamp (will only update if not already set)
      try {
        await fetch('/api/reward-instance/first-scan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ qrCode: qrCode }),
        });
        console.log(`First scan recorded for reward QR: ${qrCode}`);
      } catch (error) {
        console.error('Failed to record first scan:', error);
        // Don't block the reward modal flow if first scan recording fails
      }

      return {
        type: 'reward',
        rewardData: {
          rewardTypeName: rewardType.name,
          isClaimed
        },
        item: foundItem,
        location: foundLocation,
        rewardQRCode: qrCode
      };
    } catch (error) {
      console.error("Error processing reward QR code:", error);
      return {
        type: 'error',
        errorTitle: 'Error',
        error: 'Failed to process reward QR code. Please try again.'
      };
    }
  }

  // Regular (non-reward) QR code processing
  const response = await fetch(`/api/items/by-qr/${encodeURIComponent(qrCode)}`);

  if (!response.ok) {
    if (response.status === 404) {
      return {
        type: 'error',
        errorTitle: 'Item Not Found',
        error: "This QR code doesn't match any items in any collection."
      };
    }
    throw new Error(`Server error: ${response.status}`);
  }

  const foundItem = await response.json();

  // Find the location for this item
  const foundLocation = locations.find((location: any) => location.locationId === foundItem.locationId);

  if (!foundLocation) {
    return {
      type: 'error',
      errorTitle: 'Location Not Found',
      error: 'Location data not found for this item.'
    };
  }

  return {
    type: 'regular',
    item: foundItem,
    location: foundLocation
  };
}
