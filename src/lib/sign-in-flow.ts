/**
 * Las decisiones del formulario de inicio de sesión, separadas de React y de
 * Clerk para poder probarlas solas (ticket 20 de «usable-on-a-phone»).
 *
 * El formulario es nuestro desde el ticket 20: el `<SignIn />` prefabricado de
 * Clerk costaba 870 KB de su CDN para pintar dos campos y un botón. Lo que no
 * cambia es quién autentica —Clerk, con sus hooks sin interfaz— ni la
 * protección de rutas de `src/proxy.ts`.
 */

/**
 * Donde sigue montado el widget de Clerk, para lo que este formulario no hace:
 * recuperar la contraseña, cualquier segundo paso que no sea un código por
 * correo y las tareas de sesión pendientes. Se queda en el widget a propósito:
 * `docs/adr/0005-password-recovery-stays-on-clerks-widget.md`. La
 * URL dice `recuperar` porque es lo único que un Customer va a buscar ahí.
 * Cuelga de `/sign-in` a propósito: así la cubre la regla pública que ya había
 * en `src/proxy.ts` y la protección de rutas no cambia.
 */
export const CLERK_WIDGET_PATH = '/sign-in/recuperar';

/** El alta, dibujada por esta app desde el ticket 21. */
export const SIGN_UP_PATH = '/sign-up';

/** El inicio de sesión, al que enlaza el alta. */
export const SIGN_IN_PATH = '/sign-in';

/** Las pantallas de cuenta: con la sesión abierta, volver a ellas no sirve de nada. */
const ACCOUNT_PATHS = [SIGN_IN_PATH, SIGN_UP_PATH];

/**
 * A dónde mandar al Customer cuando su sesión ya está abierta.
 *
 * Lo mismo que hacía el widget: la `redirect_url` con la que `auth.protect()`
 * lo trajo aquí, y la raíz si no hay. Sólo se acepta una ruta de esta misma
 * app —una `redirect_url` es un parámetro que cualquiera puede escribir en un
 * enlace— y nunca el propio inicio de sesión, que dejaría al Customer con la
 * sesión abierta delante del formulario vacío. Lo mismo vale para el alta
 * (ticket 21), que usa esta misma función.
 */
export function destinationAfterSignIn(redirectUrl: string | null, origin: string): string {
  if (!redirectUrl) return '/';

  let url: URL;
  try {
    url = new URL(redirectUrl, origin);
  } catch {
    return '/';
  }

  if (url.origin !== origin) return '/';
  if (ACCOUNT_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`)))
    return '/';

  return `${url.pathname}${url.search}${url.hash}`;
}

export type SignInField = 'email' | 'password';

/** Los campos que van vacíos. Un envío vacío se contesta aquí, sin gastar una llamada. */
export function missingFields(values: { email: string; password: string }): SignInField[] {
  const missing: SignInField[] = [];
  if (!values.email.trim()) missing.push('email');
  if (!values.password) missing.push('password');
  return missing;
}

/** Las frases de error de `messages.signIn`. */
export type SignInFailureMessage =
  | 'wrongPassword'
  | 'unknownEmail'
  | 'invalidEmail'
  | 'wrongCode'
  | 'expiredCode'
  | 'tooManyAttempts'
  | 'generic';

export type SignInFailure = {
  /** Junto a qué se pinta: un campo, o el formulario entero. */
  field: SignInField | 'code' | 'form';
  message: SignInFailureMessage;
};

/**
 * Los códigos de Clerk que sabemos explicar. Se decide por el código y no por
 * el texto que trae el error, porque ese texto viene en inglés y Clerk avisa de
 * que no es estable.
 */
const FAILURES: Record<string, SignInFailure> = {
  form_password_incorrect: { field: 'password', message: 'wrongPassword' },
  form_identifier_not_found: { field: 'email', message: 'unknownEmail' },
  form_param_format_invalid: { field: 'email', message: 'invalidEmail' },
  form_code_incorrect: { field: 'code', message: 'wrongCode' },
  verification_expired: { field: 'code', message: 'expiredCode' },
  verification_failed: { field: 'code', message: 'wrongCode' },
  user_locked: { field: 'form', message: 'tooManyAttempts' },
  too_many_requests: { field: 'form', message: 'tooManyAttempts' },
};

const GENERIC: SignInFailure = { field: 'form', message: 'generic' };

/**
 * El código de un error de Clerk, venga como respuesta del API o como error
 * suyo. Lo usa también el alta (`./sign-up-flow`).
 */
export function clerkErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;

  const first = (error as { errors?: unknown }).errors;
  if (Array.isArray(first) && first.length > 0) {
    const code = (first[0] as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }

  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

/**
 * Qué decirle al Customer, y dónde, cuando Clerk rechaza un intento. Lo que no
 * reconocemos —un código nuevo, la red caída— cae a un mensaje general que le
 * dice que lo vuelva a intentar, que es lo único que puede hacer.
 */
export function signInFailure(error: unknown): SignInFailure {
  const code = clerkErrorCode(error);
  return (code && FAILURES[code]) || GENERIC;
}

export type NextStep =
  | { kind: 'finalize' }
  | { kind: 'email-code' }
  | { kind: 'widget'; path: string }
  | { kind: 'error' };

/**
 * Qué hacer cuando Clerk ha aceptado la contraseña.
 *
 * `needs_client_trust` es la verificación de aparato nuevo de Clerk: un código
 * por correo la primera vez que alguien entra desde un navegador. El widget lo
 * resolvía solo, así que el formulario lo resuelve aquí. Cualquier otro segundo
 * paso —un autenticador, un SMS— se lo pasa al widget, que retoma el mismo
 * intento de inicio de sesión y sabe hacerlos todos. El multifactor está
 * apagado y fuera de alcance (ADR-0005); si alguien lo enciende, el widget ya
 * lo cubre.
 */
export function nextStep(
  status: string,
  supportedSecondFactors: ReadonlyArray<{ strategy: string }>
): NextStep {
  if (status === 'complete') return { kind: 'finalize' };

  if (status === 'needs_client_trust' || status === 'needs_second_factor') {
    const emailCode = supportedSecondFactors.some((factor) => factor.strategy === 'email_code');
    if (status === 'needs_client_trust' && emailCode) return { kind: 'email-code' };
    return { kind: 'widget', path: widgetPath('factor-two') };
  }

  return { kind: 'error' };
}

/** Una pantalla interna del widget: las rutas que el propio widget usa bajo su base. */
function widgetPath(step: string): string {
  return `${CLERK_WIDGET_PATH}/${step}`;
}

/**
 * La ruta del widget para una tarea de sesión pendiente —un cambio de
 * contraseña obligado, por ejemplo—. Es la misma forma que usa Clerk
 * (`<base>/tasks/<tarea>`).
 */
export function widgetUrlFor(task: { key: string }): string {
  return widgetPath(`tasks/${task.key}`);
}

/**
 * Una ruta del widget que conserva la `redirect_url` con la que llegó el
 * Customer. El widget la respeta igual que este formulario, así que quien venía
 * de una ruta protegida vuelve a ella también después de recuperar su
 * contraseña o de un segundo paso.
 */
export function keepingRedirect(path: string, search: string): string {
  const redirectUrl = new URLSearchParams(search).get('redirect_url');
  return redirectUrl ? `${path}?${new URLSearchParams({ redirect_url: redirectUrl })}` : path;
}
