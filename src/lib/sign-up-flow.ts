import { clerkErrorCode } from './sign-in-flow';

/**
 * Las decisiones del formulario de alta, separadas de React y de Clerk para
 * poder probarlas solas (ticket 21 de «usable-on-a-phone»).
 *
 * El alta es el gemelo del inicio de sesión (ticket 20): el mismo widget
 * prefabricado que se sustituye por un formulario de esta app sobre los hooks
 * sin interfaz de Clerk. Lo que no es copia es el segundo paso, el código que
 * verifica el correo, que tiene sus propios fallos: un código equivocado, uno
 * caducado, demasiados intentos.
 *
 * Lo que sigue siendo de Clerk es la fila del Customer: la crea el webhook de
 * `convex/http.ts` al recibir `user.created`, no esta pantalla.
 */

/** Las frases de error de `messages.signUp`. */
export type SignUpFailureMessage =
  | 'emailTaken'
  | 'invalidEmail'
  | 'passwordPwned'
  | 'weakPassword'
  | 'wrongCode'
  | 'expiredCode'
  | 'codeAttemptsExhausted'
  | 'captchaFailed'
  | 'tooManyAttempts'
  | 'generic';

export type SignUpFailure = {
  /** Junto a qué se pinta: un campo, o el formulario entero. */
  field: 'email' | 'password' | 'code' | 'form';
  message: SignUpFailureMessage;
};

const WEAK_PASSWORD: SignUpFailure = { field: 'password', message: 'weakPassword' };
const CAPTCHA: SignUpFailure = { field: 'form', message: 'captchaFailed' };

/**
 * Los códigos de Clerk que sabemos explicar, por código y no por su texto en
 * inglés, igual que en el inicio de sesión.
 *
 * Las reglas de la contraseña —largo, complejidad— se configuran en Clerk y hoy
 * no hay ninguna activa; si alguien las activa, el Customer se entera de que
 * su contraseña no vale, aunque no de cuál regla falló.
 */
const FAILURES: Record<string, SignUpFailure> = {
  form_identifier_exists: { field: 'email', message: 'emailTaken' },
  form_param_format_invalid: { field: 'email', message: 'invalidEmail' },
  form_password_pwned: { field: 'password', message: 'passwordPwned' },
  form_password_length_too_short: WEAK_PASSWORD,
  form_password_length_too_long: WEAK_PASSWORD,
  form_password_validation_failed: WEAK_PASSWORD,
  form_password_not_strong_enough: WEAK_PASSWORD,
  form_password_size_in_bytes_exceeded: WEAK_PASSWORD,
  form_code_incorrect: { field: 'code', message: 'wrongCode' },
  verification_expired: { field: 'code', message: 'expiredCode' },
  // Clerk lo devuelve cuando el código ya se intentó demasiadas veces: no hay
  // código que escribir que lo arregle, sólo pedir otro.
  verification_failed: { field: 'code', message: 'codeAttemptsExhausted' },
  captcha_invalid: CAPTCHA,
  captcha_unavailable: CAPTCHA,
  captcha_missing_token: CAPTCHA,
  too_many_requests: { field: 'form', message: 'tooManyAttempts' },
};

const GENERIC: SignUpFailure = { field: 'form', message: 'generic' };

/**
 * Qué decirle al Customer, y dónde, cuando Clerk rechaza un paso del alta. Lo
 * que no reconocemos cae a un mensaje general que le dice que lo reintente.
 */
export function signUpFailure(error: unknown): SignUpFailure {
  const code = clerkErrorCode(error);
  return (code && FAILURES[code]) || GENERIC;
}

export type NextSignUpStep = { kind: 'finalize' } | { kind: 'email-code' } | { kind: 'error' };

/**
 * Qué hacer cuando Clerk acepta el correo y la contraseña.
 *
 * Que haga falta el código depende de cómo esté configurada la instancia de
 * Clerk («verificar al registrarse»), no de este formulario: con la
 * verificación apagada, el alta llega ya `complete`. Lo que el formulario no
 * pide —un teléfono, un nombre de usuario, si alguien los vuelve obligatorios—
 * no se lo puede inventar, y se dice como error en vez de quedarse esperando.
 */
export function nextSignUpStep(signUp: {
  status: string | null;
  unverifiedFields: readonly string[];
  missingFields: readonly string[];
}): NextSignUpStep {
  if (signUp.status === 'complete') return { kind: 'finalize' };

  if (
    signUp.status === 'missing_requirements' &&
    signUp.missingFields.length === 0 &&
    signUp.unverifiedFields.includes('email_address')
  ) {
    return { kind: 'email-code' };
  }

  return { kind: 'error' };
}
