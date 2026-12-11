"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f9f4] px-6 text-[#12263a]">
      <div className="max-w-md text-center">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest">
          Hagamos una pausa
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          No pudimos cargar esta ruta.
        </h1>
        <p className="mt-4 text-slate-600">
          Revisá tu conexión e intentá de nuevo.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button onClick={reset}>Volver a intentar</Button>
          <Button asChild variant="outline">
            <Link href="/">Ir al inicio</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
