'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth, useSignIn } from '@clerk/nextjs';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { DEFAULT_LANGUAGE, messagesFor } from '@/lib/messages';
import { TOUCH_TARGET } from '@/lib/touch-target';
import {
  CLERK_WIDGET_PATH,
  SIGN_UP_PATH,
  destinationAfterSignIn,
  keepingRedirect,
  missingFields,
  nextStep,
  signInFailure,
  widgetUrlFor,
  type SignInFailure,
} from '@/lib/sign-in-flow';
import { FIELD, FIELD_STYLE } from './field';

/**
 * El inicio de sesión, dibujado por esta app (ticket 20 de «usable-on-a-phone»).
 *
 * Sustituye al `<SignIn />` de Clerk, que costaba 870 KB de su CDN para pintar
 * dos campos y un botón. Clerk sigue autenticando —esto usa sus hooks sin
 * interfaz— y la protección de rutas de `src/proxy.ts` no cambia.
 *
 * Lo que este formulario no hace lo sigue haciendo el widget, en
 * `CLERK_WIDGET_PATH`: recuperar la contraseña (el ticket 22 decide si se queda
 * ahí) y cualquier segundo paso distinto del código por correo. Las decisiones
 * —a dónde ir, qué paso toca, qué decir ante cada error— están en
 * `@/lib/sign-in-flow`, donde se prueban sin React.
 */

/** Lo que se pinta junto a cada sitio: un campo o el formulario entero. */
type Problems = Partial<Record<SignInFailure['field'], string>>;

const LINK = `${TOUCH_TARGET} inline-block text-brand-light hover:text-white transition-colors`;

const PRIMARY = `${TOUCH_TARGET} w-full bg-[#004b87] hover:bg-[#0066b3] text-white font-medium py-2.5 rounded-lg border-none shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center`;

const SECONDARY = `${TOUCH_TARGET} text-sm text-white/70 hover:text-white transition-colors disabled:opacity-50`;

/**
 * Quien llega aquí todavía no tiene sesión, así que tampoco idioma elegido: el
 * formulario va en el idioma por defecto, como la primera pantalla del alta.
 */
const t = messagesFor(DEFAULT_LANGUAGE).signIn;

export function SignInForm() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();

  const [step, setStep] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Una vez abierta la sesión, la navegación es de `finalize`; el efecto de
  // abajo no debe mandar al Customer a otro sitio a la vez.
  const leaving = useRef(false);

  /** Al widget, sin perder la ruta protegida de la que venía el Customer. */
  const toWidget = (path: string) => {
    leaving.current = true;
    router.push(keepingRedirect(path, window.location.search));
  };

  const destination = () =>
    destinationAfterSignIn(
      new URLSearchParams(window.location.search).get('redirect_url'),
      window.location.origin
    );

  // El widget sacaba de aquí a quien ya tenía la sesión abierta. Sin esto,
  // Clerk rechazaría su intento con un error que no le diría nada.
  useEffect(() => {
    if (isSignedIn && !leaving.current) {
      leaving.current = true;
      router.replace(destination());
    }
  }, [isSignedIn, router]);

  const fail = (error: unknown) => {
    const failure = signInFailure(error);
    setProblems({ [failure.field]: t[failure.message] });
    setBusy(false);
  };

  const finish = async () => {
    leaving.current = true;
    const { error } = await signIn.finalize({
      navigate: ({ session, decorateUrl }) => {
        // Una tarea pendiente —un cambio de contraseña obligado— la sabe
        // resolver el widget; esta app no tiene pantalla propia para ninguna.
        if (session?.currentTask) {
          toWidget(widgetUrlFor(session.currentTask));
          return;
        }
        const url = decorateUrl(destination());
        if (url.startsWith('http')) window.location.href = url;
        else router.push(url);
      },
    });
    if (error) {
      leaving.current = false;
      fail(error);
    }
  };

  /** Lo que toca cuando Clerk acepta un paso: abrir la sesión, pedir un código o pasar al widget. */
  const advance = async () => {
    const next = nextStep(signIn.status, signIn.supportedSecondFactors);

    if (next.kind === 'finalize') return finish();

    if (next.kind === 'email-code') {
      const { error } = await signIn.mfa.sendEmailCode();
      if (error) return fail(error);
      setStep('code');
      setBusy(false);
      return;
    }

    if (next.kind === 'widget') {
      toWidget(next.path);
      return;
    }

    fail(null);
  };

  /**
   * Un viaje a Clerk. Lo que lance —la red caída, sobre todo— acaba en el
   * mensaje general y devuelve los botones: un formulario bloqueado no deja
   * reintentar. `then` es lo que toca si Clerk dice que sí.
   */
  const attempt = async (
    run: () => Promise<{ error: unknown }>,
    then: () => void | Promise<void>
  ) => {
    setBusy(true);
    setProblems({});
    setNotice(null);
    try {
      const { error } = await run();
      if (error) return fail(error);
      await then();
    } catch (error) {
      fail(error);
    }
  };

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const missing = missingFields({ email, password });
    if (missing.length > 0) {
      setProblems({
        ...(missing.includes('email') && { email: t.emailRequired }),
        ...(missing.includes('password') && { password: t.passwordRequired }),
      });
      return;
    }

    await attempt(() => signIn.password({ emailAddress: email.trim(), password }), advance);
  };

  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!code.trim()) {
      setProblems({ code: t.codeRequired });
      return;
    }

    await attempt(() => signIn.mfa.verifyEmailCode({ code: code.trim() }), advance);
  };

  const resendCode = () =>
    attempt(
      () => signIn.mfa.sendEmailCode(),
      () => {
        setNotice(t.codeResent);
        setBusy(false);
      }
    );

  const startOver = async () => {
    await signIn.reset();
    setStep('password');
    setPassword('');
    setCode('');
    setProblems({});
    setNotice(null);
  };

  const formProblem = problems.form && (
    <p role="alert" className="text-sm text-red-300">
      {problems.form}
    </p>
  );

  if (step === 'code') {
    return (
      <Card title={t.codeTitle} subtitle={t.codeSubtitle(email.trim())}>
        <form onSubmit={submitCode} noValidate className="space-y-6">
          <Field id="code" label={t.codeLabel} problem={problems.code}>
            <input
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              {...problemProps('code', problems.code)}
              className={FIELD}
              style={FIELD_STYLE}
            />
          </Field>

          {formProblem}
          {notice && (
            <p role="status" className="text-sm text-white/80">
              {notice}
            </p>
          )}

          <button type="submit" disabled={busy || !isLoaded} className={PRIMARY}>
            {busy ? <Loader2 className="animate-spin w-5 h-5" /> : t.verify}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={resendCode} disabled={busy} className={SECONDARY}>
            {t.resendCode}
          </button>
          <button type="button" onClick={startOver} disabled={busy} className={SECONDARY}>
            {t.startOver}
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card title={t.title} subtitle={t.subtitle}>
      <form onSubmit={submitPassword} noValidate className="space-y-6">
        <Field id="email" label={t.emailLabel} problem={problems.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            {...problemProps('email', problems.email)}
            className={FIELD}
            style={FIELD_STYLE}
          />
        </Field>

        <Field id="password" label={t.passwordLabel} problem={problems.password}>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              {...problemProps('password', problems.password)}
              className={`${FIELD} pr-12`}
              style={FIELD_STYLE}
            />
            {/* Dentro del campo y a su altura: el área de 44px no pisa nada que no sea el propio campo. */}
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? t.hidePassword : t.showPassword}
              aria-pressed={showPassword}
              className={`${TOUCH_TARGET} absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center w-10 h-10 text-white/60 hover:text-white transition-colors`}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </Field>

        <div className="-mt-3 text-right text-sm">
          <Link
            href={CLERK_WIDGET_PATH}
            onClick={(event) => {
              event.preventDefault();
              toWidget(CLERK_WIDGET_PATH);
            }}
            className={LINK}
          >
            {t.forgotPassword}
          </Link>
        </div>

        {formProblem}

        <button type="submit" disabled={busy || !isLoaded} className={PRIMARY}>
          {busy ? <Loader2 className="animate-spin w-5 h-5" /> : t.submit}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-white/70">
        {t.noAccount}{' '}
        <Link href={SIGN_UP_PATH} className={LINK}>
          {t.signUp}
        </Link>
      </p>
    </Card>
  );
}

/** La tarjeta de las pantallas de cuenta, igual que la del alta. */
function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl rounded-2xl w-full p-6 sm:p-8 md:p-10">
      <div className="mb-8 text-center">
        <h1 className="text-white text-2xl font-bold mb-2">{title}</h1>
        <p className="text-white/70 text-sm">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

/** El id del mensaje de problema de un campo: lo comparten el campo y `Field`. */
const problemId = (id: string) => `${id}-problem`;

/** Lo que un campo necesita para que un lector de pantalla anuncie su problema. */
function problemProps(id: string, problem: string | undefined) {
  return problem ? { 'aria-invalid': true as const, 'aria-describedby': problemId(id) } : {};
}

/** Etiqueta, control y, si lo hay, el problema de ese control justo debajo. */
function Field({
  id,
  label,
  problem,
  children,
}: {
  id: string;
  label: string;
  problem: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-white/90 text-sm font-medium">
        {label}
      </label>
      {children}
      {problem && (
        <p id={problemId(id)} role="alert" className="text-sm text-red-300">
          {problem}
        </p>
      )}
    </div>
  );
}
