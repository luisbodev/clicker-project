-- Ejecutar DESPUÉS de migrations/202612100001_clicker_demo.sql.
-- Alias, vehículos, puntos de encuentro y precios completamente ficticios.
-- Fechas relativas a El Salvador, no a la zona horaria del SQL Editor.
begin;

insert into public.trips as existing (
  id, driver_id, driver_name, origin, destination, departure_date,
  departure_time, seats, contribution, vehicle, meeting_point, description, is_demo
)
values
(
  'c11c0000-0000-4000-8000-000000000001', null, 'Andrea M.',
  'Lourdes', 'San Salvador',
  (statement_timestamp() at time zone 'America/El_Salvador')::date + 1,
  '07:15', 3, 2.50, 'Toyota Corolla · Marfil',
  'Plaza de encuentro de Lourdes · punto ficticio',
  'Ejemplo de un trayecto al trabajo, con espacio para una mochila. Alias, vehículo y aporte ficticios; no es una reserva real.',
  true
),
(
  'c11c0000-0000-4000-8000-000000000002', null, 'Diego R.',
  'Lourdes', 'San Salvador',
  (statement_timestamp() at time zone 'America/El_Salvador')::date + 1,
  '08:00', 2, 3.00, 'Kia Rio · Azul',
  'Café de encuentro de Lourdes · punto ficticio',
  'Ejemplo de un viaje propio hacia la ciudad, para compartir conversación y camino. Publicación ficticia de demostración.',
  true
),
(
  'c11c0000-0000-4000-8000-000000000003', null, 'Valeria C.',
  'San Salvador', 'Lourdes',
  (statement_timestamp() at time zone 'America/El_Salvador')::date + 1,
  '17:30', 3, 2.75, 'Hyundai Accent · Plata',
  'Plaza de encuentro de San Salvador · punto ficticio',
  'Ejemplo del regreso a Lourdes al terminar la jornada. Los datos y el aporte son ilustrativos; no se cobra nada.',
  true
),
(
  'c11c0000-0000-4000-8000-000000000004', null, 'Mateo G.',
  'Lourdes', 'San Salvador',
  (statement_timestamp() at time zone 'America/El_Salvador')::date + 2,
  '06:45', 1, 2.00, 'Suzuki Swift · Rojo',
  'Parque de encuentro de Lourdes · punto ficticio',
  'Ejemplo de una salida temprana con un asiento publicado. Solicitar deja el estado pendiente, sin confirmar disponibilidad.',
  true
)
on conflict (id) do update
set departure_date = excluded.departure_date,
    departure_time = excluded.departure_time
where existing.driver_id is null
  and not exists (
    select 1 from public.ride_requests where trip_id = existing.id
  );

-- Volver a ejecutar renueva únicamente ejemplos sin ninguna solicitud.
-- Nunca cambia el horario de un viaje que alguien ya solicitó/canceló.
commit;
