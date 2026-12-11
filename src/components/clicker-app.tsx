"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Armchair, ArrowRight, ArrowUpRight, CarFront, Check, CircleUserRound, ClipboardList, MapPin, Menu, Plus, Route, Search, X } from "lucide-react";
import { cancelRequest, getConnectionMode, getMyRequests, getMyTrips, getTrips, requestSeat } from "@/lib/rides";
import type { ConnectionMode, RideRequest, Trip } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAccountSession } from "./account-session";
import { Brand } from "./brand";
import HomeSections from "./home-sections";
import PublishForm from "./publish-form";
import RequestsPanel from "./requests-panel";
import RideSearch from "./ride-search";
import RouteMap from "./route-map";
import TripCard, { TripSkeleton } from "./trip-card";
import TripDialog from "./trip-dialog";
import { EMPTY_FILTERS, errorMessage, INITIAL_FILTERS, matchesFilters, money, SIMULATED_FEE, sortTrips, type SearchFilters } from "./ui-utils";

type View = "home" | "rides" | "publish" | "requests";

export default function ClickerApp({ initialView = "home" }: { initialView?: View }) {
  const session = useAccountSession({ guestForTrips: true });
  return (
    <ClickerView
      key={session.user?.id ?? session.status}
      initialView={initialView}
      userId={session.user?.id}
      accountLabel={session.user && !session.user.is_anonymous ? "Mi cuenta" : "Ingresar"}
      dataReady={session.status === "ready" || session.status === "local"}
      sessionError={session.status === "error" ? session.message : ""}
    />
  );
}

function ClickerView({ initialView, userId, accountLabel, dataReady, sessionError }: {
  initialView: View;
  userId?: string;
  accountLabel: string;
  dataReady: boolean;
  sessionError: string;
}) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [requests, setRequests] = useState<RideRequest[]>([]);
  const [myTrips, setMyTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [myTripsLoading, setMyTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState("");
  const [requestsError, setRequestsError] = useState("");
  const [myTripsError, setMyTripsError] = useState("");
  const [connectionMode, setConnectionMode] = useState<ConnectionMode | null>(null);
  const [filters, setFilters] = useState<SearchFilters>({ ...INITIAL_FILTERS });
  const [appliedFilters, setAppliedFilters] = useState<SearchFilters>({ ...INITIAL_FILTERS });
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const requestsInFlight = useRef(new Set<string>());

  useEffect(() => {
    if (!dataReady) return;
    let active = true;
    Promise.allSettled([getTrips(), getMyRequests(userId), getMyTrips(userId)]).then(([tripResult, requestResult, myTripResult]) => {
      if (!active) return;
      if (tripResult.status === "fulfilled") setTrips(sortTrips(tripResult.value));
      else setTripsError(errorMessage(tripResult.reason, "No pudimos cargar los viajes. Revisá tu conexión e intentá de nuevo."));
      if (requestResult.status === "fulfilled") setRequests(requestResult.value);
      else setRequestsError(errorMessage(requestResult.reason, "No pudimos cargar tus solicitudes de ejemplo."));
      if (myTripResult.status === "fulfilled") setMyTrips(sortTrips(myTripResult.value));
      else setMyTripsError(errorMessage(myTripResult.reason, "No pudimos cargar tus viajes publicados."));
      setTripsLoading(false);
      setRequestsLoading(false);
      setMyTripsLoading(false);
      setConnectionMode(getConnectionMode());
    });
    return () => { active = false; };
  }, [dataReady, userId]);

  useEffect(() => {
    if (!menuOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  async function reloadTrips() {
    setTripsLoading(true);
    setTripsError("");
    try {
      setTrips(sortTrips(await getTrips()));
    } catch (cause) {
      setTripsError(errorMessage(cause, "No pudimos cargar los viajes. Revisá tu conexión e intentá nuevamente."));
    } finally {
      setTripsLoading(false);
      setConnectionMode(getConnectionMode());
    }
  }

  async function reloadActivity() {
    setRequestsLoading(true);
    setMyTripsLoading(true);
    setRequestsError("");
    setMyTripsError("");
    const [requestResult, myTripResult] = await Promise.allSettled([getMyRequests(userId), getMyTrips(userId)]);
    if (requestResult.status === "fulfilled") setRequests(requestResult.value);
    else setRequestsError(errorMessage(requestResult.reason, "No pudimos cargar tus solicitudes."));
    if (myTripResult.status === "fulfilled") setMyTrips(sortTrips(myTripResult.value));
    else setMyTripsError(errorMessage(myTripResult.reason, "No pudimos cargar tus publicaciones."));
    setRequestsLoading(false);
    setMyTripsLoading(false);
    setConnectionMode(getConnectionMode());
  }

  function selectTrip(trip: Trip) {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedTrip(trip);
  }

  async function handleRequest(tripId: string) {
    if (requestsInFlight.current.has(tripId)) throw new Error("Ya estamos guardando esta solicitud. Esperá un momento.");
    requestsInFlight.current.add(tripId);
    try {
      const request = await requestSeat(tripId, userId);
      setRequests((previous) => [request, ...previous.filter((item) => item.id !== request.id)]);
      return request;
    } finally {
      requestsInFlight.current.delete(tripId);
      setConnectionMode(getConnectionMode());
    }
  }

  async function handleCancel(requestId: string) {
    await cancelRequest(requestId, userId);
    setRequests((previous) => previous.map((request) => request.id === requestId ? { ...request, status: "cancelled" } : request));
    setConnectionMode(getConnectionMode());
  }

  function handlePublished(trip: Trip) {
    setTrips((previous) => sortTrips([trip, ...previous.filter((item) => item.id !== trip.id)]));
    setMyTrips((previous) => sortTrips([trip, ...previous.filter((item) => item.id !== trip.id)]));
    setConnectionMode(getConnectionMode());
  }

  function clearFilters() {
    setFilters({ ...EMPTY_FILTERS });
    setAppliedFilters({ ...EMPTY_FILTERS });
  }

  const filteredTrips = trips.filter((trip) => matchesFilters(trip, appliedFilters));
  const visibleTrips = initialView === "home" ? filteredTrips.slice(0, 3) : filteredTrips;
  const pendingCount = requests.filter((request) => request.status === "pending").length;
  const hasConnectionErrors = Boolean(tripsError || requestsError || myTripsError);
  const homeAnchor = (anchor: string) => initialView === "home" ? `#${anchor}` : `/#${anchor}`;

  return (
    <div className="clicker-app">
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <header className="site-header">
        <div className="page-container header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Navegación principal">
            <Link href={homeAnchor("como-funciona")}>Cómo funciona</Link>
            <Link href={initialView === "home" ? "#viajes" : "/viajes"} aria-current={initialView === "rides" ? "page" : undefined}>Encontrá tu ruta</Link>
          </nav>
          <div className="header-actions">
            <Link href="/acceso" className="inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap text-[11px] font-semibold hover:text-[var(--green)] min-[741px]:text-xs">
              <CircleUserRound size={17} className="hidden min-[741px]:block" aria-hidden="true" />{accountLabel}
            </Link>
            <Link href="/solicitudes" className={`activity-nav-link${initialView === "requests" ? " is-active" : ""}`} aria-label={`Mis solicitudes${pendingCount ? `, ${pendingCount} pendientes de ejemplo` : ""}`} aria-current={initialView === "requests" ? "page" : undefined}><ClipboardList size={20} strokeWidth={1.7} aria-hidden="true" />{pendingCount > 0 && <span>{pendingCount}</span>}</Link>
            <Button asChild className="button button-lime header-publish"><Link href="/publicar"><span className="desktop-publish-label">Publicar viaje</span><span className="mobile-publish-label">Publicar</span><Plus size={17} aria-hidden="true" /></Link></Button>
            <Button ref={menuButtonRef} variant="ghost" size="icon" className="mobile-menu-button" aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}</Button>
          </div>
        </div>
        {menuOpen && (
          <nav id="mobile-navigation" className="mobile-navigation" aria-label="Navegación móvil">
            <Link href="/" onClick={() => setMenuOpen(false)}>Inicio <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href={homeAnchor("como-funciona")} onClick={() => setMenuOpen(false)}>Cómo funciona <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/viajes" onClick={() => setMenuOpen(false)}>Encontrá tu ruta <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/solicitudes" onClick={() => setMenuOpen(false)}>Mis solicitudes <ClipboardList size={17} aria-hidden="true" /></Link>
            <Link href="/acceso" onClick={() => setMenuOpen(false)}>{accountLabel} <CircleUserRound size={17} aria-hidden="true" /></Link>
            <p>Una persona. Dos formas de compartir el camino.</p>
          </nav>
        )}
      </header>

      <main id="contenido" tabIndex={-1}>
        <div className="page-container demo-row">
          <Badge variant="outline" className="demo-badge"><span /> Demo · sin viajes ni cobros reales</Badge>
          <span className="corridor-label"><MapPin size={13} aria-hidden="true" /> Hecho para El Salvador</span>
        </div>
        {initialView === "home" && (
          <>
            <section className="home-hero page-container" aria-labelledby="hero-title">
              <div className="hero-copy">
                <p className="eyebrow"><span className="eyebrow-line" /> HECHO PARA EL CAMINO DE TODOS LOS DÍAS</p>
                <h1 id="hero-title"><span className="heading-line">Tu ruta de</span><span className="heading-line">siempre, <span className="hero-accent">mejor</span></span><span className="heading-line hero-accent">compartida.</span></h1>
                <p className="hero-description">De Lourdes a San Salvador, alguien va por tu mismo camino. Encontrá un asiento o compartí los que te sobran.</p>
                <div className="hero-actions"><Button asChild className="button button-navy"><Link href="#viajes"><Search size={18} aria-hidden="true" /> Busco viaje <ArrowUpRight size={18} aria-hidden="true" /></Link></Button><Button asChild variant="outline" className="button button-white"><Link href="/publicar"><CarFront size={19} aria-hidden="true" /> Tengo carro</Link></Button></div>
                <div className="hero-bottom-note"><span><Route size={16} aria-hidden="true" /></span><p>Un recorrido que ya existe.<br /><strong>Una nueva forma de compartirlo.</strong></p></div>
              </div>
              <RouteMap trip={trips.find((trip) => trip.origin.toLowerCase().includes("lourdes") && trip.destination.toLowerCase().includes("salvador"))} onSelect={selectTrip} />
            </section>
            <div className="journey-strip page-container"><span className="journey-strip-title">COINCIDIR NOS MUEVE.</span><span><Route size={17} strokeWidth={1.6} aria-hidden="true" /> Tu ruta de siempre</span><span><Armchair size={17} strokeWidth={1.6} aria-hidden="true" /> Asientos para compartir</span><span><Check size={17} strokeWidth={1.6} aria-hidden="true" /> Aportes a la vista</span><ArrowUpRight size={24} strokeWidth={1.4} className="strip-arrow" aria-hidden="true" /></div>
          </>
        )}

        {sessionError && (
          <section className="page-container py-8">
            <div className="empty-state">
              <h2>No pudimos cargar tu sesión.</h2>
              <p role="alert">{sessionError}</p>
              <Button className="button button-navy" onClick={() => window.location.reload()}>Volver a intentar</Button>
              <Link className="empty-publish-link" href="/acceso">Ir a Acceso</Link>
            </div>
          </section>
        )}
        {!sessionError && (initialView === "home" || initialView === "rides") && (
          <section className={`rides-section page-container${initialView === "rides" ? " rides-full-page" : ""}`} id="viajes" aria-labelledby="rides-title">
            <div className="section-heading">
              <div><p className="eyebrow">ENCONTRÁ TU RUTA</p>{initialView === "home" ? <h2 id="rides-title">Vamos por el mismo camino.</h2> : <h1 id="rides-title">Tu próximo camino<br /><span>puede ser compartido.</span></h1>}<p>Explorá recorridos de ejemplo y encontrá el que encaja con vos.</p></div>
              <span className="route-region-tag"><span /> Lourdes <ArrowRight size={14} aria-hidden="true" /> San Salvador</span>
            </div>
            <RideSearch filters={filters} onChange={setFilters} loading={tripsLoading} onSearch={() => { setAppliedFilters({ ...filters }); void reloadTrips(); }} />
            <div className="results-heading"><p role="status" aria-live="polite">{tripsLoading ? "Buscando caminos en común…" : tripsError ? "Recorridos de ejemplo" : <><strong>{filteredTrips.length}</strong> {filteredTrips.length === 1 ? "recorrido de ejemplo" : "recorridos de ejemplo"}{initialView === "home" && filteredTrips.length > 3 ? " · mostrando 3" : ""}</>}</p><Button variant="link" className="clear-filters" onClick={clearFilters} disabled={tripsLoading}>Limpiar filtros <X size={13} aria-hidden="true" /></Button></div>
            {tripsError ? (
              <div className="empty-state"><span className="empty-state-icon"><AlertCircle size={29} strokeWidth={1.6} aria-hidden="true" /></span><h3>Este camino necesita otro intento.</h3><p role="alert">{tripsError}</p><Button className="button button-navy" onClick={() => void reloadTrips()}>Volver a cargar viajes <ArrowRight size={17} aria-hidden="true" /></Button></div>
            ) : tripsLoading ? (
              <div className="trip-grid" aria-busy="true" aria-label="Cargando recorridos de ejemplo"><TripSkeleton /><TripSkeleton /><TripSkeleton /></div>
            ) : visibleTrips.length === 0 ? (
              <div className="empty-state"><span className="empty-state-icon"><Route size={31} strokeWidth={1.5} aria-hidden="true" /></span><h3>Todavía no coincidimos por esa ruta.</h3><p>No encontramos ejemplos con esos filtros. Probá otra fecha, cambiá las zonas o explorá todos los recorridos.</p><Button className="button button-navy" onClick={clearFilters}>Ver todos los ejemplos <ArrowRight size={17} aria-hidden="true" /></Button><Link className="empty-publish-link" href="/publicar">¿Ya vas para allá? Publicá tu recorrido.</Link></div>
            ) : (
              <div className="trip-grid">{visibleTrips.map((trip, index) => <TripCard key={trip.id} trip={trip} index={index} onSelect={selectTrip} />)}</div>
            )}
            {!tripsError && !tripsLoading && visibleTrips.length > 0 && <div className="results-footer"><p className="price-footnote">* Aportes simulados por asiento. Comisión ilustrativa de {money(SIMULATED_FEE)} en el detalle.</p>{initialView === "home" && <Button asChild variant="link" className="text-link"><Link href="/viajes">Explorar todos los viajes <ArrowRight size={17} aria-hidden="true" /></Link></Button>}</div>}
          </section>
        )}
        {initialView === "home" && <HomeSections />}
        {initialView === "rides" && <section className="driver-nudge page-container"><div><span className="section-icon"><CarFront size={24} aria-hidden="true" /></span><div><h2>¿Vos ya vas para allá?</h2><p>Tu siguiente recorrido podría tener compañía.</p></div></div><Button asChild className="button button-navy"><Link href="/publicar">Compartí tu ruta <Plus size={18} aria-hidden="true" /></Link></Button></section>}
        {initialView === "publish" && !sessionError && (dataReady
          ? <PublishForm userId={userId} onPublished={handlePublished} onSelectTrip={selectTrip} />
          : <p role="status" className="activity-loading">Preparando tu sesión…</p>)}
        {initialView === "requests" && !sessionError && <RequestsPanel requests={requests} myTrips={myTrips} allTrips={trips} loading={requestsLoading} tripsLoading={myTripsLoading} error={requestsError} tripsError={myTripsError} onRetry={() => void reloadActivity()} onCancel={handleCancel} onSelectTrip={selectTrip} />}
      </main>

      <footer className="site-footer">
        <div className="page-container">
          <div className="footer-top"><div><Brand footer /><p>Tu ruta de siempre, mejor compartida.</p></div><nav aria-label="Navegación del pie de página"><Link href={homeAnchor("como-funciona")}>Cómo funciona</Link><Link href="/viajes">Encontrá tu ruta</Link><Link href="/publicar">Publicar viaje</Link><Link href="/solicitudes">Mis solicitudes</Link></nav></div>
          <div className="footer-bottom"><p>© 2026 Clicker · Hecho para El Salvador.<br /><span>Demo para mayores de 18 años. Perfiles y rutas ficticios. Sin viajes ni cobros reales.</span></p><span className={`connection-status${connectionMode === "supabase" && hasConnectionErrors ? " connection-warning" : ""}`} role="status"><span />{connectionMode === "local" ? "Demo local · datos guardados en este navegador" : connectionMode === "supabase" ? hasConnectionErrors ? "Supabase · revisar conexión" : "Supabase configurado" : "Preparando la conexión de la demo…"}</span></div>
        </div>
      </footer>
      {selectedTrip && <TripDialog key={selectedTrip.id} trip={selectedTrip} pendingRequest={requests.find((request) => request.tripId === selectedTrip.id && request.status === "pending")} isOwnTrip={myTrips.some((trip) => trip.id === selectedTrip.id)} requestsLoading={requestsLoading} returnFocus={returnFocus} onClose={() => setSelectedTrip(null)} onRequest={handleRequest} />}
    </div>
  );
}
