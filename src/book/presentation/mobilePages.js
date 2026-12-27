import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import { spread } from '../domain/spreadOrder.js';
import { tr } from '../../shared/presentation/language';
import { profile } from '../../portfolio/domain/profile';

const title = text => `<h2><mark>${text}</mark></h2>`;

const pages = {
  [spread.introduction]: ['introduccion', side => side === -1
    ? title(tr('Todo empieza<br>con una idea.', 'Everything starts<br>with an idea.'))
    : `${title(profile.name)}<p>${tr('Ingeniería de software, datos y arquitectura.', 'Software engineering, data and architecture.')}</p>`],
};

export function mobilePage(step, side) {
  const [theme, draw] = pages[step];
  return { theme, markup: draw(side) };
}
