import type { Trip } from "@/lib/types";
import { driverInitials, projectDate } from "./validation";

export const DEMO_TRIP_IDS = [
  "c11c0000-0000-4000-8000-000000000001",
  "c11c0000-0000-4000-8000-000000000002",
  "c11c0000-0000-4000-8000-000000000003",
  "c11c0000-0000-4000-8000-000000000004",
] as const;

/** Alias, vehículos, horarios y aportes ficticios; nunca reservas reales. */
export function createDemoTrips(now = new Date()): Trip[] {
  const examples = [
    {
      driverName: "Andrea M.",
      origin: "Lourdes",
      destination: "San Salvador",
      departureTime: "07:15",
      seats: 3,
      contribution: 2.5,
      vehicle: "Toyota Corolla · Marfil",
      meetingPoint: "Plaza de encuentro de Lourdes · punto ficticio",
      description:
        "Ejemplo de un trayecto al trabajo, con espacio para una mochila. Alias, vehículo y aporte ficticios; no es una reserva real.",
      dayOffset: 1,
    },
    {
      driverName: "Diego R.",
      origin: "Lourdes",
      destination: "San Salvador",
      departureTime: "08:00",
      seats: 2,
      contribution: 3,
      vehicle: "Kia Rio · Azul",
      meetingPoint: "Café de encuentro de Lourdes · punto ficticio",
      description:
        "Ejemplo de un viaje propio hacia la ciudad, para compartir conversación y camino. Publicación ficticia de demostración.",
      dayOffset: 1,
    },
    {
      driverName: "Valeria C.",
      origin: "San Salvador",
      destination: "Lourdes",
      departureTime: "17:30",
      seats: 3,
      contribution: 2.75,
      vehicle: "Hyundai Accent · Plata",
      meetingPoint: "Plaza de encuentro de San Salvador · punto ficticio",
      description:
        "Ejemplo del regreso a Lourdes al terminar la jornada. Los datos y el aporte son ilustrativos; no se cobra nada.",
      dayOffset: 1,
    },
    {
      driverName: "Mateo G.",
      origin: "Lourdes",
      destination: "San Salvador",
      departureTime: "06:45",
      seats: 1,
      contribution: 2,
      vehicle: "Suzuki Swift · Rojo",
      meetingPoint: "Parque de encuentro de Lourdes · punto ficticio",
      description:
        "Ejemplo de una salida temprana con un asiento publicado. Solicitar deja el estado pendiente, sin confirmar disponibilidad.",
      dayOffset: 2,
    },
  ];

  return examples.map(({ dayOffset, ...example }, index) => ({
    ...example,
    id: DEMO_TRIP_IDS[index],
    driverId: null,
    driverInitials: driverInitials(example.driverName),
    departureDate: projectDate(now, dayOffset),
    isDemo: true,
    createdAt: now.toISOString(),
  }));
}
