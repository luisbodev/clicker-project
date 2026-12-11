"use client";

import Link from "next/link";
import { Armchair, ArrowRight, ArrowUpRight, CarFront, Check, MapPin, Route, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RouteMark } from "./brand";

export default function HomeSections() {
  return (
    <>
      <section className="how-section" id="como-funciona" aria-labelledby="how-title">
        <div className="page-container">
          <div className="section-heading how-heading">
            <div><p className="eyebrow">MENOS VUELTAS. MÁS COINCIDENCIAS.</p><h2 id="how-title">Compartir el camino<br />es así de simple.</h2></div>
            <p>Alguien ya va para donde vos vas.<br />Clicker ayuda a encontrar ese punto en común.</p>
          </div>
          <div className="steps-grid">
            <article className="step-card">
              <div className="step-art step-art-one" aria-hidden="true"><span className="step-number">01</span><div className="step-role-icon"><Armchair size={29} strokeWidth={1.6} /></div><span className="step-plus">+</span><div className="step-role-icon step-role-car"><CarFront size={29} strokeWidth={1.6} /></div></div>
              <h3>Hoy, ¿cómo vas?</h3><p>Buscá un asiento o compartí los que te sobran. Podés cambiar de rol cuando querrás.</p>
            </article>
            <article className="step-card">
              <div className="step-art step-art-two" aria-hidden="true"><span className="step-number">02</span><span className="step-route-start"><MapPin size={23} /></span><svg viewBox="0 0 160 70" fill="none"><path d="M8 48H55C78 48 78 20 104 20H152" stroke="#17364c" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 7" /></svg><span className="step-route-end"><MapPin size={23} /></span></div>
              <h3>Encontrá tu misma ruta.</h3><p>Hacé coincidir origen, destino y horario. El conductor ofrece un recorrido que ya iba a hacer.</p>
            </article>
            <article className="step-card">
              <div className="step-art step-art-three" aria-hidden="true"><span className="step-number">03</span><div className="step-request"><span><Check size={17} /></span><div><strong>¡Hay un camino en común!</strong><small>Solicitud de ejemplo · pendiente</small></div></div><Sparkles className="step-sparkle" size={22} strokeWidth={1.5} /></div>
              <h3>Probá pedir tu asiento.</h3><p>Revisá el aporte y guardá una solicitud. En esta demo no se reserva ni se cobra un viaje real.</p>
            </article>
          </div>
        </div>
      </section>
      <section className="roles-section page-container" aria-labelledby="roles-title">
        <div className="roles-panel">
          <div className="roles-intro"><span className="roles-symbol"><Route size={31} strokeWidth={1.5} aria-hidden="true" /></span><p className="eyebrow">UNA PERSONA. DOS FORMAS DE IR.</p><h2 id="roles-title">A veces manejás.<br />A veces te llevan.<br /><span>Siempre compartís.</span></h2><p>No tenés que elegir un solo lado. Clicker se mueve con tu día.</p><div className="roles-decoration" aria-hidden="true"><span /><span /><span /><ArrowUpRight size={42} strokeWidth={1} /></div></div>
          <Tabs defaultValue="passenger" className="role-benefits">
            <TabsList className="role-tabs" aria-label="Ver beneficios según tu rol">
              <TabsTrigger value="passenger"><Armchair size={17} aria-hidden="true" /> Busco asiento</TabsTrigger>
              <TabsTrigger value="driver"><CarFront size={17} aria-hidden="true" /> Tengo carro</TabsTrigger>
            </TabsList>
            <TabsContent value="passenger" className="role-content">
              <span className="role-content-icon"><Armchair size={29} strokeWidth={1.5} aria-hidden="true" /></span><h3>Un asiento que va<br />con tu día.</h3><p>Encontrá a quien ya lleva tu mismo rumbo y elegí el recorrido que encaja con vos.</p><ul className="check-list"><li><Check size={17} aria-hidden="true" /> Buscá por ruta, fecha y horario.</li><li><Check size={17} aria-hidden="true" /> Revisá el aporte antes de solicitar.</li><li><Check size={17} aria-hidden="true" /> Tené tus solicitudes a mano.</li></ul><Button asChild className="button button-navy"><Link href="#viajes">Encontrá tu ruta <ArrowUpRight size={18} aria-hidden="true" /></Link></Button>
            </TabsContent>
            <TabsContent value="driver" className="role-content">
              <span className="role-content-icon"><CarFront size={29} strokeWidth={1.5} aria-hidden="true" /></span><h3>Tu carro.<br />Tu misma ruta.</h3><p>Ofrecé asientos en el recorrido que ya tenés planeado. Vos definís los detalles.</p><ul className="check-list"><li><Check size={17} aria-hidden="true" /> Publicá tu origen, destino y hora.</li><li><Check size={17} aria-hidden="true" /> Elegí de 1 a 4 asientos para compartir.</li><li><Check size={17} aria-hidden="true" /> Definí un aporte de ejemplo.</li></ul><Button asChild className="button button-navy"><Link href="/publicar">Publicá tu recorrido <ArrowUpRight size={18} aria-hidden="true" /></Link></Button>
            </TabsContent>
          </Tabs>
        </div>
      </section>
      <section className="closing-section page-container">
        <RouteMark className="closing-mark" /><p className="eyebrow">DE LOURDES A SAN SALVADOR. Y DE VUELTA.</p><h2>El camino es el mismo.<br /><span>La forma de ir puede cambiar.</span></h2><Button asChild variant="link" className="text-link closing-link"><Link href="#viajes">Hacé tu primera coincidencia de ejemplo <ArrowRight size={20} aria-hidden="true" /></Link></Button>
      </section>
    </>
  );
}
