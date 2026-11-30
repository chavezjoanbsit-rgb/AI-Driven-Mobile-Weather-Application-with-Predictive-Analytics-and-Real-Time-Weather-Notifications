import React, { useState, useMemo, useEffect, useCallback } from "react";
import { getCoords, nearestCityId } from "./data/cityCoords.js";
import { useLiveWeather } from "./data/useLiveWeather.js";
import { loadPrefs, savePrefs } from "./data/preferences.js";
import { buildAlerts, isNative, requestNotificationPermission, sendAlerts } from "./data/notifications.js";
import AIPredictionCard from "./components/AIPredictionCard.jsx";
import SunTimesCard from "./components/SunTimesCard.jsx";
import { PHILIPPINE_CITIES } from "./data/philippineCities.js";
import { getCityWeatherData } from "./data/weatherEngine.js";
import DynamicBackground from "./components/DynamicBackground.jsx";
import MobileStatusBar from "./components/MobileStatusBar.jsx";
import MobileAppHeader from "./components/MobileAppHeader.jsx";
import MobileBottomNav from "./components/MobileBottomNav.jsx";
import MobileCityModal from "./components/MobileCityModal.jsx";
import MobileHeatTab from "./components/MobileHeatTab.jsx";
import MobileAlertsTab from "./components/MobileAlertsTab.jsx";
import MobileCitiesTab from "./components/MobileCitiesTab.jsx";
import MobileDeviceFrame from "./components/MobileDeviceFrame.jsx";

// Main Weather & Bento Components
import CurrentConditionHero from "./components/CurrentConditionHero.jsx";
import MetricsGrid from "./components/MetricsGrid.jsx";
import AdviceForTodayCard from "./components/AdviceForTodayCard.jsx";
import HeatCheckCard from "./components/HeatCheckCard.jsx";
import ActivityPlannerCard from "./components/ActivityPlannerCard.jsx";
import HourlyForecastBar from "./components/HourlyForecastBar.jsx";
import DailyForecastCard from "./components/DailyForecastCard.jsx";
import SevereAdvisoryBanner from "./components/SevereAdvisoryBanner.jsx";
import WeatherChatbotAssistant from "./components/WeatherChatbotAssistant.jsx";

const detectPhase = () => {
  const hour = new Date().getHours();
  return hour >= 5 && hour < 18 ? "morning" : "night"; // 2 phases: Morning (gold & cyan) / Night (indigo & navy)
};

export default function App() {
  const prefs = useMemo(() => loadPrefs(), []);
  const defaultCity =
    PHILIPPINE_CITIES.find((c) => c.id === prefs.cityId) ||
    PHILIPPINE_CITIES.find((c) => c.id === "muntinlupa") ||
    PHILIPPINE_CITIES[0];

  const [selectedCity, setSelectedCity] = useState(defaultCity);
  const [gpsCoords, setGpsCoords] = useState(null); // exact GPS position when the user taps "locate"
  const [isFahrenheit, setIsFahrenheit] = useState(Boolean(prefs.isFahrenheit));

  // Time phase follows the clock until the user picks one manually
  const [phase, setPhase] = useState(detectPhase());
  const [phaseAuto, setPhaseAuto] = useState(true);
  useEffect(() => {
    if (!phaseAuto) return undefined;
    const id = setInterval(() => setPhase(detectPhase()), 60000);
    return () => clearInterval(id);
  }, [phaseAuto]);
  const handleChangePhase = (p) => {
    setPhaseAuto(false);
    setPhase(p);
  };

  const [environment, setEnvironment] = useState(defaultCity.environment);
  const [activeTab, setActiveTab] = useState("forecast");
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isFrameMode, setIsFrameMode] = useState(true);

  // Real phones and the Android app render full-screen (no simulated phone bezel)
  const [isPhone, setIsPhone] = useState(
    () => isNative() || (typeof window !== "undefined" && window.innerWidth < 640)
  );
  useEffect(() => {
    const onResize = () => setIsPhone(isNative() || window.innerWidth < 640);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleSelectCity = (city) => {
    setSelectedCity(city);
    setGpsCoords(null);
    setEnvironment(city.environment);
    savePrefs({ cityId: city.id });
  };

  const handleToggleUnit = (v) => {
    setIsFahrenheit(v);
    savePrefs({ isFahrenheit: v });
  };

  // GPS location detection
  const [isLocating, setIsLocating] = useState(false);
  const [toast, setToast] = useState("");
  const handleLocate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setToast("GPS is not available on this device.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const near = nearestCityId(latitude, longitude);
        setIsLocating(false);
        if (!near || near.distanceKm > 150) {
          setToast("Your GPS position is outside the Philippines. Pick a city from the list instead.");
          return;
        }
        const city = PHILIPPINE_CITIES.find((c) => c.id === near.id);
        if (city) {
          setSelectedCity(city);
          setEnvironment(city.environment);
          setGpsCoords([latitude, longitude]);
          savePrefs({ cityId: city.id });
          setToast(`Using your location, nearest area: ${city.name}.`);
        }
      },
      () => {
        setIsLocating(false);
        setToast("Could not get your location. Please allow location permission and try again.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  // Live data (Open-Meteo + NASA POWER) with automatic fallback to sample data
  const coords = gpsCoords || getCoords(selectedCity.id);
  const { live, nasa, status } = useLiveWeather(coords);

  // Structured weather data hook
  const weatherData = useMemo(
    () => getCityWeatherData(selectedCity, phase, isFahrenheit, live, nasa),
    [selectedCity, phase, isFahrenheit, live, nasa]
  );
  const dataSource = status === "loading" && !live ? "loading" : weatherData.dataSource;

  // Severe weather notifications (only for live data, never for offline sample values)
  const [notificationsOn, setNotificationsOn] = useState(Boolean(prefs.notificationsOn));
  const [notifyMessage, setNotifyMessage] = useState("");
  const handleToggleNotifications = async (on) => {
    if (!on) {
      setNotificationsOn(false);
      savePrefs({ notificationsOn: false });
      setNotifyMessage("");
      return;
    }
    const ok = await requestNotificationPermission();
    setNotificationsOn(ok);
    savePrefs({ notificationsOn: ok });
    setNotifyMessage(ok ? "" : "Notification permission was denied. Allow it in your device settings to receive alerts.");
  };
  useEffect(() => {
    if (!notificationsOn || weatherData.dataSource !== "live") return;
    sendAlerts(buildAlerts(weatherData), selectedCity.id);
  }, [notificationsOn, weatherData, selectedCity.id]);

  return (
    <MobileDeviceFrame
      isPhone={isPhone}
      isFrameMode={isFrameMode}
      onToggleFrameMode={() => setIsFrameMode(!isFrameMode)}
    >
      {/* Dynamic Ambient Background Scene */}
      <DynamicBackground
        phase={phase}
        environment={environment}
        weatherState={weatherData.conditionText}
        heatLevel={weatherData.heatCheck.level}
      />

      {/* Mobile Smartphone Status Bar */}
      {!isPhone && <MobileStatusBar />}

      {/* Mobile App Header Bar with Mandatory Disclaimer */}
      <MobileAppHeader
        selectedCity={selectedCity}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        isFahrenheit={isFahrenheit}
        onToggleUnit={handleToggleUnit}
        phase={phase}
        onChangePhase={handleChangePhase}
        environment={environment}
        onToggleEnvironment={setEnvironment}
        onLocate={handleLocate}
        isLocating={isLocating}
        dataSource={dataSource}
      />

      {/* Main Scrollable Mobile App Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-3.5 py-3 space-y-4">
        {toast && (
          <div className="rounded-2xl bg-sky-950/70 border border-sky-500/40 px-3 py-2 text-xs text-sky-100">
            {toast}
          </div>
        )}

        {/* TAB 1: FORECAST (Default Mobile Weather Overview) */}
        {activeTab === "forecast" && (
          <>
            {/* Severe Weather Alert Banner if Active */}
            {weatherData.severeAdvisory && (
              <SevereAdvisoryBanner
                advisory={weatherData.severeAdvisory}
                city={selectedCity}
              />
            )}

            {/* Current Conditions Hero Card */}
            <CurrentConditionHero data={weatherData} />

            {/* Practical Advice for Today (2–3 Sentences) */}
            <AdviceForTodayCard data={weatherData} />

            {/* AI Predictive Analytics: rain, storm, flood risk, confidence */}
            <AIPredictionCard data={weatherData} />

            {/* 24-Hour Hourly Forecast Bar */}
            <HourlyForecastBar
              hourlyData={weatherData.hourlyForecast}
              isFahrenheit={isFahrenheit}
            />

            {/* 7-Day Daily Forecast Card */}
            <DailyForecastCard
              dailyData={weatherData.dailyForecast}
              isFahrenheit={isFahrenheit}
            />

            {/* 6 Metrics Grid Cards */}
            <MetricsGrid data={weatherData} />
            <SunTimesCard data={weatherData} />

            {/* Quick Teaser for Heat Check & Activity Planner */}
            <div className="pt-2">
              <HeatCheckCard data={weatherData} />
            </div>

            <div className="pt-2">
              <ActivityPlannerCard data={weatherData} />
            </div>

            {/* Munora AI Weather Chatbot Assistant Card */}
            <div className="pt-2">
              <WeatherChatbotAssistant
                selectedCity={selectedCity}
                weatherData={weatherData}
              />
            </div>
          </>
        )}

        {/* TAB 2: HEAT CHECK (Dedicated Mobile Heat Safety Screen) */}
        {activeTab === "heat" && <MobileHeatTab data={weatherData} />}

        {/* TAB 3: PLANNER (Interactive Activity Planner & Synoptic Chatbot) */}
        {activeTab === "planner" && (
          <div className="space-y-4">
            <ActivityPlannerCard data={weatherData} />
            <WeatherChatbotAssistant
              selectedCity={selectedCity}
              weatherData={weatherData}
            />
          </div>
        )}

        {/* TAB 4: CITIES (Philippine City Explorer) */}
        {activeTab === "cities" && (
          <MobileCitiesTab
            selectedCity={selectedCity}
            onSelectCity={handleSelectCity}
            onNavigateToForecast={() => setActiveTab("forecast")}
          />
        )}

        {/* TAB 5: ALERTS (PAGASA Bulletins & Emergency Hotline) */}
        {activeTab === "alerts" && (
          <MobileAlertsTab
            data={weatherData}
            notificationsOn={notificationsOn}
            onToggleNotifications={handleToggleNotifications}
            notifyMessage={notifyMessage}
          />
        )}
      </div>

      {/* Mobile Native Bottom Navigation Dock */}
      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasActiveAdvisory={Boolean(weatherData.severeAdvisory)}
      />

      {/* City Bottom Sheet Modal */}
      <MobileCityModal
        isOpen={isCityModalOpen}
        onClose={() => setIsCityModalOpen(false)}
        selectedCity={selectedCity}
        onSelectCity={handleSelectCity}
      />
    </MobileDeviceFrame>
  );
}
