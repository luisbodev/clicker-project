import Link from "next/link";
import { ArrowLeft, Route } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f9f4] px-6 text-[#12263a]">
      <div className="max-w-md text-center">
        <Route className="mx-auto mb-6 size-12" aria-hidden="true" />
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest">
          Ruta no encontrada · 404
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Parece que nos desviamos.
        </h1>
        <p className="mt-4 text-slate-600">
          Esta página no existe, pero todavía podemos compartir el camino.
        </p>
        <Button asChild className="mt-8">
          <Link href="/">
            <ArrowLeft aria-hidden="true" />
            Volver a Clicker
          </Link>
        </Button>
      </div>
    </main>
  );
}
