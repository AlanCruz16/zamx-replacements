'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth, useSignIn } from '@clerk/nextjs';
import { Loader2 } from 'lucide-react';
import { DEFAULT_LANGUAGE, messagesFor } from '@/lib/messages';
import {
  CLERK_WIDGET_PATH,
  SIGN_UP_PATH,
  missingFields,
  nextStep,
  signInFailure,
} from '@/lib/sign-in-flow';
import { FIELD, FIELD_STYLE } from './field';
import {
  Card,
  CodeStep,
  Field,
  FormProblem,
  LINK,
  PRIMARY,
  PasswordField,
  problemProps,
} from './form-parts';
import { useClerkAttempt } from './use-clerk-attempt';
import { useLeaveAccountScreen } from './use-leave-account-screen';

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

/**
 * Quien llega aquí todavía no tiene sesión, así que tampoco idioma elegido: el
 * formulario va en el idioma por defecto, como la primera pantalla del alta.
 */
const t = messagesFor(DEFAULT_LANGUAGE).signIn;

/** Qué decir, y junto a qué, cuando Clerk dice que no. */
const explain = (error: unknown) => {
  const { field, message } = signInFailure(error);
  return { field, message: t[message] };
};

export function SignInForm() {
  const { isLoaded } = useAuth();
  const { signIn } = useSignIn();

  const [step, setStep] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const { toWidget, finalize } = useLeaveAccountScreen();
  const { problems, notice, busy, fail, missing, attempt, done, clear } = useClerkAttempt(explain);

  /** Lo que toca cuando Clerk acepta un paso: abrir la sesión, pedir un código o pasar al widget. */
  const advance = async () => {
    const next = nextStep(signIn.status, signIn.supportedSecondFactors);

    if (next.kind === 'finalize') {
      const error = await finalize(signIn);
      if (error) fail(error);
      return;
    }

    if (next.kind === 'email-code') {
      const { error } = await signIn.mfa.sendEmailCode();
      if (error) return fail(error);
      setStep('code');
      done();
      return;
    }

    if (next.kind === 'widget') {
      toWidget(next.path);
      return;
    }

    fail(null);
  };

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const empty = missingFields({ email, password });
    if (empty.length > 0) {
      missing({
        ...(empty.includes('email') && { email: t.emailRequired }),
        ...(empty.includes('password') && { password: t.passwordRequired }),
      });
      return;
    }

    await attempt(() => signIn.password({ emailAddress: email.trim(), password }), advance);
  };

  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!code.trim()) {
      missing({ code: t.codeRequired });
      return;
    }

    await attempt(() => signIn.mfa.verifyEmailCode({ code: code.trim() }), advance);
  };

  // El código anterior deja de valer en cuanto Clerk manda otro: dejarlo
  // escrito invita a enviarlo y a leer «código equivocado» sin entender por qué.
  const resendCode = () =>
    attempt(
      () => signIn.mfa.sendEmailCode(),
      () => {
        setCode('');
        done(t.codeResent);
      }
    );

  // `reset` sólo limpia el estado local de Clerk, sin llamar a su API; aun así,
  // si lanzara, el Customer tiene que acabar de vuelta en el formulario.
  const startOver = async () => {
    await signIn.reset().catch(() => undefined);
    setStep('password');
    setPassword('');
    setCode('');
    clear();
  };

  if (step === 'code') {
    return (
      <CodeStep
        title={t.codeTitle}
        subtitle={t.codeSubtitle(email.trim())}
        labels={t}
        code={code}
        onCodeChange={setCode}
        codeProblem={problems.code}
        formProblem={problems.form}
        notice={notice}
        busy={busy}
        ready={isLoaded}
        onSubmit={submitCode}
        onResend={resendCode}
        onStartOver={startOver}
      />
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

        <PasswordField
          label={t.passwordLabel}
          showLabel={t.showPassword}
          hideLabel={t.hidePassword}
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          problem={problems.password}
        />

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

        <FormProblem problem={problems.form} />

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
