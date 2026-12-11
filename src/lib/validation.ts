import type { Trip, TripInput } from "@/lib/types";

export const PROJECT_TIME_ZONE = "America/El_Salvador";
export const MAX_CONTRIBUTION = 999_999.99;
export const MAX_ADVANCE_DAYS = 365;

const DAY_IN_MS = 86_400_000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function assertUuid(value: unknown, label: string): asserts value is string {
  if (!isUuid(value)) {
    throw new Error(`${label} no es válido. Actualiza la página e inténtalo otra vez.`);
  }
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** El Salvador usa UTC−06:00 todo el año; no depende de la zona del navegador. */
export function departureTimestamp(date: string, time: string): number {
  if (!isValidDate(date) || !isValidTime(time)) return Number.NaN;
  return Date.parse(`${date}T${time}:00-06:00`);
}

export function projectDate(now = new Date(), offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PROJECT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now.getTime() + offsetDays * DAY_IN_MS));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function driverInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase("es");
}

function textField(
  value: unknown,
  label: string,
  minLength: number,
  maxLength: number,
  multiline = false,
): string {
  if (typeof value !== "string") {
    throw new Error(`${label} debe ser texto.`);
  }

  const normalized = value.trim();
  const length = Array.from(normalized).length;
  if (length < minLength || length > maxLength) {
    throw new Error(
      `${label} debe tener entre ${minLength} y ${maxLength} caracteres.`,
    );
  }

  const hasControlCharacter = Array.from(normalized).some((character) => {
    const code = character.charCodeAt(0);
    if (multiline && (code === 9 || code === 10 || code === 13)) return false;
    return code < 32 || code === 127;
  });
  if (hasControlCharacter) {
    throw new Error(`${label} contiene caracteres no permitidos.`);
  }

  return normalized;
}

export function validateTripInput(input: TripInput, now = new Date()): TripInput {
  if (!input || typeof input !== "object") {
    throw new Error("Completa los datos del viaje.");
  }

  const driverName = textField(input.driverName, "El alias del conductor", 2, 60);
  const origin = textField(input.origin, "El origen", 2, 100);
  const destination = textField(input.destination, "El destino", 2, 100);
  const vehicle = textField(input.vehicle, "El vehículo", 2, 100);
  const meetingPoint = textField(input.meetingPoint, "El punto de encuentro", 3, 160);
  const description = textField(input.description, "La descripción", 0, 500, true);

  if (origin.toLocaleLowerCase("es") === destination.toLocaleLowerCase("es")) {
    throw new Error("El origen y el destino deben ser diferentes.");
  }
  if (!Number.isInteger(input.seats) || input.seats < 1 || input.seats > 4) {
    throw new Error("Publica entre 1 y 4 asientos.");
  }
  if (
    typeof input.contribution !== "number" ||
    !Number.isFinite(input.contribution) ||
    input.contribution < 0 ||
    input.contribution > MAX_CONTRIBUTION ||
    Math.abs(input.contribution * 100 - Math.round(input.contribution * 100)) > 0.000001
  ) {
    throw new Error(
      "El aporte de ejemplo debe ser un importe no negativo, con hasta dos decimales y menor de US$1,000,000.",
    );
  }
  if (!isValidDate(input.departureDate) || !isValidTime(input.departureTime)) {
    throw new Error("Elige una fecha válida y una hora en formato HH:mm.");
  }

  const departure = departureTimestamp(input.departureDate, input.departureTime);
  if (departure <= now.getTime()) {
    throw new Error("Elige una salida futura, en la hora de El Salvador.");
  }
  if (departure > now.getTime() + MAX_ADVANCE_DAYS * DAY_IN_MS) {
    throw new Error(`Publica una salida dentro de los próximos ${MAX_ADVANCE_DAYS} días.`);
  }

  // Se construye un objeto nuevo: nunca se aceptan id, driverId, isDemo o createdAt
  // proporcionados fuera del contrato del formulario.
  return {
    driverName,
    origin,
    destination,
    departureDate: input.departureDate,
    departureTime: input.departureTime,
    seats: input.seats,
    contribution: Math.round(input.contribution * 100) / 100,
    vehicle,
    meetingPoint,
    description,
  };
}

export function isUpcomingTrip(trip: Trip, now = new Date()): boolean {
  return departureTimestamp(trip.departureDate, trip.departureTime) > now.getTime();
}

export function assertRequestableTrip(
  trip: Trip,
  passengerId: string,
  now = new Date(),
): void {
  if (trip.driverId === passengerId) {
    throw new Error("No puedes solicitar un asiento en tu propio viaje.");
  }
  if (!trip.isDemo) {
    throw new Error("Esta versión solo admite viajes de demostración.");
  }
  if (!Number.isInteger(trip.seats) || trip.seats < 1) {
    throw new Error("Este viaje no tiene asientos publicados.");
  }
  if (!isUpcomingTrip(trip, now)) {
    throw new Error("La hora de salida de este viaje ya pasó. Busca otra salida.");
  }
}
