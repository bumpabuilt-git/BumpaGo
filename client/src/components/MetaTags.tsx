import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

export default function MetaTags() {
  // Fetch content settings to get the current main image URL
  const { data: contentSettings } = useQuery<{
    mainImageUrl: string;
    lastUpdated: string;
  }>({
    queryKey: ['/api/content/settings'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  useEffect(() => {
    if (contentSettings?.mainImageUrl) {
      // Update Open Graph image meta tags
      const ogImageMeta = document.querySelector('meta[property="og:image"]');
      const twitterImageMeta = document.querySelector('meta[property="twitter:image"]');
      
      if (ogImageMeta) {
        ogImageMeta.setAttribute('content', contentSettings.mainImageUrl);
      } else {
        // Create new meta tag if it doesn't exist
        const newOgImage = document.createElement('meta');
        newOgImage.setAttribute('property', 'og:image');
        newOgImage.setAttribute('content', contentSettings.mainImageUrl);
        document.head.appendChild(newOgImage);
      }
      
      if (twitterImageMeta) {
        twitterImageMeta.setAttribute('content', contentSettings.mainImageUrl);
      } else {
        // Create new meta tag if it doesn't exist
        const newTwitterImage = document.createElement('meta');
        newTwitterImage.setAttribute('property', 'twitter:image');
        newTwitterImage.setAttribute('content', contentSettings.mainImageUrl);
        document.head.appendChild(newTwitterImage);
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
    }
  }, [contentSettings?.mainImageUrl]);

  return null; // This component doesn't render anything
}