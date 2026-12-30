export const mailto = 'mailto:cleo.espivas@gmail.com'
export const closingCopy = {
  heading: ['¡Sigamos en contacto!', 'Let’s stay in touch!'],
  body: [
    [
      'Cada proyecto es una oportunidad',
      'para aprender, crear y descubrir',
      'nuevas posibilidades. Si compartimos',
      'intereses o tienes alguna idea en',
      'mente, será interesante conectar.',
    ],
    [
      'Every project is a chance to learn,',
      'create and discover new possibilities.',
      'If we share an interest or you have',
      'an idea in mind, I’d love to connect.',
    ],
  ],
  question: ['¿Tienes algo en mente?', 'Have something in mind?'],
  action: ['Escríbeme', 'Email me'],
} as const

export const cvCopy = ['Descargar CV', 'Download CV'] as const
export const contactDestinations = [
  { name: 'Descargar CV', url: './assets/contact/CV_Camilla_Espinoza.pdf', download: true },
  { name: 'LinkedIn', url: 'https://www.linkedin.com/in/camilla-leonor-espinoza-vivas-4ba5b2361/', download: false },
  { name: 'GitHub', url: 'https://github.com/C7leo', download: false },
] as const;
