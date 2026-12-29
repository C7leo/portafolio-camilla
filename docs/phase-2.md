# Fase 2 · Plan aprobado de separación de responsabilidades

La Fase 1 fija el comportamiento observado mediante [pruebas y referencias visuales](baseline.md). El árbol implementado y las reglas de dependencias están en [Arquitectura](architecture.md).

## 1. Introducir el punto de composición

- Mantener `startBook.js` como entrada pública durante la transición. Crear un punto de composición que conecte escena, cuaderno, controles, idioma, iluminación y el adaptador de contacto.
- Dar a la composición la responsabilidad de instanciar módulos y registrar eventos. Conservar la secuencia actual de portada, precarga, compilación gráfica y disponibilidad del navegador.
- Primera comparación: mismos recursos iniciales, portada y controles en móvil y escritorio. Las pruebas existentes deben seguir pasando antes de continuar.

## 2. Extraer estado y transiciones del cuaderno

- Mantener en el dominio las reglas de página, límites entre tapas y objetivo de cada hoja. Encapsular estado de apertura, cierre, hojas y salto por marcador en el módulo del cuaderno.
- Hacer que el renderizador consuma el estado y aplique las transformaciones actuales. Preservar curvas, duración, espera de las tapas y comportamiento con movimiento reducido.
- Agregar pruebas de transición al extraer cada responsabilidad. Verificar apertura, caras, saltos, cierre y límites en ambos sentidos antes de mover el siguiente bloque.

## 3. Delimitar escena, cámara y controles

- Concentrar en la escena los recursos Three.js, escritorio, iluminación física e invalidación de cuadros. Mantener cámara y entrada táctil como adaptadores que reciben y aplican comandos del cuaderno.
- Separar los controles DOM y su proyección de los cambios de cámara. Centralizar el estado de idioma e iluminación sin recrear el cuaderno al alternarlos.
- Verificar con las pruebas de pinza, desplazamiento, zoom, controles independientes y capturas diurna/nocturna. Comparar además el costo de iniciar la escena con Lighthouse en el mismo perfil local.

## 4. Registrar las secciones por responsabilidad

- Mover Profile, Services, Projects, Experience y Contact de forma incremental. Registrar cada sección con el identificador de navegación, su cargador y su presentación; añadir un descriptor de interacción solo cuando la sección lo necesite.
- Inyectar ese registro desde la composición para eliminar el acoplamiento entre el renderizador y el contenido. La infraestructura del formulario y el contrato de `/api/contact` quedan bajo el módulo de Contact.
- Verificar una sección por vez, incluidos enlaces, textos bilingües, recursos y orden de carga. Mantener los archivos de recursos bajo `public/assets/`.

## Límites de dependencia previstos

| Responsabilidad concentrada hoy | Frontera propuesta | Comprobación antes de mover el siguiente bloque |
|---|---|---|
| Creación del renderer, texturas, sombras y solicitud de cuadros | Escena. Recibe cambios del cuaderno y conserva la propiedad de los recursos de Three.js. | Capturas de portada y Proyectos idénticas dentro de la tolerancia y arranque medido por separado. |
| Progreso de apertura, cierre, hojas y marcadores | Cuaderno. Expone estado y transiciones mediante datos simples. | Pruebas de límites, secuencia de hojas y apertura/cierre con teclado. |
| Encuadre, zoom, desplazamiento y proyección de enlaces | Cámara y controles. Los gestos producen comandos; el encuadre solo modifica la escena. | Límites de zoom, centro del gesto, desplazamiento y posición fija de controles. |
| Carga de ilustraciones por página, traducciones y enlaces | Composición y secciones. El cuaderno lee un registro inyectado; el registro conecta los cargadores y adaptadores. | Misma navegación por sección, estados de idioma y tema, y contrato de Contacto intacto. |

Los cambios se revisan en ese orden. La composición puede depender de los adaptadores; el dominio del cuaderno no importa la escena, las secciones ni la red. Una diferencia de captura, fallo de contacto o pérdida de una interacción detiene la extracción siguiente hasta resolver la regresión.

## Condiciones para cerrar la fase

- Trazas y capturas comparables con la Fase 1 en los puntos registrados. Cualquier diferencia visual se revisa antes de actualizar referencias.
- Suite de navegación y contacto en verde, con pruebas específicas para las responsabilidades extraídas. Cero ciclos en el grafo de módulos y dominio libre de dependencias de navegador y Three.js.
- Carga simulada sin envíos duplicados y sin regresión material frente al protocolo local de la Fase 1. Comparación de rendimiento en perfiles equivalentes, con producción y métricas de campo registradas aparte.
- Mantener los cambios de accesibilidad, recuperación y optimización que alteren la experiencia como tareas posteriores y revisables. La aprobación de esta fase sigue separada de cualquier commit, push, despliegue o cambio en Vercel.
