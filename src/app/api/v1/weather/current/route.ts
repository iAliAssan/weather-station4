/**
 * GET /api/v1/weather/current
 *
 * Current conditions measured by the local station (AHT20/BMP280),
 * plus station online status. Model (Open-Meteo) data is NOT merged
 * into this response — the UI requests forecasts separately so that
 * every value keeps a clear source label.
 */
import { apiFromError, apiOk } from "@/lib/api/response";
import { authenticateApiKey } from "@/lib/api/key-auth";
import { getCurrentReading, getPreviousReading } from "@/lib/services/weather";
import { getSettings } from "@/lib/services/settings";
import { API_PERMISSIONS, SENSOR_SOURCES } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await authenticateApiKey(
      req,
      API_PERMISSIONS.WEATHER_CURRENT_VIEW,
      false
    );

    const settings = await getSettings();
    const { reading, status } = await getCurrentReading();
    const prev = reading
      ? await getPreviousReading(reading.measuredAt)
      : null;

    return apiOk(
      {
        station: {
          deviceId: status.deviceId,
          name: status.deviceName,
          online: status.online,
          isTestDevice: status.isTestDevice,
          lastReadingAt: status.lastReadingAt?.toISOString() ?? null,
        },
        reading: reading
          ? {
              temperature: reading.temperature,
              humidity: reading.humidity,
              pressure: reading.pressure,
              measuredAt: reading.measuredAt.toISOString(),
              receivedAt: reading.receivedAt.toISOString(),
              units: { temperature: "°C", humidity: "%", pressure: "hPa" },
              sources: {
                temperature: SENSOR_SOURCES.TEMPERATURE,
                humidity: SENSOR_SOURCES.HUMIDITY,
                pressure: SENSOR_SOURCES.PRESSURE,
              },
              changes: prev
                ? {
                    temperature:
                      reading.temperature !== null && prev.temperature !== null
                        ? Number(
                            (reading.temperature - prev.temperature).toFixed(2)
                          )
                        : null,
                    humidity:
                      reading.humidity !== null && prev.humidity !== null
                        ? Number(
                            (reading.humidity - prev.humidity).toFixed(2)
                          )
                        : null,
                    pressure:
                      reading.pressure !== null && prev.pressure !== null
                        ? Number(
                            (reading.pressure - prev.pressure).toFixed(2)
                          )
                        : null,
                    comparedWith: prev.measuredAt.toISOString(),
                  }
                : null,
            }
          : null,
        message: reading
          ? undefined
          : "داده‌ای از ایستگاه محلی در دسترس نیست.",
      },
      {
        timezone: settings.stationTimezone,
        attribution: {
          temperature: `سنسور ${SENSOR_SOURCES.TEMPERATURE} ایستگاه محلی`,
          humidity: `سنسور ${SENSOR_SOURCES.HUMIDITY} ایستگاه محلی`,
          pressure: `سنسور ${SENSOR_SOURCES.PRESSURE} ایستگاه محلی`,
        },
      }
    );
  } catch (err) {
    return apiFromError(err);
  }
}
