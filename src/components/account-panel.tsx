"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Loader2, LogOut } from "lucide-react";
import { getGoogleAvailability, signInWithGoogle, signInWithPassword, signOutAccount, signUpWithPassword } from "@/lib/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccountSession } from "./account-session";
import { errorMessage } from "./ui-utils";

function AccessForm({ local }: { local: boolean }) {
  const id = useId();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [guestDestination, setGuestDestination] = useState<"/viajes" | "/publicar">("/viajes");
  const [busy, setBusy] = useState<"password" | "google" | null>(null);
  const [googleAvailable, setGoogleAvailable] = useState<boolean | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const [error, setError] = useState("");
  const registering = mode === "register";

  useEffect(() => {
    if (local) return;
    let active = true;
    getGoogleAvailability().then(
      (available) => { if (active) setGoogleAvailable(available); },
      () => { if (active) setGoogleAvailable(false); },
    );
    return () => { active = false; };
  }, [local]);

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (local || busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setBusy("password");
    setError("");
    setCheckEmail(false);
    try {
      if (registering) {
        const result = await signUpWithPassword(email, password);
        if (result === "check-email") {
          setMode("login");
          setCheckEmail(true);
        }
      } else {
        await signInWithPassword(email, password);
      }
      form.reset();
    } catch (cause) {
      setError(errorMessage(cause, "No pudimos completar el acceso. Revisá tu conexión e intentá otra vez."));
    } finally {
      setBusy(null);
    }
  }

  async function continueWithGoogle() {
    if (local || !googleAvailable || busy) return;
    setBusy("google");
    setError("");
    setCheckEmail(false);
    try {
      await signInWithGoogle();
    } catch (cause) {
      setError(errorMessage(cause, "No pudimos abrir Google. Intentá otra vez o usá tu correo."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {local && (
        <div className="inline-message message-info">
          <p><strong>Demo local, sin cuentas reales.</strong> Acá podés probar los viajes como invitado, sin ingresar tus datos.</p>
        </div>
      )}
      {checkEmail && (
        <div className="inline-message message-success" role="status">
          <p><strong>Revisá tu correo.</strong> Abrí el enlace de confirmación en este mismo navegador. Si ya confirmaste tu cuenta, iniciá sesión.</p>
        </div>
      )}
      <Tabs
        className="mt-6"
        value={mode}
        onValueChange={(value) => {
          setMode(value === "register" ? "register" : "login");
          setCheckEmail(false);
          setError("");
        }}
      >
        <TabsList className="role-tabs" aria-label="Elegir cómo acceder">
          <TabsTrigger value="login" disabled={Boolean(busy)}>Iniciar sesión</TabsTrigger>
          <TabsTrigger value="register" disabled={Boolean(busy)}>Crear cuenta</TabsTrigger>
        </TabsList>
        <TabsContent value={mode} key={mode} className="mt-3">
          <form method="post" onSubmit={submitPassword} aria-label={registering ? "Crear cuenta con correo" : "Iniciar sesión con correo"}>
            <fieldset disabled={local || Boolean(busy)} className="grid min-w-0 gap-4">
              <div className="form-field">
                <Label htmlFor={`${id}-email`}>Correo electrónico</Label>
                <Input
                  id={`${id}-email`}
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  maxLength={254}
                  onInvalid={(event) => event.currentTarget.setCustomValidity("Escribí una dirección de correo válida.")}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                />
              </div>
              <div className="form-field">
                <Label htmlFor={`${id}-password`}>Contraseña</Label>
                <Input
                  id={`${id}-password`}
                  name="password"
                  type="password"
                  autoComplete={registering ? "new-password" : "current-password"}
                  required
                  minLength={registering ? 6 : undefined}
                  aria-describedby={registering ? `${id}-password-help` : undefined}
                  onInvalid={(event) => event.currentTarget.setCustomValidity(registering ? "Usá al menos 6 caracteres." : "Escribí tu contraseña.")}
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                />
                {registering && <p id={`${id}-password-help`} className="text-xs text-muted-foreground">Usá al menos 6 caracteres.</p>}
              </div>
              <Button type="submit" className="button button-navy w-full" disabled={local || Boolean(busy)} aria-busy={busy === "password"}>
                {busy === "password" ? <><Loader2 className="spin" aria-hidden="true" /> Un momento…</> : <>{registering ? "Crear cuenta" : "Iniciar sesión"} <ArrowRight aria-hidden="true" /></>}
              </Button>
            </fieldset>
          </form>
        </TabsContent>
      </Tabs>
      {error && <div className="inline-message message-error" role="alert"><p>{error}</p></div>}
      <div className="mt-5 border-t pt-5">
        <Button
          type="button"
          variant="outline"
          className="button button-white w-full"
          disabled={local || googleAvailable !== true || Boolean(busy)}
          aria-describedby={googleAvailable ? undefined : `${id}-google-help`}
          aria-busy={busy === "google"}
          onClick={continueWithGoogle}
        >
          {busy === "google" ? <><Loader2 className="spin" aria-hidden="true" /> Abriendo Google…</> : "Continuar con Google"}
        </Button>
        {googleAvailable !== true && (
          <p id={`${id}-google-help`} role="status" className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {local ? "Google no está disponible en la demo local." : googleAvailable === null ? "Comprobando si Google está disponible…" : "El acceso con Google no está disponible por ahora. Podés ingresar con correo y contraseña."}
          </p>
        )}
      </div>
      <div className="mt-6 border-t pt-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Los viajes y las solicitudes que hiciste como invitado pertenecen a esa sesión. No se transfieren a tu cuenta al ingresar.
        </p>
        <fieldset className="mt-4" disabled={Boolean(busy)}>
          <legend className="text-sm font-semibold">¿Cómo querés probar la demo?</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Label className="min-h-10 cursor-pointer rounded-lg border px-3">
              <input type="radio" name={`${id}-guest-role`} checked={guestDestination === "/viajes"} onChange={() => setGuestDestination("/viajes")} className="accent-primary" /> Pasajero
            </Label>
            <Label className="min-h-10 cursor-pointer rounded-lg border px-3">
              <input type="radio" name={`${id}-guest-role`} checked={guestDestination === "/publicar"} onChange={() => setGuestDestination("/publicar")} className="accent-primary" /> Conductor
            </Label>
          </div>
        </fieldset>
        <Button asChild variant="outline" className="button button-white mt-3 w-full">
          <Link href={guestDestination} onNavigate={(event) => { if (busy) event.preventDefault(); }} aria-disabled={Boolean(busy)}>
            Continuar como invitado <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </>
  );
}

function AccountDetails({ email }: { email?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signOutAccount();
    } catch (cause) {
      setError(errorMessage(cause, "No pudimos cerrar tu sesión. Revisá tu conexión e intentá otra vez."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      {email && (
        <div className="rounded-xl bg-muted p-4">
          <p className="text-xs text-muted-foreground">Correo de tu cuenta</p>
          <p className="mt-1 break-all text-sm font-semibold">{email}</p>
        </div>
      )}
      <Button asChild className="button button-navy mt-4 w-full">
        <Link href="/solicitudes">Ver mi actividad <ArrowRight size={17} aria-hidden="true" /></Link>
      </Button>
      <div className="mt-3 flex flex-wrap justify-between gap-3">
        <Link href="/viajes" className="text-link">Buscar un viaje <ArrowUpRight size={15} aria-hidden="true" /></Link>
        <Link href="/publicar" className="text-link">Publicar un viaje <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
      {error && <div className="inline-message message-error" role="alert"><p>{error}</p></div>}
      <div className="mt-5 border-t pt-5">
        <Button type="button" variant="outline" className="button button-white w-full" onClick={signOut} disabled={busy} aria-busy={busy}>
          {busy ? <Loader2 className="spin" aria-hidden="true" /> : <LogOut aria-hidden="true" />}
          {busy ? "Cerrando sesión…" : "Cerrar sesión"}
        </Button>
      </div>
    </div>
  );
}

export default function AccountPanel() {
  const session = useAccountSession();
  const owner = session.user && !session.user.is_anonymous ? session.user : null;

  return (
    <>
      <p className="eyebrow">CONDUCTORES Y PASAJEROS</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{owner ? "Mi cuenta" : "Ingresá a Clicker"}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Con la misma cuenta podés pedir un asiento o publicar un viaje. Los recorridos son de ejemplo
        {session.status === "local" ? "." : "; el correo con el que ingresás es real y no se muestra en los viajes."}
      </p>
      {session.status === "loading" ? (
        <p className="mt-6 flex items-center gap-2 text-sm" role="status"><Loader2 className="spin" size={18} aria-hidden="true" /> Revisando tu sesión…</p>
      ) : session.status === "error" ? (
        <>
          <div className="inline-message message-error" role="alert"><p>{session.message}</p></div>
          <Button className="button button-white mt-4" variant="outline" onClick={() => window.location.reload()}>Volver a intentar</Button>
        </>
      ) : owner ? (
        <AccountDetails key={owner.id} email={owner.email} />
      ) : (
        <AccessForm key={session.user?.id ?? session.status} local={session.status === "local"} />
      )}
    </>
  );
}
