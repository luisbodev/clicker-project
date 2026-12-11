import type { RideRequest, Trip, TripInput } from "@/lib/types";
import { createDemoTrips, DEMO_TRIP_IDS } from "./demo-data";
import {
  assertRequestableTrip,
  assertUuid,
  driverInitials,
  isUpcomingTrip,
  isUuid,
  isValidDate,
  isValidTime,
  MAX_CONTRIBUTION,
  validateTripInput,
} from "./validation";

export const LOCAL_STORAGE_KEYS = {
  session: "clicker:v1:session",
  data: "clicker:v1:data",
} as const;

type StoredRequest = Omit<RideRequest, "trip">;
type LocalState = { version: 1; trips: Trip[]; requests: StoredRequest[] };

const unavailableStorage =
  "No se pudo acceder al almacenamiento local de Clicker. Permite el almacenamiento de este sitio y vuelve a intentar; no cierres el formulario.";
const corruptStorage =
  "Los datos locales de Clicker no se pudieron leer. No se han borrado. Conserva una copia de las claves clicker:v1:data y clicker:v1:session antes de restablecer la demo (consulta el README).";
const demoIds = new Set<string>(DEMO_TRIP_IDS);

function storage(): Storage {
  if (typeof window === "undefined") {
    throw new Error("Abre Clicker en un navegador para cargar o guardar los viajes.");
  }
  try {
    return window.localStorage;
  } catch {
    throw new Error(unavailableStorage);
  }
}

function readStorage(key: string): string | null {
  try {
    return storage().getItem(key);
  } catch (error) {
    if (typeof window === "undefined") throw error;
    throw new Error(unavailableStorage);
  }
}

function writeStorage(key: string, value: string): void {
  try {
    storage().setItem(key, value);
  } catch {
    throw new Error(unavailableStorage);
  }
}

function newId(): string {
  if (!globalThis.crypto?.randomUUID) {
    throw new Error(
      "Este navegador no puede crear una sesión segura. Abre la app mediante HTTPS o localhost en un navegador actualizado.",
    );
  }
  return globalThis.crypto.randomUUID();
}

export function getLocalSessionId(): string {
  const saved = readStorage(LOCAL_STORAGE_KEYS.session);
  if (saved !== null) {
    if (!isUuid(saved)) throw new Error(corruptStorage);
    return saved;
  }
  const id = newId();
  writeStorage(LOCAL_STORAGE_KEYS.session, id);
  return id;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStoredTrip(value: unknown): value is Trip {
  if (!isRecord(value)) return false;
  const textFields = [
    "driverName", "driverInitials", "origin", "destination", "vehicle",
    "meetingPoint", "description", "createdAt",
  ];
  return (
    isUuid(value.id) &&
    (isUuid(value.driverId) || (value.driverId === null && demoIds.has(value.id))) &&
    textFields.every((field) => typeof value[field] === "string") &&
    isValidDate(value.departureDate) &&
    isValidTime(value.departureTime) &&
    typeof value.seats === "number" &&
    Number.isInteger(value.seats) &&
    value.seats >= 1 &&
    value.seats <= 4 &&
    typeof value.contribution === "number" &&
    Number.isFinite(value.contribution) &&
    value.contribution >= 0 &&
    value.contribution <= MAX_CONTRIBUTION &&
    value.isDemo === true &&
    typeof value.createdAt === "string" &&
    Number.isFinite(Date.parse(value.createdAt))
  );
}

function isStoredRequest(value: unknown): value is StoredRequest {
  return (
    isRecord(value) &&
    isUuid(value.id) &&
    isUuid(value.tripId) &&
    isUuid(value.passengerId) &&
    ["pending", "cancelled"].includes(String(value.status)) &&
    typeof value.createdAt === "string" &&
    Number.isFinite(Date.parse(value.createdAt))
  );
}

function isLocalState(value: unknown): value is LocalState {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.trips) ||
    !Array.isArray(value.requests)
  ) return false;
  const trips = value.trips;
  const requests = value.requests;
  if (!trips.every(isStoredTrip) || !requests.every(isStoredRequest)) return false;
  const tripIds = new Set(trips.map((trip) => trip.id));
  const requestIds = new Set(requests.map((request) => request.id));
  const requestOwners = new Set(
    requests.map((request) => `${request.tripId}:${request.passengerId}`),
  );
  return (
    tripIds.size === trips.length &&
    requestIds.size === requests.length &&
    requestOwners.size === requests.length &&
    requests.every((request) => tripIds.has(request.tripId))
  );
}

function loadState(now = new Date()): LocalState {
  const saved = readStorage(LOCAL_STORAGE_KEYS.data);
  if (saved === null) {
    const initial: LocalState = {
      version: 1,
      trips: createDemoTrips(now),
      requests: [],
    };
    saveState(initial);
    return initial;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(saved);
  } catch {
    throw new Error(corruptStorage);
  }
  if (!isLocalState(parsed)) throw new Error(corruptStorage);
  return parsed;
}

function saveState(state: LocalState): void {
  // Un único documento evita guardar solicitudes y viajes parcialmente.
  writeStorage(LOCAL_STORAGE_KEYS.data, JSON.stringify(state));
}

function withTrip(request: StoredRequest, state: LocalState): RideRequest {
  return { ...request, trip: state.trips.find((trip) => trip.id === request.tripId) };
}

export function getLocalTrips(now = new Date()): Trip[] {
  getLocalSessionId();
  return loadState(now).trips
    .filter((trip) => isUpcomingTrip(trip, now))
    .sort((a, b) =>
      `${a.departureDate}T${a.departureTime}`.localeCompare(
        `${b.departureDate}T${b.departureTime}`,
      ),
    );
}

export function publishLocalTrip(input: TripInput, now = new Date()): Trip {
  const validated = validateTripInput(input, now);
  const driverId = getLocalSessionId();
  const state = loadState(now);
  const trip: Trip = {
    ...validated,
    id: newId(),
    driverId,
    driverInitials: driverInitials(validated.driverName),
    isDemo: true,
    createdAt: now.toISOString(),
  };
  state.trips.push(trip);
  saveState(state);
  return trip;
}

export function requestLocalSeat(tripId: string, now = new Date()): RideRequest {
  assertUuid(tripId, "El identificador del viaje");
  const passengerId = getLocalSessionId();
  const state = loadState(now);
  const trip = state.trips.find((candidate) => candidate.id === tripId);
  if (!trip) throw new Error("Este viaje ya no está disponible. Actualiza la lista.");
  assertRequestableTrip(trip, passengerId, now);

  const existing = state.requests.find(
    (request) => request.tripId === tripId && request.passengerId === passengerId,
  );
  if (existing?.status === "pending") {
    throw new Error("Ya tienes una solicitud pendiente para este viaje. Revisa Mis solicitudes.");
  }
  const request: StoredRequest = existing ?? {
    id: newId(),
    tripId,
    passengerId,
    status: "pending",
    createdAt: now.toISOString(),
  };
  request.status = "pending";
  if (!existing) state.requests.push(request);
  saveState(state);
  // Una solicitud no reserva ni descuenta asientos.
  return withTrip(request, state);
}

export function getLocalRequests(): RideRequest[] {
  const passengerId = getLocalSessionId();
  const state = loadState();
  return state.requests
    .filter((request) => request.passengerId === passengerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((request) => withTrip(request, state));
}

export function getLocalMyTrips(): Trip[] {
  const driverId = getLocalSessionId();
  return loadState().trips
    .filter((trip) => trip.driverId === driverId)
    .sort((a, b) =>
      `${b.departureDate}T${b.departureTime}`.localeCompare(
        `${a.departureDate}T${a.departureTime}`,
      ),
    );
}

export function cancelLocalRequest(requestId: string): void {
  assertUuid(requestId, "El identificador de la solicitud");
  const passengerId = getLocalSessionId();
  const state = loadState();
  const request = state.requests.find(
    (candidate) => candidate.id === requestId && candidate.passengerId === passengerId,
  );
  if (!request) {
    throw new Error("No encontramos esa solicitud en tu sesión. Actualiza Mis solicitudes.");
  }
  request.status = "cancelled";
  saveState(state);
}
