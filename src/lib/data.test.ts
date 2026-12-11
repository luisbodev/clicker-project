import assert from "node:assert/strict";
import test from "node:test";
import type { TripInput } from "@/lib/types";
import { configuredConnectionMode, resolveSupabaseConfig } from "./config";
import { createDemoTrips } from "./demo-data";
import { explainSupabaseError } from "./errors";
import {
  cancelLocalRequest,
  getLocalMyTrips,
  getLocalRequests,
  getLocalSessionId,
  getLocalTrips,
  LOCAL_STORAGE_KEYS,
  publishLocalTrip,
  requestLocalSeat,
} from "./local-store";
import {
  assertRequestableTrip,
  departureTimestamp,
  isValidDate,
  projectDate,
  validateTripInput,
} from "./validation";

const NOW = new Date("2026-12-10T05:30:00Z"); // 9 de diciembre, 23:30 en El Salvador.
const PUBLIC_KEY = `sb_publishable_${"a".repeat(32)}`;
const PROJECT_URL = "https://abcdefghijklmnopqrst.supabase.co";

function input(overrides: Partial<TripInput> = {}): TripInput {
  return {
    driverName: "  Alias Demo  ",
    origin: "Lourdes",
    destination: "San Salvador",
    departureDate: projectDate(NOW, 1),
    departureTime: "07:15",
    seats: 3,
    contribution: 2.5,
    vehicle: "Sedán de ejemplo",
    meetingPoint: "Plaza ficticia",
    description: "Solo una demostración.",
    ...overrides,
  };
}

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  failWrites = false;
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return Array.from(this.values.keys())[index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new Error("QuotaExceededError");
    this.values.set(key, value);
  }
}

function inBrowser(storage: MemoryStorage, run: () => void): void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage },
  });
  try {
    run();
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
}

test("El Salvador define el día y el instante sin depender de la zona del dispositivo", () => {
  assert.equal(projectDate(NOW), "2026-12-09");
  assert.equal(projectDate(NOW, 1), "2026-12-10");
  assert.equal(departureTimestamp("2026-12-10", "07:15"), Date.parse("2026-12-10T13:15:00Z"));
  assert.equal(isValidDate("2026-02-29"), false);
  assert.equal(isValidDate("2028-02-29"), true);
  assert.equal(isValidDate("2026-02-30"), false);
});

test("normaliza texto y no acepta campos de propiedad fuera del formulario", () => {
  const result = validateTripInput({ ...input(), driverId: "spoof" } as TripInput, NOW);
  assert.equal(result.driverName, "Alias Demo");
  assert.equal("driverId" in result, false);
  assert.equal(result.contribution, 2.5);
  assert.equal(validateTripInput(input({ contribution: 0 }), NOW).contribution, 0);
});

test("rechaza importes no finitos/negativos, precisión adicional y asientos inválidos", () => {
  for (const contribution of [NaN, Infinity, -1, 1.001, 1_000_000]) {
    assert.throws(() => validateTripInput(input({ contribution }), NOW), /aporte/);
  }
  for (const seats of [0, 5, 1.5, NaN]) {
    assert.throws(() => validateTripInput(input({ seats }), NOW), /asientos/);
  }
});

test("valida campos, ruta, calendario, salida pasada y horizonte máximo", () => {
  assert.throws(() => validateTripInput(input({ driverName: " " }), NOW), /alias/);
  assert.throws(() => validateTripInput(input({ destination: " lourdes " }), NOW), /diferentes/);
  assert.throws(() => validateTripInput(input({ departureDate: "2026-02-30" }), NOW), /fecha/);
  assert.throws(() => validateTripInput(input({ departureTime: "24:00" }), NOW), /hora/);
  assert.throws(() => validateTripInput(input({ departureDate: "2026-12-09" }), NOW), /futura/);
  assert.throws(() => validateTripInput(input({ departureDate: "2028-01-01" }), NOW), /365/);
  assert.throws(
    () => validateTripInput(input(), new Date("2026-12-10T13:15:00Z")),
    /futura/,
  );
});

test("configuración vacía/placeholders es LOCAL; una configuración parcial no cae a local", () => {
  assert.equal(resolveSupabaseConfig({}), null);
  assert.equal(configuredConnectionMode({}), "local");
  assert.equal(resolveSupabaseConfig({
    url: "https://TU_PROYECTO.supabase.co",
    publishableKey: "TU_CLAVE_PUBLICA",
  }), null);
  assert.equal(configuredConnectionMode({ url: PROJECT_URL }), "supabase");
  assert.throws(() => resolveSupabaseConfig({ url: PROJECT_URL }), /incompleta/);
});

test("acepta una clave pública con URL base y rechaza esquemas/rutas inválidos", () => {
  assert.deepEqual(
    resolveSupabaseConfig({ url: `${PROJECT_URL}/`, publishableKey: PUBLIC_KEY }),
    { url: PROJECT_URL, key: PUBLIC_KEY },
  );
  assert.equal(resolveSupabaseConfig({
    url: "http://127.0.0.1:54321", publishableKey: PUBLIC_KEY,
  })?.url, "http://127.0.0.1:54321");
  for (const url of [
    "http://abcdefghijklmnopqrst.supabase.co",
    `${PROJECT_URL}/rest/v1`,
    `${PROJECT_URL}?key=secret`,
    "https://supabase.co",
    "not-a-url",
  ]) {
    assert.throws(() => resolveSupabaseConfig({ url, publishableKey: PUBLIC_KEY }));
  }
});

test("rechaza claves secret/service_role; admite la alternativa JWT anon", () => {
  const jwt = (role: string) =>
    ["header", Buffer.from(JSON.stringify({ role })).toString("base64url"), "signature"].join(".");
  const anonKey = jwt("anon");
  assert.equal(resolveSupabaseConfig({ url: PROJECT_URL, anonKey })?.key, anonKey);
  assert.throws(
    () => resolveSupabaseConfig({ url: PROJECT_URL, anonKey: jwt("service_role") }),
    /service_role/,
  );
  assert.throws(
    () => resolveSupabaseConfig({ url: PROJECT_URL, publishableKey: "sb_secret_private", anonKey }),
    /service_role/,
  );
});

test("los errores de Auth, esquema, red y RLS son explícitos y en español", () => {
  assert.match(explainSupabaseError({ message: "Anonymous sign-ins are disabled" }).message, /desactivados/);
  assert.match(explainSupabaseError({ code: "PGRST205" }).message, /202612100001_clicker_demo.sql/);
  assert.match(explainSupabaseError({ code: "42501" }).message, /permisos/);
  assert.match(explainSupabaseError({ code: "23505" }).message, /solicitud/);
  assert.match(explainSupabaseError(new TypeError("Failed to fetch")).message, /No se ha cambiado al modo local/);
});

test("persiste sesión y ejemplos una sola vez; las fechas no se desplazan en cada recarga", () => {
  inBrowser(new MemoryStorage(), () => {
    assert.equal(getLocalSessionId(), getLocalSessionId());
    const initial = getLocalTrips(NOW);
    assert.equal(initial.length, 4);
    assert.ok(initial.every((trip) => trip.isDemo && trip.driverId === null));
    assert.deepEqual(getLocalTrips(NOW), initial);
    assert.equal(getLocalTrips(new Date("2026-12-20T12:00:00Z")).length, 0);
    assert.deepEqual(getLocalTrips(NOW), initial);
  });
});

test("solicita, impide duplicar, une el viaje, cancela y reenvía sin descontar asientos", () => {
  inBrowser(new MemoryStorage(), () => {
    const trip = getLocalTrips(NOW)[0];
    const request = requestLocalSeat(trip.id, NOW);
    assert.equal(request.status, "pending");
    assert.equal(request.trip?.id, trip.id);
    assert.throws(() => requestLocalSeat(trip.id, NOW), /pendiente/);
    assert.equal(getLocalRequests().length, 1);
    cancelLocalRequest(request.id);
    assert.equal(getLocalRequests()[0].status, "cancelled");
    const resumed = requestLocalSeat(trip.id, NOW);
    assert.equal(resumed.id, request.id);
    assert.equal(resumed.createdAt, request.createdAt);
    assert.equal(resumed.status, "pending");
    assert.equal(getLocalTrips(NOW).find((item) => item.id === trip.id)?.seats, trip.seats);
  });
});

test("publica un viaje propio persistente y rechaza autosolicitudes", () => {
  inBrowser(new MemoryStorage(), () => {
    const trip = publishLocalTrip(input(), NOW);
    assert.equal(trip.driverId, getLocalSessionId());
    assert.equal(trip.driverName, "Alias Demo");
    assert.equal(trip.isDemo, true);
    assert.equal(getLocalMyTrips()[0].id, trip.id);
    assert.throws(() => requestLocalSeat(trip.id, NOW), /propio viaje/);
  });
});

test("otra identidad no lee ni cancela la solicitud del pasajero", () => {
  const store = new MemoryStorage();
  inBrowser(store, () => {
    const request = requestLocalSeat(getLocalTrips(NOW)[0].id, NOW);
    store.setItem(LOCAL_STORAGE_KEYS.session, crypto.randomUUID());
    assert.deepEqual(getLocalRequests(), []);
    assert.throws(() => cancelLocalRequest(request.id), /tu sesión/);
  });
});

test("rechaza solicitudes sin asientos o con salida pasada", () => {
  const trip = createDemoTrips(NOW)[0];
  assert.throws(() => assertRequestableTrip({ ...trip, seats: 0 }, "passenger", NOW), /asientos/);
  assert.throws(
    () => assertRequestableTrip(trip, "passenger", new Date("2026-12-20T12:00:00Z")),
    /ya pasó/,
  );
});

test("un JSON corrupto o esquema inválido produce un error sin borrar datos", () => {
  for (const damaged of ['{"broken":', '{"version":1,"trips":"wrong","requests":[]}']) {
    const store = new MemoryStorage();
    store.setItem(LOCAL_STORAGE_KEYS.data, damaged);
    inBrowser(store, () => {
      assert.throws(() => getLocalTrips(NOW), /No se han borrado/);
      assert.equal(store.getItem(LOCAL_STORAGE_KEYS.data), damaged);
    });
  }
});

test("una cuota de almacenamiento agotada no aparenta publicar con éxito", () => {
  const store = new MemoryStorage();
  inBrowser(store, () => {
    getLocalTrips(NOW);
    const before = store.getItem(LOCAL_STORAGE_KEYS.data);
    store.failWrites = true;
    assert.throws(() => publishLocalTrip(input(), NOW), /almacenamiento local/);
    assert.equal(store.getItem(LOCAL_STORAGE_KEYS.data), before);
  });
});

test("las operaciones locales fallan de forma explícita fuera del navegador", () => {
  assert.throws(() => getLocalSessionId(), /navegador/);
});
