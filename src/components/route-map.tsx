"use client";

import { Armchair, ArrowUpRight, CarFront, Compass, Route } from "lucide-react";
import type { Trip } from "@/lib/types";
import { formatDate, formatTime, money } from "./ui-utils";

export default function RouteMap({
  trip,
  onSelect,
}: {
  trip?: Trip;
  onSelect: (trip: Trip) => void;
}) {
  return (
    <div className="hero-map">
      <div className="map-topline">
        <span><span className="live-dot" /> Un mismo camino</span>
        <Compass size={21} strokeWidth={1.5} aria-hidden="true" />
      </div>
      <svg
        className="route-illustration"
        viewBox="0 0 570 470"
        role="img"
        aria-labelledby="map-title map-description"
      >
        <title id="map-title">Un camino compartido de Lourdes a San Salvador</title>
        <desc id="map-description">
          Mapa esquemático e ilustrativo del corredor por Santa Tecla.
          No representa ubicación GPS ni navegación real.
        </desc>
        <defs>
          <pattern id="map-grid" width="35" height="35" patternUnits="userSpaceOnUse">
            <path d="M 35 0 L 0 0 0 35" fill="none" stroke="#dce4d6" strokeWidth=".65" />
          </pattern>
          <filter id="map-shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#183b33" floodOpacity=".13" />
          </filter>
        </defs>
        <rect width="570" height="470" fill="#edf0e6" />
        <rect width="570" height="470" fill="url(#map-grid)" />
        <path d="M0 0H313C292 34 292 74 255 103S174 109 150 155 55 200 0 174Z" fill="#dfe8d3" />
        <path d="M364 470C347 424 365 389 420 375S488 313 570 334V470Z" fill="#e0e8d4" />
        <g fill="none" stroke="#cddbbf" strokeWidth="1.2" opacity=".9">
          <path d="M-25 85C34 22 94 114 146 63S243-2 274 10" />
          <path d="M-21 107C42 44 103 134 161 82S254 20 285 32" />
          <path d="M-18 128C48 64 109 153 174 102S267 42 298 53" />
          <path d="M-13 149C55 87 117 173 187 123S282 65 314 77" />
          <path d="M374 471C356 426 390 403 428 401S526 344 589 364" />
          <path d="M397 480C379 440 408 426 443 422S539 370 595 388" />
          <path d="M419 487C404 454 430 446 460 443S550 395 600 412" />
        </g>
        <g fill="none" stroke="#dce0d6" strokeWidth="17" strokeLinejoin="round">
          <path d="M-15 249L100 188 198 202 270 135 381 151 474 55 590 46" />
          <path d="M153 490L179 373 247 314 297 208 274 107 311-20" />
          <path d="M-20 390L93 358 201 386 317 332 412 275 594 286" />
          <path d="M396-10L370 89 419 180 487 232 545 202 588 163" />
        </g>
        <g fill="none" stroke="#fafaf4" strokeWidth="12" strokeLinejoin="round">
          <path d="M-15 249L100 188 198 202 270 135 381 151 474 55 590 46" />
          <path d="M153 490L179 373 247 314 297 208 274 107 311-20" />
          <path d="M-20 390L93 358 201 386 317 332 412 275 594 286" />
          <path d="M396-10L370 89 419 180 487 232 545 202 588 163" />
        </g>
        <g fill="none" stroke="#fafaf4" strokeWidth="5" strokeLinejoin="round">
          <path d="M5 302L100 278 137 212 122 153 182 129" />
          <path d="M319 332L332 400 296 470" />
          <path d="M420 180L486 149 512 75" />
          <path d="M191 201L212 259 265 278 323 257 411 276" />
          <path d="M484 232L461 330" />
          <path d="M65 470L94 358 100 278" />
        </g>
        <g fill="#d5dfc9">
          <rect x="350" y="193" width="27" height="38" rx="9" transform="rotate(-20 350 193)" />
          <rect x="444" y="66" width="19" height="24" rx="6" transform="rotate(37 444 66)" />
          <rect x="127" y="346" width="30" height="19" rx="6" transform="rotate(14 127 346)" />
          <circle cx="330" cy="93" r="14" />
          <circle cx="526" cy="255" r="12" />
        </g>
        <path
          className="map-route-halo"
          d="M77 321C134 321 139 252 196 252H265C309 252 313 210 342 185L449 112"
          fill="none"
          stroke="#ccdeae"
          strokeWidth="34"
          strokeLinecap="round"
        />
        <path
          d="M77 321C134 321 139 252 196 252H265C309 252 313 210 342 185L449 112"
          fill="none"
          stroke="#163449"
          strokeWidth="19"
          strokeLinecap="round"
        />
        <path
          className="map-route-dashes"
          d="M77 321C134 321 139 252 196 252H265C309 252 313 210 342 185L449 112"
          fill="none"
          stroke="#d0ef8d"
          strokeWidth="2.5"
          strokeDasharray="3 11"
          strokeLinecap="round"
        />
        <g filter="url(#map-shadow)">
          <circle cx="77" cy="321" r="19" fill="#17364c" />
          <circle cx="77" cy="321" r="10" fill="#d0ef8d" />
          <circle cx="77" cy="321" r="4" fill="#17364c" />
          <circle cx="449" cy="112" r="22" fill="#17364c" />
          <circle cx="449" cy="112" r="12" fill="#d0ef8d" />
          <path d="M444 112L448 116 455 108" stroke="#17364c" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <circle cx="265" cy="252" r="7" fill="#fafaf4" stroke="#17364c" strokeWidth="3" />
        <g fontFamily="inherit" fill="#17364c">
          <text x="45" y="365" fontSize="19" fontWeight="750" letterSpacing="-.5">Lourdes</text>
          <text x="46" y="383" fontSize="10" fill="#697668" letterSpacing="1.3">TU PUNTO DE PARTIDA</text>
          <rect x="215" y="282" width="101" height="29" rx="14.5" fill="#fafaf4" />
          <text x="265" y="301" textAnchor="middle" fontSize="12" fontWeight="650">Santa Tecla</text>
          <text x="356" y="68" fontSize="19" fontWeight="750" letterSpacing="-.5">San Salvador</text>
          <text x="386" y="86" fontSize="10" fill="#697668" letterSpacing="1.2">MISMO DESTINO</text>
          <text x="150" y="218" fontSize="9" fill="#7e8c77" letterSpacing="1.8" transform="rotate(-5 150 218)">PANAMERICANA</text>
        </g>
        <g transform="translate(344 183) rotate(-34)" filter="url(#map-shadow)">
          <rect x="-24" y="-15" width="48" height="30" rx="11" fill="#fffef9" />
          <rect x="-11" y="-9" width="24" height="18" rx="5" fill="#17364c" />
          <path d="M-5-9V9M8-9V9" stroke="#d0ef8d" strokeWidth="2" />
          <path d="M-18-5V5M18-5V5" stroke="#17364c" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
      <div className="map-small-note">
        <span className="map-note-icon"><CarFront size={17} aria-hidden="true" /></span>
        <span>Ya vas para allá.<br /><strong>Compartí el camino.</strong></span>
      </div>
      {trip ? (
        <button className="map-trip-card" type="button" onClick={() => onSelect(trip)}>
          <div className="map-card-top">
            <span className="avatar avatar-lime">{trip.driverInitials}</span>
            <span className="map-card-person">
              <strong>{trip.driverName}</strong>
              <span>Viaje de ejemplo · {formatDate(trip.departureDate)}</span>
            </span>
            <ArrowUpRight size={19} aria-hidden="true" />
          </div>
          <div className="map-card-route">
            <span>{trip.origin}</span><span aria-hidden="true">→</span><span>{trip.destination}</span>
          </div>
          <div className="map-card-bottom">
            <span>{formatTime(trip.departureTime)}</span>
            <span><Armchair size={14} aria-hidden="true" /> {trip.seats} cupos</span>
            <strong>{money(trip.contribution)}</strong>
          </div>
        </button>
      ) : (
        <div className="map-trip-card map-trip-placeholder">
          <span className="map-placeholder-icon"><Route size={25} aria-hidden="true" /></span>
          <div><strong>Un asiento, otra posibilidad.</strong><p>El camino de siempre se puede compartir.</p></div>
        </div>
      )}
      <div className="map-caption"><span /> Mapa ilustrativo · no es GPS en tiempo real</div>
      <span className="map-corner-detail" aria-hidden="true">A → B</span>
    </div>
  );
}
