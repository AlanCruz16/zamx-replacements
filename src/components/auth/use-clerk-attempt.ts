'use client';

import { useState } from 'react';

/**
 * Un viaje a Clerk desde una pantalla de cuenta —el inicio de sesión (ticket 20
 * de «usable-on-a-phone») y el alta (ticket 21)— y lo que el formulario le
 * enseña al Customer mientras tanto: el botón ocupado, el problema de cada
 * campo y el aviso de «te mandamos otro código».
 *
 * Una sola copia para las dos pantallas: con dos, la que se queda atrás es la
 * que deja al Customer con el botón bloqueado o sin mensaje.
 *
 * `explain` traduce un error de Clerk a qué decir y junto a qué campo; cada
 * pantalla trae el suyo (`signInFailure`, `signUpFailure`).
 */
export function useClerkAttempt<Place extends string>(
  explain: (error: unknown) => { field: Place; message: string }
) {
  const [problems, setProblems] = useState<Partial<Record<Place, string>>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Dice lo que pasó junto a su campo y devuelve los botones. */
  const fail = (error: unknown) => {
    const { field, message } = explain(error);
    setProblems({ [field]: message } as Partial<Record<Place, string>>);
    setBusy(false);
  };

  /** Lo que falta antes de llamar a Clerk: se dice sin gastar el viaje. */
  const missing = (found: Partial<Record<Place, string>>) => {
    setProblems(found);
    setNotice(null);
  };

  /**
   * Un viaje a Clerk. Lo que lance —la red caída, sobre todo— acaba en el
   * mensaje general y devuelve los botones: un formulario bloqueado no deja
   * reintentar. `then` es lo que toca si Clerk dice que sí, y es responsable de
   * devolver los botones si la pantalla se queda (`done`).
   */
  const attempt = async (
    run: () => Promise<{ error: unknown }>,
    then: () => void | Promise<void>
  ) => {
    setBusy(true);
    setProblems({});
    setNotice(null);
    try {
      const { error } = await run();
      if (error) return fail(error);
      await then();
    } catch (error) {
      fail(error);
    }
  };

  /** El paso terminó y la pantalla se queda: devuelve los botones, con un aviso si lo hay. */
  const done = (withNotice: string | null = null) => {
    setNotice(withNotice);
    setBusy(false);
  };

  /** Todo limpio, como al llegar: para «usar otro correo». */
  const clear = () => {
    setProblems({});
    setNotice(null);
    setBusy(false);
  };

  return { problems, notice, busy, fail, missing, attempt, done, clear };
}
