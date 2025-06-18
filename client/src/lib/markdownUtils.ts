import React from 'react';

// Utility functions for parsing markdown-style links in text

/**
 * Parses markdown-style links [text](url) and converts them to HTML
 * @param text - The text containing markdown links
 * @returns JSX elements with parsed links
 */
export function parseMarkdownLinks(text: string): React.ReactNode[] {
  if (!text) return [];

  // Regex to match markdown links: [text](url)
  const markdownLinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = markdownLinkRegex.exec(text)) !== null) {
    const [fullMatch, linkText, url] = match;
    const matchIndex = match.index;

    // Add text before the link
    if (matchIndex > lastIndex) {
      parts.push(text.slice(lastIndex, matchIndex));
    }

    // Validate URL for security
    if (isValidUrl(url)) {
      parts.push(
        React.createElement('a', {
          key: `link-${matchIndex}`,
          href: url,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'text-blue-600 hover:text-blue-800 underline'
        }, linkText)
      );
    } else {
      // If URL is invalid, just show the original text
      parts.push(fullMatch);
    }

    lastIndex = matchIndex + fullMatch.length;
  }

  // Add remaining text after the last link
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

/**
 * Validates if a URL is safe to use in links
 * @param url - The URL to validate
 * @returns true if the URL is valid and safe
 */
function isValidUrl(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    // Only allow http and https protocols
    return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Converts markdown links to HTML string (for server-side rendering or email)
 * @param text - The text containing markdown links
 * @returns HTML string with converted links
 */
export function markdownLinksToHtml(text: string): string {
  if (!text) return '';

  const markdownLinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  
  return text.replace(markdownLinkRegex, (match, linkText, url) => {
    if (isValidUrl(url)) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color: #2563eb; text-decoration: underline;">${linkText}</a>`;
    }
    return match; // Return original text if URL is invalid
  });
}