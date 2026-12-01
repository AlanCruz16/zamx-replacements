/**
 * Quién decide si hay fondo de puntos en el chat (ticket 15 de
 * «usable-on-a-phone»).
 *
 * El ticket 11 dejó este fondo ya apagado en un teléfono y por eso no llegó a
 * tener pruebas propias: la condición estaba a la vista en la primera línea
 * del componente. Lo que el 15 descubre es que esa línea no era el final de la
 * historia —`three` se bajaba igual, porque estaba importado en el mismo
 * archivo que la condición—, y eso ya no se ve leyendo: hay que preguntar si
 * el módulo se pidió.
 *
 * Es la misma prueba que la del shader de las pantallas de acceso, sobre el
 * otro fondo. Están las dos porque la regla es una sola y lo que confirma que
 * lo es son los dos sitios contestando igual.
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { aparato } from '@/test/aparato';
import { asentar, montar } from '@/test/render-component';
import { MOBILE_BREAKPOINT_PX } from '@/lib/decorative-motion';
import { DottedSurface } from './dotted-surface';

const cargas = vi.hoisted(() => ({ lienzo: 0 }));

vi.mock('./dotted-surface-canvas', () => {
  cargas.lienzo++;
  return { default: () => <div data-lienzo="simulado" /> };
});

beforeEach(() => {
  cargas.lienzo = 0;
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('el fondo de puntos del chat', () => {
  test('en un teléfono no monta nada ni se baja el lienzo', async () => {
    aparato({ ancho: MOBILE_BREAKPOINT_PX - 1 });

    const contenedor = montar(<DottedSurface />);
    await asentar();

    expect(contenedor.querySelector('[data-lienzo]')).toBeNull();
    expect(cargas.lienzo).toBe(0);
  });

  test('quien ha pedido menos movimiento tampoco', async () => {
    aparato({ ancho: 1440, quieto: true });

    montar(<DottedSurface />);
    await asentar();

    expect(cargas.lienzo).toBe(0);
  });

  test('en un escritorio se monta', async () => {
    aparato({ ancho: 1440 });

    const contenedor = montar(<DottedSurface />);
    await asentar();

    expect(contenedor.querySelector('[data-lienzo]')).not.toBeNull();
    expect(cargas.lienzo).toBe(1);
  });
});
