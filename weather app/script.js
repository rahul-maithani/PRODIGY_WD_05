const el = (id) => document.getElementById(id);
const statusBox = el("status");
const statusText = el("statusText");
const message = el("message");

const unitSelect = el("unitSelect");
const cityInput = el("cityInput");

const API = {
  geocode: (q) =>
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      q
    )}&count=1&language=en&format=json`,
  weather: ({ lat, lon, unit }) => {
    const base = new URL("https://api.open-meteo.com/v1/forecast");
    base.searchParams.set("latitude", lat);
    base.searchParams.set("longitude", lon);
    base.searchParams.set(
      "current",
      [
        "temperature_2m",
        "apparent_temperature",
        "relative_humidity_2m",
        "wind_speed_10m",
        "weather_code",
        "precipitation",
      ].join(",")
    );
    base.searchParams.set("daily", ["sunrise", "sunset"].join(","));
    base.searchParams.set("timezone", "auto");
    if (unit === "f") {
      base.searchParams.set("temperature_unit", "fahrenheit");
      base.searchParams.set("wind_speed_unit", "mph");
    }
    return base.toString();
  },
};

const codeTo = {
  // Open‑Meteo WMO weather codes mapping
  0: ["Clear sky", "☀️"],
  1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Depositing rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Moderate drizzle", "🌦️"],
  55: ["Dense drizzle", "🌧️"],
  56: ["Light freezing drizzle", "🌧️"],
  57: ["Dense freezing drizzle", "🌧️"],
  61: ["Slight rain", "🌦️"],
  63: ["Moderate rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Light freezing rain", "🌧️"],
  67: ["Heavy freezing rain", "🌧️"],
  71: ["Slight snow", "🌨️"],
  73: ["Moderate snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "❄️"],
  80: ["Rain showers", "🌦️"],
  81: ["Heavy rain showers", "🌧️"],
  82: ["Violent rain showers", "⛈️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm with slight hail", "⛈️"],
  99: ["Thunderstorm with heavy hail", "⛈️"],
};

function showStatus(text, show = true) {
  statusText.textContent = text;
  statusBox.style.display = show ? "inline-flex" : "none";
}
function showMessage(text, kind = "") {
  message.textContent = text || "";
  message.className = "meta " + (kind || "");
}

async function geocode(q) {
  const res = await fetch(API.geocode(q));
  if (!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  if (!data || !data.results || data.results.length === 0) {
    throw new Error("No matching city found.");
  }
  const r = data.results[0];
  return {
    lat: r.latitude,
    lon: r.longitude,
    name: `${r.name}, ${r.admin1 || r.country}`,
  };
}

async function getWeather(lat, lon, unit) {
  const res = await fetch(API.weather({ lat, lon, unit }));
  if (!res.ok) throw new Error("Weather fetch failed");
  return res.json();
}

function render(placeLabel, unit, data) {
  const c = data.current;
  const daily = data.daily;
  const unitTemp = unit === 'f' ? '°F' : '°C';
  const unitWind = unit === 'f' ? 'mph' : 'm/s';

  const [desc, emoji] = codeTo[c.weather_code] || ['—','⛅'];
  el('icon').textContent = emoji;

  // ✅ Show city name with temperature
  el('temp').textContent = `${Math.round(c.temperature_2m)}${unitTemp} in ${placeLabel}`;

  el('feels').textContent = Math.round(c.apparent_temperature) + unitTemp;
  el('desc').textContent = desc;

  // Optional: you can remove this if you already show city with temperature
  el('place').textContent = placeLabel;

  el('humidity').textContent = `${c.relative_humidity_2m}%`;
  el('wind').textContent = `${Math.round(c.wind_speed_10m)} ${unitWind}`;

  const precip = typeof c.precipitation === 'number' ? c.precipitation : 0;
  el('precip').textContent = `${precip.toFixed(1)} mm`;

  const sunrise = daily.sunrise?.[0];
  const sunset = daily.sunset?.[0];
  el('sunrise').textContent = sunrise ? new Date(sunrise).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '—';
  el('sunset').textContent = sunset ? new Date(sunset).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '—';

  el('updated').textContent = `Updated: ${new Date(c.time).toLocaleString()}`;
}


async function loadByQuery(q) {
  try {
    showStatus("Searching…");
    showMessage("");
    const { lat, lon, name } = await geocode(q);
    showStatus("Fetching weather…");
    const unit = unitSelect.value;
    const data = await getWeather(lat, lon, unit);
    render(name, unit, data);
    showStatus("", false);
    showMessage(`Showing weather for ${name}.`, "success");
  } catch (err) {
    console.error(err);
    showStatus("", false);
    showMessage(err.message || "Something went wrong.", "error");
  }
}

async function loadByGeolocation() {
  showMessage("");
  if (!("geolocation" in navigator)) {
    showMessage("Geolocation not supported. Type a city instead.", "error");
    return;
  }
  showStatus("Getting your location…");
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const lat = pos.coords.latitude.toFixed(4);
        const lon = pos.coords.longitude.toFixed(4);
        showStatus("Fetching weather…");
        const unit = unitSelect.value;
        const data = await getWeather(lat, lon, unit);
        const place = `${lat}, ${lon}`;
        render(place, unit, data);
        showStatus("", false);
        showMessage(
          "Using your device location. You can also search a city.",
          ""
        );
      } catch (err) {
        console.error(err);
        showStatus("", false);
        showMessage("Could not fetch weather for your location.", "error");
      }
    },
    (err) => {
      showStatus("", false);
      if (err.code === 1) {
        showMessage(
          "Location permission denied. Type a city to search.",
          "error"
        );
      } else {
        showMessage("Could not get your location. Type a city name.", "error");
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

// Wire up events
el("searchBtn").addEventListener("click", () => {
  const q = cityInput.value.trim();
  if (q) loadByQuery(q);
});
cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const q = cityInput.value.trim();
    if (q) loadByQuery(q);
  }
});
el("locBtn").addEventListener("click", loadByGeolocation);
unitSelect.addEventListener("change", () => {
  // Re-fetch with the new unit if we already have a place shown
  const label = el("place").textContent;
  if (label && label !== "—") {
    const q = cityInput.value.trim();
    if (q) {
      loadByQuery(q);
    } else {
      loadByGeolocation();
    }
  }
});

// Initial load: try geolocation, fallback to a default city if blocked
(async function init() {
  try {
    await loadByGeolocation();
  } catch (_) {
    // Fallback
    loadByQuery("New Delhi");
  }
})();
