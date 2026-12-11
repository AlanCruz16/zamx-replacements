import { SignUpForm } from '@/components/auth/SignUpForm';

/**
 * El alta. Desde el ticket 21 de «usable-on-a-phone» el formulario es de esta
 * app y no el `<SignUp />` de Clerk, que costaba sus propios trozos de
 * `@clerk/ui` para pintar dos campos, un botón y un código.
 */
export default function SignUpPage() {
  return <SignUpForm />;
}
