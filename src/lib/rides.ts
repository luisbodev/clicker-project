import type { ConnectionMode, RideRequest, Trip, TripInput } from "@/lib/types";
import { configuredConnectionMode, readPublicSupabaseEnvironment } from "./config";
import type { RideRequestRow, TripRow } from "./database";
import { explainSupabaseError } from "./errors";
import {
  cancelLocalRequest,
  getLocalMyTrips,
  getLocalRequests,
  getLocalSessionId,
  getLocalTrips,
  publishLocalTrip,
  requestLocalSeat,
} from "./local-store";
import { getSupabaseClient, getSupabaseSessionId } from "./supabase";
import {
  assertRequestableTrip,
  assertUuid,
  driverInitials,
  isUpcomingTrip,
  projectDate,
  validateTripInput,
} from "./validation";

export { DEMO_COMMISSION } from "./constants";

function mapTrip(row: TripRow): Trip {
  return {
    id: row.id,
    driverId: row.driver_id,
    driverName: row.driver_name,
    driverInitials: driverInitials(row.driver_name),
    origin: row.origin,
    destination: row.destination,
    departureDate: row.departure_date,
    departureTime: row.departure_time.slice(0, 5),
    seats: row.seats,
    contribution: Number(row.contribution),
    vehicle: row.vehicle,
    meetingPoint: row.meeting_point,
    description: row.description,
    isDemo: row.is_demo,
    createdAt: row.created_at,
  };
}

function mapRequest(row: RideRequestRow, trip?: Trip): RideRequest {
  return {
    id: row.id,
    tripId: row.trip_id,
    passengerId: row.passenger_id,
    status: row.status,
    createdAt: row.created_at,
    ...(trip ? { trip } : {}),
  };
}

/** Indica el backend seleccionado; no afirma que ya se verificó una conexión. */
export function getConnectionMode(): ConnectionMode {
  return configuredConnectionMode(readPublicSupabaseEnvironment());
}

export async function getCurrentSessionId(): Promise<string> {
  return getConnectionMode() === "local"
    ? getLocalSessionId()
    : getSupabaseSessionId();
}

export async function getTrips(): Promise<Trip[]> {
  if (getConnectionMode() === "local") return getLocalTrips();
  const client = getSupabaseClient();
  await getSupabaseSessionId();
  const { data, error } = await client
    .from("trips")
    .select("*")
    .gte("departure_date", projectDate())
    .order("departure_date", { ascending: true })
    .order("departure_time", { ascending: true });
  if (error) throw explainSupabaseError(error, "No se pudieron cargar los viajes.");
  const now = new Date();
  return data.map(mapTrip).filter((trip) => isUpcomingTrip(trip, now));
}

export async function publishTrip(input: TripInput, expectedUserId?: string): Promise<Trip> {
  const validated = validateTripInput(input);
  if (getConnectionMode() === "local") return publishLocalTrip(validated);
  const client = getSupabaseClient();
  const driverId = await getSupabaseSessionId(expectedUserId);
  const { data, error } = await client
    .from("trips")
    .insert({
      driver_id: driverId,
      driver_name: validated.driverName,
      origin: validated.origin,
      destination: validated.destination,
      departure_date: validated.departureDate,
      departure_time: validated.departureTime,
      seats: validated.seats,
      contribution: validated.contribution,
      vehicle: validated.vehicle,
      meeting_point: validated.meetingPoint,
      description: validated.description,
      is_demo: true,
    })
    .select("*")
    .single();
  if (error) throw explainSupabaseError(error, "No pudimos confirmar la publicación del viaje.");
  return mapTrip(data);
}

export async function requestSeat(tripId: string, expectedUserId?: string): Promise<RideRequest> {
  assertUuid(tripId, "El identificador del viaje");
  if (getConnectionMode() === "local") return requestLocalSeat(tripId);
  const client = getSupabaseClient();
  const passengerId = await getSupabaseSessionId(expectedUserId);
  const { data: row, error: tripError } = await client
    .from("trips")
    .select("*")
    .eq("id", tripId)
    .maybeSingle();
  if (tripError) throw explainSupabaseError(tripError, "No se pudo comprobar el viaje.");
  if (!row) throw new Error("Este viaje ya no está disponible. Actualiza la lista.");
  const trip = mapTrip(row);
  assertRequestableTrip(trip, passengerId);

  const { data: existing, error: existingError } = await client
    .from("ride_requests")
    .select("*")
    .eq("trip_id", tripId)
    .eq("passenger_id", passengerId)
    .maybeSingle();
  if (existingError) {
    throw explainSupabaseError(existingError, "No se pudo comprobar tu solicitud.");
  }
  if (existing?.status === "pending") {
    throw new Error("Ya tienes una solicitud pendiente para este viaje. Revisa Mis solicitudes.");
  }

  if (existing) {
    const { data, error } = await client
      .from("ride_requests")
      .update({ status: "pending" })
      .eq("id", existing.id)
      .eq("passenger_id", passengerId)
      .eq("status", "cancelled")
      .select("*")
      .maybeSingle();
    if (error) throw explainSupabaseError(error, "No pudimos confirmar el reenvío de tu solicitud.");
    if (!data) {
      throw new Error("La solicitud cambió mientras la enviabas. Actualiza Mis solicitudes.");
    }
    return mapRequest(data, trip);
  }

  const { data, error } = await client
    .from("ride_requests")
    .insert({ trip_id: tripId, passenger_id: passengerId, status: "pending" })
    .select("*")
    .single();
  if (error) throw explainSupabaseError(error, "No pudimos confirmar el envío de tu solicitud.");
  return mapRequest(data, trip);
}

export async function getMyRequests(expectedUserId?: string): Promise<RideRequest[]> {
  if (getConnectionMode() === "local") return getLocalRequests();
  const client = getSupabaseClient();
  const passengerId = await getSupabaseSessionId(expectedUserId);
  const { data, error } = await client
    .from("ride_requests")
    .select("*, trip:trips(*)")
    .eq("passenger_id", passengerId)
    .order("created_at", { ascending: false });
  if (error) throw explainSupabaseError(error, "No se pudieron cargar tus solicitudes.");
  return data.map((row) => mapRequest(row, row.trip ? mapTrip(row.trip) : undefined));
}

export async function getMyTrips(expectedUserId?: string): Promise<Trip[]> {
  if (getConnectionMode() === "local") return getLocalMyTrips();
  const client = getSupabaseClient();
  const driverId = await getSupabaseSessionId(expectedUserId);
  const { data, error } = await client
    .from("trips")
    .select("*")
    .eq("driver_id", driverId)
    .order("departure_date", { ascending: false })
    .order("departure_time", { ascending: false });
  if (error) throw explainSupabaseError(error, "No se pudieron cargar tus viajes.");
  return data.map(mapTrip);
}

export async function cancelRequest(requestId: string, expectedUserId?: string): Promise<void> {
  assertUuid(requestId, "El identificador de la solicitud");
  if (getConnectionMode() === "local") {
    cancelLocalRequest(requestId);
    return;
  }
  const client = getSupabaseClient();
  const passengerId = await getSupabaseSessionId(expectedUserId);
  const { data, error } = await client
    .from("ride_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("passenger_id", passengerId)
    .select("id")
    .maybeSingle();
  if (error) throw explainSupabaseError(error, "No pudimos confirmar la cancelación.");
  if (!data) {
    throw new Error("No encontramos esa solicitud en tu sesión. Actualiza Mis solicitudes.");
  }
}
