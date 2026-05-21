import json
import logging
import os
import urllib.error
import urllib.parse
import urllib.request

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from app.core.settings import get_openweather_api_key

logger = logging.getLogger(__name__)

router = APIRouter(redirect_slashes=False)


class WeatherResponse(BaseModel):
    temperature: float
    humidity: int
    wind_speed: float
    condition: str
    city: str
    farming_tip: str
    source: str = "openweather"


WMO_CONDITIONS: dict[int, str] = {
    0: "Clear Sky", 1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast",
    45: "Foggy", 48: "Depositing Rime Fog", 51: "Light Drizzle", 53: "Moderate Drizzle",
    55: "Dense Drizzle", 61: "Slight Rain", 63: "Moderate Rain", 65: "Heavy Rain",
    71: "Slight Snow", 73: "Moderate Snow", 75: "Heavy Snow", 80: "Slight Rain Showers",
    81: "Moderate Rain Showers", 82: "Violent Rain Showers", 95: "Thunderstorm",
}


def get_farming_tip(temp: float, humidity: int, condition: str) -> str:
    condition_lower = condition.lower()
    if "rain" in condition_lower or "shower" in condition_lower or "drizzle" in condition_lower:
        return "Rain expected. Delay spraying fertilizers or pesticides, and ensure field drainage."
    if "storm" in condition_lower or "thunder" in condition_lower:
        return "Thunderstorm detected. Secure tall crops, postpone spraying, and protect young plants."
    if "wind" in condition_lower:
        return "Strong winds detected. Avoid spraying chemicals and support any tall or fragile crops."
    if humidity > 80:
        return "High humidity detected. Watch out for fungal diseases; avoid overhead irrigation today."
    if temp > 35:
        return "High temperatures. Ensure adequate soil moisture; water early morning or late evening."
    if temp < 10:
        return "Low temperatures. Protect sensitive crops from frost and reduce irrigation frequency."
    return "Weather conditions are optimal. Continue standard farming practices."


def _http_get_json(url: str, timeout: int = 12) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "KisanCore-AI/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode())


def _reverse_geocode(lat: float, lon: float) -> str:
    try:
        params = urllib.parse.urlencode({
            "lat": lat, "lon": lon, "format": "json", "accept-language": "en",
        })
        req = urllib.request.Request(
            f"https://nominatim.openstreetmap.org/reverse?{params}",
            headers={"User-Agent": "KisanCore-AI/1.0 (weather-service)"},
        )
        with urllib.request.urlopen(req, timeout=8) as response:
            data = json.loads(response.read().decode())
        addr = data.get("address") or {}
        locality = (
            addr.get("city") or addr.get("town") or addr.get("village")
            or addr.get("suburb") or addr.get("county") or ""
        )
        state = addr.get("state") or ""
        if locality and state:
            return f"{locality}, {state}"
        return locality or state or "Your Location"
    except Exception as e:
        logger.warning("Reverse geocode failed: %s", e)
    return "Your Location"


def _fetch_open_meteo(lat: float, lon: float) -> WeatherResponse:
    """Emergency fallback only when OpenWeather is unreachable."""
    params = urllib.parse.urlencode({
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
        "timezone": "auto",
    })
    data = _http_get_json(f"https://api.open-meteo.com/v1/forecast?{params}")
    current = data.get("current") or {}
    code = int(current.get("weather_code", 0))
    condition = WMO_CONDITIONS.get(code, "Partly Cloudy")
    temp = float(current.get("temperature_2m", 25))
    humidity = int(round(float(current.get("relative_humidity_2m", 60))))
    wind_speed = round(float(current.get("wind_speed_10m", 0)) / 3.6, 2)
    city = _reverse_geocode(lat, lon)
    return WeatherResponse(
        temperature=temp,
        humidity=humidity,
        wind_speed=wind_speed,
        condition=condition,
        city=city,
        farming_tip=get_farming_tip(temp, humidity, condition),
        source="open-meteo-fallback",
    )


def _fetch_openweather(lat: float, lon: float, api_key: str) -> WeatherResponse:
    params = urllib.parse.urlencode({
        "lat": lat,
        "lon": lon,
        "appid": api_key,
        "units": "metric",
    })
    url = f"https://api.openweathermap.org/data/2.5/weather?{params}"
    try:
        data = _http_get_json(url)
    except urllib.error.HTTPError as e:
        error_body = ""
        try:
            error_body = e.read().decode()
            error_data = json.loads(error_body)
            detail = error_data.get("message", error_body)
        except Exception:
            detail = error_body or str(e)
        logger.error("OpenWeather HTTP %s: %s", e.code, detail)
        raise HTTPException(
            status_code=e.code if 400 <= e.code < 600 else 502,
            detail=f"OpenWeatherMap error {e.code}: {detail}",
        )
    except urllib.error.URLError as e:
        raise HTTPException(status_code=502, detail=f"Network error reaching OpenWeatherMap: {e.reason}")

    main = data.get("main") or {}
    wind = data.get("wind") or {}
    weather_list = data.get("weather") or [{}]

    temp = float(main.get("temp", 0))
    humidity = int(main.get("humidity", 0))
    wind_speed = float(wind.get("speed", 0))
    condition = str(weather_list[0].get("description", "Unknown")).title()
    city = data.get("name") or _reverse_geocode(lat, lon)

    logger.info("OpenWeather OK: %s %.1f°C %s%%", city, temp, humidity)

    return WeatherResponse(
        temperature=temp,
        humidity=humidity,
        wind_speed=wind_speed,
        condition=condition,
        city=city,
        farming_tip=get_farming_tip(temp, humidity, condition),
        source="openweather",
    )


@router.get("", response_model=WeatherResponse)
@router.get("/", response_model=WeatherResponse)
async def get_weather(lat: float = Query(30.9010), lon: float = Query(75.8573)):
    """
    Live weather via OpenWeatherMap (key in backend/.env or OPENWEATHER_API_KEY env).
    Frontend/Android must call this endpoint — never call OpenWeather directly.
    """
    api_key = get_openweather_api_key()

    if not api_key:
        logger.error("OPENWEATHER_API_KEY is not configured")
        raise HTTPException(
            status_code=503,
            detail=(
                "OPENWEATHER_API_KEY is not set on the server. "
                "Add it to backend/.env (local) or Render environment variables (production)."
            ),
        )

    try:
        return _fetch_openweather(lat, lon, api_key)
    except HTTPException as exc:
        # Invalid key — do not mask with fallback
        if exc.status_code in (401, 403):
            raise
        # Transient upstream failure — optional backup provider
        if exc.status_code >= 500 or exc.status_code == 502:
            logger.warning("OpenWeather unavailable (%s), using Open-Meteo backup", exc.detail)
            try:
                return _fetch_open_meteo(lat, lon)
            except Exception as backup_err:
                logger.exception("Backup weather provider failed")
                raise HTTPException(
                    status_code=502,
                    detail=f"Weather unavailable: {exc.detail}; backup failed: {backup_err}",
                )
        raise
