/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { Webhook } from 'svix';
import schema from './schema';

/**
 * El webhook de Clerk en `/clerk`, que es lo que le crea la fila en `users` a
 * una cuenta nueva (ticket 21 de «usable-on-a-phone»).
 *
 * El alta dejó de ser el widget de Clerk y pasó a ser un formulario de esta
 * app. La fila nunca la creaba la pantalla —la crea este webhook, del lado de
 * Clerk en los dos casos—, pero la pantalla nueva es la que notaría si dejara
 * de llegar: un Customer sin fila parece tener la sesión abierta y no tiene
 * nada. Por eso aquí se afirma en vez de suponerse.
 *
 * Lo que esto no cubre es la otra mitad: que Clerk mande el evento cuando la
 * cuenta se crea desde el formulario. Eso sólo se ve con un alta real contra
 * la instancia, mirando que la fila aparezca antes de entrar al chat (que la
 * crearía por su cuenta con `users.ensureCurrent`).
 */
const modules = import.meta.glob('./**/*.ts');

// Un secreto de prueba con la forma de los de Clerk: `whsec_` y base64.
const SECRET = `whsec_${Buffer.from('secreto-de-prueba-del-webhook').toString('base64')}`;

beforeEach(() => {
  vi.stubEnv('CLERK_WEBHOOK_SECRET', SECRET);
});

/** Un evento de Clerk firmado como lo firma Svix, que es quien lo entrega. */
function signed(event: object, secret = SECRET) {
  const body = JSON.stringify(event);
  const id = `msg_${Math.random().toString(36).slice(2)}`;
  const timestamp = new Date();
  return {
    method: 'POST',
    body,
    headers: {
      'svix-id': id,
      'svix-timestamp': String(Math.floor(timestamp.getTime() / 1000)),
      'svix-signature': new Webhook(secret).sign(id, timestamp, body),
    },
  };
}

const userCreated = {
  type: 'user.created',
  data: {
    id: 'user_nueva',
    first_name: null,
    last_name: null,
    email_addresses: [{ email_address: 'nueva@empresa.mx' }],
  },
};

describe('una cuenta nueva', () => {
  test('`user.created` le crea su fila en `users`', async () => {
    const t = convexTest(schema, modules);

    const res = await t.fetch('/clerk', signed(userCreated));

    expect(res.status).toBe(200);
    const rows = await t.run((ctx) => ctx.db.query('users').collect());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      clerkId: 'user_nueva',
      email: 'nueva@empresa.mx',
      // El formulario de alta no pide nombre: lo pide el onboarding.
      fullName: '',
    });
  });

  test('si el evento llega dos veces —Svix reintenta— sigue habiendo una fila', async () => {
    const t = convexTest(schema, modules);

    await t.fetch('/clerk', signed(userCreated));
    await t.fetch('/clerk', signed(userCreated));

    const rows = await t.run((ctx) => ctx.db.query('users').collect());
    expect(rows).toHaveLength(1);
  });

  test('con una firma que no es la de Clerk no se crea nada', async () => {
    const t = convexTest(schema, modules);
    const otroSecreto = `whsec_${Buffer.from('otro-secreto').toString('base64')}`;

    const res = await t.fetch('/clerk', signed(userCreated, otroSecreto));

    expect(res.status).toBe(400);
    expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(0);
  });
});
