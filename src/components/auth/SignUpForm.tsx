'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth, useSignUp } from '@clerk/nextjs';
import { Loader2 } from 'lucide-react';
import { DEFAULT_LANGUAGE, messagesFor } from '@/lib/messages';
import { SIGN_IN_PATH, missingFields } from '@/lib/sign-in-flow';
import { nextSignUpStep, signUpFailure } from '@/lib/sign-up-flow';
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
 * El alta, dibujada por esta app (ticket 21 de «usable-on-a-phone»).
 *
 * Es el gemelo del inicio de sesión (`./SignInForm`, ticket 20): sustituye al
 * `<SignUp />` de Clerk con las mismas piezas (`./form-parts`) y la misma
 * salida (`./use-leave-account-screen`) y el mismo viaje a Clerk
 * (`./use-clerk-attempt`). Lo que sólo tiene el alta es el
 * código que verifica el correo, cuando la instancia de Clerk lo pide.
 *
 * La fila del Customer en `users` no la crea esta pantalla: la crea el webhook
 * de Clerk (`convex/http.ts`) al recibir `user.created`, y si no llega, la
 * pantalla de chat la crea con `users.ensureCurrent`. Las decisiones —qué
 * paso toca, qué decir ante cada error— están en `@/lib/sign-up-flow`.
 */

/** Quien crea una cuenta todavía no tiene idioma elegido: va el de por defecto. */
const t = messagesFor(DEFAULT_LANGUAGE).signUp;

/** Qué decir, y junto a qué, cuando Clerk dice que no. */
const explain = (error: unknown) => {
  const { field, message } = signUpFailure(error);
  return { field, message: t[message] };
};

export function SignUpForm() {
  const { isLoaded } = useAuth();
  const { signUp } = useSignUp();

  const [step, setStep] = useState<'credentials' | 'code'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const { finalize } = useLeaveAccountScreen();
  const { problems, notice, busy, fail, missing, attempt, done, clear } = useClerkAttempt(explain);

  /** Lo que toca cuando Clerk acepta un paso: abrir la sesión o pedir el código. */
  const advance = async () => {
    const next = nextSignUpStep(signUp);

    if (next.kind === 'finalize') {
      const error = await finalize(signUp);
      if (error) fail(error);
      return;
    }

    if (next.kind === 'email-code') {
      const { error } = await signUp.verifications.sendEmailCode();
      if (error) return fail(error);
      setStep('code');
      done();
      return;
    }

    fail(null);
  };

  const submitCredentials = async (event: FormEvent) => {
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

    await attempt(() => signUp.password({ emailAddress: email.trim(), password }), advance);
  };

  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!code.trim()) {
      missing({ code: t.codeRequired });
      return;
    }

    await attempt(() => signUp.verifications.verifyEmailCode({ code: code.trim() }), advance);
  };

  // El código anterior deja de valer en cuanto Clerk manda otro: dejarlo
  // escrito invita a enviarlo y a leer «código equivocado» sin entender por qué.
  const resendCode = () =>
    attempt(
      () => signUp.verifications.sendEmailCode(),
      () => {
        setCode('');
        done(t.codeResent);
      }
    );

  // El correo se queda escrito: lo más probable es que haya que corregirle una
  // letra, no escribirlo entero. `reset` sólo limpia el estado local de Clerk;
  // aun así, si lanzara, el Customer tiene que acabar de vuelta en el formulario.
  const startOver = async () => {
    await signUp.reset().catch(() => undefined);
    setStep('credentials');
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
      <form onSubmit={submitCredentials} noValidate className="space-y-6">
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
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          problem={problems.password}
        />

        {/*
          Donde Clerk pinta su comprobación de robots si decide que hace falta
          (la instancia la tiene en «smart»). El widget traía el suyo; un
          formulario propio tiene que dejarle el sitio con este id.
        */}
        <div id="clerk-captcha" />

        <FormProblem problem={problems.form} />

        <button type="submit" disabled={busy || !isLoaded} className={PRIMARY}>
          {busy ? <Loader2 className="animate-spin w-5 h-5" /> : t.submit}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-white/70">
        {t.haveAccount}{' '}
        <Link href={SIGN_IN_PATH} className={LINK}>
          {t.signIn}
        </Link>
      </p>
    </Card>
  );
}
