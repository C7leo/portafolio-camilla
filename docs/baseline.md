# Línea base · Fase 1

Esta fase caracteriza el comportamiento del cuaderno antes de mover responsabilidades. Los navegadores se fijan por lockfile. Las capturas de referencia se guardan en `tests/e2e/snapshots/` y los resultados transitorios en `test-results/`.

## Protocolo reproducible

| Comando | Alcance |
|---|---|
| `npm test` | Navegación del dominio y contrato de contacto, incluidos validación, timeout, límites y respuestas del proveedor. |
| `npm run build` | Comprobación de tipos de los archivos configurados y compilación con Vite. |
| `npm run baseline:verify-public` | Revisión de archivos `.env*` y `.vercel` en Git y búsqueda de configuración privada en la compilación. |
| `npm run test:e2e` | Aplicación compilada servida en loopback con el proveedor desactivado. Contacto simulado en el navegador. |
| `npm run baseline:load` | 10, 25 y 50 usuarios virtuales, cinco peticiones por usuario, sobre HTTP loopback y Formspree simulado con 40 ms de espera. |
| `npm run baseline:performance` | Lighthouse local en móvil simulado y escritorio, con Chrome fijado por Playwright y renderizado por software. |
| `npm run baseline:performance -- --production` | Navegación sintética y de solo lectura al sitio publicado. Crea informes separados bajo `production-synthetic-*`. |

El servidor E2E sustituye cualquier valor de `FORMSPREE_URL` por un valor inerte. Los contextos de navegador bloquean solicitudes externas y el escenario de carga inyecta un proveedor simulado. Ninguna de estas pruebas consume la cuota del formulario.

## Referencias visuales y funcionales

Las capturas de Chromium para Windows usan DPR 1, movimiento reducido y SwiftShader. Cubren portada de escritorio, Proyectos de día y de noche, portada móvil, primera cara y contacto nocturno. El umbral de comparación permite hasta el 1 % de píxeles distintos según el comparador de Playwright. En otros sistemas se ejecutan las pruebas funcionales y se omiten estas referencias de píxel.

Para reproducirlas, ejecuta `npm run build` y `npm run test:e2e`. Revisa los diffs de cualquier cambio de apariencia. Solo tras aprobar un cambio visual, usa `npm run test:e2e -- --project=chromium visual.spec.js --update-snapshots=all` para refrescar sus referencias.

Los recorridos funcionales cubren navegación de escritorio por teclado, tableta táctil, deslizamiento, pinza, desplazamiento, controles fijos, enlaces proyectados, idiomas, los tres modos de luz y privacidad. La inyección táctil de Chromium usa CDP; la prueba WebKit utiliza eventos táctiles sintéticos para verificar los listeners de la aplicación. La suite de contacto prueba validación, ausencia de conexión, incertidumbre de entrega, rechazo, timeout y protección contra doble clic durante una confirmación.

## Entornos y CI

- **Local y CI:** compilación del código pendiente, proveedor simulado o desactivado, sin credenciales ni accesos de escritura a Vercel. Los resultados de loopback no cuantifican arranques en frío, latencia de red ni capacidad de Vercel.
- **Producción sintética:** Lighthouse puede observar la versión ya publicada mediante una navegación automatizada. Sus números describen ese despliegue y el perfil de laboratorio usado. LCP y CLS de laboratorio y TBT se reportan por separado del INP de campo y sus percentiles reales.
- **Producción real:** el formulario nuevo, el WAF y los Core Web Vitals de visitantes se verifican separadamente tras un despliegue autorizado. Esta fase no genera tráfico de carga contra Production.

El workflow usa un runner estándar de Windows, `npm ci`, las pruebas, la comprobación del bundle, la carga de loopback y ambos navegadores. Publica resultados de diagnóstico con retención corta. Lighthouse se ejecuta por separado para mantener sus mediciones independientes de las pruebas de navegador y de carga. [GitHub Actions para repositorios públicos](https://docs.github.com/en/actions/concepts/billing-and-usage)

## Resultados de la Fase 1

Ejecución del 28 de diciembre de 2026 en Windows, Node.js 24.11.0 y Playwright 1.64.1. La compilación usa el código local pendiente. `npm test` pasó las 17 pruebas, `npm run build` completó la comprobación de tipos y la compilación, y `npm audit --audit-level=high` reportó 0 vulnerabilidades. La comprobación de configuración privada revisó 29 archivos de la salida pública.

La primera ejecución E2E pasó 10 pruebas y registró seis referencias de Chromium. Una segunda ejecución ordinaria pasó las mismas 10 pruebas con la comparación visual activa y las referencias bloqueadas. Chromium y WebKit cubrieron escritorio, tableta emulada a 768 px y móvil, con una prueba de contacto a 320 px. Los archivos PNG versionables incluyen las tres vistas de escritorio y las tres vistas móviles descritas arriba.

`npm ci --offline` también pasó en un directorio limpio con una copia del manifiesto y el lockfile. La configuración de CI queda pendiente de su primera ejecución en GitHub Actions.

### Carga de bucle local

| Usuarios simultáneos | Peticiones | Errores | p95 | Peticiones/s | Mensajes distintos recibidos por el proveedor simulado |
|---:|---:|---:|---:|---:|---:|
| 10 | 50 | 0 | 99,3 ms | 137,0 | 50 |
| 25 | 125 | 0 | 111,8 ms | 299,4 | 125 |
| 50 | 250 | 0 | 155,8 ms | 399,8 | 250 |

La regla de aceptación del script exige cero errores y exactamente una llamada al proveedor simulado por cada petición de la prueba. Los percentiles y el throughput son una referencia del entorno local y dependen de su carga de CPU y red.

### Lighthouse local

Una navegación fría por perfil con Lighthouse 13.6.0, Chrome para pruebas 156 y SwiftShader. Sin tráfico de carga simultáneo.

| Perfil | LCP | CLS | TBT | Puntaje de rendimiento |
|---|---:|---:|---:|---:|
| Móvil simulado | 5,452 s | 0,0009 | 11.519 ms | 43/100 |
| Escritorio | 0,854 s | 0 | 7.921 ms | 61/100 |

El LCP móvil supera el objetivo de 2,5 s y el TBT es alto en ambos perfiles de laboratorio. Vite mantiene la advertencia por el chunk de Three.js, de aproximadamente 511 kB minificados y 129 kB gzip. La auditoría automatizada sigue señalando que el nombre accesible del control de idioma no contiene su texto visible en escritorio. La Fase 1 deja ese comportamiento registrado. El TBT no sustituye al INP de campo.

### Lighthouse en la URL publicada

Una navegación sintética por perfil al despliegue público existente, con el mismo navegador y versión de Lighthouse. El despliegue publicado y la compilación local corresponden a estados de código distintos. Las diferencias de una corrida incluyen efectos de red, caché y renderizado; se conservan como referencias separadas.

| Perfil | LCP | CLS | TBT | Puntaje de rendimiento |
|---|---:|---:|---:|---:|
| Móvil simulado | 3,622 s | 0 | 1.339 ms | 65/100 |
| Escritorio | 0,530 s | 0 | 998 ms | 72/100 |

La visita a producción fue de solo lectura. Quedan pendientes los percentiles de visitantes reales, la validación del WAF y una prueba de envío al formulario nuevo en un despliegue autorizado. Los JSON de Lighthouse están separados en `test-results/baseline/local-*` y `test-results/baseline/production-synthetic-*`.
