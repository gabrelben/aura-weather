const OPENWEATHER_API_KEY = "8041d435b31e96a2ab6a03b1dd79d543";
const WEATHER_BASE_URL = "https://api.openweathermap.org/data/2.5";
const FORECAST_DAYS = 5;
const RECENT_CITIES_KEY = "recentCities";
const MAX_RECENT_CITIES = 5;
const FAVORITE_CITIES_KEY = "favoriteCities";
const MAX_FAVORITE_CITIES = 6;

const searchForm = document.getElementById("searchForm");
const cityInput = document.getElementById("cityInput");
const errorMessage = document.getElementById("errorMessage");
const loadingEl = document.getElementById("loading");
const currentWeatherEl = document.getElementById("currentWeather");
const forecastSectionEl = document.getElementById("forecastSection");
const cityNameEl = document.getElementById("cityName");
const weatherDescriptionEl = document.getElementById("weatherDescription");
const weatherIconEl = document.getElementById("weatherIcon");
const temperatureEl = document.getElementById("temperature");
const forecastListEl = document.getElementById("forecastList");
const geoBtn = document.getElementById("geoBtn");
const historyListEl = document.getElementById("historyList");
const historyEmptyEl = document.getElementById("historyEmpty");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const favoritesListEl = document.getElementById("favoritesList");
const favoritesEmptyEl = document.getElementById("favoritesEmpty");
const favoriteBtn = document.getElementById("favoriteBtn");
const feelsLikeValueEl = document.getElementById("feelsLikeValue");
const humidityValueEl = document.getElementById("humidityValue");
const windValueEl = document.getElementById("windValue");
const rainChanceValueEl = document.getElementById("rainChanceValue");
const rainAlertEl = document.getElementById("rainAlert");
const localTimeEl = document.getElementById("localTime");
const emptyStateEl = document.getElementById("emptyState");
const citySuggestionsEl = document.getElementById("citySuggestions");

const savedCity = localStorage.getItem("lastCity");
let currentCityName = "";
let suggestionTimer = null;
let suggestionController = null;

searchForm.addEventListener("submit", handleSearchSubmit);
geoBtn.addEventListener("click", handleGeoClick);
historyListEl.addEventListener("click", handleHistoryClick);
favoritesListEl.addEventListener("click", handleFavoritesClick);
clearHistoryBtn.addEventListener("click", handleClearHistory);
favoriteBtn.addEventListener("click", handleFavoriteToggle);
cityInput.addEventListener("input", handleCityInput);

init();

async function init() {
  renderRecentCities();
  renderFavoriteCities();

  if (!hasApiKey()) {
    showError("Configure sua chave da OpenWeather em script.js para comecar.");
    return;
  }

  if (savedCity) {
    cityInput.value = savedCity;
    await loadWeatherByCity(savedCity);
    return;
  }

  await loadByUserLocation();
}

async function handleSearchSubmit(event) {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (!city) {
    showError("Digite o nome de uma cidade.");
    return;
  }

  localStorage.setItem("lastCity", city);
  await loadWeatherByCity(city);
}

async function handleGeoClick() {
  await loadByUserLocation();
}

async function handleHistoryClick(event) {
  const trigger = event.target.closest("button[data-city]");
  if (!trigger) {
    return;
  }

  const city = trigger.dataset.city;
  if (!city) {
    return;
  }

  cityInput.value = city;
  await loadWeatherByCity(city);
}

async function handleFavoritesClick(event) {
  const trigger = event.target.closest("button[data-city]");
  if (!trigger) {
    return;
  }

  const city = trigger.dataset.city;
  if (!city) {
    return;
  }

  cityInput.value = city;
  await loadWeatherByCity(city);
}

function handleClearHistory() {
  localStorage.removeItem(RECENT_CITIES_KEY);
  renderRecentCities();
}

function handleFavoriteToggle() {
  if (!currentCityName) {
    return;
  }

  toggleFavoriteCity(currentCityName);
  syncFavoriteButton(currentCityName);
}

function handleCityInput(event) {
  const query = event.target.value.trim();

  if (suggestionTimer) {
    window.clearTimeout(suggestionTimer);
  }

  if (query.length < 3) {
    renderCitySuggestions([]);
    return;
  }

  suggestionTimer = window.setTimeout(() => {
    loadCitySuggestions(query);
  }, 240);
}

async function loadByUserLocation() {
  if (!navigator.geolocation) {
    showError("Seu navegador nao suporta geolocalizacao.");
    return;
  }

  toggleLoading(true);
  hideError();

  try {
    const position = await getCurrentPosition();
    const { latitude, longitude } = position.coords;
    const [weatherData, forecastData] = await Promise.all([
      fetchJson(buildUrl("weather", { lat: latitude, lon: longitude })),
      fetchJson(buildUrl("forecast", { lat: latitude, lon: longitude }))
    ]);

    renderWeather(weatherData, forecastData);
    localStorage.setItem("lastCity", weatherData.name);
    updateRecentCities(weatherData.name);
    cityInput.value = weatherData.name;
  } catch (error) {
    showError(formatError(error));
    hideDataSections();
  } finally {
    toggleLoading(false);
  }
}

async function loadWeatherByCity(city) {
  toggleLoading(true);
  hideError();

  try {
    const [weatherData, forecastData] = await Promise.all([
      fetchJson(buildUrl("weather", { q: city })),
      fetchJson(buildUrl("forecast", { q: city }))
    ]);

    renderWeather(weatherData, forecastData);
    localStorage.setItem("lastCity", weatherData.name);
    cityInput.value = weatherData.name;
    updateRecentCities(weatherData.name);
  } catch (error) {
    showError(formatError(error));
    hideDataSections();
  } finally {
    toggleLoading(false);
  }
}

function renderWeather(weatherData, forecastData) {
  const weatherMain = weatherData.weather?.[0]?.main || "";
  const weatherDescription = weatherData.weather?.[0]?.description || "";
  const iconCode = weatherData.weather?.[0]?.icon || "01d";
  const currentState = resolveWeatherState(weatherMain, weatherDescription);

  cityNameEl.textContent = weatherData.name;
  weatherDescriptionEl.textContent = weatherDescription;
  temperatureEl.textContent = `${Math.round(weatherData.main.temp)}°C`;
  weatherIconEl.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  weatherIconEl.alt = `Clima: ${weatherDescription}`;
  weatherIconEl.className = `weather-icon weather-icon--${currentState}`;
  currentCityName = weatherData.name;

  const humidity = weatherData.main?.humidity;
  const windSpeed = weatherData.wind?.speed;
  const feelsLike = weatherData.main?.feels_like;
  const rainChance = getRainChanceNext3h(forecastData.list);

  feelsLikeValueEl.textContent = Number.isFinite(feelsLike) ? `${Math.round(feelsLike)}°C` : "--";
  humidityValueEl.textContent = Number.isFinite(humidity) ? `${Math.round(humidity)}%` : "--";
  windValueEl.textContent = Number.isFinite(windSpeed) ? `${windSpeed.toFixed(1)} m/s` : "--";
  rainChanceValueEl.textContent = `${Math.round(rainChance * 100)}%`;

  localTimeEl.textContent = formatLocalMeta(weatherData);
  updateRainAlert(rainChance);
  applyTimePeriodTheme(weatherData.timezone, weatherData.dt);
  syncFavoriteButton(currentCityName);
  emptyStateEl.classList.add("hidden");

  renderForecast(forecastData.list);

  currentWeatherEl.classList.remove("hidden");
  forecastSectionEl.classList.remove("hidden");
}

function renderForecast(forecastList) {
  forecastListEl.innerHTML = "";

  const dailyForecast = getDailyForecast(forecastList, FORECAST_DAYS);

  dailyForecast.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "forecast-item";

    const dayName = formatDay(item.dt_txt);
    const icon = item.weather?.[0]?.icon || "01d";
    const weatherMain = item.weather?.[0]?.main || "";
    const desc = item.weather?.[0]?.description || "";
    const state = resolveWeatherState(weatherMain, desc);

    card.innerHTML = `
      <p class="forecast-day">${dayName}</p>
      <img
        class="forecast-weather-icon weather-icon weather-icon--${state}"
        style="--icon-delay: ${index * 140}ms"
        src="https://openweathermap.org/img/wn/${icon}.png"
        alt="${desc}"
      />
      <p class="forecast-temp">${Math.round(item.main.temp)}°C</p>
    `;

    forecastListEl.appendChild(card);
  });
}

function resolveWeatherState(weatherMain, weatherDescription) {
  const main = String(weatherMain || "").toLowerCase();
  const description = String(weatherDescription || "").toLowerCase();

  if (main.includes("thunderstorm")) {
    return "thunderstorm";
  }

  if (main.includes("rain") || main.includes("drizzle")) {
    return "rain";
  }

  if (main.includes("snow")) {
    return "snow";
  }

  if (main.includes("cloud")) {
    return "clouds";
  }

  if (main.includes("clear")) {
    return "clear";
  }

  const mistPattern = /mist|fog|haze|smoke|dust|sand|ash|squall|tornado/;
  if (mistPattern.test(main) || mistPattern.test(description)) {
    return "mist";
  }

  return "default";
}

function getDailyForecast(list, days = 5) {
  const groupedByDay = list.reduce((acc, item) => {
    const dayKey = item.dt_txt.split(" ")[0];
    if (!acc[dayKey]) {
      acc[dayKey] = [];
    }
    acc[dayKey].push(item);
    return acc;
  }, {});

  return Object.values(groupedByDay)
    .slice(0, days)
    .map((entries) => {
      return entries.reduce((closest, current) => {
        const currentHourDistance = Math.abs(parseHour(current.dt_txt) - 12);
        const closestHourDistance = Math.abs(parseHour(closest.dt_txt) - 12);
        return currentHourDistance < closestHourDistance ? current : closest;
      });
    });
}

function getRainChanceNext3h(forecastList) {
  if (!Array.isArray(forecastList) || !forecastList.length) {
    return 0;
  }

  const firstWindow = forecastList.slice(0, 1);
  return firstWindow.reduce((maxChance, item) => {
    const pop = Number(item.pop || 0);
    return Math.max(maxChance, pop);
  }, 0);
}

function updateRainAlert(rainChance) {
  if (rainChance >= 0.5) {
    rainAlertEl.textContent = `Alerta: alta chance de chuva nas proximas 3 horas (${Math.round(rainChance * 100)}%).`;
    rainAlertEl.classList.remove("hidden");
    return;
  }

  rainAlertEl.classList.add("hidden");
  rainAlertEl.textContent = "";
}

function formatLocalMeta(weatherData) {
  const timezoneOffset = Number(weatherData.timezone || 0);
  const current = formatCityTime(weatherData.dt, timezoneOffset);
  const sunrise = formatCityTime(weatherData.sys?.sunrise, timezoneOffset);
  const sunset = formatCityTime(weatherData.sys?.sunset, timezoneOffset);

  return `Hora local ${current} - Nascer ${sunrise} - Por ${sunset}`;
}

function formatCityTime(unixSeconds, timezoneOffset) {
  if (!Number.isFinite(unixSeconds)) {
    return "--:--";
  }

  const utcMillis = (unixSeconds + timezoneOffset) * 1000;
  const date = new Date(utcMillis);
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function applyTimePeriodTheme(timezoneOffset, unixSeconds) {
  const localHour = getLocalHour(timezoneOffset, unixSeconds);

  document.body.classList.remove("period-morning", "period-afternoon", "period-night");

  if (localHour >= 6 && localHour < 12) {
    document.body.classList.add("period-morning");
    return;
  }

  if (localHour >= 12 && localHour < 18) {
    document.body.classList.add("period-afternoon");
    return;
  }

  document.body.classList.add("period-night");
}

function getLocalHour(timezoneOffset, unixSeconds) {
  const utcMillis = (Number(unixSeconds || Math.floor(Date.now() / 1000)) + Number(timezoneOffset || 0)) * 1000;
  return new Date(utcMillis).getUTCHours();
}

function buildUrl(endpoint, params = {}) {
  const url = new URL(`${WEATHER_BASE_URL}/${endpoint}`);
  const defaultParams = {
    appid: OPENWEATHER_API_KEY.trim(),
    units: "metric",
    lang: "pt_br"
  };

  Object.entries({ ...defaultParams, ...params }).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  return url.toString();
}

async function fetchJson(url) {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    const message = data?.message || "Falha na API de clima.";
    throw new Error(message);
  }

  return data;
}

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000
    });
  });
}

function formatError(error) {
  const normalizedMessage = String(error.message || "").toLowerCase();

  if (normalizedMessage.includes("invalid api key") || normalizedMessage.includes("unauthorized")) {
    return "Chave da OpenWeather invalida ou inativa. Gere/ative uma nova chave e atualize o script.js.";
  }

  if (normalizedMessage.includes("city not found") || normalizedMessage.includes("not found")) {
    return "Cidade nao encontrada. Verifique o nome e tente novamente.";
  }

  if (normalizedMessage.includes("failed to fetch")) {
    return "Sem conexao com a internet ou API indisponivel.";
  }

  if (normalizedMessage.includes("geolocation") || normalizedMessage.includes("position")) {
    return "Nao foi possivel obter sua localizacao. Pesquise por uma cidade.";
  }

  return "Nao foi possivel carregar o clima agora. Tente novamente em instantes.";
}

function formatDay(dateText) {
  return new Date(dateText).toLocaleDateString("pt-BR", { weekday: "short" });
}

function parseHour(dateText) {
  return Number(dateText.split(" ")[1].slice(0, 2));
}

function hideDataSections() {
  currentWeatherEl.classList.add("hidden");
  forecastSectionEl.classList.add("hidden");
  rainAlertEl.classList.add("hidden");
  emptyStateEl.classList.remove("hidden");
}

function updateRecentCities(city) {
  const normalizedCity = String(city || "").trim();
  if (!normalizedCity) {
    return;
  }

  const recentCities = getRecentCities();
  const deduplicated = recentCities.filter((item) => item.toLowerCase() !== normalizedCity.toLowerCase());
  const updated = [normalizedCity, ...deduplicated].slice(0, MAX_RECENT_CITIES);

  localStorage.setItem(RECENT_CITIES_KEY, JSON.stringify(updated));
  renderRecentCities();
}

function getRecentCities() {
  try {
    const stored = localStorage.getItem(RECENT_CITIES_KEY);
    const parsed = stored ? JSON.parse(stored) : [];

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item) => typeof item === "string" && item.trim() !== "").slice(0, MAX_RECENT_CITIES);
  } catch {
    return [];
  }
}

function renderRecentCities() {
  const recentCities = getRecentCities();
  historyListEl.innerHTML = "";

  if (!recentCities.length) {
    historyEmptyEl.classList.remove("hidden");
    return;
  }

  historyEmptyEl.classList.add("hidden");

  recentCities.forEach((city) => {
    const item = document.createElement("li");
    item.className = "recent-searches-item";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "recent-searches-chip";
    button.dataset.city = city;
    button.textContent = city;

    item.appendChild(button);
    historyListEl.appendChild(item);
  });
}

function getFavoriteCities() {
  try {
    const stored = localStorage.getItem(FAVORITE_CITIES_KEY);
    const parsed = stored ? JSON.parse(stored) : [];

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item) => typeof item === "string" && item.trim() !== "").slice(0, MAX_FAVORITE_CITIES);
  } catch {
    return [];
  }
}

function renderFavoriteCities() {
  const favorites = getFavoriteCities();
  favoritesListEl.innerHTML = "";

  if (!favorites.length) {
    favoritesEmptyEl.classList.remove("hidden");
    return;
  }

  favoritesEmptyEl.classList.add("hidden");

  favorites.forEach((city) => {
    const item = document.createElement("li");
    item.className = "favorites-item";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "favorites-chip";
    button.dataset.city = city;
    button.textContent = city;

    item.appendChild(button);
    favoritesListEl.appendChild(item);
  });
}

function toggleFavoriteCity(city) {
  const normalizedCity = String(city || "").trim();
  if (!normalizedCity) {
    return;
  }

  const favorites = getFavoriteCities();
  const alreadyFavorite = favorites.some((item) => item.toLowerCase() === normalizedCity.toLowerCase());

  const updated = alreadyFavorite
    ? favorites.filter((item) => item.toLowerCase() !== normalizedCity.toLowerCase())
    : [normalizedCity, ...favorites].slice(0, MAX_FAVORITE_CITIES);

  localStorage.setItem(FAVORITE_CITIES_KEY, JSON.stringify(updated));
  renderFavoriteCities();
}

function syncFavoriteButton(city) {
  const favorites = getFavoriteCities();
  const isFavorite = favorites.some((item) => item.toLowerCase() === String(city).toLowerCase());

  favoriteBtn.textContent = isFavorite ? "★" : "☆";
  favoriteBtn.setAttribute("aria-pressed", String(isFavorite));
  favoriteBtn.setAttribute("title", isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos");
}

async function loadCitySuggestions(query) {
  try {
    if (suggestionController) {
      suggestionController.abort();
    }

    suggestionController = new AbortController();
    const encoded = encodeURIComponent(query);
    const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encoded}&limit=5&appid=${OPENWEATHER_API_KEY.trim()}`;
    const response = await fetch(url, { signal: suggestionController.signal });
    if (!response.ok) {
      renderCitySuggestions([]);
      return;
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      renderCitySuggestions([]);
      return;
    }

    const labels = data.map((item) => {
      const name = item.name || "";
      const state = item.state ? `, ${item.state}` : "";
      const country = item.country ? `, ${item.country}` : "";
      return `${name}${state}${country}`;
    });

    const unique = Array.from(new Set(labels)).slice(0, 5);
    renderCitySuggestions(unique);
  } catch {
    renderCitySuggestions([]);
  }
}

function renderCitySuggestions(options) {
  citySuggestionsEl.innerHTML = "";

  options.forEach((option) => {
    const node = document.createElement("option");
    node.value = option;
    citySuggestionsEl.appendChild(node);
  });
}

function showError(message) {
  errorMessage.textContent = message;
}

function hideError() {
  errorMessage.textContent = "";
}

function toggleLoading(isLoading) {
  loadingEl.classList.toggle("hidden", !isLoading);
  loadingEl.setAttribute("aria-hidden", String(!isLoading));
}

function hasApiKey() {
  return OPENWEATHER_API_KEY && OPENWEATHER_API_KEY !== "SUA_CHAVE_AQUI";
}

