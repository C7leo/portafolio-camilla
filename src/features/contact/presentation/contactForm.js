import './contactForm.css';
import { tr } from '../../../shared/i18n/language';
import { submitMessage } from '../application/submitMessage.js';
import { contactFields, validateContact } from '../domain/contact.js';

const deliveryMessages = {
  unavailable: ['El envío no está disponible en este momento.', 'Message delivery is currently unavailable.'],
  'rate-limited': ['Has alcanzado el límite de envíos. Espera antes de intentarlo.', 'You have reached the submission limit. Please wait.'],
  offline: ['Sin conexión. Tu mensaje no se envió.', 'You are offline. Your message was not sent.'],
  invalid: ['Revisa los campos. Tu mensaje no se envió.', 'Check the fields. Your message was not sent.'],
  rejected: ['No se aceptó el mensaje.', 'Your message was not accepted.'],
  unconfirmed: ['Es posible que el mensaje haya llegado. Espera antes de enviarlo otra vez.', 'Your message may have arrived. Wait before sending it again.'],
};

export function connectContactForm(form, endpoint, deliver) {
  if (endpoint) form.action = endpoint;
  const submit = form.querySelector('button');
  const status = form.querySelector('output');
  const fieldError = form.querySelector('#contacto-estado');
  const privacyText = form.querySelector('#contacto-privacidad span');
  const privacyLink = form.querySelector('#contacto-privacidad a');
  const fields = Object.keys(contactFields).map(name => form.elements.namedItem(name));

  let message = ['', ''];
  function updateStatus() {
    status.value = tr(...message);
    fieldError.textContent = status.dataset.state === 'error' ? status.value : '';
  }
  function updateLanguage() {
    updateStatus();
    privacyText.textContent = tr(
      'Tus datos se almacenan en Formspree para responder a tu mensaje.',
      'Your data is stored in Formspree to respond to your message.',
    );
    privacyLink.textContent = tr('Política de privacidad.', 'Privacy policy.');
  }
  function report(spanish, english, state) {
    message = [spanish, english];
    status.dataset.state = state;
    updateStatus();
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
      for (const field of editedFields) clearError(field);
      editedFields.clear();
      if (!submit.disabled && status.dataset.state === 'error') report('', '', '');
    }, 250);
  });

  function clearError(field) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    clearTimeout(pendingInput);
    editedFields.clear();
    if (submit.disabled) return;
    if (!endpoint) {
      report('El envío de mensajes no está disponible.', 'Message delivery is unavailable.', 'error');
      return;
    }
    for (const field of fields) clearError(field);
    const data = new FormData(form);
    const { field, reason } = validateContact(Object.fromEntries(data));
    if (field) {
      const invalid = form.elements.namedItem(field);
      invalid.setAttribute('aria-invalid', 'true');
      invalid.setAttribute('aria-describedby', fieldError.id);
      if (reason === 'email') report('Escribe un correo electrónico válido.', 'Enter a valid email address.', 'error');
      else if (reason === 'required') report('Completa los tres campos.', 'Fill in all three fields.', 'error');
      else report(...deliveryMessages.invalid, 'error');
      invalid.focus();
      return;
    }

    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    for (const field of fields) field.readOnly = true;
    report('Enviando mensaje…', 'Sending message…', 'sending');
    try {
      const delivery = await submitMessage(data, deliver);
      if (delivery !== 'sent') {
        report(...(deliveryMessages[delivery] ?? deliveryMessages.unconfirmed), delivery === 'unconfirmed' ? 'uncertain' : 'error');
        return;
      }
      form.reset();
      report('¡Mensaje enviado!', 'Message sent!', 'success');
    } finally {
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
      for (const field of fields) field.readOnly = false;
    }
  });
  return updateLanguage;
}
