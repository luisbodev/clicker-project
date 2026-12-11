"use client";

import { Armchair, ArrowUpRight, CalendarDays, CarFront } from "lucide-react";
import type { Trip } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, formatTime, money } from "./ui-utils";

export default function TripCard({
  trip,
  index = 0,
  onSelect,
}: {
  trip: Trip;
  index?: number;
  onSelect: (trip: Trip) => void;
}) {
  return (
    <Card className="trip-card" role="article">
      <div className="trip-card-heading">
        <span className="trip-date"><CalendarDays size={15} aria-hidden="true" />{formatDate(trip.departureDate)}</span>
        <Badge variant="secondary" className="example-tag">Ejemplo</Badge>
      </div>
      <div className="trip-departure">
        <div><span className="field-kicker">SALIDA</span><p>{formatTime(trip.departureTime)}</p></div>
        <span className="seats-pill"><Armchair size={15} aria-hidden="true" /> {trip.seats} {trip.seats === 1 ? "asiento" : "asientos"}</span>
      </div>
      <h3 className="trip-stops">
        <span className="trip-stop"><span className="stop-dot" /><span>{trip.origin}</span></span>
        <span className="trip-stop"><span className="stop-dot stop-dot-destination" /><span>{trip.destination}</span></span>
      </h3>
      <div className="trip-person">
        <span className={`avatar avatar-color-${index % 4}`}>{trip.driverInitials}</span>
        <div><strong>{trip.driverName}</strong><span><CarFront size={13} aria-hidden="true" /> {trip.vehicle}</span></div>
      </div>
      <div className="trip-card-footer">
        <div className="trip-price"><strong>{money(trip.contribution)}</strong><span>aporte por asiento*</span></div>
        <Button variant="ghost" type="button" className="trip-detail-button" onClick={() => onSelect(trip)} aria-label={`Ver viaje de ${trip.driverName}, de ${trip.origin} a ${trip.destination}`}>
          Ver viaje <ArrowUpRight size={18} aria-hidden="true" />
        </Button>
      </div>
    </Card>
  );
}

export function TripSkeleton() {
  return (
    <div className="trip-card trip-skeleton" aria-hidden="true">
      <div className="skeleton skeleton-short" />
      <div className="skeleton skeleton-time" />
      <div className="skeleton skeleton-route" />
      <div className="skeleton skeleton-route skeleton-route-short" />
      <div className="skeleton skeleton-person" />
      <div className="skeleton skeleton-footer" />
    </div>
  );
}
