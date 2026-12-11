/**
 * La palabra que cambia en la bienvenida (tickets 11 y 16 de
 * «usable-on-a-phone», y el cambio de `GooeyText` a `RollingWord`).
 *
 * Quieta —en un teléfono o con movimiento reducido— tiene que seguir
 * leyéndose y no dejar nada en marcha. Animada, tiene que cambiar de palabra
 * sin pedir fotogramas: lo que se fue con `GooeyText` era un bucle de
 * `requestAnimationFrame` y un filtro SVG que en Safari quemaban la CPU, y eso
 * es lo que estas pruebas impiden que vuelva.
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act } from 'react';
import { aparato } from '@/test/aparato';
import { montar } from '@/test/render-component';
import { MOBILE_BREAKPOINT_PX } from '@/lib/decorative-motion';
import { RollingWord } from './rolling-word';

const PALABRAS = ['Ventiladores', 'Motores', 'Refacciones'];

let fotogramas: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  fotogramas = vi.spyOn(window, 'requestAnimationFrame');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** La palabra que se está leyendo: la que no está saliendo. */
function palabraVisible(contenedor: HTMLElement): string | null {
  return contenedor.querySelector('span:not([aria-hidden])')?.textContent ?? null;
}

describe('la palabra que cambia', () => {
  test('quieta, se lee y no cambia', () => {
    aparato({ ancho: 1440, quieto: true });

    const contenedor = montar(<RollingWord texts={PALABRAS} intervalMs={1000} />);
    act(() => vi.advanceTimersByTime(5000));

    expect(palabraVisible(contenedor)).toBe(PALABRAS[0]);
  });

  test('en un teléfono, se lee y no cambia', () => {
    aparato({ ancho: MOBILE_BREAKPOINT_PX - 1 });

    const contenedor = montar(<RollingWord texts={PALABRAS} intervalMs={1000} />);
    act(() => vi.advanceTimersByTime(5000));

    expect(palabraVisible(contenedor)).toBe(PALABRAS[0]);
  });

  test('en un escritorio, pasa a la siguiente palabra y vuelve a la primera', () => {
    aparato({ ancho: 1440, quieto: false });

    const contenedor = montar(<RollingWord texts={PALABRAS} intervalMs={1000} />);
    expect(palabraVisible(contenedor)).toBe(PALABRAS[0]);

    act(() => vi.advanceTimersByTime(1000));
    expect(palabraVisible(contenedor)).toBe(PALABRAS[1]);

    act(() => vi.advanceTimersByTime(2000));
    expect(palabraVisible(contenedor)).toBe(PALABRAS[0]);
  });

  test('la que sale queda oculta a los lectores de pantalla', () => {
    aparato({ ancho: 1440, quieto: false });

    const contenedor = montar(<RollingWord texts={PALABRAS} intervalMs={1000} />);
    act(() => vi.advanceTimersByTime(1000));

    expect(contenedor.querySelector('[aria-hidden="true"]')?.textContent).toBe(PALABRAS[0]);
  });

  test('animada, no pide fotogramas ni pasa por un filtro', () => {
    aparato({ ancho: 1440, quieto: false });

    const contenedor = montar(<RollingWord texts={PALABRAS} intervalMs={1000} />);
    act(() => vi.advanceTimersByTime(3000));

    // Lo que costaba en Safari: un bucle de fotogramas reescribiendo un
    // desenfoque, compuesto a través de un filtro SVG.
    expect(fotogramas).not.toHaveBeenCalled();
    expect(contenedor.innerHTML).not.toContain('filter');
  });
});
