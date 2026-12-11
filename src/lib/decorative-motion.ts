'use client';

import { useEffect, useState } from 'react';

/**
 * Cuánta animación decorativa admite el aparato que hay delante (ticket 11 de
 * «usable-on-a-phone»).
 *
 * Dos preguntas distintas que se contestaban por separado —o no se
 * contestaban—: si el aparato es lo bastante grande como para pagar un fondo
 * WebGL, y si quien lo usa ha pedido menos movimiento. `DottedSurface` se
 * hacía la primera a mano; el shader de las pantallas de acceso no se hacía
 * ninguna, y era el primer fondo que cualquiera carga. La segunda no se la
 * hacía nadie.
 *
 * Vive en un módulo porque todo lo que se mueve por adorno tiene que
 * contestarlas igual: el ticket dice «la misma regla», y una regla copiada en
 * dos sitios es una regla que en el tercer cambio ya no es la misma. Son tres
 * quienes la piden —los dos fondos y la palabra que muta en la bienvenida, que
 * la recibió en el ticket 16—, y el tercero es la prueba de que convenía que
 * estuviera escrita una sola vez. Lo que no cabe aquí son las
 * animaciones que pinta el CSS —el `fadeIn` de la bienvenida, el rebote del
 * indicador de escritura—: ésas las apaga `globals.css` con el mismo `@media`,
 * y este módulo sólo nombra la consulta para que ambos digan lo mismo.
 */

/** La consulta con la que el aparato dice que quiere menos movimiento. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * El ancho por debajo del cual no se monta nada que esté sólo por adorno. Es
 * el que `DottedSurface` ya usaba: el `md` de Tailwind, que es donde esta app
 * deja de maquetarse como un teléfono.
 */
export const MOBILE_BREAKPOINT_PX = 768;

/**
 * El tope de densidad al que se rasteriza un fondo WebGL.
 *
 * El shader es de precisión alta y pinta cada píxel de la pantalla en cada
 * fotograma, así que su coste va con el cuadrado de la densidad: a 3× son unos
 * tres millones de píxeles por fotograma, nueve veces los de 1×. Un fondo
 * borroso no se ve mejor por rasterizarlo a la densidad del aparato, y el
 * recorte no se nota en un degradado sin bordes.
 */
export const MAX_PIXEL_RATIO = 2;

/**
 * Los fotogramas por segundo a los que se anima un fondo decorativo.
 *
 * Safari llama a `requestAnimationFrame` al ritmo de la pantalla, que en un
 * Mac con ProMotion son 120 por segundo. Las olas del fondo de puntos se mueven
 * despacio y a 30 no se distinguen; medido en Safari de macOS 27, el fondo
 * pasa de ≈45 % a ≈12 % de CPU en los procesos de WebKit.
 */
export const DECORATIVE_FPS = 30;

/**
 * Si ya toca pintar otro fotograma, dado cuándo se pintó el último. Los
 * tiempos son los de `requestAnimationFrame`, en ms. Se deja un milisegundo de
 * margen porque los fotogramas no llegan exactos: sin él, a 60 Hz se pintaría
 * uno de cada tres y no uno de cada dos.
 */
export function frameIsDue(now: number, lastPainted: number, fps = DECORATIVE_FPS): boolean {
  return now - lastPainted >= 1000 / fps - 1;
}

/** La densidad a la que rasterizar, sin pasar de `MAX_PIXEL_RATIO`. */
export function cappedPixelRatio(devicePixelRatio: number): number {
  // Un aparato que no contesta densidad —o contesta algo que no es un número—
  // es 1×: es lo que vale un píxel CSS.
  if (!Number.isFinite(devicePixelRatio) || devicePixelRatio <= 0) return 1;
  return Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
}

/**
 * Si el aparato pide menos movimiento.
 *
 * Contesta `false` hasta que hay algo montado, porque en el servidor no hay
 * aparato al que preguntar y el primer render tiene que decir lo mismo a los
 * dos lados. Quien lo use para dejar algo quieto lo dejará quieto un
 * fotograma más tarde, que es el lado por el que conviene equivocarse: lo otro
 * sería pintar en el servidor una pantalla que el cliente contradice.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;

    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReduced(query.matches);

    // jsdom trae `matchMedia` pero no siempre la escucha; allí no cambia nada.
    if (typeof query.addEventListener !== 'function') return;

    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Si toca mover algo que sólo está por adorno.
 *
 * Falso mientras no haya nada montado —lo que esto guarda es lo más caro que
 * esta app pinta, y montarlo en el servidor para desmontarlo al hidratar es
 * pagarlo dos veces—, falso por debajo del breakpoint y falso si se ha pedido
 * menos movimiento.
 *
 * Se llamaba `useDecorativeBackground` mientras lo único que preguntaba era si
 * montar un fondo WebGL (ticket 15 y 16 de «usable-on-a-phone»). La regla
 * nunca fue sobre fondos: es la de arriba, y la palabra que mutaba en la
 * bienvenida —que no es un fondo— la necesita igual, por lo mismo y con la
 * misma respuesta. Un nombre que dice quién fue el primero en usarla deja la
 * siguiente llamada pareciendo un abuso, y de ahí a escribir el breakpoint por
 * tercera vez hay un paso.
 */
export function useDecorativeMotion(): boolean {
  const reduced = usePrefersReducedMotion();
  const [wideEnough, setWideEnough] = useState(false);

  useEffect(() => {
    const measure = () => setWideEnough(window.innerWidth >= MOBILE_BREAKPOINT_PX);
    measure();

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  return wideEnough && !reduced;
}

/**
 * El cuerpo del `@media (prefers-reduced-motion: reduce)` de una hoja de
 * estilos, o cadena vacía si no está. Lo lee la comprobación que vigila que la
 * hoja siga apagando las animaciones que no pasan por este módulo.
 */
export function reducedMotionBlock(css: string): string {
  const opening = css.indexOf(`@media ${REDUCED_MOTION_QUERY}`);
  if (opening === -1) return '';

  let depth = 0;
  for (let i = css.indexOf('{', opening); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) {
      return css.slice(css.indexOf('{', opening) + 1, i);
    }
  }
  return '';
}
