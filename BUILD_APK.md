# Build the Munora APK

## Option A: GitHub (no Android Studio needed)
1. Push this folder to your GitHub repo (main branch).
2. Open the repo > Actions > "Build Android APK" > Run workflow (it also runs on every push).
3. When it finishes, download **Munora-debug-apk** from the run page. Unzip it and install `app-debug.apk` on your phone (allow "Install unknown apps").

## Option B: Your own PC (needs Node 20+, JDK 21, Android SDK / Android Studio)
```
npm install
npm run build
npx cap add android     # first time only
npx cap sync android
cd android && ./gradlew assembleDebug
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Run in the browser
```
npm install
npm run dev
```

## What the app does (matches the study spec)
- Live data from Open-Meteo (forecast + 7 days of history) and NASA POWER (30-day rainfall). No API key needed. Falls back to built-in sample data when offline, and the header shows "Live" or "Offline sample".
- AI Predictive Analytics card: rain, storm, flood risk, heat index and a confidence score, plus plain-language recommendations. This is a transparent rule-based model, not a trained neural network.
- Hourly (24 h), 7-day forecast, UV, humidity, wind, pressure, visibility, sunrise and sunset.
- GPS button in the header picks the nearest Philippine city. City search covers 50+ cities and Muntinlupa barangays (Alabang, Ayala Alabang, Putatan, Sucat, Poblacion, Tunasan).
- Notifications (Alerts tab > On): heavy rain, thunderstorm, flood, typhoon, heat index, strong wind. Only sent for live data.
- Preferences (city, °C/°F, notifications) are saved on the device. Morning and Night themes follow the clock and can be toggled.
- Not included: Firebase, push notifications from a server, and earthquake / volcano / tsunami prediction (out of scope per the study).
