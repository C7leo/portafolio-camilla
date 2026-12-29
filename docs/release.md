# Preparación del release de producción

## Candidato

- Rama de trabajo `feature/mejoras-experiencia-movil`, con base local `558b59d`.
- Destino propuesto `origin/feature/mejoras-experiencia-movil` en GitHub `C7leo/portafolio-camilla`. La referencia local de la rama predeterminada apunta a `origin/main`.
- Mensaje propuesto `feat: preparar el portafolio 3D para producción`.
- Alcance del commit propuesto. Arquitectura por dominios, lectura HTML bilingüe, recuperación gráfica, contacto seguro, optimización del arranque, encabezados, pruebas, CI y documentación. El informe de la Fase 4 conserva la [matriz de atributos de calidad](phase-4.md#matriz-de-atributos-de-calidad).

## Verificación del candidato

- El índice temporal cubre 105 archivos cambiados. Cero archivos `.env`, `.env.*` o `.vercel/` en el candidato. El índice de trabajo se mantuvo vacío.
- La compilación y el análisis de 26 archivos públicos pasaron. El navegador sólo llama a `/api/contact`. La función de Vercel y el adaptador local de Vite leen la configuración en el servidor. El historial de las referencias locales conserva tres cambios que introducen o retiran URLs del proveedor y una plantilla de entorno antigua.
- Las 23 pruebas de Node pasaron y el grafo de dependencias conserva sus límites y carece de ciclos. La selección de idioma, sus traducciones de interfaz mediante `tr` y su persistencia se organizan alrededor de `src/shared/i18n/language.ts`. Los textos editoriales traducibles pertenecen a sus dominios.
- `npm audit` reportó cero vulnerabilidades conocidas. `npm ls` confirmó las dependencias de primer nivel instaladas. Se comprobaron 13 enlaces internos de la documentación y los hashes de las seis referencias visuales.
- La carga local completó 425 solicitudes con un proveedor simulado. El p95 fue de 100,9 ms, 125,7 ms y 218,4 ms con 10, 25 y 50 usuarios respectivamente. Hubo cero errores y cero envíos duplicados.
- `vercel.json` pasó la validación local de los campos soportados por el esquema oficial. La compatibilidad de CSP se revisó con la compilación servida por Vite Preview bajo los mismos encabezados y las pruebas de Chromium y WebKit. La aplicación de los encabezados por el CDN se comprueba tras la aprobación. [Configuración de Vercel](https://vercel.com/docs/project-configuration/vercel-json#headers), [Política CSP en Vercel](https://vercel.com/docs/cdn-security/security-headers).
- La comprobación adicional de CSP en Chromium móvil abrió Three.js, imprimió la introducción y comprobó que un HTTP 503 local preserva el mensaje. No se registraron violaciones de CSP. La prueba usó el proveedor desactivado.
- La pasada completa de Playwright registró 26 aprobados, una omisión prevista y un fallo al perderse el contexto WebGL al inicializar Three.js en la tableta emulada de WebKit. La lectura HTML se abrió correctamente y el mismo caso 3D pasó en tres repeticiones aisladas. Los 27 escenarios aplicables quedaron verificados entre ambas ejecuciones. Las seis comparaciones visuales pasaron.
- La nueva medición sintética de Lighthouse registró LCP móvil de 3,73 s y LCP de escritorio de 0,99 s. El CLS fue 0 en ambos perfiles. La auditoría automática de accesibilidad obtuvo 100/100 en ambos perfiles.

En una revisión posterior, Formspree devolvió `404 FORM_NOT_FOUND` para la URL que usaba Vite localmente. El adaptador ahora devuelve `503 unavailable` en ese caso, conserva los campos y mantiene las validaciones y límites existentes. La configuración local vigente quedó en un archivo ignorado por Git. Pasaron 24 pruebas de Node y la regresión de contacto en Chromium y WebKit. Un envío controlado desde el navegador local obtuvo `200` de Formspree con un solo POST al proveedor. La titular confirmó un único registro en el panel. La verificación en Vercel Production sigue pendiente.

## Antes de publicar

- [ ] Aprobar el commit y el push de la rama de trabajo. Confirmar el destino remoto y la relación con la rama publicada antes de publicar. Si la rama divergió, resolverlo antes del push y conservar el historial remoto.
- [ ] Revisar la rama de producción y los disparadores de la integración Git de Vercel. El push a `feature/mejoras-experiencia-movil` ejecuta CI y su despliegue automático está desactivado en `vercel.json`. Una fusión a la rama de producción puede iniciar el despliegue y requiere autorización expresa. [Integración Git de Vercel](https://vercel.com/docs/project-configuration/git-configuration).
- [ ] Abrir el pull request tras su autorización. Verificar que `Portfolio baseline` termina en verde para el SHA candidato. Revisar su artefacto (pruebas, concurrencia y regresión visual) antes de fusionar. [Eventos de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows).
- [ ] Confirmar Node.js 24, framework Vite, salida `dist` y variable protegida `FORMSPREE_URL` exclusivamente de servidor en Production. Mantener la URL fuera de logs, comandos y capturas.
- [ ] Registrar el último despliegue sano elegible y su SHA. Verificar que utiliza un formulario válido para un eventual rollback. Los despliegues restaurados por Vercel conservan su configuración de compilación, incluso si la variable del proyecto cambió después. [Instant Rollback](https://vercel.com/docs/instant-rollback).
- [ ] Confirmar el estado de la regla WAF para `POST /api/contact`. La regla propuesta y los límites de la aplicación están descritos en la [Fase 4](phase-4.md#vercel-waf).
- [ ] Obtener autorización expresa de despliegue antes de promover el SHA verificado a Production.

## Después del despliegue autorizado

1. Confirmar que el dominio de producción apunta al mismo SHA aprobado y que GitHub Actions terminó en verde. Comprobar que HTTP redirige a HTTPS y que las rutas `/`, `/libro.html` y `/api/contact` responden como corresponde. Revisar CSP, protección de framing, `nosniff`, política de referrer y permisos en HTML. Revisar `no-store` en la API y caché inmutable para archivos con hash. [Encabezados de Vercel](https://vercel.com/docs/headers/response-headers).
2. Recorrer portada, marcadores, páginas, idiomas y modos de iluminación. Verificar el foco y la lectura HTML, el retorno a 3D, el zoom y los gestos en móvil. Comprobar que las texturas, fuentes y la impresión de la introducción cargan bajo CSP. Si está disponible, comprobar al menos un iPhone y un Android físicos, además del escritorio.
3. Enviar un solo mensaje sintético identificable y sin datos personales reales. Comprobar confirmación, limpieza de campos, un solo POST interno y un solo registro en Formspree. Consultar el panel con el acceso autorizado. Si la respuesta queda sin confirmar, comprobar el panel antes de repetir. Revisar errores en Vercel sin mostrar valores de configuración ni datos personales.
4. Observar los errores de la primera navegación, los registros del WAF y el formulario. Registrar métricas sintéticas y, cuando estén disponibles para la versión publicada, los percentiles de visitantes reales. El objetivo de LCP móvil de 2,5 s continúa pendiente. La muestra local de interacción y el CLS local no sustituyen INP o CLS de campo.

## Estrategia de rollback

1. Interrumpir la promoción si el formulario falla de manera reproducible, aparece un envío duplicado confirmado, se rompe un flujo principal o la política de seguridad impide cargar la escena o su alternativa. Si el despliegue ya está en producción, registrar el SHA, la hora, el síntoma y las rutas afectadas. El formulario puede mostrar un fallo de entrega incierta, así que confirmar el resultado en Formspree antes de volver a enviar.
2. Con autorización operativa, usar **Instant Rollback** a un despliegue elegible cuyo formulario siga siendo válido. Si el anterior depende de un endpoint retirado o carece de los controles requeridos, preparar un revert o una corrección en Git y desplegar la compilación aprobada con la configuración protegida vigente. Evitar reapuntar a un despliegue incompatible. [Cómo funciona Instant Rollback](https://vercel.com/docs/instant-rollback).
3. Comprobar que el dominio sirve el SHA esperado y repetir las verificaciones de HTTPS, CSP, navegación, lectura HTML y contacto. Revisar la regla WAF por separado. Registrar el incidente y reconciliar Git con producción mediante un revert o una corrección revisada.
4. Después de un Instant Rollback, comprobar si la asignación automática del dominio de producción quedó pausada. Restablecerla sólo al promover una versión corregida y aprobada. [Reanudación de despliegues](https://vercel.com/docs/instant-rollback#undo-a-rollback).

## Riesgos residuales

- El LCP móvil de 3,73 s sigue por encima de 2,5 s. El TBT móvil de laboratorio fue de 14,68 s. El rendimiento en hardware representativo y los percentiles de campo, incluido INP, están pendientes.
- La restauración real de un contexto ya inicializado se verificó en Chromium con renderizado por software. WebKit mostró una pérdida transitoria durante la construcción del renderer y abrió la lectura HTML. Falta la evaluación manual con lectores de pantalla y dispositivos físicos.
- Los límites por instancia complementan al WAF. La carga local con un proveedor simulado no mide arranques en frío, réplicas de Vercel ni la latencia real de Formspree.
- El historial local conserva referencias antiguas al proveedor y a una plantilla de entorno. Confirmar con el titular que los endpoints retirados ya no aceptan envíos. El candidato y la salida pública se revisan por separado del historial.
- GitHub Actions remoto, Vercel Production y Formspree real quedan pendientes de la autorización correspondiente.
