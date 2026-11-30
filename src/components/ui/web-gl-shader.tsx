'use client';

import dynamic from 'next/dynamic';
import { useDecorativeMotion } from '@/lib/decorative-motion';

/**
 * El fondo de las pantallas de acceso (tickets 11 y 15 de «usable-on-a-phone»).
 *
 * Es un fragment shader de precisión alta a pantalla completa, y estaba puesto
 * sin condiciones y a la densidad del aparato: en un teléfono 3× son unos tres
 * millones de píxeles de trabajo por fotograma, en la primerísima pantalla que
 * carga cualquiera, pagados en batería y en calor antes de que el Customer haya
 * hecho nada. El otro fondo de este código ya se apagaba por debajo del
 * breakpoint; éste no llegó a recibir la misma regla, y ahora la comparten:
 * `useDecorativeMotion` la dice una sola vez. Donde sí corre, la densidad va
 * con tope, porque el coste va con su cuadrado y lo que pinta es un degradado
 * sin bordes.
 *
 * Lo que este archivo añade sobre aquello es *cuándo llega el código*. La regla
 * se cumplía —en un teléfono no se montaba nada— pero el módulo del lienzo
 * importa `three` de forma estática, así que la biblioteca entraba en el trozo
 * que carga la pantalla de acceso tanto si se iba a usar como si no: medio
 * megabyte sin comprimir, un tercio del JavaScript propio de la app, para
 * terminar devolviendo `null`. Decidir antes de pedir es lo único que lo evita,
 * y por eso el lienzo vive en otro archivo y entra por `dynamic`: aquí no se
 * importa `three` en ninguna rama.
 *
 * `ssr: false` porque esto no existe en el servidor. Pintarlo allí para
 * quitarlo al hidratar sería pagarlo dos veces, y `useDecorativeMotion`
 * contesta `false` hasta que hay algo montado precisamente para que los dos
 * lados digan lo mismo en el primer render.
 */
const WebGLShaderCanvas = dynamic(() => import('./web-gl-shader-canvas'), { ssr: false });

export function WebGLShader() {
  const decorativeMotion = useDecorativeMotion();

  // La condición va aquí y no dentro del lienzo: es la diferencia entre no
  // montarlo y no bajarlo.
  if (!decorativeMotion) return null;

  return <WebGLShaderCanvas />;
}
