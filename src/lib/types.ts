export type ConnectionMode = "supabase" | "local";

export type Trip = {
  id: string;
  driverId: string | null;
  driverName: string;
  driverInitials: string;
  origin: string;
  destination: string;
  departureDate: string;
  departureTime: string;
  seats: number;
  contribution: number;
  vehicle: string;
  meetingPoint: string;
  description: string;
  isDemo: boolean;
  createdAt: string;
};

export type TripInput = Pick<
  Trip,
  | "driverName"
  | "origin"
  | "destination"
  | "departureDate"
  | "departureTime"
  | "seats"
  | "contribution"
  | "vehicle"
  | "meetingPoint"
  | "description"
>;

export type RideRequest = {
  id: string;
  tripId: string;
  passengerId: string;
  status: "pending" | "cancelled";
  createdAt: string;
  trip?: Trip;
};
