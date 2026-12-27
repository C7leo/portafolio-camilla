import './contactForm.css';
import { tr } from '../../shared/presentation/language';
import { submitMessage } from '../application/submitMessage.js';

export function connectContactForm(form, endpoint, deliver) {
  if (endpoint) form.action = endpoint;
  const submit = form.querySelector('button');
  const status = form.querySelector('output');
  const fields = [...form.querySelectorAll('input,textarea')];

  let message = ['', ''];
  const updateLanguage = () => { status.value = tr(...message); };
  function report(spanish, english, state) {
    message = [spanish, english];
    updateLanguage();
    status.dataset.state = state;
  }

  form.addEventListener('click', event => event.stopPropagation());
  form.addEventListener('keydown', event => event.stopPropagation());
  let pendingInput = 0;
  const editedFields = new Set();
  form.addEventListener('input', event => {
    if (!fields.includes(event.target)) return;
    editedFields.add(event.target);
    clearTimeout(pendingInput);
    pendingInput = setTimeout(() => {
      for (const field of editedFields) field.removeAttribute('aria-invalid');
      editedFields.clear();
      if (!submit.disabled && status.dataset.state === 'error') report('', '', '');
    }, 250);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    clearTimeout(pendingInput);
    editedFields.clear();
    if (submit.disabled) return;
    if (!endpoint) {
      report('El envío de mensajes no está disponible.', 'Message delivery is unavailable.', 'error');
      return;
    }
    for (const field of fields) {
      field.value = field.value.trim();
      field.removeAttribute('aria-invalid');
    }
    const invalid = fields.find(field => !field.validity.valid);
    if (invalid) {
      invalid.setAttribute('aria-invalid', 'true');
      if (invalid.validity.typeMismatch) report('Escribe un correo electrónico válido.', 'Enter a valid email address.', 'error');
      else report('Completa los tres campos.', 'Fill in all three fields.', 'error');
      invalid.focus();
      return;
    }

    const data = new FormData(form);
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    for (const field of fields) field.readOnly = true;
    report('Enviando mensaje…', 'Sending message…', 'sending');
    try {
      const delivery = await submitMessage(data, deliver);
      if (delivery !== 'sent') {
        if (delivery === 'rate-limited') report('Espera un momento y vuelve a intentarlo.', 'Wait a moment and try again.', 'error');
        else if (delivery === 'connection-error') report('No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.', 'Could not connect. Check your connection and try again.', 'error');
        else report('No se pudo confirmar el envío. Inténtalo de nuevo.', 'Could not confirm delivery. Please try again.', 'error');
        return;
      }
      form.reset();
      report('¡Mensaje enviado!', 'Message sent!', 'success');
    } finally {
      submit.disabled = false;
      form.removeAttribute('aria-busy');
      for (const field of fields) field.readOnly = false;
    }
  });
  return updateLanguage;
}
