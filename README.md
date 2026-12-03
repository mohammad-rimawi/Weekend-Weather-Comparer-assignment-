# Weekend Weather Comparer

## Group members

| Name | Student ID |
|------|------------|
| Mohammad Alaa AL - Khatib | 1231372 |


## Description

A small web app for COM4381 Project 1 that consumes the Open-Meteo RESTful API.

You add up to four cities, and the app shows the current weather and a 7-day forecast for each one. It also gives every day an outdoor score from 0 to 100, based on rain chance, temperature and wind, and highlights the best day across all the cities.

APIs used (both free, no API key):

- Geocoding API: `GET https://geocoding-api.open-meteo.com/v1/search?name=Nablus&count=5`
- Forecast API: `GET https://api.open-meteo.com/v1/forecast?latitude=32.22&longitude=35.25&current=temperature_2m&daily=temperature_2m_max&timezone=auto`

The client is written with plain JavaScript and the Fetch API.

## How to run

No libraries or build step are needed.

1. Clone the repository.
2. Open the `assignment1` folder.
3. Open `index.html` in a browser, or run a local server:

```
cd assignment1
python -m http.server 8000
```

Then visit `http://localhost:8000`.

An internet connection is required because the data is fetched live from Open-Meteo.
