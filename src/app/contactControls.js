import { formCopy } from '../features/contact/domain/contactContent.ts';
import { tr } from '../shared/i18n/language';

export function createContactControls() {
  const form = document.getElementById('formulario-contacto');
  let connection;
  let relabelStatus;

  function relabel() {
    form.setAttribute('aria-label', tr(...formCopy.heading));
    for (const field of ['name', 'email', 'message']) {
      form.elements.namedItem(field).labels[0].textContent = tr(...formCopy[field]);
    }
    form.querySelector('button').textContent = tr(...formCopy.submit);
    relabelStatus?.();
  }

  return {
    form, relabel,
    get connected() { return Boolean(relabelStatus); },
    connect() {
      connection ??= Promise.all([
        import('../features/contact/presentation/contactForm.js'),
        import('../features/contact/infrastructure/contactClient.js'),
      ]).then(([{ connectContactForm }, { contactEndpoint, sendContactMessage }]) => {
        relabelStatus = connectContactForm(form, contactEndpoint, sendContactMessage);
        relabel();
      }).catch(error => {
        connection = undefined;
        throw error;
      });
      return connection;
    },
  };
}
