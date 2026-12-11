'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { destinationAfterSignIn, keepingRedirect, widgetUrlFor } from '@/lib/sign-in-flow';

/** Lo que Clerk le pasa a `navigate` al abrir la sesión, en lo que aquí se usa. */
type Arrival = {
  session: { currentTask?: { key: string } | null } | null;
  decorateUrl: (url: string) => string;
};

/**
 * Cómo se sale de una pantalla de cuenta —el inicio de sesión (ticket 20 de
 * «usable-on-a-phone») y el alta (ticket 21)—, que es igual en las dos:
 *
 * - quien llega con la sesión ya abierta se va a su destino sin ver el
 *   formulario, como hacía el widget; si no, Clerk rechazaría su intento con
 *   un error que no le diría nada;
 * - al abrir la sesión se va a la `redirect_url` con la que llegó, o a la raíz;
 * - una tarea de sesión pendiente la resuelve el widget de Clerk, que es lo
 *   único en esta app que sabe resolverlas.
 */
export function useLeaveAccountScreen() {
  const router = useRouter();
  const { isSignedIn } = useAuth();

  // Una vez abierta la sesión, la navegación es de `finalize`; el efecto de
  // abajo no debe mandar al Customer a otro sitio a la vez.
  const leaving = useRef(false);

  /** Al widget, sin perder la ruta protegida de la que venía el Customer. */
  const toWidget = useCallback(
    (path: string) => {
      leaving.current = true;
      router.push(keepingRedirect(path, window.location.search));
    },
    [router]
  );

  const destination = () =>
    destinationAfterSignIn(
      new URLSearchParams(window.location.search).get('redirect_url'),
      window.location.origin
    );

  useEffect(() => {
    if (isSignedIn && !leaving.current) {
      leaving.current = true;
      router.replace(destination());
    }
  }, [isSignedIn, router]);

  /**
   * Abre la sesión que Clerk acaba de crear —la de un inicio de sesión o la de
   * un alta— y lleva al Customer a su destino. Devuelve el error de Clerk, si
   * lo hubo, para que el formulario lo diga.
   */
  const finalize = async (resource: {
    finalize: (params: { navigate: (arrival: Arrival) => void }) => Promise<{ error: unknown }>;
  }): Promise<unknown> => {
    leaving.current = true;
    const { error } = await resource.finalize({
      navigate: ({ session, decorateUrl }) => {
        if (session?.currentTask) {
          toWidget(widgetUrlFor(session.currentTask));
          return;
        }
        const url = decorateUrl(destination());
        if (url.startsWith('http')) window.location.href = url;
        else router.push(url);
      },
    });
    if (error) leaving.current = false;
    return error;
  };

  return { toWidget, finalize };
}
