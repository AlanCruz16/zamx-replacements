import { describe, expect, test } from 'vitest';
import { nextSignUpStep, signUpFailure } from './sign-up-flow';
import { destinationAfterSignIn } from './sign-in-flow';

/**
 * Las decisiones del formulario de alta, sin React ni Clerk (ticket 21 de
 * «usable-on-a-phone»).
 */

const apiError = (code: string) => ({ errors: [{ code }] });

describe('qué se le dice al Customer cuando Clerk dice que no', () => {
  test('un correo que ya tiene cuenta, en el campo del correo', () => {
    expect(signUpFailure(apiError('form_identifier_exists'))).toEqual({
      field: 'email',
      message: 'emailTaken',
    });
  });

  test('un correo mal escrito, en el campo del correo', () => {
    expect(signUpFailure(apiError('form_param_format_invalid'))).toEqual({
      field: 'email',
      message: 'invalidEmail',
    });
  });

  test('una contraseña filtrada, en el campo de la contraseña', () => {
    expect(signUpFailure(apiError('form_password_pwned'))).toEqual({
      field: 'password',
      message: 'passwordPwned',
    });
  });

  test('una contraseña que no cumple las reglas, en el campo de la contraseña', () => {
    for (const code of [
      'form_password_length_too_short',
      'form_password_length_too_long',
      'form_password_validation_failed',
      'form_password_not_strong_enough',
      'form_password_size_in_bytes_exceeded',
    ]) {
      expect(signUpFailure(apiError(code))).toEqual({ field: 'password', message: 'weakPassword' });
    }
  });

  test('un código equivocado, en el campo del código', () => {
    expect(signUpFailure(apiError('form_code_incorrect'))).toEqual({
      field: 'code',
      message: 'wrongCode',
    });
  });

  test('un código caducado dice que pida otro', () => {
    expect(signUpFailure(apiError('verification_expired'))).toEqual({
      field: 'code',
      message: 'expiredCode',
    });
  });

  test('demasiados intentos con el código', () => {
    expect(signUpFailure(apiError('verification_failed'))).toEqual({
      field: 'code',
      message: 'codeAttemptsExhausted',
    });
  });

  test('la comprobación de que no es un robot', () => {
    for (const code of ['captcha_invalid', 'captcha_unavailable', 'captcha_missing_token']) {
      expect(signUpFailure(apiError(code))).toEqual({ field: 'form', message: 'captchaFailed' });
    }
  });

  test('demasiadas peticiones', () => {
    expect(signUpFailure(apiError('too_many_requests'))).toEqual({
      field: 'form',
      message: 'tooManyAttempts',
    });
  });

  test('lo que no reconocemos, o la red caída, cae al mensaje general', () => {
    expect(signUpFailure(apiError('algo_nuevo'))).toEqual({ field: 'form', message: 'generic' });
    expect(signUpFailure(new Error('Failed to fetch'))).toEqual({
      field: 'form',
      message: 'generic',
    });
    expect(signUpFailure(null)).toEqual({ field: 'form', message: 'generic' });
  });
});

describe('qué toca cuando Clerk acepta el correo y la contraseña', () => {
  test('la cuenta ya está: abrir la sesión', () => {
    expect(nextSignUpStep({ status: 'complete', unverifiedFields: [], missingFields: [] })).toEqual(
      { kind: 'finalize' }
    );
  });

  test('falta verificar el correo: mandar el código', () => {
    expect(
      nextSignUpStep({
        status: 'missing_requirements',
        unverifiedFields: ['email_address'],
        missingFields: [],
      })
    ).toEqual({ kind: 'email-code' });
  });

  test('falta algo que este formulario no pide: un error que lo diga', () => {
    // Si alguien activa en Clerk un campo obligatorio nuevo —un teléfono, un
    // nombre de usuario— el formulario no puede inventárselo.
    expect(
      nextSignUpStep({
        status: 'missing_requirements',
        unverifiedFields: [],
        missingFields: ['phone_number'],
      })
    ).toEqual({ kind: 'error' });
  });

  test('un alta abandonada no sigue', () => {
    expect(
      nextSignUpStep({ status: 'abandoned', unverifiedFields: [], missingFields: [] })
    ).toEqual({ kind: 'error' });
  });
});

describe('a dónde llega el Customer al crear la cuenta', () => {
  test('nunca de vuelta al propio alta', () => {
    // La misma regla que el inicio de sesión: con la sesión abierta, volver al
    // formulario vacío no le sirve de nada.
    expect(destinationAfterSignIn('https://zamx.example/sign-up', 'https://zamx.example')).toBe(
      '/'
    );
    expect(destinationAfterSignIn('/sign-up/verify', 'https://zamx.example')).toBe('/');
  });
});
