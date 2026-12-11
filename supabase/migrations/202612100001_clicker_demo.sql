-- Clicker: demo de viajes propios compartidos. No pagos ni reservas confirmadas.
-- Ejecutar una vez en Supabase Dashboard → SQL Editor y después supabase/seed.sql.
begin;

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid references auth.users(id) on delete cascade,
  driver_name text not null,
  origin text not null,
  destination text not null,
  departure_date date not null,
  departure_time time without time zone not null,
  seats integer not null,
  contribution numeric(8, 2) not null,
  vehicle text not null,
  meeting_point text not null,
  description text not null default '',
  is_demo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  constraint trips_demo_only check (is_demo = true),
  constraint trips_driver_or_system_example check (
    driver_id is not null or id in (
      'c11c0000-0000-4000-8000-000000000001'::uuid,
      'c11c0000-0000-4000-8000-000000000002'::uuid,
      'c11c0000-0000-4000-8000-000000000003'::uuid,
      'c11c0000-0000-4000-8000-000000000004'::uuid
    )
  ),
  constraint trips_driver_name_valid check (
    driver_name = btrim(driver_name) and char_length(driver_name) between 2 and 60
  ),
  constraint trips_origin_valid check (
    origin = btrim(origin) and char_length(origin) between 2 and 100
  ),
  constraint trips_destination_valid check (
    destination = btrim(destination) and char_length(destination) between 2 and 100
    and lower(origin) <> lower(destination)
  ),
  constraint trips_time_valid check (
    departure_time < time '24:00' and extract(second from departure_time) = 0
  ),
  constraint trips_seats_valid check (seats between 1 and 4),
  constraint trips_contribution_valid check (
    contribution >= 0 and contribution <= 999999.99 and contribution <> 'NaN'::numeric
  ),
  constraint trips_vehicle_valid check (
    vehicle = btrim(vehicle) and char_length(vehicle) between 2 and 100
  ),
  constraint trips_meeting_point_valid check (
    meeting_point = btrim(meeting_point) and char_length(meeting_point) between 3 and 160
  ),
  constraint trips_description_valid check (
    description = btrim(description) and char_length(description) <= 500
  )
);

create table public.ride_requests (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  passenger_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default statement_timestamp(),
  constraint ride_requests_status_valid check (status in ('pending', 'cancelled')),
  constraint ride_requests_trip_passenger_unique unique (trip_id, passenger_id)
);

create index trips_departure_idx on public.trips (departure_date, departure_time);
create index trips_driver_idx on public.trips (driver_id, created_at desc);
create index ride_requests_passenger_idx
  on public.ride_requests (passenger_id, created_at desc);

create function public.clicker_validate_trip_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  departure_at timestamptz;
begin
  departure_at := (new.departure_date + new.departure_time)
    at time zone 'America/El_Salvador';
  if departure_at <= statement_timestamp() then
    raise exception using errcode = 'P0001', message = 'CLICKER_TRIP_DEPARTED';
  end if;
  if departure_at > statement_timestamp() + interval '365 days' then
    raise exception using errcode = 'P0001', message = 'CLICKER_DEPARTURE_TOO_FAR';
  end if;
  -- El reloj del servidor es la fuente de created_at, no el navegador.
  new.created_at := statement_timestamp();
  return new;
end;
$$;

create trigger clicker_trip_insert_guard
before insert on public.trips
for each row execute function public.clicker_validate_trip_insert();

create function public.clicker_validate_request_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  requested_trip public.trips%rowtype;
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id
      or new.trip_id is distinct from old.trip_id
      or new.passenger_id is distinct from old.passenger_id
      or new.created_at is distinct from old.created_at then
      raise exception using errcode = 'P0001', message = 'CLICKER_REQUEST_IMMUTABLE';
    end if;
  else
    if new.status is distinct from 'pending' then
      raise exception using errcode = 'P0001', message = 'CLICKER_REQUEST_STATUS';
    end if;
    new.created_at := statement_timestamp();
  end if;

  if new.status is null or new.status not in ('pending', 'cancelled') then
    raise exception using errcode = 'P0001', message = 'CLICKER_REQUEST_STATUS';
  end if;

  -- Cancelar sigue siendo posible después de la salida.
  -- Reenviar una solicitud cancelada vuelve a validar el viaje en el servidor.
  if new.status = 'pending' then
    select * into requested_trip from public.trips where id = new.trip_id;
    if not found or not requested_trip.is_demo then
      raise exception using errcode = 'P0001', message = 'CLICKER_TRIP_UNAVAILABLE';
    end if;
    if requested_trip.driver_id = new.passenger_id then
      raise exception using errcode = 'P0001', message = 'CLICKER_OWN_TRIP';
    end if;
    if requested_trip.seats < 1 then
      raise exception using errcode = 'P0001', message = 'CLICKER_NO_SEATS';
    end if;
    if (requested_trip.departure_date + requested_trip.departure_time)
      at time zone 'America/El_Salvador' <= statement_timestamp() then
      raise exception using errcode = 'P0001', message = 'CLICKER_TRIP_DEPARTED';
    end if;
  end if;

  -- Intencionalmente NO descuenta asientos: pending no es una reserva.
  return new;
end;
$$;

create trigger clicker_request_write_guard
before insert or update on public.ride_requests
for each row execute function public.clicker_validate_request_write();

alter table public.trips enable row level security;
alter table public.ride_requests enable row level security;

-- Solo los cuatro ejemplos ficticios son legibles sin sesión.
create policy trips_public_system_examples
on public.trips for select to anon
using (is_demo and driver_id is null);

-- Los usuarios anónimos de Auth usan el rol authenticated.
create policy trips_authenticated_read
on public.trips for select to authenticated
using (is_demo);

create policy trips_insert_own
on public.trips for insert to authenticated
with check (
  (select auth.uid()) is not null
  and driver_id = (select auth.uid())
  and is_demo
);

create policy requests_read_participant
on public.ride_requests for select to authenticated
using (
  passenger_id = (select auth.uid())
  or exists (
    select 1 from public.trips
    where trips.id = ride_requests.trip_id
      and trips.driver_id = (select auth.uid())
  )
);

create policy requests_insert_own_pending
on public.ride_requests for insert to authenticated
with check (
  passenger_id = (select auth.uid())
  and status = 'pending'
  and exists (
    select 1 from public.trips
    where trips.id = ride_requests.trip_id
      and trips.is_demo
      and trips.driver_id is distinct from (select auth.uid())
      and trips.seats >= 1
      and (trips.departure_date + trips.departure_time)
        at time zone 'America/El_Salvador' > statement_timestamp()
  )
);

create policy requests_update_own_status
on public.ride_requests for update to authenticated
using (passenger_id = (select auth.uid()))
with check (
  passenger_id = (select auth.uid())
  and status in ('pending', 'cancelled')
);

-- La RLS no protege columnas por sí sola. No conceder UPDATE de toda la tabla.
revoke all on public.trips, public.ride_requests from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.trips to anon, authenticated;
grant insert (
  driver_id, driver_name, origin, destination, departure_date, departure_time,
  seats, contribution, vehicle, meeting_point, description, is_demo
) on public.trips to authenticated;
grant select on public.ride_requests to authenticated;
grant insert (trip_id, passenger_id, status) on public.ride_requests to authenticated;
grant update (status) on public.ride_requests to authenticated;

-- Son funciones de trigger, no endpoints RPC públicos.
revoke all on function public.clicker_validate_trip_insert()
  from public, anon, authenticated;
revoke all on function public.clicker_validate_request_write()
  from public, anon, authenticated;

comment on table public.trips is
  'Viajes ficticios de Clicker; is_demo siempre true. Alias públicos, sin verificación de identidad.';
comment on table public.ride_requests is
  'Solicitudes pendientes/canceladas. No reservas, aceptación, cobros ni descuento de asientos.';

commit;
