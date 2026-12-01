/**
 * Quién decide si hay fondo en las pantallas de acceso (tickets 11 y 15 de
 * «usable-on-a-phone»).
 *
 * El ticket 11 probaba aquí dos cosas a la vez: que en un teléfono no se monta
 * nada, y a qué densidad se rasteriza donde sí. La segunda se mudó a
 * `web-gl-shader-canvas.test.tsx` con el lienzo; aquí queda la primera, que es
 * la decisión.
 *
 * Y queda una que el 11 no podía hacer. Que no se monte no quiere decir que no
 * se baje: mientras la regla y el lienzo vivieron en el mismo archivo, la
 * biblioteca de 3D viajaba en el mismo trozo que la regla, y un teléfono la
 * compilaba entera para que la primera línea dijera que no. Lo que se
 * comprueba ahora es que el módulo del lienzo ni siquiera se pide —el contador
 * del simulacro sólo sube si alguien lo importó—, porque es ahí dentro donde
 * `three` está importado y no hay otra puerta.
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { aparato } from '@/test/aparato';
import { asentar, montar } from '@/test/render-component';
import { MOBILE_BREAKPOINT_PX } from '@/lib/decorative-motion';
import { WebGLShader } from './web-gl-shader';

/**
 * Cuántas veces se ha pedido el módulo del lienzo. Va por `vi.hoisted` porque
 * `vi.mock` se iza por encima de los `import`, y si no la variable todavía no
 * existe cuando la fábrica la toca.
 */
const cargas = vi.hoisted(() => ({ lienzo: 0 }));

vi.mock('./web-gl-shader-canvas', () => {
  cargas.lienzo++;
  return { default: () => <canvas data-lienzo="simulado" /> };
});

beforeEach(() => {
  cargas.lienzo = 0;
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('el fondo de las pantallas de acceso', () => {
  test('en un teléfono no monta nada', async () => {
    aparato({ ancho: MOBILE_BREAKPOINT_PX - 1, densidad: 3 });

    const contenedor = montar(<WebGLShader />);
    await asentar();

    expect(contenedor.querySelector('canvas')).toBeNull();
  });

  test('en un teléfono tampoco se baja el lienzo, que es donde está `three`', async () => {
    aparato({ ancho: MOBILE_BREAKPOINT_PX - 1, densidad: 3 });

    montar(<WebGLShader />);
    await asentar();

    expect(cargas.lienzo).toBe(0);
  });

  test('quien ha pedido menos movimiento no paga ninguna de las dos cosas', async () => {
    aparato({ ancho: 1440, quieto: true });

    const contenedor = montar(<WebGLShader />);
    await asentar();

    expect(contenedor.querySelector('canvas')).toBeNull();
    expect(cargas.lienzo).toBe(0);
  });

  test('en un escritorio se monta', async () => {
    aparato({ ancho: 1440 });

    const contenedor = montar(<WebGLShader />);
    await asentar();

    expect(contenedor.querySelector('canvas')).not.toBeNull();
    expect(cargas.lienzo).toBe(1);
  });
});
