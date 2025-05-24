export interface ShareData {
  text: string;
  url: string;
  hashtags?: string[];
}

export async function shareToSocial(platform: "facebook" | "instagram", data: ShareData): Promise<void> {
  switch (platform) {
    case "facebook":
      return shareToFacebook(data);
    case "instagram":
      return shareToInstagram(data);
    default:
      throw new Error(`Unsupported platform: ${platform}`);
  }
}

function shareToFacebook(data: ShareData): Promise<void> {
  return new Promise((resolve, reject) => {
    const shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(data.url)}&quote=${encodeURIComponent(data.text)}`;
    
    const popup = window.open(
      shareUrl,
      "facebook-share",
      "width=600,height=400,scrollbars=yes,resizable=yes"
    );
    
    if (!popup) {
      reject(new Error("Popup blocked"));
      return;
    }
    
    // Check if popup is closed (user completed or cancelled)
    const checkClosed = setInterval(() => {
      if (popup.closed) {
        clearInterval(checkClosed);
        resolve();
      }
    }, 1000);
  });
}

function shareToInstagram(data: ShareData): Promise<void> {
  return new Promise((resolve, reject) => {
    // Instagram doesn't have a direct web sharing API
    // For mobile, we can try the Instagram app URL scheme
    const isMobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    if (isMobile) {
      const instagramUrl = `instagram://share?text=${encodeURIComponent(data.text)}`;
      window.location.href = instagramUrl;
      
      // Fallback to web after a short delay
      setTimeout(() => {
        const webUrl = `https://www.instagram.com/`;
        window.open(webUrl, "_blank");
        resolve();
      }, 2000);
    } else {
      // For desktop, open Instagram web and let user share manually
      const webUrl = `https://www.instagram.com/`;
      window.open(webUrl, "_blank");
      resolve();
    }
  });
}

export function copyShareText(data: ShareData): Promise<void> {
  const shareText = `${data.text}\n\n${data.url}`;
  
  if (navigator.clipboard) {
    return navigator.clipboard.writeText(shareText);
  } else {
    // Fallback for older browsers
    return new Promise((resolve, reject) => {
      const textArea = document.createElement("textarea");
      textArea.value = shareText;
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      try {
        const successful = document.execCommand("copy");
        document.body.removeChild(textArea);
        
        if (successful) {
          resolve();
        } else {
          reject(new Error("Copy command failed"));
        }
      } catch (err) {
        document.body.removeChild(textArea);
        reject(err);
      }
    });
  }
}
