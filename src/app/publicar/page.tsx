import type { Metadata } from "next";
import { Suspense } from "react";
import ClickerApp from "@/components/clicker-app";

export const metadata: Metadata = {
  title: "Compartí tu ruta",
};

export default function PublishPage() {
  return (
    <Suspense
      fallback={
        <main className="page-container min-h-screen py-24" aria-busy="true">
          <p className="eyebrow">COMPARTÍ TU RUTA</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight">
            Tu camino puede tener compañía.
          </h1>
          <p className="mt-4 text-slate-600" role="status">
            Preparando el formulario…
          </p>
        </main>
      }
    >
      <ClickerApp initialView="publish" />
    </Suspense>
  );
}
