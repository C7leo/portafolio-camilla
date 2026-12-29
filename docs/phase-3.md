# Fase 3. Usabilidad, accesibilidad y fiabilidad

## Uso y arquitectura

- El primer Tab revela **Leer el cuaderno en HTML**. La misma acción está disponible mediante el menú de iluminación. La lectura sustituye el área 3D y deja un solo `main` visible.
- Vite genera HTML semántico en español e inglés durante la compilación. La vista incorpora encabezados, enlaces a secciones, fechas, repositorios, CV y el formulario. Comparte datos editoriales y destinos con los módulos de dominio. Con JavaScript desactivado se puede leer el contenido en español y acceder a los enlaces de contacto.
- La aplicación comparte un solo formulario entre ambas vistas. Al cambiar de modo se mueven los controles originales, sus valores y su estado de envío. La validación lleva el foco al primer campo inválido y vincula el mensaje con el campo. El adaptador sigue enviando exclusivamente a `/api/contact`.
- Ante la pérdida del contexto WebGL se pausa el renderizado y se abre la sección HTML correspondiente. Si el navegador recupera el contexto, la vista ofrece un botón para volver al mismo pliego. El idioma y la iluminación se comparten durante toda la sesión. El bucle reinicia su reloj al reanudarse y aplica la preferencia de movimiento reducido.
- Las imágenes editoriales y los accesorios que bloquean la carga inicial cuentan con un límite de decodificación de 10 segundos. Si falla una imagen, textura o insignia, la escena conserva los elementos disponibles. Si falla el renderizado, la lectura HTML sigue disponible. Al desmontar se cancelan los cuadros y los listeners de la escena y se liberan las geometrías, materiales, texturas, sombras y el renderer. La caché de navegación del navegador permite pausar y reanudar.

| Área | Archivos principales |
| --- | --- |
| Composición y lectura | `src/app/reading/`, `src/app/startBook.js`, `src/app/contactControls.js`, `index.html`, `vite.config.ts` |
| Contenido compartido | Módulos `domain` de Profile, Services, Projects, Experience y Contact |
| Recuperación gráfica | `src/scene/bookScene.js`, `src/scene/render/`, `src/shared/infrastructure/decodeImage.ts` |
| Verificación | `tests/e2e/reading.spec.js`, `tests/scene.test.js` |

## Verificación local

```sh
npm test
npm run build
npm run baseline:verify-public
npm run baseline:load
npm run test:e2e
npm run baseline:performance
npm audit
```

Pasaron 23 pruebas de Node y 23 escenarios de Playwright entre la pasada general y la repetición final de lectura, contacto y regresión visual. El escenario de pérdida real se ejecutó en Chromium y quedó omitido en WebKit. Las seis capturas de referencia pasaron y coinciden byte por byte con el respaldo anterior a la fase. Vite en desarrollo sirvió ambos idiomas en `/` y `/libro.html`. La compilación pasó, el análisis de 20 archivos públicos no encontró la configuración privada del formulario y `npm audit` registró cero vulnerabilidades.

Los escenarios de accesibilidad comprueban estructura semántica, foco de teclado, etiquetas y mensajes de validación, contraste mínimo de 4.5:1 para texto y enlaces en los tres temas, ausencia de desbordamiento horizontal a 320 y 768 píxeles y lectura con JavaScript desactivado. Las dimensiones son emuladas en Playwright. [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

| Tema HTML | Texto sobre papel | Enlace sobre papel | Contorno de foco sobre papel |
| --- | ---: | ---: | ---: |
| Día | 14,82:1 | 9,36:1 | 8,46:1 |
| Tarde | 13,87:1 | 8,76:1 | 7,92:1 |
| Noche | 13,72:1 | 9,11:1 | 10,97:1 |

Las pruebas de recuperación cubren WebGL deshabilitado, fallo de una imagen y pérdida y restauración de un contexto WebGL real en Chromium mediante `WEBGL_lose_context`. La prueba de recuperación cambia de vista durante un envío y verifica un solo POST a la API interna. La confirmación proviene del servidor de prueba. [Evento de pérdida de contexto](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event).

Las pruebas unitarias verifican que los recursos compartidos se liberen una sola vez y que no quede un cuadro programado durante la pausa. [Gestión de recursos de Three.js](https://threejs.org/manual/en/how-to-dispose-of-objects.html).

La prueba de carga local procesó 425 solicitudes entre los escenarios de 10, 25 y 50 usuarios concurrentes. El proveedor de prueba recibió 425 mensajes distintos, con cero errores y un p95 de 187,6 ms en el escenario de 50 usuarios.

Lighthouse 13.6 midió una navegación fría por perfil en Windows con SwiftShader. La auditoría automática de accesibilidad de la vista inicial obtuvo 100/100 en ambos perfiles. El LCP móvil fue de 6,894 s, frente a los 5,726 s de la medición local registrada en la Fase 2. La diferencia describe dos ejecuciones sintéticas individuales.

| Perfil local | LCP | CLS | TBT | Rendimiento |
| --- | ---: | ---: | ---: | ---: |
| Móvil simulado | 6,894 s | 0 | 12,333 s | 43/100 |
| Escritorio | 1,247 s | 0 | 9,779 s | 58/100 |

## Límites de la verificación

Las pruebas locales comprueban criterios aplicables de WCAG 2.2 AA. Quedan pendientes las comprobaciones manuales con lectores de pantalla y dispositivos físicos. La restauración requiere soporte del navegador y se verificó con el renderizador de software de Chromium. La lectura HTML sigue disponible si el contexto no se recupera.

Las pruebas de contacto usan respuestas controladas. La configuración protegida de Production en Vercel quedó fuera de la ejecución local, igual que el envío real y las métricas de producción.

El LCP móvil sigue por encima de 2,5 s y el tiempo de bloqueo es alto con renderizado por software. El chunk que contiene Three.js supera el umbral de 500 kB de Vite. Estas cifras corresponden al laboratorio local.
