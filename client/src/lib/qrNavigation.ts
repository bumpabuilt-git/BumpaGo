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