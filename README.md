# Portafolio de Camilla Espinoza

Portafolio bilingüe en forma de cuaderno 3D. La interfaz usa Three.js, Vite y JavaScript/TypeScript.

## Desarrollo y verificación

Usa Node.js 24 y el lockfile del proyecto.

```sh
npm ci
npm run dev
```

La línea base automatizada requiere los navegadores de la versión fijada de Playwright.

```sh
npx playwright install chromium webkit
npm test
npm run build
npm run baseline:verify-public
npm run test:e2e
npm run baseline:performance
```

Los resultados se escriben en `test-results/`. Las capturas de referencia del cuaderno se comparan en Chromium para Windows. Las pruebas funcionales también se ejecutan en WebKit. Consulta el [protocolo y los resultados de la Fase 1](docs/baseline.md), la [arquitectura implementada](docs/architecture.md) y el [plan aprobado para la Fase 2](docs/phase-2.md).

Pulsa Tab al abrir el portafolio o utiliza el menú de iluminación para entrar en **Leer el cuaderno en HTML**. Esta vista se abre automáticamente si WebGL falla. Consulta la [verificación de accesibilidad y recuperación de la Fase 3](docs/phase-3.md).

Las mediciones y la configuración de seguridad para Vercel están en el [informe de la Fase 4](docs/phase-4.md).

El [checklist de release](docs/release.md) describe las aprobaciones, las verificaciones en producción y el procedimiento de rollback.

## Contacto y CI

El libro 3D y la vista HTML comparten el enlace de correo y los textos de cierre definidos en `src/features/contact/domain/contactContent.ts`. El enlace abre la aplicación de correo del visitante.

El workflow [Portfolio baseline](.github/workflows/ci.yml) valida cambios en pull requests y en los pushes a `feature/mejoras-experiencia-movil`. También admite ejecución manual. El workflow requiere permisos de lectura del repositorio.
