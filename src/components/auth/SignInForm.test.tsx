import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act } from 'react';
import { asentar, montar } from '@/test/render-component';
import { messagesFor } from '@/lib/messages';
import { TOUCH_TARGET } from '@/lib/touch-target';
import { CLERK_WIDGET_PATH } from '@/lib/sign-in-flow';

/**
 * El formulario de inicio de sesión que sustituye al `<SignIn />` de Clerk
 * (ticket 20 de «usable-on-a-phone»).
 *
 * Clerk se sustituye por un `signIn` falso con la misma forma que el de
 * `useSignIn()`: lo que se prueba es qué hace el formulario con cada respuesta,
 * no que Clerk autentique. Que lo hace, y que la pantalla ya no pide los trozos
 * del widget, se comprobó a mano contra la instancia de desarrollo.
 */

const t = messagesFor('es').signIn;

const { push, replace, auth, signIn } = vi.hoisted(() => {
  const signIn = {
    status: 'needs_identifier' as string,
    supportedSecondFactors: [] as { strategy: string }[],
    password: vi.fn(),
    finalize: vi.fn(),
    reset: vi.fn(),
    mfa: { sendEmailCode: vi.fn(), verifyEmailCode: vi.fn() },
  };
  return {
    push: vi.fn(),
    replace: vi.fn(),
    auth: { isLoaded: true, isSignedIn: false },
    signIn,
  };
});

vi.mock('@clerk/nextjs', () => ({
  useSignIn: () => ({ signIn, errors: {}, fetchStatus: 'idle' }),
  useAuth: () => auth,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace }) }));

type Navigate = (args: {
  session: { currentTask?: { key: string } } | null;
  decorateUrl: (url: string) => string;
}) => void;

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoaded = true;
  auth.isSignedIn = false;
  signIn.status = 'needs_identifier';
  signIn.supportedSecondFactors = [];
  signIn.password.mockResolvedValue({ error: null });
  signIn.mfa.sendEmailCode.mockResolvedValue({ error: null });
  signIn.mfa.verifyEmailCode.mockResolvedValue({ error: null });
  signIn.finalize.mockImplementation(async ({ navigate }: { navigate: Navigate }) => {
    navigate({ session: {}, decorateUrl: (url) => url });
    return { error: null };
  });
  window.history.replaceState(null, '', '/sign-in');
});

async function render() {
  const { SignInForm } = await import('./SignInForm');
  return montar(<SignInForm />);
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

async function signInWith(container: HTMLElement, email: string, password: string) {
  type(field(container, 'email'), email);
  type(field(container, 'password'), password);
  await submit(container);
}

describe('el formulario', () => {
  test('es de esta app: correo y contraseña, con los textos de `messages`', async () => {
    const container = await render();

    expect(container.textContent).toContain(t.title);
    expect(field(container, 'email').type).toBe('email');
    expect(field(container, 'email').autocomplete).toBe('email');
    expect(field(container, 'password').type).toBe('password');
    expect(field(container, 'password').autocomplete).toBe('current-password');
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
      // Un `<input>` no pinta `::after`; la altura la pone él.
      expect(field(container, id).style.minHeight).toBe('44px');
    }
  });

  test('«¿Olvidaste tu contraseña?» lleva al widget, que sí sabe recuperarla', async () => {
    const container = await render();
    const link = [...container.querySelectorAll('a')].find((a) =>
      a.textContent?.includes(t.forgotPassword)
    );

    expect(link?.getAttribute('href')).toBe(CLERK_WIDGET_PATH);
  });

  test('el enlace al alta sigue ahí', async () => {
    const container = await render();
    const link = [...container.querySelectorAll('a')].find((a) =>
      a.textContent?.includes(t.signUp)
    );

    expect(link?.getAttribute('href')).toBe('/sign-up');
  });

  test('el botón de mostrar la contraseña la muestra', async () => {
    const container = await render();
    const show = container.querySelector<HTMLButtonElement>(
      `button[aria-label="${t.showPassword}"]`
    )!;

    act(() => show.click());

    expect(field(container, 'password').type).toBe('text');
  });
});

describe('un envío vacío', () => {
  test('dice qué falta en cada campo y no llama a Clerk', async () => {
    const container = await render();

    await submit(container);

    expect(signIn.password).not.toHaveBeenCalled();
    expect(container.textContent).toContain(t.emailRequired);
    expect(container.textContent).toContain(t.passwordRequired);
    expect(field(container, 'email').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('cuando Clerk dice que no', () => {
  test('contraseña equivocada', async () => {
    signIn.password.mockResolvedValue({ error: { errors: [{ code: 'form_password_incorrect' }] } });
    const container = await render();

    await signInWith(container, 'cliente@empresa.mx', 'mala');

    expect(container.textContent).toContain(t.wrongPassword);
    expect(field(container, 'password').getAttribute('aria-invalid')).toBe('true');
    expect(signIn.finalize).not.toHaveBeenCalled();
  });

  test('correo sin cuenta', async () => {
    signIn.password.mockResolvedValue({
      error: { errors: [{ code: 'form_identifier_not_found' }] },
    });
    const container = await render();

    await signInWith(container, 'nadie@empresa.mx', 'x');

    expect(container.textContent).toContain(t.unknownEmail);
    expect(field(container, 'email').getAttribute('aria-invalid')).toBe('true');
  });

  test('un fallo que no reconocemos', async () => {
    signIn.password.mockRejectedValue(new Error('Failed to fetch'));
    const container = await render();

    await signInWith(container, 'cliente@empresa.mx', 'x');

    expect(container.textContent).toContain(t.generic);
    // El botón vuelve a poder pulsarse: el Customer puede reintentar.
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
      false
    );
  });
});

describe('cuando Clerk dice que sí', () => {
  test('abre la sesión y lleva a la raíz, como el widget', async () => {
    signIn.password.mockImplementation(async () => {
      signIn.status = 'complete';
      return { error: null };
    });
    const container = await render();

    await signInWith(container, ' cliente@empresa.mx ', 'buena');

    expect(signIn.password).toHaveBeenCalledWith({
      emailAddress: 'cliente@empresa.mx',
      password: 'buena',
    });
    expect(push).toHaveBeenCalledWith('/');
  });

  test('vuelve a la ruta protegida de la que venía', async () => {
    window.history.replaceState(
      null,
      '',
      `/sign-in?redirect_url=${encodeURIComponent(`${window.location.origin}/supervisor`)}`
    );
    signIn.password.mockImplementation(async () => {
      signIn.status = 'complete';
      return { error: null };
    });
    const container = await render();

    await signInWith(container, 'cliente@empresa.mx', 'buena');

    expect(push).toHaveBeenCalledWith('/supervisor');
  });

  test('una tarea de sesión pendiente se resuelve en el widget', async () => {
    signIn.password.mockImplementation(async () => {
      signIn.status = 'complete';
      return { error: null };
    });
    signIn.finalize.mockImplementation(async ({ navigate }: { navigate: Navigate }) => {
      navigate({ session: { currentTask: { key: 'reset-password' } }, decorateUrl: (u) => u });
      return { error: null };
    });
    const container = await render();

    await signInWith(container, 'cliente@empresa.mx', 'buena');

    expect(push).toHaveBeenCalledWith(`${CLERK_WIDGET_PATH}/tasks/reset-password`);
  });

  test('quien ya tiene la sesión abierta no ve el formulario: se va a su destino', async () => {
    auth.isSignedIn = true;

    await render();

    expect(replace).toHaveBeenCalledWith('/');
  });
});

describe('un navegador nuevo', () => {
  beforeEach(() => {
    signIn.password.mockImplementation(async () => {
      signIn.status = 'needs_client_trust';
      signIn.supportedSecondFactors = [{ strategy: 'email_code' }];
      return { error: null };
    });
  });

  test('pide el código que Clerk envía por correo y entra con él', async () => {
    const container = await render();
    await signInWith(container, 'cliente@empresa.mx', 'buena');

    expect(signIn.mfa.sendEmailCode).toHaveBeenCalled();
    expect(container.textContent).toContain(t.codeTitle);

    signIn.mfa.verifyEmailCode.mockImplementation(async () => {
      signIn.status = 'complete';
      return { error: null };
    });
    type(field(container, 'code'), '123456');
    await submit(container);

    expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledWith({ code: '123456' });
    expect(push).toHaveBeenCalledWith('/');
  });

  test('un código equivocado se dice en el campo del código', async () => {
    const container = await render();
    await signInWith(container, 'cliente@empresa.mx', 'buena');

    signIn.mfa.verifyEmailCode.mockResolvedValue({
      error: { errors: [{ code: 'form_code_incorrect' }] },
    });
    type(field(container, 'code'), '000000');
    await submit(container);

    expect(container.textContent).toContain(t.wrongCode);
    expect(field(container, 'code').classList.contains('text-base')).toBe(true);
  });

  test('otro segundo paso se le pasa al widget', async () => {
    signIn.password.mockImplementation(async () => {
      signIn.status = 'needs_second_factor';
      signIn.supportedSecondFactors = [{ strategy: 'totp' }];
      return { error: null };
    });
    const container = await render();

    await signInWith(container, 'cliente@empresa.mx', 'buena');

    expect(push).toHaveBeenCalledWith(`${CLERK_WIDGET_PATH}/factor-two`);
  });
});

describe('el paso por el widget', () => {
  test('«¿Olvidaste tu contraseña?» conserva la ruta protegida de la que venía', async () => {
    window.history.replaceState(null, '', '/sign-in?redirect_url=%2Fsupervisor');
    const container = await render();
    const link = [...container.querySelectorAll('a')].find((a) =>
      a.textContent?.includes(t.forgotPassword)
    )!;

    act(() => link.click());

    expect(push).toHaveBeenCalledWith(`${CLERK_WIDGET_PATH}?redirect_url=%2Fsupervisor`);
  });
});

describe('pedir otro código', () => {
  test('lo manda, lo dice y borra el que estaba escrito, que ya no sirve', async () => {
    signIn.password.mockImplementation(async () => {
      signIn.status = 'needs_client_trust';
      signIn.supportedSecondFactors = [{ strategy: 'email_code' }];
      return { error: null };
    });
    const container = await render();
    await signInWith(container, 'cliente@empresa.mx', 'buena');
    type(field(container, 'code'), '000000');

    const resend = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(t.resendCode)
    )!;
    await act(async () => resend.click());
    await asentar();

    expect(signIn.mfa.sendEmailCode).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain(t.codeResent);
    expect(field(container, 'code').value).toBe('');
  });

  test('si falla la red, lo dice y devuelve los botones', async () => {
    signIn.password.mockImplementation(async () => {
      signIn.status = 'needs_client_trust';
      signIn.supportedSecondFactors = [{ strategy: 'email_code' }];
      return { error: null };
    });
    const container = await render();
    await signInWith(container, 'cliente@empresa.mx', 'buena');

    signIn.mfa.sendEmailCode.mockRejectedValue(new Error('Failed to fetch'));
    const resend = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(t.resendCode)
    )!;
    await act(async () => resend.click());
    await asentar();

    expect(container.textContent).toContain(t.generic);
    expect(resend.disabled).toBe(false);
  });
});
