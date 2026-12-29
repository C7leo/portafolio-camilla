import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import { tr } from '../../../shared/i18n/language';
import { profile } from '../domain/profile';

const title = text => `<h2><mark>${text}</mark></h2>`;

export function renderMobileIntroduction(side) {
  const markup = side === -1
    ? title(tr('Todo empieza<br>con una idea.', 'Everything starts<br>with an idea.'))
    : `${title(profile.name)}<p>${tr('Ingeniería de software, datos y arquitectura.', 'Software engineering, data and architecture.')}</p>`;
  return { theme: 'introduccion', markup };
}
