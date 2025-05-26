# Bumpa Built Branding Guidelines

## Overview
This document defines the official branding elements for Bumpa Built and is intended to guide consistent visual design across all applications, marketing, and digital experiences.

---

## Colors
| Name          | Hex     | RGB             | CMYK            |
|---------------|---------|------------------|-----------------|
| Navy          | #173075 | R:23 G:48 B:117  | C:80 M:59 Y:0 K:54 |
| Light Blue    | #82DCF6 | R:130 G:220 B:246| C:47 M:11 Y:0 K:4  |
| Gold          | #BEBA40 | R:190 G:186 B:64 | C:0 M:2 Y:66 K:25  |
| Copper        | #E7A74F | R:231 G:167 B:79 | C:0 M:28 Y:66 K:9  |
| White         | #FFFFFF | R:255 G:255 B:255| C:0 M:0 Y:0 K:0    |

Use navy and light blue as primary UI colors. Gold and copper are accent tones for CTAs, highlights, and exclusive features. White is used for contrast and background.

---

## Fonts
- **Primary Font:** Barlow (Google Fonts)
- **Weight for Headers:** Barlow Black
- **Font Usage:**
  - Titles, headings: Barlow Black
  - Body, buttons, UI: Barlow regular (or medium)

---

## Logos
### Full Color
- Use logo with 3D printer and toolbox for branded views and external promotions
- Available in vertical and horizontal lockups

### Monochrome
- Use single-color version on black or dark backgrounds when color contrast is limited
- Prefer navy or white versions depending on context

### Formats
- Available as Vector (AI, EPS, PDF) and PNG (300 DPI, transparent background)
- Ensure sufficient padding around the logo in all usage

---

## Applications
- Apply branding across all app pages, welcome screens, QR entry screens, email templates, printable maps, and social share previews.
- Color-code exclusive items or achievements using the copper or gold tones.
- UI elements such as buttons, headers, and icons should follow the brand font and primary color hierarchy.

---

## Implementation Notes
- Tailwind CSS config should define brand colors as custom values in `tailwind.config.js`
- Font imports should be set via Google Fonts CSS or Tailwind typography plugin
- Logos should be accessible through a shared `assets/branding/` directory in the repo

---

For questions or exceptions regarding branding usage, please contact the design lead or product owner.