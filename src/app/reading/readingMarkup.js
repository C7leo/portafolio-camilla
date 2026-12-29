import { profile } from '../../features/profile/domain/profile.ts';
import { about, introduction } from '../../features/profile/domain/readingContent.ts';
import { services } from '../../features/services/domain/services.ts';
import { projects } from '../../features/projects/domain/projects.ts';
import { experience } from '../../features/experience/domain/experience.ts';
import { contactDestinations, cvCopy, formCopy } from '../../features/contact/domain/contactContent.ts';

const escaped = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = text => text.replace(/[&<>"']/g, character => escaped[character]);

function renderLanguage(language, index) {
  const pick = copy => escape([copy[index]].flat().join(' '));
  const date = ([value, copy]) => value ? `<time datetime="${value}">${pick(copy)}</time>` : pick(copy);
  const interests = about.interests[index];
  const interestText = escape(interests.slice(0, -1).join(', ') + ' ' + interests.at(-1));
  const sections = [
    ['introduction', introduction.title, `<p>${pick(introduction.motto)}</p><p>${pick(introduction.specialty)}</p>`],
    ['about', about.title, `<p>${pick(about.description)}</p><h3>${pick(about.interestsTitle)}</h3><p>${interestText}</p>`],
    ['services', ['Servicios', 'Services'], services.map(service => `
      <h3>${pick(service.title)}</h3><p>${pick(service.description)}</p><p>${escape(service.tools)}</p>`).join('')],
    ['projects', ['Proyectos académicos', 'Academic projects'], `<ul>${projects.map(([name, description, , repository]) => `
      <li><h3><a href="https://github.com/${escape(repository)}">${escape(name)}</a></h3><p>${pick(description)}</p></li>`).join('')}</ul>`],
    ['experience', ['Experiencia', 'Experience'], experience.map(entry => `
      <h3>${escape(entry.company)}</h3><p>${date(entry.start)} – ${date(entry.end)}</p>
      <p>${pick(entry.role)}</p><p>${pick(entry.description)}</p>`).join('')],
    ['contact', ['Contacto', 'Contact'], `<p>${pick(['¿Construimos algo juntos?', 'Shall we build something together?'])}</p>
      <ul class="reading-links">${contactDestinations.map(({ name, url, download }) =>
        `<li><a href="${escape(url)}"${download ? ' download' : ''}>${download ? pick(cvCopy) : escape(name)}</a></li>`).join('')}</ul>
      <div data-reading-contact><h3>${pick(formCopy.heading)}</h3></div>
      <noscript><p>${pick(['Activa JavaScript para utilizar el formulario de contacto.', 'Enable JavaScript to use the contact form.'])}</p></noscript>`],
  ];
  const id = section => `reading-${language}-${section}`;
  return `<div data-reading-language="${language}" lang="${language}"${index ? ' hidden' : ''}>
    <h1 tabindex="-1">${escape(profile.name)}</h1>
    <nav aria-label="${pick(['Secciones del portafolio', 'Portfolio sections'])}">
      <ul class="reading-links">${sections.map(([section, title]) => `<li><a href="#${id(section)}">${pick(title)}</a></li>`).join('')}</ul>
    </nav>
    ${sections.map(([section, title, body]) => `<section aria-labelledby="${id(section)}">
      <h2 id="${id(section)}" tabindex="-1" data-reading-section="${section}">${pick(title)}</h2>${body}
    </section>`).join('')}
    <footer><p>${pick(['¡Gracias! No olvides contactarme.', "Thank you! Don't forget to get in touch."])}</p></footer>
  </div>`;
}

export function renderReadingContent() {
  return renderLanguage('es', 0) + renderLanguage('en', 1);
}
