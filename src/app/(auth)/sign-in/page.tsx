import { SignInForm } from '@/components/auth/SignInForm';

/**
 * El inicio de sesión. Desde el ticket 20 de «usable-on-a-phone» el formulario
 * es de esta app y no el `<SignIn />` de Clerk; lo que el formulario no hace
 * sigue en el widget, en `recuperar/`.
 */
export default function SignInPage() {
  return <SignInForm />;
}
