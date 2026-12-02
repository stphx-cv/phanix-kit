import "server-only";

import type { GuardDenyReason } from "./types";

export const GUARD_MESSAGES: Readonly<Record<GuardDenyReason, string>> = {
  kill_switch:
    "El análisis en vivo está pausado en este momento. Vuelve a intentarlo más tarde.",
  budget:
    "Por hoy se agotó el análisis en vivo. Vuelve a intentarlo mañana.",
  device_limit:
    "Llegaste al máximo de análisis de hoy en este dispositivo. Vuelve a intentarlo mañana.",
  network_limit:
    "Se llegó al máximo de análisis de hoy desde esta red. Vuelve a intentarlo mañana.",
  guard_unavailable:
    "El análisis en vivo no está disponible en este momento.",
};

export function getGuardMessage(reason: GuardDenyReason): string {
  return GUARD_MESSAGES[reason];
}
