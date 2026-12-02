# spend-guard

Freno genérico de gasto solo para servidor (`server-only` + `@upstash/redis`). Antes de cada llamada cara comprueba un interruptor de emergencia, el límite diario por dispositivo, el límite diario por red y el presupuesto diario global con reserva. Si Upstash no está configurado o no responde, falla cerrado (`guard_unavailable`).

## Cómo se usa

```ts
import {
  createUpstashStoreIfConfigured,
  getGuardHttpStatus,
  getGuardMessage,
  getNetworkHash,
  getOrCreateDeviceId,
  getSpendGuardConfig,
  safeCheckAndReserve,
} from "@/lib/spend-guard";

const config = getSpendGuardConfig();
const store = createUpstashStoreIfConfigured(config);
const { deviceId } = getOrCreateDeviceId(request);
const networkHash = getNetworkHash(request, config.ipSalt);

const check = await safeCheckAndReserve(store, config, {
  deviceId,
  networkHash,
});

if (!check.allowed) {
  const reason = check.reason ?? "guard_unavailable";
  return Response.json(
    { error: getGuardMessage(reason), reason },
    { status: getGuardHttpStatus(reason) }
  );
}

// Ejecutar la llamada a la IA y luego ajustar el gasto real:
await store?.settle({
  reservedUsd: config.reserveUsd,
  actualUsd: totalCostUsd,
  keepReservation: hadTimeout,
});
```

## Variables de entorno

Todas se leen solo en el servidor y nunca se exponen al navegador.

| Variable | Por defecto | Qué controla |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` | (obligatoria; respaldo `KV_REST_API_URL`) | URL REST de Upstash Redis |
| `UPSTASH_REDIS_REST_TOKEN` | (obligatoria; respaldo `KV_REST_API_TOKEN`) | Token REST de Upstash Redis |
| `SPEND_GUARD_DAILY_BUDGET_USD` | `2` | Presupuesto diario global en USD |
| `SPEND_GUARD_RESERVE_USD` | `0.012` | Reserva previa en USD antes de cada llamada |
| `SPEND_GUARD_DEVICE_DAILY_LIMIT` | `5` | Máximo de llamadas diarias por dispositivo |
| `SPEND_GUARD_NETWORK_DAILY_LIMIT` | `30` | Máximo de llamadas diarias por red |
| `SPEND_GUARD_IP_SALT` | sal fija en código | Sal para el hash SHA-256 de la IP |
| `SPEND_GUARD_TIMEZONE` | `America/Lima` | Zona horaria que define el cambio de día |

## Interruptor de emergencia

Para pausar todas las llamadas sin desplegar de nuevo:

- Abre la consola web de Upstash y entra a tu base de datos.
- En el Data Browser, crea la clave `phanix-kit:kill-switch` con valor `1`.
- Para reanudar el servicio, borra la clave `phanix-kit:kill-switch` (o cambia su valor).

## Aviso sobre límites

Borrar la cookie `phanix_device` reinicia el contador del dispositivo en el navegador, pero no salta el límite diario por red ni el presupuesto diario global.
