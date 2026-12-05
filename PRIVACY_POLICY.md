# Privacy Policy for Captain's Logger

**Effective Date:** December 4, 2026  
**Developer:** Eddie Fiorelli  
**App Package:** `com.captainslogger.app`  
**Contact:** `[INSERT YOUR SUPPORT EMAIL]` • [GitHub Issues](https://github.com/tatertot3000/CaptainsLogger/issues)

---

## 1. Overview

**Captain's Logger** is an offline-first marine logbook, maintenance tracker, spare parts inventory, fuel log, and GPS passage/anchor watch application. Your privacy is fundamental to how the app is built: **we do not operate any central servers, we do not require user accounts, and we do not collect, sell, rent, or share your personal data.**

---

## 2. Information You Store in the App

All logbook data you enter—such as vessel details, engine hours, maintenance schedules, service logs, fuel fill-ups, spare parts inventory, voyage/passage logs, notes, photos, and PDF manuals/invoices—is stored **locally on your device** (using local app storage, IndexedDB, and device app-private filesystem storage).

---

## 3. Permissions & How They Are Used

### Location & Background Location (`ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`)
- **Purpose:** Location access is used **only** when you explicitly start **GPS AutoLeg** passage tracking or arm **Anchor Watch**.
- **Background Use:** When you start a passage leg or arm Anchor Watch, Captain's Logger uses an Android Foreground Service (with a persistent status notification) so it can continue recording your vessel's track, speed over ground (SOG), course over ground (COG), nautical miles, and anchor swing radius even when your screen is locked or the app is in the background.
- **Data Handling:** GPS coordinates and tracks are stored locally on your device. They are never transmitted to the developer or any third-party tracking/advertising service.

### Photos, Media & Files (User-Initiated Selection)
- **Purpose:** When you choose to attach photos (for passages, maintenance logs, spare parts, or a custom vessel insignia) or PDFs (service manuals and invoices), the app reads only the files you explicitly select and stores copies in your device's private app storage.
- **Export & Share:** When you export a JSON backup, CSV report, or open a PDF, the app uses Android's standard share/viewer intents at your request.

---

## 4. Optional Cloud Sync (User-Managed Supabase)

Captain's Logger offers an **optional** Cloud Sync feature in **Settings** that lets you sync your logbook and media across your own devices using **your own** Supabase project:
- Cloud Sync is **disabled by default**.
- If you choose to configure a Supabase Project URL and API Key, your logbook data, photos, and PDFs are transmitted directly between your device and **your own Supabase project** over HTTPS.
- The developer has no access to your Supabase credentials or your synced data.

---

## 5. Third-Party Services & External Links

- **Map Tiles:** When you open an interactive GPS track map, your device fetches public nautical/map tiles from **OpenStreetMap** and **OpenSeaMap** over HTTPS, which involves standard web tile requests (such as your IP address and requested map coordinates) handled under their respective privacy policies.
- **Vendor Links:** Tapping external vendor search links in the Parts Locker opens your device's web browser to third-party marine retailers.
- **No Ads or Analytics:** Captain's Logger contains **no** third-party advertising SDKs, behavioral trackers, or analytics telemetry.

---

## 6. Data Retention & Deletion

- You have full control over your data at all times.
- You can delete individual logs, photos, or PDFs inside the app, clear all entries in **Settings → Clear All Entries**, or uninstall the app to permanently remove all local data from your device.
- If you enabled your own Supabase Cloud Sync, you can delete your synced records and storage bucket files directly from your Supabase dashboard.

---

## 7. Children's Privacy

Captain's Logger is a marine vessel management and navigation logbook tool and is not directed at children under 13. We do not knowingly collect personal information from children.

---

## 8. Changes to This Policy

If this Privacy Policy is updated, the revised version and effective date will be posted in the app's repository and hosted privacy page.

---

## 9. Contact

If you have questions about this Privacy Policy or your data, please contact:
- **Email:** `[INSERT YOUR SUPPORT EMAIL]`
- **GitHub:** https://github.com/tatertot3000/CaptainsLogger/issues
