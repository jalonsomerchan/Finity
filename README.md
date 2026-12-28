# Finity

Puzle web original de filas y columnas circulares. Elige el tamaño del tablero (4×4 por defecto, hasta 8×8) y un modo en la pantalla principal, selecciona la dificultad y pulsa **Jugar**. Para regresar, pulsa el logotipo o **Pausa → Volver al inicio**. Usa **Continuar partida** para recuperar tu progreso. El reloj se detiene mientras estás en el menú.

## Desarrollo

Usa Node 24 y npm. Ejecuta `npm ci` y `npm run dev`. Para generar la versión instalable ejecuta `npm run build` y sirve `dist/` en la raíz de un sitio HTTPS o prueba con `npm run preview`.

La aplicación guarda una partida activa, preferencias y estadísticas por combinación de tamaño, modo y dificultad en IndexedDB mediante Dexie. Iniciar otra partida sustituye la anterior. La primera partida usa la semilla 156 y las nuevas usan la hora de inicio. No hay cuentas ni compras. Borrar los datos del sitio elimina el progreso.

La PWA precarga los archivos de producción, incluidas las fuentes e iconos. Abre el sitio con conexión una vez antes de jugar sin red. Usa la opción de instalación del navegador o «Añadir a pantalla de inicio» en iOS. Las actualizaciones pendientes se activan en segundo plano si no hay partida en curso o al cerrar todas las ventanas de la aplicación.

## Cómo jugar

- Arrastra una fila o columna al menos un 23 % del ancho de una casilla. Cada gesto mueve una posición. Al salir por un extremo, la ficha vuelve por el otro. Las coincidencias se cuentan dentro de los límites visibles.
- Cada punto es un desplazamiento. Al agotarlos, las flechas indican la última dirección libre. El candado impide desplazar los dos ejes. Una combinación puede eliminar fichas inmovilizadas.
- Tres o más símbolos alineados puntúan 10 por ficha única, multiplicados por la profundidad de la cascada. Una línea de cuatro o más recupera un movimiento para las otras fichas de ese color.
- Las fichas bicolor pierden el color combinado. Los escudos soportan un impacto. Las incógnitas se abren al caer otra ficha encima. Los eslabones numerados arrastran juntas las líneas de la pareja.
- Elige un poder y toca el objetivo. Para intercambiar elige dos vecinos ortogonales. Vuelve a pulsar el poder para cancelar. Empiezas con tres poderes. Las cascadas, los cuartetos, cada dos jugadas consecutivas con combinación y los múltiplos de tres líneas conceden poderes hasta llenar los tres espacios.
- En **Clásico**, completa diez líneas y alinea tres estrellas para ascender. La dificultad aumenta cada dos niveles hasta Experto. **Infinito** mide puntos, **Relajado** da tres movimientos extra por ficha y **Contrarreloj** mide combinaciones en 90 segundos. En estos modos la partida termina si no quedan desplazamientos ni poderes utilizables.
- **Última jugada** da movimientos ilimitados. Puedes preparar jugadas sin combinar. Tras resolver cada turno, si ninguna fila o columna puede eliminar una ficha o una mitad bicolor al desplazarse una casilla en cualquiera de los dos sentidos, la partida termina aunque queden poderes. Los golpes que solo rompen escudos no cuentan. Los poderes disponibles son color, intercambio y eliminación.

El tamaño elegido se recuerda para nuevas partidas. Cambiarlo no altera la partida guardada. El tutorial conserva su tablero de práctica de 4×4.

Con teclado selecciona con flechas y mueve con Mayús + flecha. Usa 1, 2 o 3 y Enter para aplicar poderes. Escape cancela o pausa. 

## Mando

Conecta un mando de asignación estándar y pulsa un botón con la página activa para que el navegador lo detecte. El contorno blanco indica la selección. Los nombres de los botones siguen la distribución Xbox. L1 y R1 corresponden a LB y RB.

| Control | Acción |
| --- | --- |
| Cruceta o palanca izquierda | Recorrer menús o elegir casilla |
| A | Confirmar una opción o aplicar un poder |
| B | Volver, cancelar un poder o pausar |
| Start / Menú | Pausar o continuar |
| L1 + dirección | Desplazar una fila o columna una posición |
| X / Y / R1 | Elegir el primer, segundo o tercer poder |
| Palanca derecha | Desplazar el texto de un panel |

Desde la pantalla principal pulsa arriba desde Clásico para elegir el tamaño y otra vez para acceder a la barra superior. En la partida, abre la pausa para acceder a ajustes, estadísticas o inicio. La vibración depende del navegador.

## Estructura

- `src/engine.ts` contiene las transiciones deterministas sin React. `play` clona el estado y devuelve fotogramas de resolución. El último es el estado estable que se guarda.
- `src/config.ts` reúne parámetros, paletas, perfiles de modo, generadores de fichas y acciones de poderes. Para añadir variantes con los comportamientos existentes amplía los registros y sus presentaciones en `App.tsx`. Mantén los índices para conservar compatibilidad con partidas guardadas. Una mecánica nueva de resolución requiere implementar su regla en el motor.
- `src/state.ts` gestiona Zustand, Dexie y sonidos sintetizados con Web Audio. `App.tsx` coordina gestos, Motion, paneles y tutorial. `Sky.tsx` dibuja el fondo procedimental. El icono está en `public/mark.svg`.
- `vite.config.ts` configura el manifiesto y Workbox. El servicio offline solo se habilita en producción.

## Verificación

Ejecuta `npm test` para Vitest y `npm run lint` para Oxlint. Para probar la interfaz instala Chromium con `npx playwright install chromium`, ejecuta `npm run build` y después `npm run e2e`. Playwright levanta la vista previa en el puerto 4382 y prueba cinco tamaños de pantalla, persistencia, tutorial, recarga offline, entrada táctil emulada, teclado y cambio de modo.

## Analítica agregada

Analítica de juego: contamos aperturas, acciones y resultados agregados, además del tipo de dispositivo y navegador. No guardamos tu IP, User-Agent completo ni identificadores en la analítica, ni usamos cookies de medición. Respetamos DNT y GPC del navegador. Los eventos solo se envían desde el dominio HTTPS oficial; la red o el bloqueador de privacidad nunca impiden jugar. No se mide a personas únicas.
