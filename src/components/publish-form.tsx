"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, ArrowUpRight, CarFront, Check, CheckCircle2, Info, Loader2, MapPin, Plus, Route } from "lucide-react";
import { publishTrip } from "@/lib/rides";
import type { Trip, TripInput } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, formatDate, formatTime, money, normalizeText, ROUTE_PLACES, salvadorDate, SIMULATED_FEE } from "./ui-utils";

type FormErrors = Partial<Record<keyof TripInput, string>>;

function initialForm(): TripInput {
  return {
    driverName: "",
    origin: "Lourdes",
    destination: "San Salvador",
    departureDate: salvadorDate(1),
    departureTime: "07:00",
    seats: 2,
    contribution: 2.5,
    vehicle: "",
    meetingPoint: "",
    description: "",
  };
}

function validate(values: TripInput): FormErrors {
  const errors: FormErrors = {};
  if (values.driverName.trim().length < 2) errors.driverName = "Escribí un alias de ejemplo de al menos 2 caracteres.";
  if (values.origin.trim().length < 2) errors.origin = "Indicá una zona de origen.";
  if (values.destination.trim().length < 2) errors.destination = "Indicá una zona de destino.";
  if (values.origin.trim() && normalizeText(values.origin) === normalizeText(values.destination)) {
    errors.destination = "Elegí un destino distinto al origen.";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.departureDate) || values.departureDate < salvadorDate()) {
    errors.departureDate = "Elegí hoy o una fecha futura.";
  }
  if (!/^\d{2}:\d{2}$/.test(values.departureTime)) errors.departureTime = "Elegí una hora de salida.";
  if (!errors.departureDate && !errors.departureTime) {
    const departure = new Date(`${values.departureDate}T${values.departureTime}:00-06:00`).getTime();
    if (!Number.isFinite(departure) || departure <= Date.now()) {
      errors.departureTime = "La salida debe ser futura, en hora de El Salvador.";
    }
  }
  if (!Number.isInteger(values.seats) || values.seats < 1 || values.seats > 4) errors.seats = "Podés ofrecer de 1 a 4 asientos.";
  if (!Number.isFinite(values.contribution) || values.contribution < 0 || values.contribution > 100) {
    errors.contribution = "Usá un aporte de ejemplo entre US$0.00 y US$100.00.";
  }
  if (values.vehicle.trim().length < 2) errors.vehicle = "Agregá un vehículo ficticio, sin número de placa.";
  if (values.meetingPoint.trim().length < 3) errors.meetingPoint = "Indicá un punto público ilustrativo, no una dirección privada.";
  return errors;
}

export default function PublishForm({
  userId,
  onPublished,
  onSelectTrip,
}: {
  userId?: string;
  onPublished: (trip: Trip) => void;
  onSelectTrip: (trip: Trip) => void;
}) {
  const [values, setValues] = useState<TripInput>(initialForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serviceError, setServiceError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [published, setPublished] = useState<Trip | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const submittingRef = useRef(false);

  function update<K extends keyof TripInput>(field: K, value: TripInput[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setServiceError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setServiceError("");
    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus());
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const trip = await publishTrip({
        ...values,
        driverName: values.driverName.trim(),
        origin: values.origin.trim(),
        destination: values.destination.trim(),
        vehicle: values.vehicle.trim(),
        meetingPoint: values.meetingPoint.trim(),
        description: values.description.trim(),
      }, userId);
      setPublished(trip);
      onPublished(trip);
    } catch (cause) {
      setServiceError(errorMessage(cause, "No pudimos publicar el viaje de ejemplo. Revisá tu conexión e intentá otra vez."));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function errorFor(field: keyof TripInput) {
    return errors[field] ? <p className="field-error" id={`publish-${field}-error`}>{errors[field]}</p> : null;
  }

  function fieldProps(field: keyof TripInput) {
    return {
      name: field,
      id: `publish-${field}`,
      "aria-invalid": Boolean(errors[field]),
      "aria-describedby": errors[field] ? `publish-${field}-error` : undefined,
      disabled: submitting,
    };
  }

  if (published) {
    return (
      <section className="publish-success page-container" aria-labelledby="publish-success-title">
        <Card className="publish-success-card">
          <span className="success-orbit"><CheckCircle2 size={36} strokeWidth={1.6} aria-hidden="true" /></span>
          <Badge variant="secondary" className="example-tag">PUBLICACIÓN DE EJEMPLO</Badge>
          <h1 id="publish-success-title">Tu ruta ya tiene<br />un lugar en Clicker.</h1>
          <p role="status">Guardamos tu viaje de ejemplo. No se ofreció un viaje real ni se realizó ningún cobro.</p>
          <div className="published-summary">
            <strong>{published.origin} <ArrowRight size={18} aria-hidden="true" /> {published.destination}</strong>
            <span>{formatDate(published.departureDate)} · {formatTime(published.departureTime)} · {published.seats} asientos</span>
          </div>
          <Button className="button button-navy" onClick={() => onSelectTrip(published)}>Ver mi publicación <ArrowUpRight size={18} aria-hidden="true" /></Button>
          <div className="success-secondary-actions">
            <Link href="/solicitudes">Ir a mi actividad</Link>
            <Button variant="link" onClick={() => { setPublished(null); setValues(initialForm()); setErrors({}); }}>Publicar otro ejemplo</Button>
          </div>
        </Card>
      </section>
    );
  }

  return (
    <section className="publish-section page-container" aria-labelledby="publish-title">
      <div className="page-intro">
        <p className="eyebrow"><CarFront size={16} aria-hidden="true" /> PARA QUIENES YA VAN</p>
        <h1 id="publish-title">Tu misma ruta.<br /><span>Un asiento más compartido.</span></h1>
        <p>Publicá el recorrido que ya vas a hacer y ofrecé los asientos que te sobran.</p>
      </div>
      <div className="publish-layout">
        <Card className="publish-card">
          <div className="form-card-heading"><span className="section-icon"><Route size={21} aria-hidden="true" /></span><div><h2>Armá tu viaje de ejemplo</h2><p>Todo lo que necesitás, en un solo paso.</p></div><Badge variant="secondary" className="example-tag">DEMO</Badge></div>
          <form ref={formRef} onSubmit={submit} noValidate className="publish-form">
            <div className="form-section">
              <div className="form-section-label"><span>01</span><h3>¿Cuál es tu recorrido?</h3></div>
              <div className="form-grid">
                <div className="form-field">
                  <Label htmlFor="publish-origin">Origen <span aria-hidden="true">*</span></Label>
                  <Input {...fieldProps("origin")} required list="publish-places" value={values.origin} onChange={(event) => update("origin", event.target.value)} maxLength={80} placeholder="Ej. Lourdes" />
                  {errorFor("origin")}
                </div>
                <div className="form-field">
                  <Label htmlFor="publish-destination">Destino <span aria-hidden="true">*</span></Label>
                  <Input {...fieldProps("destination")} required list="publish-places" value={values.destination} onChange={(event) => update("destination", event.target.value)} maxLength={80} placeholder="Ej. San Salvador" />
                  {errorFor("destination")}
                </div>
                <div className="form-field">
                  <Label htmlFor="publish-departureDate">Fecha de salida <span aria-hidden="true">*</span></Label>
                  <Input {...fieldProps("departureDate")} required type="date" min={salvadorDate()} value={values.departureDate} onChange={(event) => update("departureDate", event.target.value)} />
                  {errorFor("departureDate")}
                </div>
                <div className="form-field">
                  <Label htmlFor="publish-departureTime">Hora de salida <span aria-hidden="true">*</span></Label>
                  <Input {...fieldProps("departureTime")} required type="time" value={values.departureTime} onChange={(event) => update("departureTime", event.target.value)} />
                  {errorFor("departureTime")}
                </div>
                <p className="form-help full-width">Fechas y horarios de El Salvador. Podés escribir otras zonas en origen y destino.</p>
                <div className="form-field full-width">
                  <Label htmlFor="publish-meetingPoint">Punto de encuentro ilustrativo <span aria-hidden="true">*</span></Label>
                  <Input {...fieldProps("meetingPoint")} required value={values.meetingPoint} onChange={(event) => update("meetingPoint", event.target.value)} maxLength={150} placeholder="Ej. Entrada de un centro comercial en Lourdes" />
                  {errorFor("meetingPoint")}
                  <p className="form-help">Usá un lugar público de ejemplo. No compartás tu dirección.</p>
                </div>
              </div>
            </div>
            <div className="form-section">
              <div className="form-section-label"><span>02</span><h3>Hacé espacio en tu carro</h3></div>
              <div className="form-grid">
                <div className="form-field">
                  <Label htmlFor="publish-seats">Asientos para compartir <span aria-hidden="true">*</span></Label>
                  <Select value={String(values.seats)} onValueChange={(value) => update("seats", Number(value))} disabled={submitting}>
                    <SelectTrigger id="publish-seats" className="form-select" aria-invalid={Boolean(errors.seats)} aria-describedby={errors.seats ? "publish-seats-error" : undefined}><SelectValue /></SelectTrigger>
                    <SelectContent>{[1, 2, 3, 4].map((seats) => <SelectItem key={seats} value={String(seats)}>{seats} {seats === 1 ? "asiento" : "asientos"}</SelectItem>)}</SelectContent>
                  </Select>
                  {errorFor("seats")}
                </div>
                <div className="form-field">
                  <Label htmlFor="publish-contribution">Aporte por asiento (USD) <span aria-hidden="true">*</span></Label>
                  <div className="currency-input"><span>US$</span><Input {...fieldProps("contribution")} required type="number" inputMode="decimal" min="0" max="100" step="0.01" value={Number.isNaN(values.contribution) ? "" : values.contribution} onChange={(event) => update("contribution", event.target.value === "" ? NaN : Number(event.target.value))} /></div>
                  {errorFor("contribution")}
                  <p className="form-help">Solo un ejemplo. No se cobra dinero.</p>
                </div>
                <div className="form-field">
                  <Label htmlFor="publish-driverName">Tu alias de conductor demo <span aria-hidden="true">*</span></Label>
                  <Input {...fieldProps("driverName")} required value={values.driverName} onChange={(event) => update("driverName", event.target.value)} maxLength={40} placeholder="Ej. Dani Demo" autoComplete="off" />
                  {errorFor("driverName")}
                </div>
                <div className="form-field">
                  <Label htmlFor="publish-vehicle">Vehículo de ejemplo <span aria-hidden="true">*</span></Label>
                  <Input {...fieldProps("vehicle")} required value={values.vehicle} onChange={(event) => update("vehicle", event.target.value)} maxLength={80} placeholder="Ej. Sedán azul ficticio" autoComplete="off" />
                  {errorFor("vehicle")}
                </div>
              </div>
            </div>
            <div className="form-section">
              <div className="form-section-label"><span>03</span><h3>Un último detalle <small>opcional</small></h3></div>
              <div className="form-field">
                <Label htmlFor="publish-description">¿Algo que querás agregar?</Label>
                <Textarea {...fieldProps("description")} rows={3} value={values.description} onChange={(event) => update("description", event.target.value)} maxLength={280} placeholder="Ej. En este recorrido de ejemplo llevo espacio para una mochila." />
                <div className="textarea-help"><p className="form-help">Sin teléfonos, placas, documentos ni datos privados.</p><span>{values.description.length}/280</span></div>
              </div>
            </div>
            {Object.values(errors).some(Boolean) && <div className="inline-message message-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>Revisá los campos marcados para continuar.</p></div>}
            {serviceError && <div className="inline-message message-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>{serviceError}</p></div>}
            <div className="publish-form-footer">
              <p><Info size={16} aria-hidden="true" /> Demo para mayores de 18 años. Usá solo datos ficticios.</p>
              <Button type="submit" className="button button-lime" disabled={submitting}>{submitting ? <Loader2 size={19} className="spin" aria-hidden="true" /> : <Plus size={19} aria-hidden="true" />}{submitting ? "Publicando ejemplo…" : "Publicar viaje de ejemplo"}{!submitting && <ArrowRight size={18} aria-hidden="true" />}</Button>
            </div>
            <datalist id="publish-places">{ROUTE_PLACES.map((place) => <option key={place} value={place} />)}</datalist>
          </form>
        </Card>
        <aside className="publish-sidebar">
          <div className="publish-side-illustration" aria-hidden="true"><span className="side-route-dot" /><span className="side-route-line" /><CarFront size={40} strokeWidth={1.4} /><span className="side-route-line" /><span className="side-route-dot side-route-end" /></div>
          <p className="eyebrow">VOS YA VAS. ALGUIEN VA CON VOS.</p>
          <h2>No cambiés tu ruta.<br />Compartila.</h2>
          <p>Clicker conecta a quienes coinciden en el camino. Ofrecés asientos en tu propio recorrido.</p>
          <ul className="check-list">
            <li><Check size={17} aria-hidden="true" /> Vos elegís la ruta y la hora.</li>
            <li><Check size={17} aria-hidden="true" /> Compartís de 1 a 4 asientos.</li>
            <li><Check size={17} aria-hidden="true" /> Podés alternar entre conductor y pasajero.</li>
          </ul>
          <div className="publish-price-preview">
            <span className="field-kicker">ASÍ SE VERÁ EL APORTE</span>
            <div><span>Por un asiento</span><strong>{money(Number.isFinite(values.contribution) && values.contribution >= 0 ? values.contribution : 0)}</strong></div>
            <div><span>Comisión ilustrativa</span><strong>{money(SIMULATED_FEE)}</strong></div>
            <div className="preview-total"><span>Total simulado</span><strong>{money((Number.isFinite(values.contribution) && values.contribution >= 0 ? values.contribution : 0) + SIMULATED_FEE)}</strong></div>
            <p>Sin pagos reales. El aporte es solo parte de la demostración.</p>
          </div>
          <div className="publish-aside-note"><MapPin size={19} aria-hidden="true" /><p>Una ruta planeada, no un taxi inmediato ni un carro en alquiler.</p></div>
        </aside>
      </div>
    </section>
  );
}
