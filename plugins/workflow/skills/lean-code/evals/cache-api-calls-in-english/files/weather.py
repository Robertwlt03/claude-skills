import json
import urllib.parse
import urllib.request

API = "https://api.example-weather.test/v1/forecast"


def fetch_forecast(city: str) -> dict:
    """Returns the three-day forecast for a city from the weather API."""
    url = f"{API}?city={urllib.parse.quote(city)}&days=3"
    with urllib.request.urlopen(url, timeout=10) as response:
        return json.load(response)


def summary(city: str) -> str:
    days = fetch_forecast(city)["days"]
    return ", ".join(f"{d['date']}: {d['max']}°C" for d in days)
