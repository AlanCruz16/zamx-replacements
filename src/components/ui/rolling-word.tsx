'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useDecorativeMotion } from '@/lib/decorative-motion';

interface RollingWordProps {
  texts: string[];
  /** Cuánto se queda cada palabra antes de dejar paso a la siguiente, en ms. */
  intervalMs?: number;
  className?: string;
  textClassName?: string;
}

/**
 * La palabra que cambia en la bienvenida: la que sale sube y se desvanece, la
 * que entra sube desde abajo.
 *
 * Sustituye a `GooeyText`, que fundía una palabra en la siguiente con un filtro
 * SVG de umbral sobre dos textos cuyo `filter: blur()` se reescribía en cada
 * fotograma. En Safari de macOS 27 ese filtro se calcula en la CPU fotograma a
 * fotograma: medido, entre el 200 % y el 450 % de CPU en los procesos de
 * WebKit con la bienvenida abierta, ventiladores incluidos. Desenfocar con una
 * transición de CSS en lugar del bucle tampoco bastaba (≈110 %): en Safari lo
 * que cuesta es el desenfoque animado, lo pinte quien lo pinte.
 *
 * Esta versión sólo anima `transform` y `opacity`, que el navegador compone en
 * la GPU sin volver a pintar el texto (≈6 % medido en el mismo Safari). No hay
 * bucle de `requestAnimationFrame`: un temporizador cambia la palabra cada
 * `intervalMs` y `animate-roll-in` / `animate-roll-out` (en el `@theme` de
 * `globals.css`) hacen el resto.
 *
 * La regla de cuándo moverse es la de siempre, `useDecorativeMotion` (tickets
 * 11 y 16 de «usable-on-a-phone»): ni en un teléfono ni con movimiento
 * reducido. Quieta, es la primera palabra en el flujo, que es la que se lee al
 * llegar de todas formas.
 */
export function RollingWord({
  texts,
  intervalMs = 2200,
  className,
  textClassName,
}: RollingWordProps) {
  const decorativeMotion = useDecorativeMotion();
  const [step, setStep] = React.useState(0);

  React.useEffect(() => {
    if (!decorativeMotion || texts.length < 2) return;

    const id = window.setInterval(() => setStep((s) => s + 1), intervalMs);
    return () => window.clearInterval(id);
  }, [decorativeMotion, texts.length, intervalMs]);

  const wordClassName = cn(
    'inline-block select-none text-center whitespace-nowrap text-6xl md:text-[60pt]',
    'text-[var(--foreground)]',
    textClassName
  );

  if (!decorativeMotion) {
    return (
      <div className={cn('relative', className)}>
        <div className="w-full h-full flex items-center justify-center">
          <span className={wordClassName}>{texts[0]}</span>
        </div>
      </div>
    );
  }

  const current = texts[step % texts.length];
  // La que sale sólo existe a partir del primer cambio: al llegar, la primera
  // palabra ya está en su sitio y no tiene que entrar desde ningún lado.
  const previous = step > 0 ? texts[(step - 1) % texts.length] : null;

  return (
    <div className={cn('relative', className)}>
      <div className="w-full h-full flex items-center justify-center">
        {previous !== null && (
          // La clave cambia con cada paso para que la animación vuelva a
          // empezar: un mismo elemento con la misma clase no la repite.
          <span
            key={`out-${step}`}
            aria-hidden="true"
            className={cn('absolute', wordClassName, 'animate-roll-out')}
          >
            {previous}
          </span>
        )}
        <span
          key={`in-${step}`}
          className={cn('absolute', wordClassName, step > 0 && 'animate-roll-in')}
        >
          {current}
        </span>
      </div>
    </div>
  );
}
