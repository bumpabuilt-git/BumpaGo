import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

export default function MetaTags(): null {
  // Fetch hunts to get the current active hunt's banner image
  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Get the current active hunt
  const getActiveHunt = () => {
    if (!hunts || !Array.isArray(hunts)) return null;
    const now = new Date();
    return hunts.find((hunt: any) => {
      const endDate = new Date(hunt.endDate);
      return hunt.isActive && endDate > now;
    }) || null;
  };

  const activeHunt = getActiveHunt();

  useEffect(() => {
    // Use active hunt's banner image or fallback to default logo
    const imageUrl = activeHunt?.bannerImageUrl || '/og-image.png';
    const huntTitle = activeHunt ? `${activeHunt.name} - BumpaGo` : 'BumpaGo - Adventure Awaits';
    const huntDescription = activeHunt ? activeHunt.description : 'Embark on exciting scavenger hunts, collect digital miniatures, and explore local businesses with BumpaGo. Family-friendly adventures start here!';
    
    // Update Open Graph image meta tags
    const ogImageMeta = document.querySelector('meta[property="og:image"]');
    const twitterImageMeta = document.querySelector('meta[property="twitter:image"]');
    const ogTitleMeta = document.querySelector('meta[property="og:title"]');
    const twitterTitleMeta = document.querySelector('meta[property="twitter:title"]');
    const ogDescMeta = document.querySelector('meta[property="og:description"]');
    const twitterDescMeta = document.querySelector('meta[property="twitter:description"]');
    const titleMeta = document.querySelector('title');
    
    // Update image
    if (ogImageMeta) {
      ogImageMeta.setAttribute('content', imageUrl);
    } else {
      const newOgImage = document.createElement('meta');
      newOgImage.setAttribute('property', 'og:image');
      newOgImage.setAttribute('content', imageUrl);
      document.head.appendChild(newOgImage);
    }
    
    if (twitterImageMeta) {
      twitterImageMeta.setAttribute('content', imageUrl);
    } else {
      const newTwitterImage = document.createElement('meta');
      newTwitterImage.setAttribute('property', 'twitter:image');
      newTwitterImage.setAttribute('content', imageUrl);
      document.head.appendChild(newTwitterImage);
    }
    
    // Update title
    if (titleMeta) {
      titleMeta.textContent = huntTitle;
    }
    
    if (ogTitleMeta) {
      ogTitleMeta.setAttribute('content', huntTitle);
    }
    
    if (twitterTitleMeta) {
      twitterTitleMeta.setAttribute('content', huntTitle);
    }
    
    // Update description
    if (ogDescMeta) {
      ogDescMeta.setAttribute('content', huntDescription);
    }
    
    if (twitterDescMeta) {
      twitterDescMeta.setAttribute('content', huntDescription);
    }

    // Also set the URL for Open Graph
    const currentUrl = window.location.origin;
    const ogUrlMeta = document.querySelector('meta[property="og:url"]');
    const twitterUrlMeta = document.querySelector('meta[property="twitter:url"]');
    
    if (ogUrlMeta) {
      ogUrlMeta.setAttribute('content', currentUrl);
    } else {
      const newOgUrl = document.createElement('meta');
      newOgUrl.setAttribute('property', 'og:url');
      newOgUrl.setAttribute('content', currentUrl);
      document.head.appendChild(newOgUrl);
    }
    
    if (twitterUrlMeta) {
      twitterUrlMeta.setAttribute('content', currentUrl);
    } else {
      const newTwitterUrl = document.createElement('meta');
      newTwitterUrl.setAttribute('property', 'twitter:url');
      newTwitterUrl.setAttribute('content', currentUrl);
      document.head.appendChild(newTwitterUrl);
    }
  }, [activeHunt?.bannerImageUrl, activeHunt?.name, activeHunt?.description]);

  return null; // This component doesn't render anything
}