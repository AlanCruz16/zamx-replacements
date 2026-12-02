'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { TOUCH_TARGET } from '@/lib/touch-target';
import { FIELD, FIELD_STYLE } from './field';

/**
 * Las piezas de las pantallas de cuenta que dibuja esta app: el inicio de
 * sesión (ticket 20 de «usable-on-a-phone») y el alta (ticket 21).
 *
 * Viven aquí, y no dentro de cada formulario, para que las dos pantallas sean
 * el mismo marcado: dos copias de una tarjeta, un campo y un mensaje de error
 * acaban separándose, y la que se queda atrás es la que el Customer ve mal.
 */

/** Un enlace de las pantallas de cuenta, con el mínimo compartido de 44px. */
export const LINK = `${TOUCH_TARGET} inline-block text-brand-light hover:text-white transition-colors`;

/** El botón que envía el formulario. */
export const PRIMARY = `${TOUCH_TARGET} w-full bg-[#004b87] hover:bg-[#0066b3] text-white font-medium py-2.5 rounded-lg border-none shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center`;

/** Un botón secundario: pedir otro código, empezar de nuevo. */
export const SECONDARY = `${TOUCH_TARGET} text-sm text-white/70 hover:text-white transition-colors disabled:opacity-50`;

/** La tarjeta de las pantallas de cuenta. */
export function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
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
export function problemProps(id: string, problem: string | undefined) {
  return problem ? { 'aria-invalid': true as const, 'aria-describedby': problemId(id) } : {};
}

/** Etiqueta, control y, si lo hay, el problema de ese control justo debajo. */
export function Field({
  id,
  label,
  problem,
  children,
}: {
  id: string;
  label: string;
  problem: string | undefined;
  children: ReactNode;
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

/**
 * Una contraseña con su botón de mostrarla. `autoComplete` dice cuál es: la de
 * siempre al iniciar sesión, una nueva al crear la cuenta, que es lo que hace
 * que el gestor de contraseñas del teléfono ofrezca una.
 */
export function PasswordField({
  label,
  showLabel,
  hideLabel,
  autoComplete,
  value,
  onChange,
  problem,
}: {
  label: string;
  showLabel: string;
  hideLabel: string;
  autoComplete: 'current-password' | 'new-password';
  value: string;
  onChange: (value: string) => void;
  problem: string | undefined;
}) {
  const [shown, setShown] = useState(false);

  return (
    <Field id="password" label={label} problem={problem}>
      <div className="relative">
        <input
          id="password"
          name="password"
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...problemProps('password', problem)}
          className={`${FIELD} pr-12`}
          style={FIELD_STYLE}
        />
        {/* Dentro del campo y a su altura: el área de 44px no pisa nada que no sea el propio campo. */}
        <button
          type="button"
          onClick={() => setShown((was) => !was)}
          aria-label={shown ? hideLabel : showLabel}
          aria-pressed={shown}
          className={`${TOUCH_TARGET} absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center w-10 h-10 text-white/60 hover:text-white transition-colors`}
        >
          {shown ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
    </Field>
  );
}

/** Un problema que no es de ningún campo: el formulario entero. */
export function FormProblem({ problem }: { problem: string | undefined }) {
  return problem ? (
    <p role="alert" className="text-sm text-red-300">
      {problem}
    </p>
  ) : null;
}

/** Lo que dice cada control del paso del código. */
export type CodeStepLabels = {
  codeLabel: string;
  verify: string;
  resendCode: string;
  startOver: string;
};

/**
 * El paso del código que Clerk manda por correo. Es el mismo en las dos
 * pantallas: el código de aparato nuevo al iniciar sesión y el que verifica el
 * correo al crear la cuenta.
 *
 * El campo es un `FIELD` como los demás, así que mide 16px y tocarlo no hace
 * zoom en iOS. Las casillas del widget de Clerk no lo hacían (ticket 06).
 */
export function CodeStep({
  title,
  subtitle,
  labels,
  code,
  onCodeChange,
  codeProblem,
  formProblem,
  notice,
  busy,
  ready,
  onSubmit,
  onResend,
  onStartOver,
}: {
  title: string;
  subtitle: string;
  labels: CodeStepLabels;
  code: string;
  onCodeChange: (code: string) => void;
  codeProblem: string | undefined;
  formProblem: string | undefined;
  notice: string | null;
  busy: boolean;
  /** Si Clerk ya cargó: sin él no hay a quién mandar el código. */
  ready: boolean;
  onSubmit: (event: FormEvent) => void;
  onResend: () => void;
  onStartOver: () => void;
}) {
  return (
    <Card title={title} subtitle={subtitle}>
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <Field id="code" label={labels.codeLabel} problem={codeProblem}>
          <input
            id="code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            {...problemProps('code', codeProblem)}
            className={FIELD}
            style={FIELD_STYLE}
          />
        </Field>

        <FormProblem problem={formProblem} />
        {notice && (
          <p role="status" className="text-sm text-white/80">
            {notice}
          </p>
        )}

        <button type="submit" disabled={busy || !ready} className={PRIMARY}>
          {busy ? <Loader2 className="animate-spin w-5 h-5" /> : labels.verify}
        </button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onResend} disabled={busy} className={SECONDARY}>
          {labels.resendCode}
        </button>
        <button type="button" onClick={onStartOver} disabled={busy} className={SECONDARY}>
          {labels.startOver}
        </button>
      </div>
    </Card>
  );
}
