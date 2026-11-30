'use client';

import dynamic from 'next/dynamic';
import type React from 'react';
import { useDecorativeMotion } from '@/lib/decorative-motion';

export type DottedSurfaceProps = Omit<React.ComponentProps<'div'>, 'ref'>;

/**
 * El fondo de puntos del chat (tickets 11 y 15 de «usable-on-a-phone»).
 *
 * La regla de cuándo montarse —no en un teléfono, no si se ha pedido menos
 * movimiento— la lleva `useDecorativeMotion`, compartida con el shader de las
 * pantallas de acceso. Aquí vivía antes la mitad del ancho, escrita a mano; el
 * shader no tenía ninguna, y dos copias de la misma regla dejan de ser la misma
 * en cuanto una cambie.
 *
 * Cumplir la regla no bastaba. El módulo del lienzo importa `three` de forma
 * estática, así que la biblioteca entraba en el trozo que carga el chat tanto
 * si se iba a dibujar como si no, y en un teléfono se bajaba y se compilaba
 * entera para terminar devolviendo `null`. El ticket 15 la saca del camino
 * moviendo el lienzo a otro archivo que sólo se pide cuando la respuesta ya es
 * que sí: en este no se importa `three` en ninguna rama.
 *
 * `ssr: false` porque no hay WebGL en el servidor, y porque pintarlo allí para
 * quitarlo al hidratar es pagarlo dos veces.
 */
const DottedSurfaceCanvas = dynamic(() => import('./dotted-surface-canvas'), { ssr: false });

export function DottedSurface(props: DottedSurfaceProps) {
  const decorativeMotion = useDecorativeMotion();

  // La condición va aquí y no dentro del lienzo: es la diferencia entre no
  // montarlo y no bajarlo.
  if (!decorativeMotion) return null;

  return <DottedSurfaceCanvas {...props} />;
}
