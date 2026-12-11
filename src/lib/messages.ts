import type { NotifiableOutcome, Outcome } from '../../convex/lib/outcome';
import type { PeriodPreset } from './supervisor-period';
import type { CustomerSort } from '../../convex/lib/customer_list';

/**
 * Todo lo que el Customer lee, en los dos idiomas que puede elegir.
 *
 * Un solo módulo y no una constante por componente, porque la falla que arregla
 * el ticket 20 no es que faltara una traducción suelta: es que el idioma se
 * decidía en cada superficie por su cuenta, con un `isEs ? … : …` incrustado en
 * el JSX, y sólo en las superficies donde alguien se acordó de hacerlo. El
 * Customer que elegía inglés recibía respuestas en inglés dentro de una interfaz
 * en español, y después un Quote Document y unos correos en español.
 *
 * Las dos ramas son **el mismo objeto con los mismos campos**: `en` se declara
 * como `Messages`, que es la forma de `es`, de modo que olvidar una frase rompe
 * el typecheck en vez de dejar una superficie a medio traducir. Una superficie a
 * medio traducir es peor que una sin traducir, porque el Customer no puede saber
 * qué partes puede creerse. `messages.test.ts` lo vuelve a comprobar recorriendo
 * el árbol, que además cubre las diferencias de forma que el tipo permitiría.
 *
 * El idioma por defecto es el español, deliberadamente: esto es ZIEHL-ABEGG
 * México (ver `convex/users.ts`).
 */

export type Language = 'es' | 'en';

/** Los idiomas que existen. La fuente de la lista, no una copia. */
export const LANGUAGES = ['es', 'en'] as const satisfies readonly Language[];

export const DEFAULT_LANGUAGE: Language = 'es';

/**
 * El idioma de un valor que viene de fuera —un `data` del navegador, un registro
 * leído por la frontera interna— sin confiar en que traiga uno válido. Lo que no
 * reconocemos cae al español, que es lo que hace la propia alta del Customer.
 */
export function resolveLanguage(value: string | null | undefined): Language {
  return (LANGUAGES as readonly string[]).includes(value ?? '')
    ? (value as Language)
    : DEFAULT_LANGUAGE;
}

/**
 * El locale con el que se formatean fechas y números. Va aquí y no en cada
 * superficie porque es parte del idioma: un Quote Document con el cuerpo en
 * inglés y las fechas en `es-MX` sigue siendo bilingüe.
 */
const LOCALES: Record<Language, string> = {
  es: 'es-MX',
  en: 'en-US',
};

export function localeOf(language: Language): string {
  return LOCALES[language];
}

/** La zona de ZIEHL-ABEGG México, que es quien emite el Quote Document. */
export const ZAMX_TIME_ZONE = 'America/Mexico_City';

/**
 * La fecha corta de una marca de tiempo, en el idioma del Customer y siempre en
 * el día de ZAMX, se dibuje donde se dibuje: en el Quote Document y en el alta
 * del Customer del panel del Supervisor. La zona va fija por el primero, que se
 * renderiza en el servidor y éste corre en UTC: a partir de las 18:00 en la
 * Ciudad de México ahí ya es mañana, y el documento salía fechado un día después
 * de lo que decía «Mis Cotizaciones» (REQ-QFOW6A).
 */
export function formatDate(timestamp: number, language: Language): string {
  return new Date(timestamp).toLocaleDateString(localeOf(language), {
    timeZone: ZAMX_TIME_ZONE,
  });
}

/**
 * La fecha con hora que lleva cada Replacement Request en la lista. Ésta sí va
 * en la zona del navegador: sólo se dibuja ahí, y la lee quien la tiene delante.
 */
export function formatDateTime(timestamp: number, language: Language): string {
  return new Date(timestamp).toLocaleDateString(localeOf(language), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Día y mes abreviado, sin año: las etiquetas de la serie semanal. */
export function formatDayMonth(timestamp: number, language: Language): string {
  return new Date(timestamp).toLocaleDateString(localeOf(language), {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Un importe en dólares. La divisa **no** sigue al idioma: los precios de ZAMX
 * están en USD y lo estarán lea quien lea el documento. Lo que sigue al idioma
 * es la puntuación de los miles y los decimales.
 *
 * En español eso se lee `USD 6,250.00`, no `$6,250.00`, y es a propósito: aquí
 * el `$` a secas son pesos, así que el símbolo solo le diría al Customer
 * mexicano un precio veinte veces menor que el real. La lista de Replacement
 * Requests formateaba en `en-US` fijo justamente para conseguir ese `$`; el
 * cambio a `USD` es la parte deseada, no un efecto colateral del ticket 20.
 */
export function formatCurrency(valueUSD: number, language: Language): string {
  return valueUSD.toLocaleString(localeOf(language), {
    style: 'currency',
    currency: 'USD',
  });
}

/** El mismo importe sin el símbolo, como lo imprime el Quote Document. */
export function formatAmount(valueUSD: number, language: Language): string {
  return valueUSD.toLocaleString(localeOf(language), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Una Delivery Estimate dicha en palabras. Una sola cifra es un rango con los
 * dos extremos iguales y se dice una vez: «22 a 22 semanas» no es un plazo que
 * nadie escriba.
 */
function weekSpan(min: number, max: number, to: string): string {
  return min === max ? `${min}` : `${min} ${to} ${max}`;
}

const es = {
  /** La pantalla de chat: `src/app/page.tsx` y los componentes de `chat/`. */
  chat: {
    greeting: 'Hola,',
    quoteHere: 'Cotiza aquí tu',
    morphingWords: ['ventilador', 'reemplazo', 'refacción', 'equipo'],
    quoteReplacementPrompt: 'Quiero cotizar un ventilador de reemplazo.',
    quoteReplacementTitle: 'Cotizar un reemplazo',
    quoteReplacementBody: 'Inicia el flujo para cotizar uno o varios equipos.',
    dataplateHelpPrompt: 'No encuentro mi número de parte, ¿cómo lo busco?',
    dataplateHelpTitle: 'Ayuda con la placa de datos',
    dataplateHelpBody: 'Descubre dónde localizar el modelo y número de parte.',
    inputPlaceholder: 'Escribe un mensaje, modelo o número de parte...',
    genericError: 'No pudimos enviar tu mensaje. Vuelve a intentarlo.',
    startNewConversation: 'Empezar una conversación nueva',

    /**
     * Salirse de la conversación es una escritura, y puede no llegar: en un
     * teléfono se cae la red a media pulsación. Antes eso dejaba «Inicio» sin
     * hacer absolutamente nada y sin decir por qué; la conversación sigue
     * abierta, así que lo que se dice es eso y no otra cosa.
     */
    exitFailed: 'No pudimos salir de esta conversación. Revisa tu conexión y vuelve a intentarlo.',

    /**
     * Lo que se lee cuando algo por debajo de la pantalla falla de una forma
     * que nadie previó (ticket 02). Va aquí, con el resto de la copia de la
     * pantalla, porque es la misma pantalla: lo que cambia es que en vez de la
     * conversación se lee por qué no está.
     */
    errorTitle: 'Algo salió mal en esta pantalla',
    errorBody: 'No pudimos cargar tu conversación. Vuelve a intentarlo.',
    errorRetry: 'Reintentar',
    copyright: '© 2026 ZAMX Replacements. Todos los derechos reservados.',

    /** El envío de la Replacement Request, dentro del hilo. */
    submitting: 'Enviando tu solicitud de reemplazo...',
    submitFailedTitle: 'Tu solicitud no se envió',
    submitFailedBody: 'No pudimos registrarla. Por favor intenta de nuevo.',
    submittedTitle: 'Solicitud enviada',
    submittedReference: 'Tu folio es ',
    submittedFollowUp: 'Un vendedor la revisará y se pondrá en contacto contigo.',

    /** La guía de la placa de datos. */
    dataplateTitle: 'Información importante sobre la placa de datos',
    dataplateArticle: 'El ',
    dataplatePartNumber: 'número de parte',
    dataplatePartNumberBody:
      ' de un producto ZIEHL-ABEGG es necesario para identificar el reemplazo correcto. Generalmente es un número de 6 dígitos que comienza con un 1 o un 2.',
    dataplateModel: 'modelo',
    dataplateModelBody:
      ' del ventilador es necesario para confirmar que el número de pieza suministrado coincide con el diseño de la unidad solicitado.',
    dataplateImageAlt: 'Guía de placa de datos ZIEHL-ABEGG',
  },

  /**
   * Lo que contesta `api/chat/route.ts` cuando no atiende el turno. Va aquí
   * porque el transporte del AI SDK pinta el cuerpo de una respuesta no-2xx
   * literalmente en el chat: es copia de la pantalla, sólo que redactada en el
   * servidor.
   */
  chatErrors: {
    tooManyRequests: (minutes: number) =>
      `Has enviado demasiados mensajes. Vuelve a intentarlo en unos ${minutes} minuto${minutes === 1 ? '' : 's'}.`,
    alreadySubmitted:
      'Esta conversación ya terminó: su solicitud de reemplazo fue enviada. Empieza una conversación nueva para cotizar algo más.',
    unavailable:
      'El servicio no está disponible en este momento. Vuelve a intentarlo en un momento.',
  },

  /** La barra de navegación: `src/components/layout/Navbar.tsx`. */
  nav: {
    home: 'Inicio',
    /** Mayúscula el idioma activo: el control dice dónde estás y a dónde vas. */
    languageToggle: 'ES / en',
    quotes: 'Mis Cotizaciones',
    logoAlt: 'Logo ZIEHL-ABEGG',
    countryTitle: 'México',
  },

  /** La lista de Replacement Requests: `src/components/layout/QuotesModal.tsx`. */
  quotes: {
    title: 'Mis Cotizaciones',
    close: 'Cerrar',
    loading: 'Cargando historial...',
    emptyTitle: 'No tienes cotizaciones',
    emptyBody:
      'Cuando solicites cotizaciones a través del chatbot, aparecerán aquí para que puedas darles seguimiento.',
    totalLabel: 'Total (c/ IVA)',
    viewPdf: 'Ver PDF',

    /**
     * Lo que el navegador pinta cuando «Ver PDF» no acaba en un PDF. Es la
     * misma superficie: el Customer pulsa un enlace de esta lista y lee la
     * respuesta a pantalla completa, así que dejarla en español fijo traducía
     * la lista y no lo que pasa al usarla.
     */
    downloadNotFound: 'No encontramos esta cotización.',
    downloadNoQuoteDocument: 'Esta solicitud todavía no tiene una cotización que descargar.',

    /**
     * La insignia de cada Replacement Request. El tono lo decide
     * `outcome-badge.ts`; aquí sólo está lo que se lee.
     */
    badgeAwaiting: 'En revisión por Ventas',
    badgeSent: 'Enviada al correo',
    badgeSending: 'Procesando envío...',
    badgeOemRestricted: 'Exclusiva del fabricante (OEM)',
    badgeDiscontinued: 'Pieza descontinuada',
    badgeBlockedPendingInfo: 'Requiere más información',
  },

  /** El alta del Customer: `src/app/(auth)/onboarding/page.tsx`. */
  onboarding: {
    title: 'Bienvenido a la aplicación de remplazos',
    subtitle:
      'Por favor, completa tu información para configurar tu cuenta y personalizar tus cotizaciones.',
    fullNameLabel: 'Nombre Completo',
    fullNamePlaceholder: 'Ej. Juan Pérez',
    companyLabel: 'Empresa',
    companyPlaceholder: 'Nombre de tu compañía',
    phoneLabel: 'Teléfono',
    phoneOptional: '(Opcional)',
    phonePlaceholder: 'Ej. +52 55 1234 5678',
    submit: 'Guardar y Continuar',
  },

  /**
   * El inicio de sesión: `src/components/auth/SignInForm.tsx` (ticket 20 de
   * «usable-on-a-phone»). Quien llega aquí todavía no tiene idioma elegido, así
   * que lo lee en el idioma por defecto. Cada error dice qué hacer, no sólo qué
   * falló.
   */
  signIn: {
    title: 'Inicia sesión',
    subtitle: 'Entra con tu correo y tu contraseña.',
    emailLabel: 'Correo electrónico',
    passwordLabel: 'Contraseña',
    showPassword: 'Mostrar contraseña',
    hidePassword: 'Ocultar contraseña',
    submit: 'Continuar',
    forgotPassword: '¿Olvidaste tu contraseña?',
    noAccount: '¿No tienes cuenta?',
    signUp: 'Crea una',
    emailRequired: 'Escribe tu correo.',
    passwordRequired: 'Escribe tu contraseña.',
    wrongPassword: 'La contraseña no es correcta. Revísala o usa «¿Olvidaste tu contraseña?».',
    unknownEmail:
      'No hay ninguna cuenta con ese correo. Revisa cómo está escrito o crea una cuenta.',
    invalidEmail: 'Ese correo no parece válido. Revisa cómo está escrito.',
    tooManyAttempts: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
    generic: 'No pudimos iniciar sesión. Revisa tu conexión y vuelve a intentarlo.',
    codeTitle: 'Revisa tu correo',
    codeSubtitle: (email: string) =>
      `Es la primera vez que entras desde este navegador. Te enviamos un código a ${email}.`,
    codeLabel: 'Código',
    codeRequired: 'Escribe el código que te enviamos.',
    wrongCode: 'El código no es correcto. Revísalo o pide uno nuevo.',
    expiredCode: 'El código caducó. Pide uno nuevo.',
    verify: 'Verificar',
    resendCode: 'Enviar otro código',
    codeResent: 'Te enviamos un código nuevo.',
    startOver: 'Usar otra cuenta',
  },

  /** El alta: `src/components/auth/SignUpForm.tsx` (ticket 21 de «usable-on-a-phone»). */
  signUp: {
    title: 'Crea tu cuenta',
    subtitle: 'Con tu correo y una contraseña.',
    emailLabel: 'Correo electrónico',
    passwordLabel: 'Contraseña',
    showPassword: 'Mostrar contraseña',
    hidePassword: 'Ocultar contraseña',
    submit: 'Crear cuenta',
    haveAccount: '¿Ya tienes cuenta?',
    signIn: 'Inicia sesión',
    emailRequired: 'Escribe tu correo.',
    passwordRequired: 'Escribe una contraseña.',
    emailTaken: 'Ya hay una cuenta con ese correo. Inicia sesión con él.',
    invalidEmail: 'Ese correo no parece válido. Revisa cómo está escrito.',
    passwordPwned: 'Esa contraseña apareció en una filtración de datos de otro sitio. Elige otra.',
    weakPassword: 'Esa contraseña no cumple los requisitos. Prueba con una más larga.',
    captchaFailed:
      'No pudimos comprobar que no eres un robot. Recarga la página y vuelve a intentarlo.',
    tooManyAttempts: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
    generic: 'No pudimos crear tu cuenta. Revisa tu conexión y vuelve a intentarlo.',
    codeTitle: 'Verifica tu correo',
    codeSubtitle: (email: string) => `Te enviamos un código a ${email}. Escríbelo aquí.`,
    codeLabel: 'Código',
    codeRequired: 'Escribe el código que te enviamos.',
    wrongCode: 'El código no es correcto. Revísalo o pide uno nuevo.',
    expiredCode: 'El código caducó. Pide uno nuevo con «Enviar otro código».',
    codeAttemptsExhausted:
      'Ese código ya se intentó demasiadas veces. Pide uno nuevo con «Enviar otro código».',
    verify: 'Verificar',
    resendCode: 'Enviar otro código',
    codeResent: 'Te enviamos un código nuevo. El anterior ya no sirve.',
    startOver: 'Usar otro correo',
  },

  /** El Quote Document en PDF: `src/components/pdf/QuoteDocument.tsx`. */
  quoteDocument: {
    /** Cómo se llama el archivo que descarga o recibe adjunto el Customer. */
    fileNamePrefix: 'Cotizacion',
    originLine: 'ZIEHL-ABEGG MEXICO | San Pedro Garza García, NL, México',
    customerLabel: 'Cliente:',
    country: 'MEX',
    title: 'COTIZACIÓN',
    quoteNumberLabel: 'n° de cotización:',
    contactLabel: 'contacto:',
    requestDateLabel: 'fecha de solicitud',
    requestNumberLabel: 'número de solicitud',
    dateLabel: 'fecha',
    greeting: (fullName: string) => `Estimado/a ${fullName},`,
    thanks: 'Estamos agradecidos por su solicitud de cotización.',
    pleased: 'Nos complace ofrecerle lo siguiente:',
    validUntilLabel: 'precio válido hasta:',
    colPos: 'pos',
    colQuantity: 'cantidad',
    colItem: 'artículo',
    colUnitPrice: 'precio/pza.',
    colTotal: 'Total',
    unit: 'pza',
    deliveryShared: (min: number, max: number) =>
      `Tiempo de entrega: ${weekSpan(min, max, 'a')} semanas`,
    deliveryPerPart: (partNumber: string, min: number, max: number) =>
      `Tiempo de entrega ${partNumber}: ${weekSpan(min, max, 'a')} semanas`,
    totalsProducts: 'Monto de productos',
    totalsTax: 'IVA (16%)',
    totalsSum: 'Suma total',
    footerNotBinding: 'Nuestra oferta no es obligatoria y está sujeta a cualquier cambio.',
    footerReference: 'Le pedimos referirse a la oferta mencionada al momento de enviar la orden.',
    footerHowToOrder: (contactEmail: string) =>
      `Si está interesado en proceder con la compra, por favor envíe un correo a ${contactEmail}`,
    closing: 'Atentamente',
    automatedNote: '(esta cotización fue generada automáticamente - válida sin firma)',
    confidentialProtected: 'Este documento es confidencial y está protegido por la ley.',
    confidentialDisclosure: 'Su divulgación no está autorizada.',
  },

  /** El correo que lleva el Quote Document adjunto: `ClientQuoteEmail.tsx`. */
  clientQuoteEmail: {
    subject: (requestId: string) => `Su cotización ${requestId} de ZIEHL-ABEGG México`,
    preview: (requestId: string) => `Su cotización oficial de ZIEHL-ABEGG México (${requestId})`,
    heading: 'Cotización ZIEHL-ABEGG',
    greeting: (fullName: string) => `Estimado/a ${fullName},`,
    attachedBefore:
      'Agradecemos su interés en nuestros productos. Adjunto a este correo encontrará la cotización oficial ',
    attachedAfter: ' correspondiente a su solicitud de piezas de reemplazo.',
    contents:
      'El documento en formato PDF adjunto contiene el detalle de precios, tiempos de entrega y condiciones comerciales.',
    howToOrder:
      'Si tiene alguna duda o desea proceder con la orden de compra, use el correo proporcionado al final del documento PDF haciendo referencia al número de cotización.',
    closing: 'Atentamente,',
    team: 'El equipo de Ventas ZIEHL-ABEGG México',
  },

  /**
   * El correo de un Outcome sin Quote Document: `RejectedQuoteEmail.tsx`.
   *
   * Los `Record` teclados por el Outcome se conservan: añadir un Outcome
   * notificable sin redactarlo —en los dos idiomas— rompe el typecheck, en vez
   * de mandar un encabezado genérico y un cuerpo vacío.
   */
  rejectedQuoteEmail: {
    subject: (requestId: string) => `Actualización sobre su solicitud ${requestId}`,
    reasonTitle: {
      oem_restricted: 'Información sobre su equipo exclusivo (OEM)',
      discontinued: 'Aviso de obsolescencia de equipo',
      blocked_pending_info: 'Requerimos más información para su cotización',
    } satisfies Record<NotifiableOutcome, string>,
    reasonMessage: {
      oem_restricted:
        'Después de revisar su solicitud, hemos identificado que el modelo o número de parte solicitado es un diseño exclusivo para el fabricante original del equipo (OEM). Por políticas de distribución, debe contactar directamente al fabricante de su máquina para obtener este reemplazo.',
      discontinued:
        'Lamentamos informarle que el equipo que ha solicitado se encuentra obsoleto y ha sido descontinuado de nuestro catálogo.',
      blocked_pending_info:
        'Para poder ofrecerle el reemplazo correcto y garantizar la compatibilidad, necesitamos que nos proporcione información adicional, preferentemente una fotografía clara de la placa de datos técnicos del ventilador actual.',
    } satisfies Record<NotifiableOutcome, string>,
    greeting: 'Estimado/a',
    introBefore: 'En relación a su solicitud de cotización con folio ',
    introAfter: ', le compartimos la siguiente información:',
    backToPlatform: 'Regresar a la plataforma',
    replyInvitation:
      'Si tiene alguna duda o requiere asistencia técnica adicional, no dude en responder a este correo.',
    automatedFooter: 'Este es un correo automático generado por ZIEHL-ABEGG México.',
    postalAddress: '4971 Millennium Drive, Winston-Salem NC 27107',
    logoAlt: 'ZIEHL-ABEGG',
  },
};

/**
 * La forma que tienen que cumplir los dos idiomas. Se deriva del español en vez
 * de escribirse a mano para que añadir una frase nueva exija su traducción
 * automáticamente.
 */
export type Messages = typeof es;

const en: Messages = {
  chat: {
    greeting: 'Hello,',
    quoteHere: 'Quote here your',
    morphingWords: ['fan', 'replacement', 'spare part', 'equipment'],
    quoteReplacementPrompt: 'I want to quote a replacement fan.',
    quoteReplacementTitle: 'Quote a replacement',
    quoteReplacementBody: 'Start the flow to quote one or more items.',
    dataplateHelpPrompt: "I can't find my part number, where is it?",
    dataplateHelpTitle: 'Help with data plate',
    dataplateHelpBody: 'Find out where to locate the model and part number.',
    inputPlaceholder: 'Type a message, model, or part number...',
    genericError: 'We could not send your message. Please try again.',
    startNewConversation: 'Start a new conversation',
    exitFailed: 'We could not leave this conversation. Check your connection and try again.',

    errorTitle: 'Something went wrong on this screen',
    errorBody: 'We could not load your conversation. Please try again.',
    errorRetry: 'Try again',
    copyright: '© 2026 ZAMX Replacements. All rights reserved.',

    submitting: 'Submitting your replacement request...',
    submitFailedTitle: 'Your replacement request was not submitted',
    submitFailedBody: 'We could not record it. Please try again.',
    submittedTitle: 'Request submitted',
    submittedReference: 'Your reference number is ',
    submittedFollowUp: 'A salesperson will review it and get back to you.',

    dataplateTitle: 'Important information about the data plate',
    dataplateArticle: 'The ',
    dataplatePartNumber: 'part number',
    dataplatePartNumberBody:
      ' of a ZIEHL-ABEGG product is necessary to identify the correct replacement. It is generally a 6-digit number starting with a 1 or a 2.',
    dataplateModel: 'fan model',
    dataplateModelBody:
      ' is necessary to confirm that the supplied part number matches the requested unit design.',
    dataplateImageAlt: 'ZIEHL-ABEGG data plate guide',
  },

  chatErrors: {
    tooManyRequests: (minutes: number) =>
      `You have sent too many messages. Please try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    alreadySubmitted:
      'This conversation is already complete — its replacement request has been submitted. Start a new conversation to quote something else.',
    unavailable: 'The service is unavailable right now. Please try again in a moment.',
  },

  nav: {
    home: 'Home',
    languageToggle: 'es / EN',
    quotes: 'My Quotes',
    logoAlt: 'ZIEHL-ABEGG logo',
    countryTitle: 'Mexico',
  },

  quotes: {
    title: 'My Quotes',
    close: 'Close',
    loading: 'Loading history...',
    emptyTitle: 'You have no quotes yet',
    emptyBody:
      'When you request quotes through the chatbot, they will appear here so you can follow them up.',
    totalLabel: 'Total (incl. VAT)',
    viewPdf: 'View PDF',

    downloadNotFound: 'We could not find this quote.',
    downloadNoQuoteDocument: 'This request does not have a quote to download yet.',

    badgeAwaiting: 'Under review by Sales',
    badgeSent: 'Emailed to you',
    badgeSending: 'Sending...',
    badgeOemRestricted: 'Manufacturer exclusive (OEM)',
    badgeDiscontinued: 'Discontinued part',
    badgeBlockedPendingInfo: 'More information required',
  },

  onboarding: {
    title: 'Welcome to the replacements application',
    subtitle: 'Please complete your information to set up your account and tailor your quotes.',
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'E.g. John Smith',
    companyLabel: 'Company',
    companyPlaceholder: 'Your company name',
    phoneLabel: 'Phone',
    phoneOptional: '(Optional)',
    phonePlaceholder: 'E.g. +52 55 1234 5678',
    submit: 'Save and Continue',
  },

  signIn: {
    title: 'Sign in',
    subtitle: 'Use your email and password.',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    submit: 'Continue',
    forgotPassword: 'Forgot your password?',
    noAccount: "Don't have an account?",
    signUp: 'Create one',
    emailRequired: 'Enter your email.',
    passwordRequired: 'Enter your password.',
    wrongPassword: 'That password is not correct. Check it or use "Forgot your password?".',
    unknownEmail: 'There is no account with that email. Check the spelling or create an account.',
    invalidEmail: 'That email does not look valid. Check the spelling.',
    tooManyAttempts: 'Too many attempts. Wait a few minutes and try again.',
    generic: 'We could not sign you in. Check your connection and try again.',
    codeTitle: 'Check your email',
    codeSubtitle: (email: string) =>
      `This is your first time signing in from this browser. We sent a code to ${email}.`,
    codeLabel: 'Code',
    codeRequired: 'Enter the code we sent you.',
    wrongCode: 'That code is not correct. Check it or ask for a new one.',
    expiredCode: 'That code has expired. Ask for a new one.',
    verify: 'Verify',
    resendCode: 'Send another code',
    codeResent: 'We sent you a new code.',
    startOver: 'Use another account',
  },

  signUp: {
    title: 'Create your account',
    subtitle: 'With your email and a password.',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    submit: 'Create account',
    haveAccount: 'Already have an account?',
    signIn: 'Sign in',
    emailRequired: 'Enter your email.',
    passwordRequired: 'Enter a password.',
    emailTaken: 'There is already an account with that email. Sign in with it.',
    invalidEmail: 'That email does not look valid. Check the spelling.',
    passwordPwned: 'That password appeared in a data breach on another site. Choose another one.',
    weakPassword: 'That password does not meet the requirements. Try a longer one.',
    captchaFailed: 'We could not check that you are not a robot. Reload the page and try again.',
    tooManyAttempts: 'Too many attempts. Wait a few minutes and try again.',
    generic: 'We could not create your account. Check your connection and try again.',
    codeTitle: 'Verify your email',
    codeSubtitle: (email: string) => `We sent a code to ${email}. Enter it here.`,
    codeLabel: 'Code',
    codeRequired: 'Enter the code we sent you.',
    wrongCode: 'That code is not correct. Check it or ask for a new one.',
    expiredCode: 'That code has expired. Ask for a new one with "Send another code".',
    codeAttemptsExhausted:
      'That code has been tried too many times. Ask for a new one with "Send another code".',
    verify: 'Verify',
    resendCode: 'Send another code',
    codeResent: 'We sent you a new code. The previous one no longer works.',
    startOver: 'Use another email',
  },

  quoteDocument: {
    fileNamePrefix: 'Quotation',
    originLine: 'ZIEHL-ABEGG MEXICO | San Pedro Garza García, NL, Mexico',
    customerLabel: 'Customer:',
    country: 'MEX',
    title: 'QUOTATION',
    quoteNumberLabel: 'quotation no.:',
    contactLabel: 'contact:',
    requestDateLabel: 'request date',
    requestNumberLabel: 'request number',
    dateLabel: 'date',
    greeting: (fullName: string) => `Dear ${fullName},`,
    thanks: 'Thank you for your request for quotation.',
    pleased: 'We are pleased to offer you the following:',
    validUntilLabel: 'price valid until:',
    colPos: 'pos',
    colQuantity: 'quantity',
    colItem: 'item',
    colUnitPrice: 'price/pc.',
    colTotal: 'Total',
    unit: 'pcs',
    deliveryShared: (min: number, max: number) =>
      `Delivery time: ${weekSpan(min, max, 'to')} weeks`,
    deliveryPerPart: (partNumber: string, min: number, max: number) =>
      `Delivery time ${partNumber}: ${weekSpan(min, max, 'to')} weeks`,
    totalsProducts: 'Products amount',
    totalsTax: 'VAT (16%)',
    totalsSum: 'Grand total',
    footerNotBinding: 'Our offer is not binding and is subject to change.',
    footerReference: 'Please refer to the quotation above when placing your order.',
    footerHowToOrder: (contactEmail: string) =>
      `If you wish to proceed with the purchase, please send an email to ${contactEmail}`,
    closing: 'Sincerely',
    automatedNote: '(this quotation was generated automatically - valid without signature)',
    confidentialProtected: 'This document is confidential and protected by law.',
    confidentialDisclosure: 'Its disclosure is not authorised.',
  },

  clientQuoteEmail: {
    subject: (requestId: string) => `Your quotation ${requestId} from ZIEHL-ABEGG Mexico`,
    preview: (requestId: string) => `Your official ZIEHL-ABEGG Mexico quotation (${requestId})`,
    heading: 'ZIEHL-ABEGG Quotation',
    greeting: (fullName: string) => `Dear ${fullName},`,
    attachedBefore:
      'Thank you for your interest in our products. Attached to this email you will find the official quotation ',
    attachedAfter: ' for your replacement parts request.',
    contents:
      'The attached PDF document contains the detail of prices, delivery times and commercial terms.',
    howToOrder:
      'If you have any questions or wish to proceed with a purchase order, use the email address given at the end of the PDF document, quoting the quotation number.',
    closing: 'Sincerely,',
    team: 'The ZIEHL-ABEGG Mexico Sales team',
  },

  rejectedQuoteEmail: {
    subject: (requestId: string) => `Update on your request ${requestId}`,
    reasonTitle: {
      oem_restricted: 'Information about your manufacturer-exclusive (OEM) equipment',
      discontinued: 'Notice of equipment obsolescence',
      blocked_pending_info: 'We need more information for your quotation',
    },
    reasonMessage: {
      oem_restricted:
        'After reviewing your request, we have identified that the requested model or part number is a design exclusive to the original equipment manufacturer (OEM). Under our distribution policy, you must contact the manufacturer of your machine directly to obtain this replacement.',
      discontinued:
        'We regret to inform you that the equipment you requested is obsolete and has been discontinued from our catalogue.',
      blocked_pending_info:
        'In order to offer you the correct replacement and guarantee compatibility, we need you to provide additional information, preferably a clear photograph of the technical data plate of the current fan.',
    },
    greeting: 'Dear',
    introBefore: 'Regarding your request for quotation with reference ',
    introAfter: ', we would like to share the following information with you:',
    backToPlatform: 'Back to the platform',
    replyInvitation:
      'If you have any questions or need further technical assistance, feel free to reply to this email.',
    automatedFooter: 'This is an automated email generated by ZIEHL-ABEGG Mexico.',
    postalAddress: '4971 Millennium Drive, Winston-Salem NC 27107',
    logoAlt: 'ZIEHL-ABEGG',
  },
};

/**
 * El panel del Supervisor: `src/app/supervisor/`. Va aparte de `es` y `en`
 * porque sólo existe en español —lo lee el equipo de ZAMX, no un Customer—, y
 * meterlo en el árbol obligaría a inventarle una rama en inglés que nadie leería.
 */
export const SUPERVISOR_MESSAGES = {
  title: 'Panel del Supervisor',
  navLabel: 'Secciones del panel',
  nav: {
    dashboard: 'Resumen',
    requests: 'Solicitudes de reemplazo',
    customers: 'Clientes',
  },
  logoAlt: 'Logo ZIEHL-ABEGG',

  /** El periodo, por fecha de recepción: `supervisor-period.ts`. */
  period: {
    label: 'Periodo',
    presets: {
      last7: 'Últimos 7 días',
      last30: 'Últimos 30 días',
      last90: 'Últimos 90 días',
      all: 'Todo',
    } satisfies Record<PeriodPreset, string>,
  },

  /**
   * Los Outcomes con las palabras del panel. La espera no es un Outcome: es su
   * ausencia, y lleva su propia etiqueta.
   */
  outcomes: {
    priced_as_suggested: 'Cotizada al precio sugerido',
    priced_differently: 'Cotizada con otro precio',
    oem_restricted: 'Exclusiva del fabricante (OEM)',
    discontinued: 'Pieza descontinuada',
    blocked_pending_info: 'Requiere más información',
  } satisfies Record<Outcome, string>,
  awaitingReview: 'En revisión',

  /** El resumen: `Dashboard.tsx`. Volumen y quién pide; nunca dinero. */
  dashboard: {
    loading: 'Cargando resumen…',
    received: 'Solicitudes recibidas',
    byOutcomeHeading: 'Por resultado',
    /** A la lista filtrada por ese resultado y el mismo periodo. */
    openOutcome: (label: string) => `Ver las solicitudes: ${label}`,
    topCustomersHeading: 'Clientes que más piden',
    topColumns: {
      customer: 'Cliente',
      company: 'Empresa',
      requests: 'Solicitudes',
      units: 'Unidades',
    },
    noTopCustomers: 'Nadie envió solicitudes en este periodo.',
    neverRequested: 'Se dieron de alta y nunca pidieron nada',
    /** No es un hecho del periodo, sino un estado: no lo mira. */
    neverRequestedNote: 'Desde siempre; no depende del periodo.',
    /** La serie semanal: `WeeklyChart.tsx`. Una sola serie, sin partir por Outcome. */
    weekly: {
      heading: 'Solicitudes recibidas por semana',
      note: 'Semanas de lunes a domingo.',
      empty: 'Todavía no ha llegado ninguna solicitud.',
      week: (start: string) => `Semana del ${start}`,
      count: (count: number) => (count === 1 ? '1 solicitud' : `${count} solicitudes`),
      chartLabel: (weeks: number) => `Gráfica de barras: solicitudes recibidas en ${weeks} semanas`,
      showTable: 'Ver como tabla',
      columns: { week: 'Semana del', count: 'Solicitudes' },
    },
  },

  /** La lista de Replacement Requests: `RequestList.tsx`. */
  requests: {
    columns: {
      requestId: 'Código',
      receivedAt: 'Recibida',
      customer: 'Cliente',
      company: 'Empresa',
      parts: 'Piezas',
      outcome: 'Resultado',
    },
    loading: 'Cargando solicitudes…',
    empty: 'No hay solicitudes en este periodo.',
    emptyFiltered: 'Ninguna solicitud coincide con estos filtros.',
    loadMore: 'Cargar más',
    /** Los filtros, que viven en la URL: `supervisor-list-url.ts`. */
    filters: {
      outcome: 'Resultado',
      anyOutcome: 'Todos',
      search: 'Código',
      searchPlaceholder: 'REQ-…',
      searchButton: 'Buscar',
      customer: 'Cliente',
      /** Mientras no hay ninguna fila de la que sacar el nombre. */
      someCustomer: 'el seleccionado',
      removeCustomer: 'Quitar el filtro de cliente',
      onlyCustomer: (name: string) => `Ver sólo las solicitudes de ${name}`,
      clear: 'Quitar filtros',
    },
  },

  /** El detalle de una Replacement Request: `RequestDetail.tsx`. */
  request: {
    back: 'Volver a las solicitudes',
    loading: 'Cargando solicitud…',
    notFound: 'No existe una solicitud con este código.',
    receivedAt: 'Recibida',
    customerHeading: 'Cliente',
    name: 'Nombre',
    company: 'Empresa',
    email: 'Correo',
    phone: 'Teléfono',
    noPhone: 'Sin teléfono',
    outcomeHeading: 'Resultado',
    approverWords: 'Lo que respondió Ventas',
    noApproverWords: 'Ventas no dejó explicación.',
    blockedCanChange:
      'Está detenida hasta que llegue la información que falta: el resultado todavía puede cambiar.',
    notificationsHeading: 'Qué recibió el Cliente',
    customerNotifiedAt: 'Se le avisó',
    quoteDocumentSentAt: 'Cotización enviada',
    rejectionExplainedAt: 'Rechazo explicado',
    notYet: 'Todavía no',
    quoteDocument: 'Cotización (PDF)',
    downloadQuoteDocument: 'Descargar PDF',
    noQuoteDocument: 'No existe',
    partsHeading: 'Piezas',
    partColumns: {
      partNumber: 'Número de parte',
      model: 'Modelo',
      quantity: 'Cantidad',
      destination: 'Destino',
      suggestedPrice: 'Precio sugerido',
      confirmedPrice: 'Precio confirmado',
      suggestedDelivery: 'Entrega sugerida',
      confirmedDelivery: 'Entrega confirmada',
    },
    /** Ningún Model Prefix coincidió: no hay Suggested Price, no es cero. */
    noSuggestedPrice: 'Sin coincidencia',
    /** Todavía no hay Confirmed Price, que tampoco es cero. */
    noConfirmedPrice: 'Sin precio aún',
    noConfirmedDelivery: 'Sin confirmar',
    weeks: (min: number, max: number) => (min === max ? `${min} semanas` : `${min}–${max} semanas`),
  },

  /** La lista de Customers: `CustomerList.tsx`. */
  customers: {
    columns: {
      name: 'Nombre',
      company: 'Empresa',
      email: 'Correo',
      requests: 'Solicitudes',
      latestRequestAt: 'Última solicitud',
    },
    loading: 'Cargando clientes…',
    empty: 'Todavía ningún cliente ha enviado una solicitud.',
    emptyFiltered: 'Ningún cliente coincide con esta empresa.',
    company: 'Empresa',
    companyPlaceholder: 'Parte del nombre…',
    searchButton: 'Buscar',
    clear: 'Quitar filtro',
    sort: 'Ordenar por',
    sorts: {
      latest: 'Solicitud más reciente',
      company: 'Empresa',
      requests: 'Número de solicitudes',
    } satisfies Record<CustomerSort, string>,
  },

  /** El detalle de un Customer: `CustomerDetail.tsx`. */
  customer: {
    back: 'Volver a los clientes',
    loading: 'Cargando cliente…',
    notFound: 'No existe este cliente.',
    contactHeading: 'Datos de contacto',
    company: 'Empresa',
    email: 'Correo',
    phone: 'Teléfono',
    noPhone: 'Sin teléfono',
    language: 'Idioma preferido',
    languages: { es: 'Español', en: 'Inglés' } satisfies Record<Language, string>,
    signedUpAt: 'Se dio de alta',
    requestsHeading: (count: number) =>
      count === 1 ? '1 solicitud de reemplazo' : `${count} solicitudes de reemplazo`,
    noRequests: 'Este cliente no ha enviado ninguna solicitud.',
    /** A la lista filtrada por este Customer, donde se combinan los demás filtros. */
    openInList: 'Filtrar en la lista de solicitudes',
  },
};

/** Las dos ramas, para quien tenga que recorrerlas —o elegir por idioma. */
export const MESSAGES: Record<Language, Messages> = { es, en };

/** Lo que lee el Customer, en su idioma. El punto de entrada de todo el módulo. */
export function messagesFor(language: Language): Messages {
  return MESSAGES[language];
}
