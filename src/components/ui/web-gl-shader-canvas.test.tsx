/**
 * El lienzo del fondo de las pantallas de acceso (ticket 11 de
 * «usable-on-a-phone», repartido en dos archivos por el 15).
 *
 * Aquí se prueba lo que cuesta pintar, no cuándo toca: este módulo ya no
 * decide nada —quien decide es `web-gl-shader.tsx`, y eso se prueba allí—, así
 * que montarlo es siempre montar el lienzo. Lo que sigue importando es la
 * densidad, que es lo que un teléfono de 3× pagaría multiplicado por nueve.
 *
 * `three` va simulado porque jsdom no tiene WebGL —montar el de verdad aquí
 * sólo probaría que jsdom no tiene WebGL—, y lo que se le pregunta al
 * simulacro es exactamente lo que el aparato pagaría: si se creó un renderer,
 * y a qué densidad.
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { aparato } from '@/test/aparato';
import { montar } from '@/test/render-component';
import { MAX_PIXEL_RATIO } from '@/lib/decorative-motion';

const renderers: { pixelRatio: number | null }[] = [];

vi.mock('three', () => {
  class WebGLRenderer {
    private readonly registro: { pixelRatio: number | null };
    constructor() {
      this.registro = { pixelRatio: null };
      renderers.push(this.registro);
    }
    setPixelRatio(ratio: number) {
      this.registro.pixelRatio = ratio;
    }
    setClearColor() {}
    setSize() {}
    render() {}
    dispose() {}
  }
  class Scene {
    add() {}
    remove() {}
  }
  class BufferGeometry {
    setAttribute() {}
    dispose() {}
  }
  return {
    Scene,
    WebGLRenderer,
    BufferGeometry,
    OrthographicCamera: class {},
    BufferAttribute: class {},
    RawShaderMaterial: class {},
    Mesh: class {
      geometry = { dispose() {} };
      material = {};
    },
    Material: class {},
    Color: class {},
    DoubleSide: 2,
  };
});

beforeEach(() => {
  renderers.length = 0;
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function pintar() {
  const { default: WebGLShaderCanvas } = await import('./web-gl-shader-canvas');
  return montar(<WebGLShaderCanvas />);
}

describe('el lienzo del shader', () => {
  test('montado, pinta y crea un renderer', async () => {
    aparato({ ancho: 1440 });

    expect((await pintar()).querySelector('canvas')).not.toBeNull();
    expect(renderers).toHaveLength(1);
  });

  test('la densidad va con tope y no la del aparato', async () => {
    aparato({ ancho: 1440, densidad: 3 });

    await pintar();

    expect(renderers[0].pixelRatio).toBe(MAX_PIXEL_RATIO);
  });
});
