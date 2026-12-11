import { SignIn } from '@clerk/nextjs';
import { CLERK_WIDGET_PATH, SIGN_UP_PATH } from '@/lib/sign-in-flow';

/**
 * El widget de Clerk, en la única ruta donde sigue (ticket 20 de
 * «usable-on-a-phone»).
 *
 * El inicio de sesión de todos los días es `../page.tsx`, dibujado por esta
 * app. Aquí se llega sólo para lo que ese formulario no hace: recuperar la
 * contraseña desde «¿Olvidaste tu contraseña?», un segundo paso que no sea el
 * código por correo (`factor-two`) o una tarea de sesión pendiente (`tasks/…`).
 * El widget retoma el intento de inicio de sesión que el formulario dejó a
 * medias, así que no hace falta volver a escribir nada.
 *
 * No es una migración a medio terminar: se queda en el widget a propósito
 * (`docs/adr/0005-password-recovery-stays-on-clerks-widget.md`). Se usa como
 * mucho una vez por Customer, maneja credenciales, y Clerk ya resuelve aquí la
 * recuperación, los segundos pasos y las tareas de sesión. No la reescribas sin
 * revisar ese ADR.
 */
export default function RecoveryPage() {
  return (
    <SignIn
      routing="path"
      path={CLERK_WIDGET_PATH}
      signUpUrl={SIGN_UP_PATH}
      // Sin esto, Clerk sólo sabe a dónde ir si la URL trae `redirect_url`.
      // Entrando directo aquí no lo trae, y la sesión se queda en la misma
      // página con el formulario ya vacío.
      fallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      appearance={{
        elements: {
          rootBox: 'w-full mx-auto',
          card: 'bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl w-full',
          headerTitle: 'text-white text-2xl font-bold',
          headerSubtitle: 'text-white/70',
          socialButtonsBlockButton:
            'bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors',
          socialButtonsBlockButtonText: 'text-white font-medium',
          socialButtonsBlockButtonArrow: 'text-white',
          dividerLine: 'bg-white/20',
          dividerText: 'text-white/60',
          formFieldLabel: 'text-white/90',
          formFieldInput:
            'bg-black/20 border border-white/10 text-white placeholder-white/40 focus:border-brand-light focus:ring-1 focus:ring-brand-light transition-all',
          formButtonPrimary:
            'bg-[#004b87] hover:bg-[#0066b3] text-white border-none shadow-lg transition-all',
          footerActionText: 'text-white/70',
          footerActionLink: 'text-brand-light hover:text-white transition-colors',
          identityPreviewText: 'text-white',
          identityPreviewEditButton: 'text-brand-light hover:text-white',
          formResendCodeLink: 'text-brand-light hover:text-white',
          formFieldAction: 'text-brand-light hover:text-white',
        },
      }}
    />
  );
}
