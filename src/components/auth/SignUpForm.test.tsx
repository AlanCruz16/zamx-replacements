import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act } from 'react';
import { asentar, montar } from '@/test/render-component';
import { messagesFor } from '@/lib/messages';
import { TOUCH_TARGET } from '@/lib/touch-target';
import { CLERK_WIDGET_PATH } from '@/lib/sign-in-flow';

/**
 * El formulario de alta que sustituye al `<SignUp />` de Clerk (ticket 21 de
 * «usable-on-a-phone»).
 *
 * Clerk se sustituye por un `signUp` falso con la misma forma que el de
 * `useSignUp()`: lo que se prueba es qué hace el formulario con cada respuesta.
 * Que el webhook le cree su fila a una cuenta nueva se prueba en
 * `convex/http.test.ts`; que Clerk cree la cuenta y mande el evento, sólo con un
 * alta real.
 */

const t = messagesFor('es').signUp;

const { push, replace, auth, signUp } = vi.hoisted(() => {
  const signUp = {
    status: null as string | null,
    unverifiedFields: [] as string[],
    missingFields: [] as string[],
    password: vi.fn(),
    finalize: vi.fn(),
    reset: vi.fn(),
    verifications: { sendEmailCode: vi.fn(), verifyEmailCode: vi.fn() },
  };
  return {
    push: vi.fn(),
    replace: vi.fn(),
    auth: { isLoaded: true, isSignedIn: false },
    signUp,
  };
});

vi.mock('@clerk/nextjs', () => ({
  useSignUp: () => ({ signUp, errors: {}, fetchStatus: 'idle' }),
  useAuth: () => auth,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace }) }));

type Navigate = (args: {
  session: { currentTask?: { key: string } } | null;
  decorateUrl: (url: string) => string;
}) => void;

/** Lo que hace Clerk con el correo sin verificar: pide el código. */
function needsEmailCode() {
  signUp.status = 'missing_requirements';
  signUp.unverifiedFields = ['email_address'];
  return { error: null };
}

function complete() {
  signUp.status = 'complete';
  signUp.unverifiedFields = [];
  return { error: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoaded = true;
  auth.isSignedIn = false;
  signUp.status = null;
  signUp.unverifiedFields = [];
  signUp.missingFields = [];
  signUp.password.mockImplementation(async () => needsEmailCode());
  signUp.verifications.sendEmailCode.mockResolvedValue({ error: null });
  signUp.verifications.verifyEmailCode.mockImplementation(async () => complete());
  signUp.reset.mockResolvedValue({ error: null });
  signUp.finalize.mockImplementation(async ({ navigate }: { navigate: Navigate }) => {
    navigate({ session: {}, decorateUrl: (url) => url });
    return { error: null };
  });
  window.history.replaceState(null, '', '/sign-up');
});

async function render() {
  const { SignUpForm } = await import('./SignUpForm');
  return montar(<SignUpForm />);
}

function field(container: HTMLElement, id: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(`#${id}`);
  if (!input) throw new Error(`no está el campo ${id}`);
  return input;
}

/** Escribir como lo hace React: por el setter nativo, para que `onChange` se entere. */
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function submit(container: HTMLElement) {
  const form = container.querySelector('form')!;
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await asentar();
}

async function signUpWith(container: HTMLElement, email: string, password: string) {
  type(field(container, 'email'), email);
  type(field(container, 'password'), password);
  await submit(container);
}

function button(container: HTMLElement, text: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((b) =>
    b.textContent?.includes(text)
  );
  if (!found) throw new Error(`no está el botón ${text}`);
  return found;
}

describe('el formulario', () => {
  test('es de esta app: correo y una contraseña nueva, con los textos de `messages`', async () => {
    const container = await render();

    expect(container.textContent).toContain(t.title);
    expect(field(container, 'email').type).toBe('email');
    expect(field(container, 'email').autocomplete).toBe('email');
    expect(field(container, 'password').type).toBe('password');
    // `new-password` es lo que hace que el teléfono ofrezca generar una.
    expect(field(container, 'password').autocomplete).toBe('new-password');
  });

  test('deja sitio a la comprobación de robots de Clerk', async () => {
    // Sin este elemento la comprobación «smart» no tiene dónde pintarse si
    // decide que hace falta, y el alta falla sin decir por qué.
    const container = await render();

    expect(container.querySelector('#clerk-captcha')).not.toBeNull();
  });

  test('los campos van a 16px, que es lo que evita el zoom de iOS', async () => {
    const container = await render();

    for (const id of ['email', 'password']) {
      expect(field(container, id).classList.contains('text-base')).toBe(true);
    }
  });

  test('cada control alcanza el mínimo compartido de 44px', async () => {
    const container = await render();

    for (const control of container.querySelectorAll('button, a')) {
      expect(control.classList.contains(TOUCH_TARGET)).toBe(true);
    }
    for (const id of ['email', 'password']) {
      expect(field(container, id).style.minHeight).toBe('44px');
    }
  });

  test('el enlace al inicio de sesión sigue ahí', async () => {
    const container = await render();
    const link = [...container.querySelectorAll('a')].find((a) =>
      a.textContent?.includes(t.signIn)
    );

    expect(link?.getAttribute('href')).toBe('/sign-in');
  });
});

describe('un envío vacío', () => {
  test('dice qué falta en cada campo y no llama a Clerk', async () => {
    const container = await render();

    await submit(container);

    expect(signUp.password).not.toHaveBeenCalled();
    expect(container.textContent).toContain(t.emailRequired);
    expect(container.textContent).toContain(t.passwordRequired);
    expect(field(container, 'email').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('cuando Clerk no acepta el correo o la contraseña', () => {
  test('un correo que ya tiene cuenta', async () => {
    signUp.password.mockResolvedValue({ error: { errors: [{ code: 'form_identifier_exists' }] } });
    const container = await render();

    await signUpWith(container, 'ana@empresa.mx', 'una-buena');

    expect(container.textContent).toContain(t.emailTaken);
    expect(field(container, 'email').getAttribute('aria-invalid')).toBe('true');
    expect(signUp.verifications.sendEmailCode).not.toHaveBeenCalled();
  });

  test('una contraseña filtrada', async () => {
    signUp.password.mockResolvedValue({ error: { errors: [{ code: 'form_password_pwned' }] } });
    const container = await render();

    await signUpWith(container, 'ana@empresa.mx', 'password');

    expect(container.textContent).toContain(t.passwordPwned);
    expect(field(container, 'password').getAttribute('aria-invalid')).toBe('true');
  });

  test('la red caída: lo dice y devuelve el botón', async () => {
    signUp.password.mockRejectedValue(new Error('Failed to fetch'));
    const container = await render();

    await signUpWith(container, 'ana@empresa.mx', 'una-buena');

    expect(container.textContent).toContain(t.generic);
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
      false
    );
  });

  test('un campo obligatorio que el formulario no pide no lo deja esperando', async () => {
    signUp.password.mockImplementation(async () => {
      signUp.status = 'missing_requirements';
      signUp.missingFields = ['phone_number'];
      return { error: null };
    });
    const container = await render();

    await signUpWith(container, 'ana@empresa.mx', 'una-buena');

    expect(container.textContent).toContain(t.generic);
    expect(signUp.verifications.sendEmailCode).not.toHaveBeenCalled();
  });
});

describe('el código del correo', () => {
  async function atCode() {
    const container = await render();
    await signUpWith(container, ' ana@empresa.mx ', 'una-buena');
    return container;
  }

  test('se pide a Clerk con el correo y la contraseña escritos', async () => {
    const container = await atCode();

    expect(signUp.password).toHaveBeenCalledWith({
      emailAddress: 'ana@empresa.mx',
      password: 'una-buena',
    });
    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(t.codeTitle);
    expect(container.textContent).toContain('ana@empresa.mx');
  });

  test('el campo del código va a 16px y alcanza los 44px', async () => {
    const container = await atCode();

    expect(field(container, 'code').classList.contains('text-base')).toBe(true);
    expect(field(container, 'code').style.minHeight).toBe('44px');
    expect(field(container, 'code').autocomplete).toBe('one-time-code');
    for (const control of container.querySelectorAll('button, a')) {
      expect(control.classList.contains(TOUCH_TARGET)).toBe(true);
    }
  });

  test('vacío, dice que falta y no llama a Clerk', async () => {
    const container = await atCode();

    await submit(container);

    expect(signUp.verifications.verifyEmailCode).not.toHaveBeenCalled();
    expect(container.textContent).toContain(t.codeRequired);
  });

  test('el bueno abre la sesión y lleva a la raíz, como el widget', async () => {
    const container = await atCode();

    type(field(container, 'code'), ' 424242 ');
    await submit(container);

    expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledWith({ code: '424242' });
    expect(signUp.finalize).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith('/');
  });

  test('uno equivocado lo dice en el campo del código', async () => {
    signUp.verifications.verifyEmailCode.mockResolvedValue({
      error: { errors: [{ code: 'form_code_incorrect' }] },
    });
    const container = await atCode();

    type(field(container, 'code'), '000000');
    await submit(container);

    expect(container.textContent).toContain(t.wrongCode);
    expect(field(container, 'code').getAttribute('aria-invalid')).toBe('true');
    expect(signUp.finalize).not.toHaveBeenCalled();
  });

  test('uno caducado dice que pida otro', async () => {
    signUp.verifications.verifyEmailCode.mockResolvedValue({
      error: { errors: [{ code: 'verification_expired' }] },
    });
    const container = await atCode();

    type(field(container, 'code'), '424242');
    await submit(container);

    expect(container.textContent).toContain(t.expiredCode);
  });

  test('pedir otro lo manda, lo dice y borra el que estaba escrito', async () => {
    const container = await atCode();
    type(field(container, 'code'), '000000');

    await act(async () => button(container, t.resendCode).click());
    await asentar();

    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain(t.codeResent);
    expect(field(container, 'code').value).toBe('');
  });

  test('pedir otro con la red caída lo dice y devuelve los botones', async () => {
    const container = await atCode();
    signUp.verifications.sendEmailCode.mockRejectedValue(new Error('Failed to fetch'));

    await act(async () => button(container, t.resendCode).click());
    await asentar();

    expect(container.textContent).toContain(t.generic);
    expect(button(container, t.resendCode).disabled).toBe(false);
  });

  test('«Usar otro correo» vuelve al principio sin la contraseña', async () => {
    const container = await atCode();

    await act(async () => button(container, t.startOver).click());
    await asentar();

    expect(signUp.reset).toHaveBeenCalled();
    expect(container.textContent).toContain(t.title);
    expect(field(container, 'email').value).toBe('ana@empresa.mx');
    expect(field(container, 'password').value).toBe('');
  });
});

describe('cuando la cuenta queda creada', () => {
  test('sin código —la instancia no pide verificar— abre la sesión directamente', async () => {
    signUp.password.mockImplementation(async () => complete());
    const container = await render();

    await signUpWith(container, 'ana@empresa.mx', 'una-buena');

    expect(signUp.verifications.sendEmailCode).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith('/');
  });

  test('vuelve a la ruta protegida de la que venía', async () => {
    window.history.replaceState(null, '', '/sign-up?redirect_url=%2Fsupervisor');
    signUp.password.mockImplementation(async () => complete());
    const container = await render();

    await signUpWith(container, 'ana@empresa.mx', 'una-buena');

    expect(push).toHaveBeenCalledWith('/supervisor');
  });

  test('una tarea de sesión pendiente se resuelve en el widget', async () => {
    signUp.password.mockImplementation(async () => complete());
    signUp.finalize.mockImplementation(async ({ navigate }: { navigate: Navigate }) => {
      navigate({ session: { currentTask: { key: 'choose-organization' } }, decorateUrl: (u) => u });
      return { error: null };
    });
    const container = await render();

    await signUpWith(container, 'ana@empresa.mx', 'una-buena');

    expect(push).toHaveBeenCalledWith(`${CLERK_WIDGET_PATH}/tasks/choose-organization`);
  });

  test('quien ya tiene la sesión abierta no ve el formulario: se va a su destino', async () => {
    auth.isSignedIn = true;

    await render();

    expect(replace).toHaveBeenCalledWith('/');
  });
});
