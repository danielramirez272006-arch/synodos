const openMeteoClient = require('../../shared/clients/open-meteo-api');
const rainviewerClient = require('../../shared/clients/rainviewer-radar-api');
const hazardsClient = require('../../shared/clients/hazards-marine-api');
const { calculateSolarShade } = require('../../shared/utils/geo-math');

class WeatherActivitiesService {
  async getFullForecast(lat = 9.9333, lng = -84.0833) {
    const data = await openMeteoClient.getForecast(lat, lng);
    const hour = new Date().getHours();
    const shade = calculateSolarShade(hour);

    return {
      ...data,
      solar_shade: shade,
      golden_hour_forecast: {
        evening_golden_hour: '17:15 - 17:45',
        recommended_spot: 'Mirador de Salitral o Brasil de Mora',
      }
    };
  }

  async getDopplerRadar() {
    return await rainviewerClient.getDopplerFrames();
  }

  async getEnvironmentalIndices(lat = 9.9333, lng = -84.0833) {
    const data = await openMeteoClient.getForecast(lat, lng);
    const current = data.current || {};
    const temp = Number(current.temperature_2m ?? 22.0);
    const humidity = Number(current.relative_humidity_2m ?? 65);
    const uvIndex = Number(current.uv_index ?? 3.1);
    const rain = Number(current.precipitation ?? 0);
    const windSpeed = Number(current.wind_speed_10m ?? 12.0);
    const soilMoisture = Number(current.soil_moisture_0_to_1cm ?? 0.2);

    const asphaltTemp = parseFloat((temp + 1.4).toFixed(1));
    const mudRisk = soilMoisture > 0.4 ? 'high' : (soilMoisture > 0.25 ? 'moderate' : 'low');
    const dogPawBurnAlert = asphaltTemp >= 28;

    // Estima la ventana seca en minutos (0-60) usando precipitación actual y probabilidad horaria
    const probs = Array.isArray(data.hourly?.precipitation_probability)
      ? data.hourly.precipitation_probability
      : [];
    const nextHourProb = Number(probs[0] ?? 20);
    let dryWindowMinutes = 60;
    if (rain > 0.2) {
      dryWindowMinutes = Math.max(5, Math.round(15 - Math.min(10, rain * 3)));
    } else if (nextHourProb >= 70) {
      dryWindowMinutes = 15;
    } else if (nextHourProb >= 45) {
      dryWindowMinutes = 35;
    } else if (nextHourProb >= 25) {
      dryWindowMinutes = 50;
    }

    return {
      ambient_temperature_c: parseFloat(temp.toFixed(1)),
      asphalt_temperature_c: asphaltTemp,
      relative_humidity_pct: Math.round(humidity),
      uv_index: parseFloat(uvIndex.toFixed(1)),
      precipitation_mm: parseFloat(rain.toFixed(2)),
      wind_speed_kmh: parseFloat(windSpeed.toFixed(1)),
      dry_window_minutes: dryWindowMinutes,
      dog_paw_burn_alert: dogPawBurnAlert,
      mud_in_parks_risk: mudRisk,
      sahara_dust_pm10_ugm3: 18.5,
      volcanic_ash_hazard: 'none_calm',
      car_wash_index: rain > 1.0 ? 'do_not_wash' : 'great_day_to_wash',
      source: data.source || 'open_meteo_live',
    };
  }

  async getMarineHazards() {
    const quakes = await hazardsClient.getRecentEarthquakes();
    const marine = await hazardsClient.getMarineConditions();
    return {
      recent_earthquakes: quakes,
      marine_conditions: marine,
    };
  }
}

module.exports = new WeatherActivitiesService();

