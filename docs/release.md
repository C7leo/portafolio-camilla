# Preparación del release de producción

## Candidato

- Rama de trabajo `feature/mejoras-experiencia-movil`, con base local `558b59d`.
- Destino propuesto `origin/feature/mejoras-experiencia-movil` en GitHub `C7leo/portafolio-camilla`. La referencia local de la rama predeterminada apunta a `origin/main`.
- Mensaje propuesto `feat: preparar el portafolio 3D para producción`.
- Alcance del commit propuesto. Arquitectura por dominios, lectura HTML bilingüe, recuperación gráfica, contacto seguro, optimización del arranque, encabezados, pruebas, CI y documentación. El informe de la Fase 4 conserva la [matriz de atributos de calidad](phase-4.md#matriz-de-atributos-de-calidad).

## Verificación del candidato

- El índice temporal cubre 105 archivos cambiados. Cero archivos `.env`, `.env.*` o `.vercel/` en el candidato. El índice de trabajo se mantuvo vacío.
- La compilación y el análisis de 26 archivos públicos pasaron.
- Las 23 pruebas de Node pasaron y el grafo de dependencias conserva sus límites y carece de ciclos. La selección de idioma, sus traducciones de interfaz mediante `tr` y su persistencia se organizan alrededor de `src/shared/i18n/language.ts`. Los textos editoriales traducibles pertenecen a sus dominios.
- `npm audit` reportó cero vulnerabilidades conocidas. `npm ls` confirmó las dependencias de primer nivel instaladas. Se comprobaron 13 enlaces internos de la documentación y los hashes de las seis referencias visuales.
- `vercel.json` pasó la validación local de los campos soportados por el esquema oficial. La compatibilidad de CSP se revisó con la compilación servida por Vite Preview bajo los mismos encabezados y las pruebas de Chromium y WebKit. La aplicación de los encabezados por el CDN se comprueba tras la aprobación. [Configuración de Vercel](https://vercel.com/docs/project-configuration/vercel-json#headers), [Política CSP en Vercel](https://vercel.com/docs/cdn-security/security-headers).
- La comprobación adicional de CSP en Chromium móvil abrió Three.js, imprimió la introducción. No se registraron violaciones de CSP.
- La pasada completa de Playwright registró 26 aprobados, una omisión prevista y un fallo al perderse el contexto WebGL al inicializar Three.js en la tableta emulada de WebKit. La lectura HTML se abrió correctamente y el mismo caso 3D pasó en tres repeticiones aisladas. Los 27 escenarios aplicables quedaron verificados entre ambas ejecuciones. Las seis comparaciones visuales pasaron.
- La nueva medición sintética de Lighthouse registró LCP móvil de 3,73 s y LCP de escritorio de 0,99 s. El CLS fue 0 en ambos perfiles. La auditoría automática de accesibilidad obtuvo 100/100 en ambos perfiles.

## Antes de publicar

- [ ] Aprobar el commit y el push de la rama de trabajo. Confirmar el destino remoto y la relación con la rama publicada antes de publicar. Si la rama divergió, resolverlo antes del push y conservar el historial remoto.
- [ ] Revisar los disparadores de la integración Git de Vercel. Los despliegues automáticos están desactivados en `feature/mejoras-experiencia-movil`, `develop` y `main`. El push a la rama de trabajo y los pull requests ejecutan CI. La promoción manual a Production requiere autorización expresa. [Integración Git de Vercel](https://vercel.com/docs/project-configuration/git-configuration).
- [ ] Abrir el pull request tras su autorización. Verificar que `Portfolio baseline` termina en verde para el SHA candidato. Revisar su artefacto (pruebas y regresión visual) antes de fusionar. [Eventos de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows).
- [ ] Confirmar Node.js 24, framework Vite y salida `dist` en Production.
- [ ] Registrar el último despliegue sano elegible y su SHA. [Instant Rollback](https://vercel.com/docs/instant-rollback).
- [ ] Obtener autorización expresa de despliegue antes de promover el SHA verificado a Production.

## Después del despliegue autorizado

1. Confirmar que el dominio de producción apunta al mismo SHA aprobado y que GitHub Actions terminó en verde. Comprobar que HTTP redirige a HTTPS y que las rutas `/` y `/libro.html` responden como corresponde. Revisar CSP, protección de framing, `nosniff`, política de referrer y permisos en HTML. Revisar la caché inmutable para archivos con hash. [Encabezados de Vercel](https://vercel.com/docs/headers/response-headers).
2. Recorrer portada, marcadores, páginas, idiomas y modos de iluminación. Verificar el foco y la lectura HTML, el retorno a 3D, el zoom y los gestos en móvil. Comprobar que las texturas, fuentes y la impresión de la introducción cargan bajo CSP. Si está disponible, comprobar al menos un iPhone y un Android físicos, además del escritorio.
3. Verificar el destino del enlace de correo en español e inglés, tanto en el libro 3D como en la vista HTML.
4. Observar los errores de la primera navegación. Registrar métricas sintéticas y, cuando estén disponibles para la versión publicada, los percentiles de visitantes reales. El objetivo de LCP móvil de 2,5 s continúa pendiente. La muestra local de interacción y el CLS local no sustituyen INP o CLS de campo.

## Estrategia de rollback

1. Interrumpir la promoción si se rompe un flujo principal o la política de seguridad impide cargar la escena o su alternativa. Si el despliegue ya está en producción, registrar el SHA, la hora, el síntoma y las rutas afectadas.
2. Con autorización operativa, usar **Instant Rollback** a un despliegue elegible. [Cómo funciona Instant Rollback](https://vercel.com/docs/instant-rollback).
3. Comprobar que el dominio sirve el SHA esperado y repetir las verificaciones de HTTPS, CSP, navegación, lectura HTML y contacto. Registrar el incidente y reconciliar Git con producción mediante un revert o una corrección revisada.
4. Después de un Instant Rollback, comprobar si la asignación automática del dominio de producción quedó pausada. Restablecerla sólo al promover una versión corregida y aprobada. [Reanudación de despliegues](https://vercel.com/docs/instant-rollback#undo-a-rollback).

## Riesgos residuales

- El LCP móvil de 3,73 s sigue por encima de 2,5 s. El TBT móvil de laboratorio fue de 14,68 s. El rendimiento en hardware representativo y los percentiles de campo, incluido INP, están pendientes.
- La restauración real de un contexto ya inicializado se verificó en Chromium con renderizado por software. WebKit mostró una pérdida transitoria durante la construcción del renderer y abrió la lectura HTML. Falta la evaluación manual con lectores de pantalla y dispositivos físicos.
- GitHub Actions remoto y Vercel Production quedan pendientes de la autorización correspondiente.
