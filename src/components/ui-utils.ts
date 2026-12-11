import type { Trip } from "@/lib/types";
import { DEMO_COMMISSION } from "@/lib/constants";

export const SIMULATED_FEE = DEMO_COMMISSION;
export const SALVADOR_TIME_ZONE = "America/El_Salvador";

export const ROUTE_PLACES = [
  "Lourdes",
  "San Salvador",
  "Santa Tecla",
  "Antiguo Cuscatlán",
  "Ciudad Merliot",
  "Colón",
  "Santa Elena",
];

export type SearchFilters = {
  origin: string;
  destination: string;
  date: string;
  timeRange: "" | "morning" | "afternoon" | "evening";
};

export const INITIAL_FILTERS: SearchFilters = {
  origin: "Lourdes",
  destination: "San Salvador",
  date: "",
  timeRange: "",
};

export const EMPTY_FILTERS: SearchFilters = {
  origin: "",
  destination: "",
  date: "",
  timeRange: "",
};

export function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-SV")
    .trim();
}

export function salvadorDate(daysAhead = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SALVADOR_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (name: string) => parts.find((entry) => entry.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function formatDate(value: string, full = false) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00-06:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-SV", {
    timeZone: SALVADOR_TIME_ZONE,
    weekday: full ? "long" : "short",
    day: "numeric",
    month: full ? "long" : "short",
    ...(full ? { year: "numeric" as const } : {}),
  }).format(date);
}

export function formatTime(value: string) {
  const date = new Date(`2026-01-01T${value.slice(0, 5)}:00-06:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-SV", {
    timeZone: SALVADOR_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function money(value: number) {
  return `US$${new Intl.NumberFormat("es-SV", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function sortTrips(trips: Trip[]) {
  return [...trips].sort((a, b) =>
    `${a.departureDate}T${a.departureTime}`.localeCompare(
      `${b.departureDate}T${b.departureTime}`,
    ),
  );
}

export function matchesFilters(trip: Trip, filters: SearchFilters) {
  if (!normalizeText(trip.origin).includes(normalizeText(filters.origin))) return false;
  if (!normalizeText(trip.destination).includes(normalizeText(filters.destination))) {
    return false;
  }
  if (filters.date && trip.departureDate.slice(0, 10) !== filters.date) return false;
  const hour = Number(trip.departureTime.slice(0, 2));
  if (filters.timeRange === "morning" && hour >= 12) return false;
  if (filters.timeRange === "afternoon" && (hour < 12 || hour >= 18)) return false;
  if (filters.timeRange === "evening" && hour < 18) return false;
  return true;
}
