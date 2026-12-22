# Create the photo bucket on deploy and block image files under site/

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Validator-side step for WS-PH-1. The Worker deploy creates the private R2 bucket `campbell-wedding-photos` if it is missing (an existing one is fine; needs the token's R2 Storage Edit permission). The site-guard check now fails a pull request that adds a photo file (JPEG, PNG, GIF, WebP, AVIF, HEIC, TIFF, BMP) under `site/`. SVG icons and the widget photo under `assets/` stay allowed.
