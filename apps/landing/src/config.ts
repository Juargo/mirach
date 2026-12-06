export const SITE = {
  /** Brand name: suffix of every page title and the site name Google shows. */
  name: 'Mirach Budget',
  shortName: 'Mirach',
  /** Title of the home page. */
  title: 'Mirach Budget: presupuesto 50/30/20 en tu iPhone',
  description:
    'Controla tus finanzas personales con la regla 50/30/20. Mirach, la app para iPhone, analiza tus gastos bancarios y te muestra exactamente a dónde va tu dinero.',
  url: 'https://mirachbudget.app',
  ogImage: '/og-image.png',
  locale: 'es_CL',
} as const;

/**
 * Public App Store page of the iPhone app. While it is `null` the landing
 * says "Próximamente"; set the URL and the hero, the closing section and the
 * FAQ switch to the download wording.
 */
export const APP_STORE: { url: string | null; id: string } = {
  url: 'https://apps.apple.com/cl/app/mirach-budget/id6821444803',
  /** Apple ID of the app: feeds the Smart App Banner in Safari on iPhone. */
  id: '6821444803',
};

export interface FAQItem {
  q: string;
  a: string;
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    q: '¿Qué es Mirach y cómo funciona?',
    a: 'Mirach es una aplicación para iPhone que te ayuda a controlar tus finanzas personales usando la regla 50/30/20. Solo subes tu cartola bancaria en formato Excel o PDF y nosotros clasificamos automáticamente tus gastos en Necesidades, Gustos y Ahorro.',
  },
  {
    q: '¿Mis datos bancarios están seguros?',
    a: 'Sí. Mirach no se conecta directamente a tu banco ni almacena credenciales. Solo procesamos archivos que tú subes voluntariamente. Tus datos se cifran y puedes eliminarlos en cualquier momento.',
  },
  {
    q: '¿Qué bancos son compatibles?',
    a: 'Actualmente trabajamos con BancoEstado, Banco de Chile, BCI, Santander e Itaú (Itaú solo en PDF). Si tu banco no está en la lista, escríbenos y lo agregaremos.',
  },
  {
    q: '¿La regla 50/30/20 se adapta a mi realidad?',
    a: 'Totalmente. La regla es solo un punto de partida. Mirach te muestra cómo distribuyes tus gastos y te permite ajustar los porcentajes según tus metas y estilo de vida.',
  },
  {
    q: '¿Dónde puedo usar Mirach?',
    a: `Mirach es una app nativa para iPhone (iOS 17 o superior) y ${APP_STORE.url ? 'está disponible' : 'estará disponible próximamente'} en el App Store. Inicias sesión con Sign in with Apple.`,
  },
];

export const PRIVACY = {
  url: '/privacidad',
  label: 'Política de privacidad',
} as const;

export const TERMS = {
  url: '/terminos',
  label: 'Términos y condiciones',
} as const;

export const SUPPORT = {
  url: '/soporte',
  label: 'Soporte',
} as const;

export const ACCOUNT_DELETION = {
  url: '/eliminar-cuenta',
  label: 'Eliminar cuenta',
} as const;

/** Public contact address for privacy and support requests. */
export const CONTACT = {
  email: 'jorgeretamalaburto@gmail.com',
} as const;
