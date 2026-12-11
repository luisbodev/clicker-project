"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Armchair, ArrowRight, ArrowUpRight, CalendarDays, CarFront, CheckCircle2, ClipboardList, Clock3, Loader2, Plus } from "lucide-react";
import type { RideRequest, Trip } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TripCard, { TripSkeleton } from "./trip-card";
import { errorMessage, formatDate, formatTime, money, SIMULATED_FEE } from "./ui-utils";

export default function RequestsPanel({
  requests,
  myTrips,
  allTrips,
  loading,
  tripsLoading,
  error,
  tripsError,
  onRetry,
  onCancel,
  onSelectTrip,
}: {
  requests: RideRequest[];
  myTrips: Trip[];
  allTrips: Trip[];
  loading: boolean;
  tripsLoading: boolean;
  error: string;
  tripsError: string;
  onRetry: () => void;
  onCancel: (id: string) => Promise<void>;
  onSelectTrip: (trip: Trip) => void;
}) {
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  async function cancel(id: string) {
    if (cancelling) return;
    setCancelling(id);
    setActionError("");
    setNotice("");
    try {
      await onCancel(id);
      setNotice("Solicitud de ejemplo cancelada. No se realizó ningún cobro.");
    } catch (cause) {
      setActionError(errorMessage(cause, "No pudimos cancelar la solicitud. Intentá nuevamente."));
    } finally {
      setCancelling(null);
    }
  }

  return (
    <section className="activity-section page-container" aria-labelledby="activity-title">
      <div className="page-intro">
        <p className="eyebrow"><ClipboardList size={16} aria-hidden="true" /> TU ACTIVIDAD</p>
        <h1 id="activity-title">Cada camino,<br /><span>en un mismo lugar.</span></h1>
        <p>Revisá las solicitudes y los viajes de ejemplo de esta sesión del navegador.</p>
      </div>
      <Tabs defaultValue="requests" className="activity-tabs">
        <TabsList className="role-tabs activity-tab-list" aria-label="Elegir tipo de actividad">
          <TabsTrigger value="requests"><Armchair size={16} aria-hidden="true" /> Mis solicitudes <span className="tab-count">{requests.length}</span></TabsTrigger>
          <TabsTrigger value="trips"><CarFront size={16} aria-hidden="true" /> Mis viajes <span className="tab-count">{myTrips.length}</span></TabsTrigger>
        </TabsList>
        {actionError && <div className="inline-message message-error" role="alert"><AlertCircle size={19} aria-hidden="true" /><p>{actionError}</p></div>}
        {notice && <div className="inline-message message-success" role="status"><CheckCircle2 size={19} aria-hidden="true" /><p>{notice}</p></div>}
        <TabsContent value="requests">
          {loading ? (
            <div className="activity-loading" role="status"><Loader2 className="spin" size={22} aria-hidden="true" /> Cargando tus solicitudes de ejemplo…</div>
          ) : error ? (
            <div className="empty-state"><span className="empty-state-icon"><AlertCircle size={27} aria-hidden="true" /></span><h2>No pudimos cargar tus solicitudes</h2><p role="alert">{error}</p><Button className="button button-navy" onClick={onRetry}>Volver a intentar</Button></div>
          ) : requests.length === 0 ? (
            <div className="empty-state activity-empty"><span className="empty-state-icon"><Armchair size={30} strokeWidth={1.5} aria-hidden="true" /></span><p className="eyebrow">TU PRÓXIMO CAMINO EMPIEZA ACÁ</p><h2>Todavía no pediste un asiento.</h2><p>Explorá los recorridos de ejemplo y probá solicitar uno que vaya por tu ruta.</p><Button asChild className="button button-navy"><Link href="/viajes">Encontrar un viaje <ArrowUpRight size={18} aria-hidden="true" /></Link></Button></div>
          ) : (
            <div className="request-list">
              {requests.map((request) => {
                const trip = request.trip ?? allTrips.find((item) => item.id === request.tripId);
                const cancelled = request.status === "cancelled";
                return (
                  <Card className={`request-card${cancelled ? " request-cancelled" : ""}`} key={request.id}>
                    <div className="request-card-top">
                      <Badge variant="secondary" className={`request-status ${cancelled ? "status-cancelled" : "status-pending"}`}>
                        {cancelled ? <CheckCircle2 size={13} aria-hidden="true" /> : <Clock3 size={13} aria-hidden="true" />}
                        {cancelled ? "Cancelada" : "Pendiente"} · ejemplo
                      </Badge>
                      <span className="request-id">Solicitud {request.id.slice(0, 8)}</span>
                    </div>
                    {trip ? (
                      <>
                        <h2 className="request-route">{trip.origin} <ArrowRight size={22} aria-hidden="true" /> {trip.destination}</h2>
                        <div className="request-facts">
                          <span><CalendarDays size={16} aria-hidden="true" />{formatDate(trip.departureDate)}</span>
                          <span><Clock3 size={16} aria-hidden="true" />{formatTime(trip.departureTime)}</span>
                          <span><CarFront size={16} aria-hidden="true" />{trip.driverName}</span>
                        </div>
                      </>
                    ) : <div><h2>Viaje de ejemplo</h2><p className="muted-text">El detalle del recorrido no está disponible. Tu solicitud sigue registrada.</p></div>}
                    <div className="request-card-bottom">
                      <div>{trip && <strong>{money(trip.contribution + SIMULATED_FEE)} <span>total simulado</span></strong>}<p>{cancelled ? "Esta solicitud de ejemplo ya no está activa." : "No es una reserva confirmada ni descuenta cupos."}</p></div>
                      <div className="request-actions">
                        {trip && <Button variant="outline" className="button button-white button-small" onClick={() => onSelectTrip(trip)}>Ver detalle <ArrowUpRight size={15} aria-hidden="true" /></Button>}
                        {!cancelled && <Button variant="ghost" className="cancel-button" onClick={() => cancel(request.id)} disabled={Boolean(cancelling)}>{cancelling === request.id && <Loader2 className="spin" size={14} aria-hidden="true" />}{cancelling === request.id ? "Cancelando…" : "Cancelar solicitud"}</Button>}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
        <TabsContent value="trips">
          {tripsLoading ? (
            <div className="trip-grid" aria-label="Cargando tus viajes" aria-busy="true"><TripSkeleton /><TripSkeleton /><TripSkeleton /></div>
          ) : tripsError ? (
            <div className="empty-state"><span className="empty-state-icon"><AlertCircle size={27} aria-hidden="true" /></span><h2>No pudimos cargar tus publicaciones</h2><p role="alert">{tripsError}</p><Button className="button button-navy" onClick={onRetry}>Volver a intentar</Button></div>
          ) : myTrips.length === 0 ? (
            <div className="empty-state activity-empty"><span className="empty-state-icon"><CarFront size={32} strokeWidth={1.5} aria-hidden="true" /></span><p className="eyebrow">HACÉ ESPACIO EN TU CAMINO</p><h2>Tu primera ruta te está esperando.</h2><p>Si ya vas para allá, probá compartir los asientos libres de tu recorrido.</p><Button asChild className="button button-navy"><Link href="/publicar">Publicar un viaje <Plus size={18} aria-hidden="true" /></Link></Button></div>
          ) : (
            <><div className="activity-results-header"><p>{myTrips.length} {myTrips.length === 1 ? "viaje publicado de ejemplo" : "viajes publicados de ejemplo"}</p><Button asChild variant="outline" className="button button-white button-small"><Link href="/publicar"><Plus size={16} aria-hidden="true" /> Nuevo viaje</Link></Button></div><div className="trip-grid">{myTrips.map((trip, index) => <TripCard key={trip.id} trip={trip} index={index} onSelect={onSelectTrip} />)}</div><p className="price-footnote">* Aportes simulados. La comisión ilustrativa de {money(SIMULATED_FEE)} se muestra en el detalle.</p></>
          )}
        </TabsContent>
      </Tabs>
      <p className="activity-footnote">Perfiles, rutas y solicitudes ficticios. No hay reservas, viajes ni cobros reales.</p>
    </section>
  );
}
