# Fase 4. Rendimiento, seguridad y escalabilidad

## Profiling y cambios

El punto de partida de la Fase 3 fue un LCP móvil sintético de 6,89 s. Se repitió Lighthouse antes de editar y se obtuvo 7,79 s. Esa segunda lectura sirve como control de la sesión. La traza de la versión inicial registró la solicitud de la portada de 860 px a los 54 ms y su respuesta a los 78 ms en loopback, antes de aplicar el modelo de red de Lighthouse. La misma traza atribuyó unos 31 ms a análisis y compilación de JavaScript y varios segundos a evaluación y trabajo no atribuido. La solicitud temprana de la portada, los recursos descargados y el costo del primer cuadro son medidas distintas. [Desglose del LCP](https://web.dev/articles/optimize-lcp).

El perfil instrumentado usa Chromium con SwiftShader, un teléfono emulado, caché fría, 150 ms de latencia y 200 KiB/s de descarga. Registra marcas de la portada, carga de Three.js, creación del contexto, recursos, malla y primer dibujo. Mide el tiempo síncrono de llamadas WebGL y el heap de JavaScript. Estos tiempos no miden toda la ejecución de shaders en GPU ni la memoria VRAM. Las interacciones guiadas son muestras de Event Timing, separadas del INP de campo, que requiere el percentil 75 de visitas reales. [INP](https://web.dev/articles/inp).

- El arranque da a la portada estática una oportunidad de decodificarse y dibujarse antes de inicializar la escena. La espera está acotada. El acceso al HTML sigue disponible desde el comienzo.
- Las páginas pendientes comparten una textura. La textura de cada pliego se materializa al cargar su contenido y conserva la resolución de lectura. La impresión móvil y su biblioteca se solicitan al preparar la primera página, mientras que la portada permanece independiente.
- La escena conserva el renderizado bajo demanda y libera referencias de la caché de GPU al sustituir una textura. Los modelos del cuaderno son geometrías generadas en código. Se mantienen las imágenes WebP adaptativas y la caché inmutable de los archivos con hash.
- La composición prepara tipografías e imágenes de cubierta en paralelo con Three.js. El motor tiene un archivo con hash independiente, de 129 kB gzip, que el navegador puede reutilizar cuando cambian otros módulos. Se da paso al navegador entre la preparación de la malla y el primer dibujo. La espera de pintura tiene un plazo total, incluidos los casos en que WebKit suspenda `requestAnimationFrame`.

```sh
npm run build
node tests/baseline/profile-startup.js after
npm run baseline:performance
npm run baseline:load
npm test
npm run test:e2e
npm run baseline:verify-public
npm audit
```

El perfil controlado registró el motor listo a los 3,20 s. A esa altura los recursos de portada también estaban listos. Crear el contexto registró 3,5 ms en la llamada síncrona, preparar la malla desde ese punto tomó 283 ms y entre la malla y el primer dibujo transcurrió aproximadamente 1 s. Las llamadas de compilación y enlazado de shaders muestran el costo de iniciar ese trabajo desde JavaScript. El perfil no separa todo el trabajo gráfico del resto del bloqueo. En esta configuración el navegador ejecutó WebGL con renderizado por software.

| Chromium móvil, perfil controlado | Antes | Optimizado |
| --- | ---: | ---: |
| Portada, fin de transferencia | 1.238 ms | 925 ms |
| Escena interactiva | 4.641 ms | 4.512 ms |
| Bloqueo individual más largo | 1.149 ms | 970 ms |
| Subidas `texSubImage2D` al terminar el arranque | 27 | 22 |
| Heap de JavaScript al terminar el arranque | 7,07 MiB | 5,47 MiB |
| Tiempo de tareas del proceso renderer | 1.361 ms | 1.555 ms |
| Muestra del primer toque | 64 ms | 72 ms |

El uso compartido evita cinco backing stores RGBA de 1536 × 1024 para los pliegos pendientes, un ahorro teórico de 30 MiB antes de mipmaps. El heap, la memoria de texturas y los tiempos de las llamadas GL son medidas distintas. La muestra de Event Timing fue de 296 ms en un ajuste intermedio y se repitió al paralelizar el arranque. Las cifras son muestras de laboratorio.

### Lighthouse local

| Métrica | Móvil inicial | Móvil final | Escritorio inicial | Escritorio final |
| --- | ---: | ---: | ---: | ---: |
| LCP | 7,788 s | 3,708 s | 1,171 s | 1,081 s |
| CLS | 0 | 0 | 0 | 0 |
| TBT | 13.560 ms | 13.904 ms | 9.579 ms | 10.409 ms |
| Transferencia medida | 627.212 B | 547.943 B | 1.040.115 B | 1.057.374 B |
| Rendimiento | 41/100 | 52/100 | 67/100 | 68/100 |
| Accesibilidad automática | 100/100 | 100/100 | 100/100 | 100/100 |

La última medición móvil quedó por debajo de los 6,89 s de la Fase 3 y un 52 % por debajo del control inicial de esta sesión. La otra medición optimizada fue de 3,796 s. El objetivo de 2,5 s sigue pendiente y el TBT final aumentó en ambos perfiles. El CLS cumplió en ambos perfiles. El toque de 72 ms es un dato de laboratorio de una interacción concreta. Falta medir INP, LCP y CLS de campo para la versión pendiente, además de perfilar el primer cuadro y la VRAM en hardware representativo.

## Concurrencia local

Mismo proceso de Node y loopback, cinco intentos por usuario y 40 ms de latencia simulada del proveedor. El p95 y el throughput varían con la carga de la máquina. La muestra de CPU y RSS incluye los clientes de prueba y el servidor en el mismo proceso.

| Usuarios | Envíos | p95 inicial → final | Solicitudes/s inicial → final | Errores finales | CPU final | RSS pico final |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 50 | 95,3 → 107,7 ms | 143,2 → 133,5 | 0 | 250 ms | 66,4 MiB |
| 25 | 125 | 116,0 → 109,3 ms | 300,2 → 296,4 | 0 | 282 ms | 69,6 MiB |
| 50 | 250 | 188,5 → 234,9 ms | 386,8 → 369,6 | 0 | 546 ms | 86,4 MiB |

Cada cliente completó su propia secuencia y hubo exactamente una llamada al proveedor de prueba por solicitud. Se cumplió el p95 de hasta 250 ms en el escenario de 50 usuarios. El código del servidor de contacto quedó igual entre ambas mediciones.

## Seguridad y operación

| Control | Resultado local |
| --- | --- |
| XSS y framing | CSP en modo obligatorio para los documentos. Scripts y conexiones del mismo origen, sin scripts inline ni evaluación dinámica. `frame-ancestors 'none'` y `X-Frame-Options: DENY`. |
| Tipos y privacidad | `nosniff`, política estricta de referrer y desactivación de permisos sin uso. La respuesta de contacto usa `no-store`. |
| Formulario | Solo POST JSON, validación de esquema y campos, hasta 16 KiB, tiempo de lectura acotado, honeypot, filtro de origen y límite local de cinco solicitudes por IP en diez minutos. |
| Integración y SSRF | La configuración del proveedor pertenece al proceso servidor. Se restringe a su URL HTTPS canónica y el adaptador no sigue redirecciones. El navegador usa `/api/contact` y recibe estados genéricos. |
| Secretos | Los archivos privados permanecen excluidos. La búsqueda en el historial local detectó una plantilla antigua y referencias históricas al proveedor. La inspección no imprime valores. |

El CSS inline se mantiene para el posicionamiento de la escena, el bloque sin JavaScript y la impresión HTML. Las directivas de scripts y conexiones siguen limitadas al propio sitio. Vite Preview sirve la misma política del archivo de Vercel para las pruebas de navegador. El chequeo de solo lectura del sitio publicado observó una redirección 308 de HTTP a HTTPS y HSTS. Los encabezados nuevos quedan pendientes del próximo despliegue autorizado. [OWASP, encabezados HTTP](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html), [OWASP, CSP](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html), [Encabezados de Vercel](https://vercel.com/docs/headers/response-headers).

### Vercel WAF

En el panel del proyecto, abrir **Firewall → Configure → Custom Rules**. Configurar coincidencia exacta de la ruta `/api/contact` y método `POST`, conteo por IP de origen, ventana fija de diez minutos y umbral inicial de cinco solicitudes. Revisar falsos positivos por IP compartida y usar la acción de limitar mediante HTTP 429. Los desafíos HTML no corresponden al contrato JSON del endpoint. Vercel documenta una regla de rate limiting por proyecto en Hobby y admite ventanas de hasta diez minutos. Antes de activarla, comprobar en el proyecto la cuota disponible y las condiciones de uso. El almacén actual de la aplicación es por instancia y no comparte contadores entre réplicas. [Configuración de rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), [Límites del plan](https://vercel.com/docs/vercel-firewall/vercel-waf).

La configuración de Production en Vercel debe seguir usando la variable protegida del servidor `FORMSPREE_URL`. Está pendiente verificar el WAF, la política publicada y la entrega real con un envío autorizado. No se enviaron solicitudes de carga a Formspree ni a Vercel.

La revisión del índice confirmó cero archivos `.env` o `.env.*` rastreados. El análisis de 26 archivos del artefacto público no encontró la variable privada ni URLs de envío del proveedor. `npm audit` reportó cero vulnerabilidades conocidas. El historial de las referencias locales contiene tres commits que introducen o retiran URLs de envío en código público y conserva una antigua `.env.example`. La vigencia de las referencias históricas queda pendiente de verificación por el titular del formulario.

## Matriz de atributos de calidad

| Atributo | Evidencia | Estado y límites |
| --- | --- | --- |
| Rendimiento | Arranque medido por fases y Lighthouse local. Menos subidas de texturas y chunk independiente de Three.js. | El objetivo de CLS de hasta 0,1 se cumplió en laboratorio. El de LCP móvil de hasta 2,5 s sigue pendiente. El límite de INP de 200 ms requiere datos de campo. |
| Escalabilidad y aislamiento | 425 peticiones locales con 425 mensajes distintos. p95 de 234,9 ms y 0 % de errores a 50 usuarios. | Objetivo local alcanzado. Sigue pendiente el comportamiento entre réplicas y en arranques en frío de Vercel. |
| Seguridad | CSP y encabezados probados en Preview, API limitada, auditoría de dependencias y revisión del artefacto público. | Preparado en local. El WAF y la aplicación de encabezados en la versión publicada requieren verificación posterior. El historial conserva referencias anteriores. |
| Mantenibilidad | Límites y dirección de dependencias comprobados con las pruebas de arquitectura. Las traducciones y la selección de idioma siguen en `src/shared/i18n/language.ts`, con contenido traducible en sus dominios. | Se conserva DDD y el stack. Sin paquetes añadidos. |
| Accesibilidad y fiabilidad | Flujo semántico, teclado, contraste, contacto, alternativa sin WebGL y recuperación del contexto existentes. | Pruebas automatizadas locales. Pendientes lectores de pantalla y hardware físico. |
| Cobertura y CI | 23 pruebas Node. Cobertura de 97,85 % en líneas y 89,33 % en ramas para los módulos ejecutados por Node. Instalación limpia con `npm ci --offline`, compilación y validaciones reproducidas en Windows. | La cobertura Node representa esos módulos. Queda pendiente una ejecución del workflow en GitHub Actions. |

La suite completa de navegador pasó 25 escenarios en Chromium y WebKit. WebKit omitió el escenario de pérdida de contexto real, que se verificó en Chromium. La repetición dirigida añadió dos escenarios aprobados para el arranque con cuadros de animación suspendidos. Se conservaron las seis referencias visuales y sus hashes. Los reportes reproducibles quedan en `test-results/baseline/`, fuera de Git.

Los cambios se concentran en el arranque y composición de `src/app/`, el ciclo de renderizado y texturas en `src/scene/`, la preparación móvil en `src/book/presentation/`, los encabezados en `vercel.json` y su equivalente local en `vite.config.ts`. Las pruebas y el perfil se encuentran en `tests/e2e/` y `tests/baseline/`.
