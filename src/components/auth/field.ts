import type { CSSProperties } from 'react';
import { MIN_TOUCH_TARGET_PX } from '@/lib/touch-target';

/**
 * Cómo se pinta un campo en las pantallas de cuenta: el alta del Customer y,
 * desde el ticket 20 de «usable-on-a-phone», el inicio de sesión.
 *
 * `text-base` no es decorativo: iOS hace zoom sobre cualquier campo cuya letra
 * baje de 16px y no lo deshace solo. Vive aquí, y no copiado en cada
 * formulario, para que el próximo campo no tenga que volver a descubrirlo.
 */
export const FIELD =
  'w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-base text-white placeholder-white/40 focus:outline-none focus:border-brand-light focus:ring-1 focus:ring-brand-light transition-all';

/**
 * La altura mínima de un campo, del módulo que fija los 44px. Un `<input>` no
 * pinta pseudoelementos, así que la clase `touch-target` no le agranda el área:
 * el campo tiene que medirla él.
 */
export const FIELD_STYLE: CSSProperties = { minHeight: MIN_TOUCH_TARGET_PX };
