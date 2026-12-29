# Arquitectura modular · Fase 2

## Árbol del código

```text
api/
  contact.js                          Entrada HTTP de Vercel
src/
  app/
    startBook.js                      Arranque progresivo y controles disponibles
    mountPortfolio.js                 Composición de secciones y adaptadores
    sections.js                       Cargadores diferidos y datos de marcadores
    mobileReading.js                  Adaptador de lectura móvil del perfil
    languageControls.js               Etiquetas cortas y actualización del idioma
    portfolio.css                     Estilos de la página y la escena
  book/
    domain/spreadOrder.js              Orden y límites físicos del cuaderno
    application/                      Navegación y progresión por tapa y hoja
    presentation/                     Controles, gestos, lectura y superposiciones
  scene/
    bookScene.js                      Montaje y coordinación de la escena Three.js
    book/                             Mallas, texturas localizadas y marcadores 3D
    camera/                           Encuadre, cámara móvil y proyección
    desk/                             Mesa, accesorios y transición de luces
    render/frameLoop.js               Programación de cuadros bajo demanda
  features/
    profile/
      domain/                         Datos del perfil
      presentation/                   Tapas, introducción, lectura móvil y Sobre mí
    services/presentation/            Pliego de servicios
    projects/presentation/            Pliego de proyectos y enlaces proyectados
    experience/presentation/          Pliego de experiencia y pines 3D
    contact/
      domain/                         Validación de los campos
      application/                    Resultado de entrega del mensaje
      presentation/                   Pliego, formulario y aviso de privacidad
      infrastructure/                Cliente HTTP de /api/contact
        server/                       Adaptador de Formspree para el servidor
  shared/
    graphics/                         Dibujo en canvas y fuentes
    i18n/                             Idioma de la sesión
    infrastructure/                   Rutas, variantes y carga de recursos
    theme/                            Eventos y etiquetas de iluminación
    ui/                               Detección del tamaño y tipo de pantalla
public/assets/                        Recursos gráficos originales
tests/                                Unidad, arquitectura, E2E y línea base
```

## Antes y después

| Antes | Ahora |
|---|---|
| Una escena de 900 líneas iniciaba la aplicación, poseía el progreso de las hojas y creaba todos los pliegos. | La composición inyecta el registro de pliegos. El coordinador de escena tiene 298 líneas y usa módulos específicos para geometría, texturas, escritorio, cámara y cuadros. |
| Las mallas almacenaban el progreso mutable y decidían cuándo podía moverse cada hoja. | `book/application/motion.js` decide el progreso en orden de hoja. Las mallas leen ese estado y traducen el progreso a la geometría original. |
| La cámara calculaba el encuadre en la misma función que posicionaba formularios y enlaces DOM. | La cámara mide y proyecta áreas; la presentación del cuaderno coloca el DOM a partir de esas áreas. |
| Profile, Services, Projects y Experience compartían una carpeta editorial. El lector móvil y Experience dependían del cuaderno. | Cada sección vive bajo `features/`. La composición conecta la lectura móvil y los pines con sus respectivos adaptadores sin importar el cuaderno desde esas secciones. |
| El proveedor de contacto vivía cerca del resto del formulario, con rutas de importación dirigidas desde la escena. | La composición carga el cliente HTTP junto con el formulario. La función Vercel sigue importando el adaptador de servidor de forma directa. |

## Dirección de dependencias

- `app` conecta `features`, `book`, `scene` y `shared`.
- `scene` consume reglas y adaptadores del cuaderno. Funciones inyectadas le entregan pliegos, controles de idioma y controles de iluminación. `book` depende solo de sus propios módulos y `shared`.
- Cada dominio funcional depende de su propio código y `shared`. Las capas de dominio y la aplicación del cuaderno solo importan módulos de dominio. Las secciones editoriales sin casos de uso independientes tienen únicamente capa de presentación.
- El navegador envía a `/api/contact`. La API valida en el servidor y usa `FORMSPREE_URL` desde el proceso de Vercel. El adaptador del proveedor conserva timeout, confirmación y ausencia de reintentos. Las pruebas de arquitectura recorren también las importaciones dinámicas y comprueban que el navegador no alcance el adaptador del servidor.

## Verificación por extracción

1. Arranque explícito y prueba visual de escritorio.
2. Estado y transiciones, con pruebas unitarias para la espera de las tapas y pruebas E2E de cierre y primera cara móvil.
3. Cámara, proyección y controles, con comparación visual, prueba de pinza, teclado y formulario simulado.
4. Registro de secciones y validación de gestos, escritorio y contacto en WebKit.
5. Mallas, texturas, escritorio y cuadros, con repetición de las referencias visuales. En la primera comprobación de escritorio, una miniatura de proyectos quedó pendiente y la espera agotó su plazo. La misma comprobación pasó al repetirla con las referencias originales.
6. Traslado progresivo de Profile, Services, Projects, Experience y Contact. Después de cada traslado pasaron las pruebas y el build. La suite final aplica las reglas de dependencias a la estructura resultante.

La ejecución completa pasó 21 pruebas unitarias, de integración y de arquitectura, y 10 pruebas E2E en Chromium y WebKit. Pasaron las seis comparaciones visuales. Sus hashes coinciden con los del respaldo previo a la extracción. También coincidió el lockfile, `npm audit --audit-level=high` reportó cero vulnerabilidades y el empaquetador local de Vercel incluyó el adaptador de servidor, con el límite de 20 segundos y sin archivos de entorno.

Pasaron además dos recorridos de los cinco marcadores, la carga de los recursos de Experiencia y la llegada al formulario. El recorrido usa movimiento normal en WebKit y el perfil de movimiento reducido en Chromium. Los primeros intentos con movimiento normal en Chromium agotaron esperas de recursos o del formulario mientras la CPU alcanzaba el 100 %. La prueba de Chromium conserva el perfil de renderizado por software de la línea base. La fluidez con movimiento normal en Chromium físico queda pendiente de una medición representativa.

### Lighthouse local

Una navegación sintética por perfil, con Lighthouse 13.6 y renderizado por software, comparable con el protocolo de [Fase 1](baseline.md). Los valores describen estas corridas locales. No constituyen una medición de campo ni una prueba controlada de causalidad del refactor.

| Fase y perfil | LCP | CLS | TBT | Puntaje |
|---|---:|---:|---:|---:|
| Fase 1 móvil | 5,452 s | 0,0009 | 11.519 ms | 43 |
| Fase 2 móvil | 5,726 s | 0 | 5.716 ms | 48 |
| Fase 1 escritorio | 0,854 s | 0 | 7.921 ms | 61 |
| Fase 2 escritorio | 1,037 s | 0 | 2.422 ms | 68 |

Vite agrupó Three.js con la composición diferida en un chunk de aproximadamente 557 kB minificados y 147 kB gzip. La línea base tenía ambos chunks por separado, con un total aproximado de 145 kB gzip. El LCP móvil sigue por encima de 2,5 s. La auditoría automatizada de escritorio sigue señalando el nombre accesible del selector de idioma.

### Carga simulada de contacto

Se repitieron dos rondas alternadas por versión con el proveedor simulado de 40 ms, usando los archivos de la Fase 1 del respaldo y la Fase 2 de este directorio. Las cuatro rondas pasaron con cero errores, una llamada al proveedor por petición y sin mensajes cruzados ni duplicados.

| Usuarios simultáneos | p95 Fase 1 en la comparación | p95 Fase 2 en la comparación |
|---:|---:|---:|
| 10 | 187,5–214,5 ms | 182,0–338,7 ms |
| 25 | 307,1–331,5 ms | 297,8–349,1 ms |
| 50 | 428,2–609,4 ms | 498,4–826,4 ms |

El objetivo de p95 de 250 ms con 50 usuarios no se reprodujo en ninguna versión durante esta sesión. La versión anterior había medido 155,8 ms en la Fase 1. La implementación de contacto se conservó byte por byte aparte de las rutas de importación. Estas corridas muestran variabilidad del entorno y dejan pendiente una comparación de latencia en condiciones más estables.

## Límites pendientes

La [matriz de atributos de calidad de la Fase 4](phase-4.md) recoge el estado posterior de rendimiento, seguridad, accesibilidad y verificación. Las mediciones de este documento corresponden a la Fase 2.

La formación del lomo y el orden físico de las caras permanecen explícitos en el cuaderno. Agregar una sección requiere registrar su contenido y revisar esa asignación física. La extracción tampoco cambia la política de liberación del renderer ni la recuperación al perder WebGL. Quedan pendientes los hallazgos de accesibilidad, el perfilado en dispositivos físicos, el INP de campo y la validación del WAF y del formulario en Production después de un despliegue autorizado.
