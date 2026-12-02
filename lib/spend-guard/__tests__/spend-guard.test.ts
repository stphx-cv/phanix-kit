import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  CHECK_AND_RESERVE_SCRIPT,
  KEY_TTL_SECONDS,
  KILL_SWITCH_KEY,
  MemoryGuardStore,
  SETTLE_SCRIPT,
  UpstashGuardStore,
  extractClientIp,
  getDayKey,
  getSpendGuardConfig,
  hashNetworkIp,
  microsToUsd,
  safeCheckAndReserve,
  usdToMicros,
  type SpendGuardConfig,
  type UpstashRedisClient,
} from "../index";

function makeConfig(
  overrides: Partial<SpendGuardConfig> = {}
): SpendGuardConfig {
  return {
    dailyBudgetUsd: 2,
    reserveUsd: 0.012,
    deviceDailyLimit: 5,
    networkDailyLimit: 30,
    ipSalt: "test-salt",
    timezone: "America/Lima",
    redisUrl: "",
    redisToken: "",
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("MemoryGuardStore", () => {
  it("permite hasta el límite del dispositivo y rechaza el siguiente con device_limit", async () => {
    const store = new MemoryGuardStore(
      makeConfig({ deviceDailyLimit: 3, networkDailyLimit: 20 })
    );
    const now = new Date("2026-12-01T15:00:00Z");

    for (let i = 1; i <= 3; i++) {
      const result = await store.checkAndReserve({
        deviceId: "dev-1",
        networkHash: "net-1",
        now,
      });
      expect(result.allowed).toBe(true);
      expect(result.deviceUsed).toBe(i);
      expect(result.deviceLimit).toBe(3);
      expect(result.reservationId).toBeTruthy();
    }

    const denied = await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("device_limit");
    expect(denied.deviceUsed).toBe(3);
    expect(denied.networkUsed).toBe(3);
    expect(denied.reservationId).toBeUndefined();
  });

  it("permite hasta el límite de la red y rechaza el siguiente con network_limit", async () => {
    const store = new MemoryGuardStore(
      makeConfig({ deviceDailyLimit: 10, networkDailyLimit: 2 })
    );
    const now = new Date("2026-12-01T15:00:00Z");

    const first = await store.checkAndReserve({
      deviceId: "dev-a",
      networkHash: "net-shared",
      now,
    });
    const second = await store.checkAndReserve({
      deviceId: "dev-b",
      networkHash: "net-shared",
      now,
    });
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(second.networkUsed).toBe(2);

    const denied = await store.checkAndReserve({
      deviceId: "dev-c",
      networkHash: "net-shared",
      now,
    });
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("network_limit");
    expect(denied.deviceUsed).toBe(0);
    expect(denied.networkUsed).toBe(2);
  });

  it("con presupuesto 0.05 y reserva 0.012 permite 4 y rechaza el quinto con budget", async () => {
    const store = new MemoryGuardStore(
      makeConfig({
        dailyBudgetUsd: 0.05,
        reserveUsd: 0.012,
        deviceDailyLimit: 10,
        networkDailyLimit: 20,
      })
    );
    const now = new Date("2026-12-01T15:00:00Z");

    for (let i = 1; i <= 4; i++) {
      const result = await store.checkAndReserve({
        deviceId: "dev-1",
        networkHash: "net-1",
        now,
      });
      expect(result.allowed).toBe(true);
      expect(result.spentUsd).toBeCloseTo(i * 0.012, 6);
    }

    const fifth = await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });
    expect(fifth.allowed).toBe(false);
    expect(fifth.reason).toBe("budget");
    expect(fifth.spentUsd).toBeCloseTo(0.048, 6);
    expect(fifth.deviceUsed).toBe(4);
    expect(fifth.networkUsed).toBe(4);
  });

  it("un rechazo no suma a ningún contador", async () => {
    const store = new MemoryGuardStore(
      makeConfig({
        dailyBudgetUsd: 0.02,
        reserveUsd: 0.012,
        deviceDailyLimit: 5,
        networkDailyLimit: 10,
      })
    );
    const now = new Date("2026-12-01T15:00:00Z");

    const ok = await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });
    expect(ok.allowed).toBe(true);

    // Segundo intento excede el presupuesto (0.012 + 0.012 > 0.02)
    const denied1 = await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });
    const denied2 = await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });

    expect(denied1.allowed).toBe(false);
    expect(denied2.allowed).toBe(false);
    expect(denied2.deviceUsed).toBe(1);
    expect(denied2.networkUsed).toBe(1);
    expect(denied2.spentUsd).toBeCloseTo(0.012, 6);
  });

  it("el interruptor de emergencia bloquea todo con kill_switch", async () => {
    const store = new MemoryGuardStore(makeConfig());
    const now = new Date("2026-12-01T15:00:00Z");

    expect(await store.isKillSwitchOn()).toBe(false);
    store.setKillSwitch(true);
    expect(await store.isKillSwitchOn()).toBe(true);

    const denied = await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("kill_switch");
    expect(denied.deviceUsed).toBe(0);
    expect(denied.networkUsed).toBe(0);
    expect(denied.spentUsd).toBe(0);
  });

  it("settle devuelve la diferencia, no baja de 0 y con keepReservation no devuelve nada", async () => {
    const store = new MemoryGuardStore(makeConfig({ reserveUsd: 0.012 }));
    const now = new Date("2026-12-01T15:00:00Z");

    await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });
    expect(store.getSpentUsd(now)).toBeCloseTo(0.012, 6);

    // Gasto real menor a la reserva: devuelve la diferencia (0.012 -> 0.004)
    const afterRefund = await store.settle({
      reservedUsd: 0.012,
      actualUsd: 0.004,
      keepReservation: false,
      now,
    });
    expect(afterRefund).toBeCloseTo(0.004, 6);

    // Con keepReservation=true no devuelve nada de la reserva
    await store.checkAndReserve({
      deviceId: "dev-1",
      networkHash: "net-1",
      now,
    });
    expect(store.getSpentUsd(now)).toBeCloseTo(0.016, 6);

    const afterKeep = await store.settle({
      reservedUsd: 0.012,
      actualUsd: 0,
      keepReservation: true,
      now,
    });
    expect(afterKeep).toBeCloseTo(0.016, 6);

    // Nunca baja de 0 aunque la reserva a devolver sea mayor que el acumulado
    const clamped = await store.settle({
      reservedUsd: 1,
      actualUsd: 0,
      keepReservation: false,
      now,
    });
    expect(clamped).toBe(0);
  });
});

describe("día en zona horaria de Lima y utilidades", () => {
  it("el día cambia a medianoche de Lima y no a medianoche UTC", () => {
    // 2026-12-02T04:30:00Z son las 23:30 del 2026-12-01 en Lima (UTC-5)
    expect(getDayKey(new Date("2026-12-02T04:30:00Z"), "America/Lima")).toBe(
      "2026-12-01"
    );
    // 2026-12-02T05:00:00Z son las 00:00 del 2026-12-02 en Lima (UTC-5)
    expect(getDayKey(new Date("2026-12-02T05:00:00Z"), "America/Lima")).toBe(
      "2026-12-02"
    );
  });

  it("el hash de la IP no contiene la IP y es determinista para la misma IP y sal", () => {
    const ip = "203.0.113.42";
    const hashA = hashNetworkIp(ip, "sal-secreta");
    const hashB = hashNetworkIp(ip, "sal-secreta");
    const hashOtherSalt = hashNetworkIp(ip, "otra-sal");

    expect(hashA).toBe(hashB);
    expect(hashA).not.toBe(hashOtherSalt);
    expect(hashA).not.toContain(ip);
    expect(hashA).toMatch(/^[a-f0-9]{64}$/);
  });

  it("extrae la primera IP de x-forwarded-for, respalda con x-real-ip y cae en unknown", () => {
    expect(
      extractClientIp(
        new Headers({ "x-forwarded-for": "198.51.100.10, 10.0.0.1" })
      )
    ).toBe("198.51.100.10");
    expect(
      extractClientIp(new Headers({ "x-real-ip": "198.51.100.20" }))
    ).toBe("198.51.100.20");
    expect(extractClientIp(new Headers())).toBe("unknown");
  });

  it("convierte dólares a microdólares enteros y viceversa sin errores de redondeo", () => {
    expect(usdToMicros(0.012)).toBe(12_000);
    expect(usdToMicros(2)).toBe(2_000_000);
    expect(microsToUsd(12_000)).toBe(0.012);
  });

  it("lee KV_REST_API_* como respaldo cuando faltan UPSTASH_REDIS_REST_*", () => {
    const config = getSpendGuardConfig({
      KV_REST_API_URL: "https://kv.example.test",
      KV_REST_API_TOKEN: "kv-token",
    });
    expect(config.redisUrl).toBe("https://kv.example.test");
    expect(config.redisToken).toBe("kv-token");
  });
});

describe("UpstashGuardStore", () => {
  it("llama a eval con el script, las claves y los argumentos esperados", async () => {
    const evalMock = vi.fn().mockResolvedValue(["ok", 1, 2, 12_000]);
    const getMock = vi.fn().mockResolvedValue("1");
    const fakeRedis: UpstashRedisClient = {
      eval: evalMock,
      get: getMock,
    };

    const config = makeConfig({
      dailyBudgetUsd: 2,
      reserveUsd: 0.012,
      deviceDailyLimit: 5,
      networkDailyLimit: 30,
      timezone: "America/Lima",
      redisUrl: "https://redis.example.test",
      redisToken: "token",
    });

    const store = new UpstashGuardStore(config, fakeRedis);
    const now = new Date("2026-12-02T04:30:00Z"); // 2026-12-01 en Lima

    const result = await store.checkAndReserve({
      deviceId: "dev-xyz",
      networkHash: "hash-abc",
      now,
    });

    expect(evalMock).toHaveBeenCalledWith(
      CHECK_AND_RESERVE_SCRIPT,
      [
        KILL_SWITCH_KEY,
        "phanix-kit:device:dev-xyz:2026-12-01",
        "phanix-kit:network:hash-abc:2026-12-01",
        "phanix-kit:spend:2026-12-01",
      ],
      [5, 30, 2_000_000, 12_000, KEY_TTL_SECONDS]
    );
    expect(result.allowed).toBe(true);
    expect(result.deviceUsed).toBe(1);
    expect(result.networkUsed).toBe(2);
    expect(result.spentUsd).toBe(0.012);
    expect(result.reservationId).toBeTruthy();

    evalMock.mockResolvedValueOnce(4_000);
    const settled = await store.settle({
      reservedUsd: 0.012,
      actualUsd: 0.004,
      keepReservation: false,
      now,
    });
    expect(evalMock).toHaveBeenLastCalledWith(
      SETTLE_SCRIPT,
      ["phanix-kit:spend:2026-12-01"],
      [-8_000, KEY_TTL_SECONDS]
    );
    expect(settled).toBe(0.004);

    expect(await store.isKillSwitchOn()).toBe(true);
    expect(getMock).toHaveBeenCalledWith(KILL_SWITCH_KEY);
  });

  it("falla cerrado con guard_unavailable si el cliente de Upstash lanza un error", async () => {
    const fakeRedis: UpstashRedisClient = {
      eval: vi.fn().mockRejectedValue(new Error("connection failed")),
      get: vi.fn(),
    };
    const config = makeConfig({
      redisUrl: "https://redis.example.test",
      redisToken: "token",
    });
    const store = new UpstashGuardStore(config, fakeRedis);

    const result = await safeCheckAndReserve(store, config, {
      deviceId: "dev-1",
      networkHash: "net-1",
    });
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("guard_unavailable");
  });
});

describe("POST /api/analyze sin credenciales de Upstash", () => {
  it("no llama a la IA y responde 503 con guard_unavailable", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("KV_REST_API_URL", "");
    vi.stubEnv("KV_REST_API_TOKEN", "");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    const { POST } = await import("../../../app/api/analyze/route");

    const formData = new FormData();
    const fakePhoto = new File([new Uint8Array([0xff, 0xd8, 0xff])], "test.jpg", {
      type: "image/jpeg",
    });
    formData.append("photo", fakePhoto);

    const request = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: formData,
    });

    const response = await POST(request);
    const body = (await response.json()) as {
      error: string;
      reason: string;
      guard: {
        deviceUsed: number;
        deviceLimit: number;
        networkUsed: number;
        networkLimit: number;
        spentUsd: number;
        budgetUsd: number;
      };
    };

    expect(response.status).toBe(503);
    expect(body.reason).toBe("guard_unavailable");
    expect(body.error).toBe(
      "El análisis en vivo no está disponible en este momento."
    );
    expect(body.guard).toEqual({
      deviceUsed: 0,
      deviceLimit: 5,
      networkUsed: 0,
      networkLimit: 30,
      spentUsd: 0,
      budgetUsd: 2,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalledWith(
      JSON.stringify({
        guard: "guard_unavailable",
        spentUsd: 0,
        budgetUsd: 2,
      })
    );
  });
});
