"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { User } from "@supabase/supabase-js";
import { getAccount, subscribeAccount } from "@/lib/account";
import { getConnectionMode, getCurrentSessionId } from "@/lib/rides";
import { errorMessage } from "./ui-utils";

type AccountSession =
  | { status: "loading" | "local"; user: null }
  | { status: "ready"; user: User | null }
  | { status: "error"; user: null; message: string };

const loading: AccountSession = { status: "loading", user: null };
const localGuest: AccountSession = { status: "local", user: null };

export function useAccountSession({ guestForTrips = false } = {}): AccountSession {
  const local = getConnectionMode() === "local";
  const [session, setSession] = useState<AccountSession>(loading);

  useLayoutEffect(() => {
    if (local) return;
    let active = true;
    let revision = 0;
    let unsubscribe: (() => void) | undefined;

    function showUser(user: User | null) {
      setSession((current) => current.status === "ready" && current.user === user ? current : { status: "ready", user });
    }

    function readSession() {
      const reading = ++revision;
      getAccount().then(
        (user) => {
          if (active && reading === revision) showUser(user);
        },
        (cause) => {
          if (active && reading === revision) {
            setSession({ status: "error", user: null, message: errorMessage(cause, "No pudimos leer tu sesión.") });
          }
        },
      );
    }

    // El historial del navegador también puede conservar una página completa.
    function onPageHide(event: PageTransitionEvent) {
      if (event.persisted) {
        revision++;
        flushSync(() => setSession(loading));
      }
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) readSession();
    }

    queueMicrotask(() => {
      if (!active) return;
      try {
        unsubscribe = subscribeAccount((user) => {
          revision++;
          if (active) showUser(user);
        });
        readSession();
      } catch (cause) {
        setSession({ status: "error", user: null, message: errorMessage(cause, "No pudimos conectar con tu cuenta.") });
      }
    });
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      active = false;
      unsubscribe?.();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      // Next conserva páginas ocultas con Activity. Al volver, verificamos la identidad antes de mostrar datos.
      setSession(loading);
    };
  }, [local]);

  const signedOut = guestForTrips && !local && session.status === "ready" && !session.user ? session : null;
  useEffect(() => {
    if (!signedOut) return;
    let active = true;

    function finish(next: AccountSession) {
      if (active) setSession((current) => current === signedOut ? next : current);
    }
    async function startGuest() {
      try {
        // Fuera del listener de Auth: solo los viajes necesitan crear un invitado.
        await getCurrentSessionId();
        if (!active) return;
        const user = await getAccount();
        if (!user) throw new Error("No pudimos iniciar la sesión de invitado.");
        finish({ status: "ready", user });
      } catch (cause) {
        finish({ status: "error", user: null, message: errorMessage(cause, "No pudimos iniciar la sesión de invitado.") });
      }
    }
    void startGuest();
    return () => { active = false; };
  }, [signedOut]);

  if (local) return localGuest;
  return signedOut ? loading : session;
}
