import { useState, useEffect, useCallback } from 'react';
import { api } from '../shared/services/api-client';

const ESTADO_INICIAL = {
  temperaturaAsfalto: 23.2,
  temperaturaAmbiente: 22.0,
  ventanaSecaMinutos: 42,
  aforoAcusticoDb: 48,
  indiceUv: 3.1,
  humedadRelativa: 67,
  calidadAireIca: 24,
  nivelRiesgoAsfalto: "Seguro", // "Seguro" | "Precaución" | "Crítico"
  condicionClimatica: "Nubosidad parcial fresca",
  ultimaActualizacion: new Date().toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  estacionActiva: "Sensor San José Este - Estación Escalante Metropolitano",
  conectadoBackend: false,
  fuenteDatos: "local_fallback",
  cargando: true,
  error: null,
  hayDatos: true
};

/**
 * Hook para telemetría ambiental urbana en tiempo real (San José / GAM).
 * Sincroniza periódicamente con /api/weather/indices (Open-Meteo en backend)
 * y conserva respaldo local únicamente si el backend no responde.
 */
export function useTelemetria() {
  const [telemetria, setTelemetria] = useState(ESTADO_INICIAL);

  const sincronizarConBackend = useCallback(async () => {
    try {
      const data = await api.get('/weather/indices?lat=9.9333&lng=-84.0833');
      if (data && typeof data.asphalt_temperature_c === 'number') {
        const tempAsfalto = parseFloat(data.asphalt_temperature_c.toFixed(1));
        const tempAmbiente = typeof data.ambient_temperature_c === 'number'
          ? parseFloat(data.ambient_temperature_c.toFixed(1))
          : parseFloat((tempAsfalto - 1.4).toFixed(1));
        const humedad = typeof data.relative_humidity_pct === 'number'
          ? Math.min(100, Math.max(0, Math.round(data.relative_humidity_pct)))
          : null;
        const uv = typeof data.uv_index === 'number'
          ? parseFloat(Math.max(0, data.uv_index).toFixed(1))
          : null;
        const ventanaSeca = typeof data.dry_window_minutes === 'number'
          ? Math.min(60, Math.max(0, Math.round(data.dry_window_minutes)))
          : null;
        const icaEstimado = typeof data.sahara_dust_pm10_ugm3 === 'number'
          ? Math.max(10, Math.round(data.sahara_dust_pm10_ugm3 * 1.3))
          : null;

        setTelemetria(prev => ({
          ...prev,
          temperaturaAsfalto: tempAsfalto,
          temperaturaAmbiente: tempAmbiente,
          humedadRelativa: humedad ?? prev.humedadRelativa,
          indiceUv: uv ?? prev.indiceUv,
          ventanaSecaMinutos: ventanaSeca ?? prev.ventanaSecaMinutos,
          calidadAireIca: icaEstimado ?? prev.calidadAireIca,
          nivelRiesgoAsfalto: tempAsfalto >= 28 ? "Crítico" : (tempAsfalto >= 25 ? "Precaución" : "Seguro"),
          condicionClimatica: data.car_wash_index === 'do_not_wash' ? "Lluvia activa" : "Condición favorable",
          conectadoBackend: true,
          fuenteDatos: data.source || "open_meteo_live",
          cargando: false,
          error: null,
          hayDatos: true,
          ultimaActualizacion: new Date().toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        }));
      }
    } catch {
      setTelemetria(prev => ({
        ...prev,
        conectadoBackend: false,
        fuenteDatos: "local_fallback",
        cargando: false,
      }));
    }
  }, []);

  useEffect(() => {
    sincronizarConBackend();

    const syncTimer = setInterval(() => {
      sincronizarConBackend();
    }, 60000);

    return () => clearInterval(syncTimer);
  }, [sincronizarConBackend]);

  return telemetria;
}

