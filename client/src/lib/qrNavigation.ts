// Utility functions to preserve QR codes during navigation

export function getQRCodeFromUrl(): string | null {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('qr');
}

export function preserveQRInUrl(targetPath: string): string {
  const qrCode = getQRCodeFromUrl();
  if (qrCode) {
    const separator = targetPath.includes('?') ? '&' : '?';
    return `${targetPath}${separator}qr=${qrCode}`;
  }
  return targetPath;
}

export function navigateWithQR(path: string) {
  const pathWithQR = preserveQRInUrl(path);
  window.location.href = pathWithQR;
}

export function replaceUrlWithQR(path: string) {
  const pathWithQR = preserveQRInUrl(path);
  window.history.replaceState({}, '', pathWithQR);
}

/**
 * Normalizes scanned QR code input to a canonical URL path
 * Handles various formats: raw codes, /collect/CODE, ?qr=CODE, full URLs
 * Returns null for invalid/unsafe input
 */
export function normalizeScannedToUrl(input: string): string | null {
  if (!input || !input.trim()) {
    return null;
  }

  const trimmedInput = input.trim();
  
  try {
    // Case 1: Full URL (external or internal)
    if (trimmedInput.startsWith('http://') || trimmedInput.startsWith('https://')) {
      const url = new URL(trimmedInput);
      
      // Security check: only process same-origin URLs or known trusted domains
      const currentOrigin = window.location.origin;
      const trustedDomains = ['bumpago.com', 'bumpabuilt.com'];
      const hostname = url.hostname.toLowerCase();
      
      if (url.origin !== currentOrigin && !trustedDomains.some(domain => hostname.endsWith(domain))) {
        console.warn('Rejected QR code from untrusted domain:', hostname);
        return null;
      }
      
      // Extract QR code from /collect/CODE path
      if (url.pathname.includes('/collect/')) {
        const parts = url.pathname.split('/collect/');
        if (parts.length === 2 && parts[1]) {
          return `/?qr=${encodeURIComponent(parts[1])}`;
        }
      }
      
      // Extract QR code from ?qr= parameter
      const qrParam = url.searchParams.get('qr');
      if (qrParam) {
        return `/?qr=${encodeURIComponent(qrParam)}`;
      }
      
      // No QR code found in URL
      return null;
    }
    
    // Case 2: Path starting with /collect/
    if (trimmedInput.startsWith('/collect/')) {
      const parts = trimmedInput.split('/collect/');
      if (parts.length === 2 && parts[1]) {
        return `/?qr=${encodeURIComponent(parts[1])}`;
      }
      return null;
    }
    
    // Case 3: Query parameter format (?qr=CODE or qr=CODE)
    if (trimmedInput.includes('qr=')) {
      const qrMatch = trimmedInput.match(/[?&]?qr=([^&]+)/);
      if (qrMatch && qrMatch[1]) {
        return `/?qr=${encodeURIComponent(qrMatch[1])}`;
      }
      return null;
    }
    
    // Case 4: Raw QR code (alphanumeric, may include reward suffix)
    // Valid QR codes are typically 3+ characters and alphanumeric with optional hyphens
    if (trimmedInput.match(/^[A-Z0-9-]+$/i) && trimmedInput.length >= 3) {
      return `/?qr=${encodeURIComponent(trimmedInput)}`;
    }
    
    // Invalid format
    return null;
    
  } catch (error) {
    console.error('Error normalizing scanned input:', error);
    return null;
  }
}

/**
 * Clears the QR parameter from the current URL to prevent reprocessing
 */
export function clearQRFromUrl() {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('qr')) {
    urlParams.delete('qr');
    const newUrl = `${window.location.pathname}${urlParams.toString() ? '?' + urlParams.toString() : ''}`;
    window.history.replaceState({}, '', newUrl);
  }
}