"use client";

import { useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { AlertCircle, Armchair, ArrowRight, CalendarDays, CarFront, CheckCircle2, Clock3, Info, Loader2, MapPin, X } from "lucide-react";
import type { RideRequest, Trip } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage, formatDate, formatTime, money, SIMULATED_FEE } from "./ui-utils";

export default function TripDialog({
  trip,
  pendingRequest,
  isOwnTrip,
  requestsLoading,
  returnFocus,
  onClose,
  onRequest,
}: {
  trip: Trip;
  pendingRequest?: RideRequest;
  isOwnTrip: boolean;
  requestsLoading: boolean;
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  onRequest: (tripId: string) => Promise<RideRequest>;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function submitRequest() {
    if (inFlight.current || pendingRequest || requestsLoading || isOwnTrip) return;
    inFlight.current = true;
    setSubmitting(true);
    setError("");
    try {
      await onRequest(trip.id);
      setSuccess(true);
    } catch (cause) {
      setError(errorMessage(cause, "No pudimos guardar la solicitud. Intentá de nuevo."));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        className="trip-dialog"
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <DialogClose asChild><Button variant="ghost" size="icon" className="dialog-close" aria-label="Cerrar detalle del viaje"><X size={17} aria-hidden="true" /></Button></DialogClose>
        <div className="trip-dialog-inner">
          <DialogHeader className="trip-dialog-header">
            <Badge variant="secondary" className="demo-badge"><span /> Viaje de ejemplo</Badge>
            <DialogTitle className="dialog-title">Un asiento en tu camino.</DialogTitle>
            <DialogDescription>Revisá el recorrido y el aporte antes de probar tu solicitud.</DialogDescription>
          </DialogHeader>
          <div className="dialog-driver">
            <span className="avatar avatar-lime avatar-large">{trip.driverInitials}</span>
            <div><strong>{trip.driverName}</strong><span>Perfil ficticio · conductor de ejemplo</span></div>
            <CarFront size={24} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div className="dialog-route">
            <div className="trip-stops">
              <span className="trip-stop"><span className="stop-dot" /><span><small>ORIGEN</small><strong>{trip.origin}</strong></span></span>
              <span className="trip-stop"><span className="stop-dot stop-dot-destination" /><span><small>DESTINO</small><strong>{trip.destination}</strong></span></span>
            </div>
          </div>
          <div className="dialog-trip-facts">
            <span><CalendarDays size={17} aria-hidden="true" /><span>{formatDate(trip.departureDate)}</span></span>
            <span><Clock3 size={17} aria-hidden="true" /><span>{formatTime(trip.departureTime)}</span></span>
            <span><Armchair size={17} aria-hidden="true" /><span>{trip.seats} {trip.seats === 1 ? "asiento" : "asientos"}</span></span>
          </div>
          <div className="dialog-details">
            <div><MapPin size={18} aria-hidden="true" /><div><strong>Punto de encuentro ilustrativo</strong><p>{trip.meetingPoint}</p></div></div>
            <div><CarFront size={18} aria-hidden="true" /><div><strong>Vehículo de ejemplo</strong><p>{trip.vehicle}</p></div></div>
            {trip.description && <div><Info size={18} aria-hidden="true" /><div><strong>Algo más sobre este recorrido</strong><p>{trip.description}</p></div></div>}
          </div>
          <div className="price-breakdown">
            <div><span>Aporte por un asiento</span><strong>{money(trip.contribution)}</strong></div>
            <div><span>Comisión fija ilustrativa</span><strong>{money(SIMULATED_FEE)}</strong></div>
            <div className="price-total"><span>Total simulado</span><strong>{money(trip.contribution + SIMULATED_FEE)}</strong></div>
            <p>No se procesa ningún pago ni se solicita una tarjeta.</p>
          </div>
          {error && <div className="inline-message message-error" role="alert"><AlertCircle size={19} aria-hidden="true" /><p>{error}</p></div>}
          {success ? (
            <div className="request-success" role="status">
              <CheckCircle2 size={24} aria-hidden="true" />
              <div><strong>¡Tu ejemplo ya está guardado!</strong><p>Solicitud de ejemplo guardada. No reservaste un viaje real ni se realizó ningún cobro.</p></div>
            </div>
          ) : isOwnTrip ? (
            <div className="inline-message message-info"><CarFront size={19} aria-hidden="true" /><p>Este es tu viaje de ejemplo. Podés revisarlo en la pestaña Mis viajes de tu actividad.</p></div>
          ) : pendingRequest ? (
            <div className="inline-message message-info"><Clock3 size={19} aria-hidden="true" /><p>Ya tenés una solicitud pendiente de ejemplo para este viaje.</p></div>
          ) : (
            <Button className="button button-lime dialog-request-button" type="button" onClick={submitRequest} disabled={submitting || requestsLoading || trip.seats < 1}>
              {submitting || requestsLoading ? <Loader2 className="spin" size={18} aria-hidden="true" /> : <Armchair size={18} aria-hidden="true" />}
              {submitting ? "Guardando solicitud…" : requestsLoading ? "Revisando tus solicitudes…" : trip.seats < 1 ? "Sin asientos de ejemplo" : "Solicitar un asiento"}
              {!submitting && !requestsLoading && <ArrowRight size={18} aria-hidden="true" />}
            </Button>
          )}
          {(success || pendingRequest) && <Link className="button button-navy dialog-request-button" href="/solicitudes">Ver mis solicitudes <ArrowRight size={17} aria-hidden="true" /></Link>}
          {isOwnTrip && <Link className="button button-navy dialog-request-button" href="/solicitudes">Ver mi actividad <ArrowRight size={17} aria-hidden="true" /></Link>}
          <p className="dialog-disclaimer">Demo para mayores de 18 años. La solicitud queda pendiente y no descuenta cupos. Horarios de El Salvador.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
