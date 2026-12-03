const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const MAX_CITIES = 4;

const WEATHER_CODES = {
  0: ["Clear sky", "☀️"],
  1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Freezing fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "❄️"],
  75: ["Heavy snow", "❄️"],
  80: ["Rain showers", "🌦️"],
  81: ["Rain showers", "🌧️"],
  82: ["Violent showers", "⛈️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm with hail", "⛈️"],
  99: ["Thunderstorm with hail", "⛈️"]
};

const state = { cities: [], unit: "celsius" };

const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const resultsList = document.getElementById("results");
const statusBox = document.getElementById("status");
const unitSelect = document.getElementById("unit");
const bestBox = document.getElementById("best");
const citiesBox = document.getElementById("cities");

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setStatus(message, isError) {
  statusBox.textContent = message;
  statusBox.className = isError ? "status error" : "status";
}

async function getJson(url, params) {
  const response = await fetch(url + "?" + new URLSearchParams(params));
  if (!response.ok) {
    throw new Error("Request failed with status " + response.status);
  }
  return response.json();
}

function describe(code) {
  return WEATHER_CODES[code] || ["Unknown", "🌡️"];
}

function formatTemp(celsius) {
  const value = state.unit === "fahrenheit" ? (celsius * 9) / 5 + 32 : celsius;
  return Math.round(value) + "°" + (state.unit === "fahrenheit" ? "F" : "C");
}

function dayLabel(dateString) {
  return new Date(dateString + "T00:00:00").toLocaleDateString("en", {
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}

function outdoorScore(day) {
  const average = (day.max + day.min) / 2;
  let score = 100;
  score -= (day.rain || 0) * 0.6;
  score -= Math.abs(average - 22) * 2.5;
  score -= Math.max(0, day.wind - 25) * 0.8;
  return Math.max(0, Math.min(100, Math.round(score)));
}

async function searchCities(name) {
  setStatus("Searching...");
  resultsList.hidden = true;
  resultsList.replaceChildren();
  try {
    const data = await getJson(GEO_URL, { name: name, count: 5, language: "en", format: "json" });
    if (!data.results || data.results.length === 0) {
      setStatus("No city found for \"" + name + "\". Check the spelling or try a larger nearby city.", true);
      return;
    }
    data.results.forEach(function (place) {
      const item = el("li");
      const button = el("button", "", place.name);
      button.type = "button";
      const detail = [place.admin1, place.country].filter(Boolean).join(", ");
      button.append(" ", el("small", "", detail));
      button.addEventListener("click", function () {
        addCity(place);
      });
      item.append(button);
      resultsList.append(item);
    });
    resultsList.hidden = false;
    setStatus("Choose the correct city from the list.");
  } catch (error) {
    setStatus("Could not search for cities. Check your connection and try again.", true);
  }
}

async function loadForecast(place) {
  const data = await getJson(FORECAST_URL, {
    latitude: place.latitude,
    longitude: place.longitude,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max",
    timezone: "auto",
    forecast_days: 7
  });

  const days = data.daily.time.map(function (date, i) {
    const day = {
      date: date,
      code: data.daily.weather_code[i],
      max: data.daily.temperature_2m_max[i],
      min: data.daily.temperature_2m_min[i],
      rain: data.daily.precipitation_probability_max[i],
      wind: data.daily.wind_speed_10m_max[i]
    };
    day.score = outdoorScore(day);
    return day;
  });

  return {
    id: place.id || place.latitude + "," + place.longitude,
    name: place.name,
    region: [place.admin1, place.country].filter(Boolean).join(", "),
    current: data.current,
    days: days
  };
}

async function addCity(place) {
  const id = place.id || place.latitude + "," + place.longitude;
  if (state.cities.some(function (city) { return city.id === id; })) {
    setStatus(place.name + " is already on the board.", true);
    return;
  }
  if (state.cities.length >= MAX_CITIES) {
    setStatus("You can compare up to " + MAX_CITIES + " cities. Remove one to add another.", true);
    return;
  }
  resultsList.hidden = true;
  setStatus("Loading forecast for " + place.name + "...");
  try {
    const city = await loadForecast(place);
    state.cities.push(city);
    setStatus("");
    input.value = "";
    render();
  } catch (error) {
    setStatus("Could not load the forecast for " + place.name + ". Try again in a moment.", true);
  }
}

function findBest() {
  let best = null;
  state.cities.forEach(function (city) {
    city.days.forEach(function (day) {
      if (!best || day.score > best.day.score) {
        best = { city: city, day: day };
      }
    });
  });
  return best;
}

function buildCityCard(city, best) {
  const card = el("article", "city");

  const head = el("div", "city-head");
  const titles = el("div");
  titles.append(el("h2", "", city.name), el("p", "", city.region));
  const remove = el("button", "remove", "Remove");
  remove.type = "button";
  remove.addEventListener("click", function () {
    state.cities = state.cities.filter(function (item) { return item.id !== city.id; });
    render();
  });
  head.append(titles, remove);

  const info = describe(city.current.weather_code);
  const now = el("div", "now");
  const text = el("div");
  text.append(el("div", "temp", formatTemp(city.current.temperature_2m)), el("div", "desc", info[0]));
  now.append(el("div", "icon", info[1]), text);

  const facts = el("ul", "facts");
  [
    ["Feels like", formatTemp(city.current.apparent_temperature)],
    ["Humidity", Math.round(city.current.relative_humidity_2m) + "%"],
    ["Wind", Math.round(city.current.wind_speed_10m) + " km/h"]
  ].forEach(function (pair) {
    const item = el("li");
    item.append(el("span", "", pair[0]), pair[1]);
    facts.append(item);
  });

  const days = el("ul", "days");
  city.days.forEach(function (day) {
    const isBest = best && best.city.id === city.id && best.day.date === day.date;
    const row = el("li", isBest ? "day top-day" : "day");
    const rain = el("span", "rain", day.rain === null ? "" : " " + day.rain + "% rain");
    const range = el("span", "range", formatTemp(day.min) + " / " + formatTemp(day.max));
    range.append(rain);
    row.append(
      el("span", "", dayLabel(day.date)),
      el("span", "", describe(day.code)[1]),
      range,
      el("span", "score", String(day.score))
    );
    days.append(row);
  });

  card.append(head, now, facts, days);
  return card;
}

function render() {
  citiesBox.replaceChildren();
  if (state.cities.length === 0) {
    bestBox.hidden = true;
    setStatus("Search for a city to start comparing.");
    return;
  }
  const best = findBest();
  bestBox.replaceChildren();
  bestBox.append(
    "Best day for outdoor plans: ",
    el("strong", "", dayLabel(best.day.date) + " in " + best.city.name),
    " with a score of " + best.day.score + " out of 100."
  );
  bestBox.hidden = false;
  state.cities.forEach(function (city) {
    citiesBox.append(buildCityCard(city, best));
  });
}

form.addEventListener("submit", function (event) {
  event.preventDefault();
  const name = input.value.trim();
  if (name) searchCities(name);
});

unitSelect.addEventListener("change", function () {
  state.unit = unitSelect.value;
  render();
});

addCity({ id: 282615, name: "Nablus", admin1: "West Bank", country: "Palestine", latitude: 32.2211, longitude: 35.2544 });
