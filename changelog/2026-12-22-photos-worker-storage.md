# Store website photos in R2 with their metadata removed

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Step 2 of the photo plan (WS-PH-1 to WS-PH-8, WS-PH-10). The Worker gets the private R2 binding, a `photos` table (migration 0005), lossless metadata removal for JPEG, PNG and WebP, storage functions, and the public routes `GET /api/photos/<name>` and `GET /api/photos?slot=`. The admin upload screen and the pages that show photos follow. The migration test now lists the new migration.
