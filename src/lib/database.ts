export type TripRow = {
  id: string;
  driver_id: string | null;
  driver_name: string;
  origin: string;
  destination: string;
  departure_date: string;
  departure_time: string;
  seats: number;
  contribution: number;
  vehicle: string;
  meeting_point: string;
  description: string;
  is_demo: boolean;
  created_at: string;
};

export type RideRequestRow = {
  id: string;
  trip_id: string;
  passenger_id: string;
  status: "pending" | "cancelled";
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      trips: {
        Row: TripRow;
        Insert: {
          driver_id: string;
          driver_name: string;
          origin: string;
          destination: string;
          departure_date: string;
          departure_time: string;
          seats: number;
          contribution: number;
          vehicle: string;
          meeting_point: string;
          description: string;
          is_demo?: boolean;
        };
        Update: never;
        Relationships: [];
      };
      ride_requests: {
        Row: RideRequestRow;
        Insert: {
          trip_id: string;
          passenger_id: string;
          status?: "pending";
        };
        Update: { status?: "pending" | "cancelled" };
        Relationships: [
          {
            foreignKeyName: "ride_requests_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
