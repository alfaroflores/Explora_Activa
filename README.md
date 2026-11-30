# ExploraActiva

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.

## Explora_Activa: eventos, frontend y backend

Repositorio destino: [https://github.com/alfaroflores/Explora_Activa.git](https://github.com/alfaroflores/Explora_Activa.git).

La aplicación abre directamente en `/`; el servidor de producción sirve `client/index.html` como fallback SPA y no muestra `README.md`. El frontend en `client/` puede compilarse como sitio estático. El backend `server/` con Express/tRPC y Drizzle es necesario para OAuth, perfiles, historial, racha, puntos e insignias persistentes. CameraCoach, música de YouTube y el escáner QR funcionan en el navegador; el escáner requiere HTTPS fuera de localhost y permiso explícito de cámara.

Las misiones se habilitan otra vez al cambiar el día local. La música alterna de forma determinista entre las dos pistas según la fecha local. Los eventos usan `?event=baile-zamba` (reconocido, todavía no habilitado) y `?event=flexiones-camara` (abre la misión especial de 10 flexiones con CameraCoach). Los archivos QR están en `qr-events/`, fuera de `client/public/`, para entregarlos como imágenes externas.

## Subida por lotes (<100 archivos)

1. **Lote 01 — raíz/configuración**: archivos de configuración y documentación de la raíz (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `app.config.ts`, `Dockerfile`, `README.md`).
2. **Lote 02 — cliente**: `client/index.html`, `client/public/` y `client/src/`.
3. **Lote 03 — backend/tipos**: `server/` y `shared/`.
4. **Lote 04 — base de datos/parches**: `drizzle/`, `patches/`, `components.json`, `template.json` y archivos de control restantes.
5. **Lote 05 — QR externos**: `qr-events/qr-evento-baile-de-la-zamba.png` y `qr-events/qr-mision-10-flexiones-con-camara.png`.

Cada lote tiene menos de 100 archivos. Para cada uno: `git add <rutas>`, `git commit -m "ExploraActiva: lote NN"` y `git push origin main`. Antes del primer push: `pnpm install`, `pnpm check`, `pnpm test`, `pnpm build` y `git diff --check`.
