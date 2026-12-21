# MedOnly.apk — Complete Installation & Setup Guide

Yeh guide aapko **MedOnly** Android app (`MedOnly.apk`) ko apne Android phone par download, install aur setup karne ka complete step-by-step process batati hai.

---

## 1. Requirements

- **Android Version:** Android 8.0 (Oreo) ya usse upar
- **Storage:** Kam se kam 150 MB free space
- **Internet:** Active internet connection (app live backend `https://medonly-api.vercel.app/api/v1` se connected hai)

---

## 2. APK Download Kaise Karein

1. Apne Android phone ke **Chrome** (ya kisi bhi browser) me EAS build link ya shared `MedOnly.apk` download link open karein.
   - Latest build link: https://expo.dev/accounts/sumit776693/projects/medonly/builds/ddaf187f-9097-46da-931e-7802044144a3
2. Build **Finished** hone par **Install** ya **Download APK** button par tap karein.
3. Agar browser warning de: *"File might be harmful"*, to **Download anyway** par tap karein.
   - *(Yeh normal warning hai kyunki APK Play Store ke bahar se download ki ja rahi hai.)*

---

## 3. "Install Unknown Apps" Permission Allow Karein

Android security ke kaaran pehli baar APK install karte waqt permission deni padti hai:

1. Download complete hone par notification ya **Files / Downloads** app se `MedOnly.apk` par tap karein.
2. Agar popup aaye *"For your security, your phone is not allowed to install unknown apps from this source"*:
   - **Settings** par tap karein.
   - **Allow from this source** (ya **Install unknown apps**) toggle ko **ON** karein.
   - Back button dabayein.

---

## 4. App Install Karein

1. Ab **Install** button par tap karein.
2. Installation complete hone ka wait karein (10–30 seconds).
3. **Open** par tap karein.

### Agar Google Play Protect Warning Aaye

1. *"Blocked by Play Protect"* ya *"Unknown app"* popup dikhe to **More details** par tap karein.
2. **Install anyway** par tap karein.
   - *(Yeh warning isliye aati hai kyunki internal preview/testing APK abhi Google Play Store par published nahi hai.)*

---

## 5. First-Time App Setup

1. App open hone par **Get Started** ya **Sign In** choose karein.
2. **Language** select karein (5 languages available):
   - English
   - हिन्दी (Hindi)
   - বাংলা (Bengali)
   - मराठी (Marathi)
   - தமிழ் (Tamil)
3. Naye user ke liye **Create Account** par click karke register karein, ya existing account se **Sign In** karein.
4. *(Optional)* Hospital Map & Nearby Hospitals use karne ke liye **Location Permission** allow karein.

---

## 6. App Backend Configuration (Reference)

Yeh `MedOnly.apk` production backend se connected hai:

```env
EXPO_PUBLIC_APP_NAME=MedOnly
EXPO_PUBLIC_API_BASE_URL=https://medonly-api.vercel.app/api/v1
MOBILE_APP_SCHEME=medonly
```

- Web App: https://medonly-web.vercel.app
- API Health Check: https://medonly-api.vercel.app/api/health

---

## 7. Common Issues & Solutions

| Problem | Solution |
| --- | --- |
| **"App not installed"** error | Purana MedOnly app uninstall karein, phone me 200 MB+ free space check karein, aur dobara install karein. |
| **"There was a problem parsing the package"** | Download adhura reh gaya hai — file delete karke dubara download karein. |
| **Network / Server Error inside app** | Internet connection check karein aur browser me https://medonly-api.vercel.app/api/health open karke verify karein ki backend online hai. |
| **Permission popup nahi aa raha** | Phone **Settings → Apps → Special app access → Install unknown apps → Chrome / Files → Allow** enable karein. |
| **Play Protect install block kar raha hai** | **More details → Install anyway** tap karein. |

---

## 8. App Uninstall / Update Kaise Karein

- **Update:** Jab naya `MedOnly.apk` mile, to usse download karke install karein. Agar signature conflict aaye to pehle purana version uninstall karke naya install karein.
- **Uninstall:** App icon ko long-press karein → **Uninstall**.

---

> **Note:** MedOnly healthcare navigation aur cost optimization ke liye ek informational platform hai. Kisi bhi medical emergency me turant **108 / 112** par call karein.
