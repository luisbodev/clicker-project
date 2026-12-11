"use client";

import type { FormEvent } from "react";
import { ArrowLeftRight, CalendarDays, Clock3, Loader2, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROUTE_PLACES, type SearchFilters } from "./ui-utils";

export default function RideSearch({
  filters,
  onChange,
  onSearch,
  loading,
}: {
  filters: SearchFilters;
  onChange: (filters: SearchFilters) => void;
  onSearch: () => void;
  loading: boolean;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loading) onSearch();
  }

  return (
    <form className="ride-search" onSubmit={submit} aria-label="Buscar un viaje de ejemplo">
      <div className="search-form">
        <div className="search-field search-origin">
          <MapPin size={19} aria-hidden="true" />
          <div><Label htmlFor="search-origin">Salís de</Label>
            <Input id="search-origin" name="origin" list="search-places" placeholder="Cualquier origen" value={filters.origin} onChange={(event) => onChange({ ...filters, origin: event.target.value })} autoComplete="off" maxLength={100} />
          </div>
        </div>
        <Button
          className="swap-button"
          variant="ghost"
          size="icon"
          type="button"
          aria-label="Intercambiar origen y destino"
          onClick={() => onChange({ ...filters, origin: filters.destination, destination: filters.origin })}
        >
          <ArrowLeftRight size={17} aria-hidden="true" />
        </Button>
        <div className="search-field search-destination">
          <MapPin size={19} aria-hidden="true" />
          <div><Label htmlFor="search-destination">Vas para</Label>
            <Input id="search-destination" name="destination" list="search-places" placeholder="Cualquier destino" value={filters.destination} onChange={(event) => onChange({ ...filters, destination: event.target.value })} autoComplete="off" maxLength={100} />
          </div>
        </div>
        <div className="search-field search-date">
          <CalendarDays size={18} aria-hidden="true" />
          <div><Label htmlFor="search-date">¿Qué día?</Label>
            <Input id="search-date" name="date" type="date" value={filters.date} onChange={(event) => onChange({ ...filters, date: event.target.value })} aria-describedby="search-date-help" />
          </div>
        </div>
        <div className="search-field search-time">
          <Clock3 size={18} aria-hidden="true" />
          <div><Label htmlFor="search-time">Horario</Label>
            <Select value={filters.timeRange || "any"} onValueChange={(value) => onChange({ ...filters, timeRange: value === "any" ? "" : value as SearchFilters["timeRange"] })}>
              <SelectTrigger id="search-time" className="search-select"><SelectValue placeholder="A cualquier hora" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">A cualquier hora</SelectItem>
                <SelectItem value="morning">Mañana · antes de 12</SelectItem>
                <SelectItem value="afternoon">Tarde · 12 a 18</SelectItem>
                <SelectItem value="evening">Noche · desde 18</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button type="submit" className="button button-navy search-submit" disabled={loading}>
          {loading ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
          <span>{loading ? "Buscando…" : "Buscar viaje"}</span>
        </Button>
      </div>
      <div className="search-footnote">
        <span id="search-date-help">Sin fecha, explorás todos los días.</span>
        <span>Hora de El Salvador</span>
      </div>
      <datalist id="search-places">{ROUTE_PLACES.map((place) => <option key={place} value={place} />)}</datalist>
    </form>
  );
}
