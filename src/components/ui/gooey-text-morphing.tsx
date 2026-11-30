'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useDecorativeMotion } from '@/lib/decorative-motion';

interface GooeyTextProps {
  texts: string[];
  morphTime?: number;
  cooldownTime?: number;
  className?: string;
  textClassName?: string;
}

/**
 * La palabra que muta en la bienvenida.
 *
 * Pregunta `useDecorativeMotion`, la misma regla que decide si se monta un
 * fondo WebGL, y no sólo si se ha pedido menos movimiento (ticket 16 de
 * «usable-on-a-phone»). El ticket 11 dejó esa regla con dos mitades —ni por
 * debajo del breakpoint, ni con movimiento reducido—; los dos fondos
 * recibieron las dos y esto se quedó con la segunda. No fue una decisión: es lo
 * que sobró de la mitad del ticket que iba de movimiento reducido.
 *
 * Lo que costaba la mitad que faltaba: un bucle de `requestAnimationFrame` que
 * no termina nunca mientras la bienvenida esté abierta, reescribiendo un
 * `filter: blur()` en dos elementos en cada fotograma —unas cien escrituras de
 * estilo por segundo, medidas— y componiéndolos a través de un filtro SVG de
 * matriz de color. Las dos cosas son de lo peor que se le puede pedir a la GPU
 * de un teléfono, y se le estaban pidiendo en la primera pantalla que ve.
 */
export function GooeyText({
  texts,
  morphTime = 1,
  cooldownTime = 0.25,
  className,
  textClassName,
}: GooeyTextProps) {
  const decorativeMotion = useDecorativeMotion();
  const text1Ref = React.useRef<HTMLSpanElement>(null);
  const text2Ref = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    if (!decorativeMotion) return;

    let textIndex = texts.length - 1;
    let time = new Date();
    let morph = 0;
    let cooldown = cooldownTime;

    const setMorph = (fraction: number) => {
      if (text1Ref.current && text2Ref.current) {
        text2Ref.current.style.filter = `blur(${Math.min(8 / fraction - 8, 100)}px)`;
        text2Ref.current.style.opacity = `${Math.pow(fraction, 0.4) * 100}%`;

        fraction = 1 - fraction;
        text1Ref.current.style.filter = `blur(${Math.min(8 / fraction - 8, 100)}px)`;
        text1Ref.current.style.opacity = `${Math.pow(fraction, 0.4) * 100}%`;
      }
    };

    const doCooldown = () => {
      morph = 0;
      if (text1Ref.current && text2Ref.current) {
        text2Ref.current.style.filter = '';
        text2Ref.current.style.opacity = '100%';
        text1Ref.current.style.filter = '';
        text1Ref.current.style.opacity = '0%';
      }
    };

    const doMorph = () => {
      morph -= cooldown;
      cooldown = 0;
      let fraction = morph / morphTime;

      if (fraction > 1) {
        cooldown = cooldownTime;
        fraction = 1;
      }

      setMorph(fraction);
    };

    let animationFrameId: number;

    function animate() {
      animationFrameId = requestAnimationFrame(animate);
      const newTime = new Date();
      const shouldIncrementIndex = cooldown > 0;
      let dt = (newTime.getTime() - time.getTime()) / 1000;
      time = newTime;

      // Cap dt to prevent erratic behavior when switching tabs
      if (dt > 0.1) dt = 0.016;

      cooldown -= dt;

      if (cooldown <= 0) {
        if (shouldIncrementIndex) {
          textIndex = (textIndex + 1) % texts.length;
          if (text1Ref.current && text2Ref.current) {
            text1Ref.current.textContent = texts[textIndex % texts.length];
            text2Ref.current.textContent = texts[(textIndex + 1) % texts.length];
          }
        }
        doMorph();
      } else {
        doCooldown();
      }
    }

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [texts, morphTime, cooldownTime, decorativeMotion]);

  /*
    Quieto no es «lo mismo sin animar» (tickets 11 y 16 de «usable-on-a-phone»).

    Lo que se ve aquí lo escribe la propia animación: los dos `span` nacen
    vacíos y es el bucle quien les pone texto, opacidad y desenfoque. Cortar el
    bucle y dejar este JSX no dejaría una palabra quieta, dejaría dos palabras
    vacías. Y el filtro `threshold` sólo es legible sobre el desenfoque para el
    que está calculado: aplicado a un texto nítido lo recorta.

    Así que la versión quieta es otra: una palabra —la primera de la lista, que
    es la que se lee de todas formas al llegar— en el flujo y sin filtro. Misma
    letra y mismo color; lo que falta es el camino entre una y la siguiente.

    Desde el ticket 16 es también lo que ve un teléfono, y no por ser un caso
    aparte: es la misma rama, pedida por la misma regla. La frase se lee entera
    igual —«Cotiza aquí tu ventilador»—, que es lo que esta pantalla tiene que
    decir; lo que el teléfono no paga es el camino hasta «reemplazo».
  */
  if (!decorativeMotion) {
    return (
      <div className={cn('relative', className)}>
        <div className="w-full h-full flex items-center justify-center">
          <span
            className={cn(
              'inline-block select-none text-center whitespace-nowrap text-6xl md:text-[60pt]',
              'text-[var(--foreground)]',
              textClassName
            )}
          >
            {texts[0]}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('relative', className)}>
      <svg className="absolute h-0 w-0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="threshold" x="-20%" y="-20%" width="140%" height="140%">
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="1 0 0 0 0
                      0 1 0 0 0
                      0 0 1 0 0
                      0 0 0 255 -140"
            />
          </filter>
        </defs>
      </svg>

      <div
        className="w-full h-full flex items-center justify-center"
        style={{ filter: 'url(#threshold)' }}
      >
        <span
          ref={text1Ref}
          className={cn(
            'absolute inline-block select-none text-center whitespace-nowrap text-6xl md:text-[60pt]',
            'text-[var(--foreground)]',
            textClassName
          )}
        />
        <span
          ref={text2Ref}
          className={cn(
            'absolute inline-block select-none text-center whitespace-nowrap text-6xl md:text-[60pt]',
            'text-[var(--foreground)]',
            textClassName
          )}
        />
      </div>
    </div>
  );
}
