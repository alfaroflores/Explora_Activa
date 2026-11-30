# TODO — Beta web de ExploraActiva

## 1. Acceso y creación del perfil — implementado
- [x] Implementar “Iniciar sesión” y el flujo de creación/autorización de cuenta mediante Manus OAuth; no crear contraseñas propias de ExploraActiva.
- [x] Después del primer acceso, solicitar que la persona elija y personalice un avatar antes de entrar al panel.
- [x] Guardar preferencias del perfil y mantener protegidas las vistas y mutaciones de datos personales.

## 2. Exploración de zonas y misiones — implementado con ubicaciones de muestra
- [x] Mostrar en el mapa zonas y retos de movimiento cercanos usando GPS del navegador y mapas; si la persona no concede ubicación, mostrar una zona de demostración.
- [x] Presentar la ficha del reto con instrucciones, nivel y alternativa sencilla, y conceder puntos/insignias al completarlo.
- [x] Ofrecer acceso QR de demostración; los códigos mostrados son ilustrativos, no funcionales.

## 3. Verificación visual experimental — implementado, requiere cámara compatible
- [x] Permitir abrir la cámara solo después de una acción y permiso explícitos.
- [x] Procesar la imagen en el navegador para una verificación visual experimental, sin almacenar ni subir fotos o video; permitir completar el reto manualmente.
- [x] Aclarar que el prototipo no evalúa técnica, condición física ni seguridad.

## 4. Ruta Activa y recorrido — implementado, permisos GPS requeridos para trazado real
- [x] Permitir seleccionar caminata o running, iniciar, pausar, continuar, finalizar y guardar la actividad con tiempo, distancia y puntos GPS.
- [x] Mantener rutas privadas por defecto y presentar advertencias de permisos y precisión del GPS.
- [x] Mostrar las rutas guardadas en el historial, con el avatar animado sobre el recorrido.

## 5. Perfil, progresión y racha — implementado
- [x] Permitir editar el avatar y consultar historial, puntos, insignias, racha y actividades.
- [x] Avanzar la racha únicamente cuando se complete al menos una actividad válida en el día; iniciar sesión, abrir una pantalla o salir no cuenta.
- [x] Persistir cuentas, perfiles y actividades en la base de datos gestionada.

## 6. Modelo de ingresos de muestra — implementado, sin cobros
- [x] Mostrar membresías, paquetes de misiones y rutas patrocinadas solo como demostraciones conceptuales; no procesar pagos ni afirmar que hay patrocinadores reales.

## 7. Entrega editable y vista previa — Preview listo; sin publicación pública
- [x] Construir una interfaz en español, adaptable a teléfono y computadora, con código legible y separado en carpetas.
- [x] Crear y mantener el manifiesto de rutas, iniciar el Preview gestionado y verificarlo.
- [x] No publicar abiertamente sin autorización posterior del usuario.

## 8. Reto de equilibrio y corrección del catálogo — implementado
- [x] Mostrar “Equilibrio explorador” como reto de equilibrio, no como sentadillas, y abrir el modo correcto al seleccionar la misión.
- [x] Cronometrar el equilibrio sobre un pie con ambos brazos extendidos; el tiempo solo avanza mientras la cámara detecta la postura y se pausa —sin reiniciarse— si se pierde, reanudándose al recuperarla.
- [x] Mantener el consentimiento explícito para activar la cámara, el procesamiento de imagen local, la alternativa manual y el aviso de que la detección es experimental.

## 9. Insignias y progresión — implementado
- [x] Conceder una sola vez la insignia “Equilibrio explorador” al completar la misión, registrarla en el perfil y mostrar una celebración animada y cerrable al desbloquear una insignia.

## 10. Diseño adaptable — implementado y revisado
- [x] Adaptar el panel, la misión musical, los diálogos y los controles a teléfonos, tabletas y laptops; contemplar anchos de 320–390 px y respetar la preferencia de movimiento reducido.

## 11. Música como misión — implementado
- [x] Retirar el reproductor general del panel y mostrar una misión musical propia; al iniciar el reto, reproducir automáticamente al azar una de las dos pistas de YouTube proporcionadas por el usuario, con controles y alternativa para iniciar manualmente si el navegador bloquea el autoplay.
- [x] Presentar “Baile libre” con un objetivo visible de 2 minutos y detener el reproductor al terminar o cancelar la misión.

## 12. Objetivos de ejercicio y catálogo — implementado
- [x] Quitar el selector genérico “Demostración” y cargar solo el modo de cámara de la misión seleccionada.
- [x] Mostrar en cada misión la meta concreta de repeticiones o segundos y mantener coherencia entre descripción, duración y contador de cámara.
- [x] Añadir misiones de flexiones y saltos, con instrucciones de encuadre y alternativas manuales seguras.

## 13. Marca del Preview — implementado y verificado
- [x] Ocultar el botón flotante “Hecho por Manus” mediante el ajuste de marca del proyecto.

### Estado de revisión
- `pnpm check`, `pnpm test` (11 pruebas), `pnpm build` y `git diff --check` pasan tras los cambios.
- Preview y `/manus-routes.json` responden HTTP 200; se capturó la portada a 320 × 740. La reproducción usa el iframe oficial de YouTube, y el autoplay real depende de las políticas del navegador y la disponibilidad de YouTube; hay alternativa manual visible.
- Migración aditiva aplicada: nuevas tablas de perfiles y actividades, sin alterar las tablas existentes.
- Preview comprobado por HTTP y captura de escritorio/móvil; `GET /manus-routes.json` entrega JSON.
- La cámara usa un modelo de pose local experimental y un modelo público descargado por el dispositivo; sus resultados no son una verificación de seguridad o técnica.
- Las zonas y el QR son simulaciones; no hay pago, patrocinio, ni lugares reales validados.
- `branding.hideManusBadge` está en `true` y `publishing.auto_publish` en `false`; el sitio no se ha publicado públicamente.

## Cambios de esta entrega

- [x] Reinicio diario de disponibilidad de misiones según fecha local.
- [x] Música de misión estable y variable por día.
- [x] Escáner QR de eventos con HTTPS y permiso explícito de cámara.
- [x] QR externo de "Baile de la Zamba" (reconocido, aún no usado).
- [x] QR externo de "10 flexiones con cámara" conectado a CameraCoach.
- [x] Insignia especial persistente, animada al entregar y visible en el perfil.
- [x] Sección de modelo de ingresos renombrada a Membresías para cliente/usuario.
- [x] Acceso directo a `/`, fallback SPA documentado y lotes de subida de menos de 100 archivos.

El frontend estático cubre la interfaz, música, cámara y QR. El backend Express/tRPC + Drizzle sigue siendo necesario para login, perfiles, historial, puntos, racha e insignias persistentes.
