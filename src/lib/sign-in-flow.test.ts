import { describe, expect, test } from 'vitest';
import {
  CLERK_WIDGET_PATH,
  destinationAfterSignIn,
  nextStep,
  signInFailure,
  missingFields,
  widgetUrlFor,
  keepingRedirect,
} from './sign-in-flow';

/**
 * Las decisiones del formulario de inicio de sesión, sin React ni Clerk
 * (ticket 20 de «usable-on-a-phone»).
 */

const ORIGIN = 'https://zamx.example';

describe('a dónde llega el Customer al entrar', () => {
  test('sin `redirect_url`, a la raíz, que es donde le dejaba el widget', () => {
    expect(destinationAfterSignIn(null, ORIGIN)).toBe('/');
  });

  test('la ruta protegida de la que venía, si es de esta app', () => {
    // `auth.protect()` manda la URL entera, con origen.
    expect(destinationAfterSignIn(`${ORIGIN}/supervisor?periodo=mes#x`, ORIGIN)).toBe(
      '/supervisor?periodo=mes#x'
    );
    expect(destinationAfterSignIn('/supervisor', ORIGIN)).toBe('/supervisor');
  });

  test('nunca a otro sitio', () => {
    expect(destinationAfterSignIn('https://malo.example/robar', ORIGIN)).toBe('/');
    expect(destinationAfterSignIn('//malo.example/robar', ORIGIN)).toBe('/');
    expect(destinationAfterSignIn('javascript:alert(1)', ORIGIN)).toBe('/');
  });

  test('nunca de vuelta al propio inicio de sesión', () => {
    expect(destinationAfterSignIn(`${ORIGIN}/sign-in`, ORIGIN)).toBe('/');
    expect(destinationAfterSignIn('/sign-in/recuperar', ORIGIN)).toBe('/');
  });
});

describe('qué falta antes de llamar a Clerk', () => {
  test('los dos campos vacíos o en blanco', () => {
    expect(missingFields({ email: '  ', password: '' })).toEqual(['email', 'password']);
  });

  test('nada, si los dos traen algo', () => {
    expect(missingFields({ email: 'a@b.mx', password: 'x' })).toEqual([]);
  });
});

describe('qué se le dice al Customer cuando Clerk dice que no', () => {
  const apiError = (code: string) => ({ errors: [{ code }] });

  test('contraseña equivocada, en el campo de la contraseña', () => {
    expect(signInFailure(apiError('form_password_incorrect'))).toEqual({
      field: 'password',
      message: 'wrongPassword',
    });
  });

  test('correo que no tiene cuenta, en el campo del correo', () => {
    expect(signInFailure(apiError('form_identifier_not_found'))).toEqual({
      field: 'email',
      message: 'unknownEmail',
    });
  });

  test('correo mal escrito, en el campo del correo', () => {
    expect(signInFailure(apiError('form_param_format_invalid'))).toEqual({
      field: 'email',
      message: 'invalidEmail',
    });
  });

  test('código equivocado o caducado, en el campo del código', () => {
    expect(signInFailure(apiError('form_code_incorrect'))).toEqual({
      field: 'code',
      message: 'wrongCode',
    });
    expect(signInFailure(apiError('verification_expired'))).toEqual({
      field: 'code',
      message: 'expiredCode',
    });
  });

  test('demasiados intentos, sin culpar a un campo', () => {
    expect(signInFailure(apiError('user_locked'))).toEqual({
      field: 'form',
      message: 'tooManyAttempts',
    });
    expect(signInFailure({ code: 'too_many_requests' })).toEqual({
      field: 'form',
      message: 'tooManyAttempts',
    });
  });

  test('lo que no reconocemos cae a un mensaje general, no al de Clerk', () => {
    // El mensaje de Clerk viene en inglés y no es estable: se decide por el código.
    expect(signInFailure(apiError('algo_nuevo'))).toEqual({ field: 'form', message: 'generic' });
    expect(signInFailure(new Error('Failed to fetch'))).toEqual({
      field: 'form',
      message: 'generic',
    });
    expect(signInFailure(null)).toEqual({ field: 'form', message: 'generic' });
  });
});

describe('qué hace el formulario después de la contraseña', () => {
  test('completo: abrir la sesión', () => {
    expect(nextStep('complete', [])).toEqual({ kind: 'finalize' });
  });

  test('aparato nuevo con código por correo: pedirlo aquí', () => {
    expect(nextStep('needs_client_trust', [{ strategy: 'email_code' }])).toEqual({
      kind: 'email-code',
    });
  });

  test('cualquier otro segundo paso: al widget, que sabe hacerlos todos', () => {
    expect(nextStep('needs_client_trust', [{ strategy: 'phone_code' }])).toEqual({
      kind: 'widget',
      path: `${CLERK_WIDGET_PATH}/factor-two`,
    });
    expect(nextStep('needs_second_factor', [{ strategy: 'totp' }])).toEqual({
      kind: 'widget',
      path: `${CLERK_WIDGET_PATH}/factor-two`,
    });
  });

  test('un estado que no debería salir de una contraseña: error general', () => {
    expect(nextStep('needs_identifier', [])).toEqual({ kind: 'error' });
  });
});

describe('la ruta del widget para una tarea de sesión pendiente', () => {
  test('cuelga de la ruta de recuperación, que es donde vive el widget', () => {
    expect(widgetUrlFor({ key: 'reset-password' })).toBe(
      `${CLERK_WIDGET_PATH}/tasks/reset-password`
    );
  });
});

describe('la redirect_url sobrevive al paso por el widget', () => {
  test('se lleva la que trajo el Customer', () => {
    expect(keepingRedirect('/sign-in/recuperar', '?redirect_url=%2Fsupervisor')).toBe(
      '/sign-in/recuperar?redirect_url=%2Fsupervisor'
    );
  });

  test('sin ella, la ruta tal cual', () => {
    expect(keepingRedirect('/sign-in/recuperar', '')).toBe('/sign-in/recuperar');
  });
});
