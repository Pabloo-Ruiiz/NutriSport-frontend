# Active Theory — Style Reference
> cosmic void with a single luminous portal — deep-space command deck where chrome whispers and the rendered world shouts

**Theme:** dark

Source measurements are normalized; roles and recommendations are interpreted. Font summary lists are independent, not paired by position. HTML examples are reconstructions, not source components.

Active Theory operates as a cosmic void stage where the immersive experience is the design and the UI chrome barely exists. The canvas is near-total black (#000000) with UI elements floating as whispered ghost containers — translucent surfaces, hairline borders, and pill-shaped controls that recede into the dark. Typography splits between an architectural geometric sans (nbarchitekt) for navigation and CTAs, and a deliberate editorial serif (Times) for body, creating an unexpected contrast that signals craft over convention. Color is rationed to a single muted violet accent (#343755) and pure white text — the page itself stays monochromatic so the rendered WebGL world carries all chromatic weight. Every UI decision prioritizes invisible-feeling chrome so the 3D scene reads as untethered floating in deep space.

## NutriSport AI — Identidad y navegación (vigente)

> Esta sección prevalece sobre la referencia de estilo que sigue. Los valores viven en `src/styles/tokens/` (primitivos en `_primitives.scss`, semánticos en `_semantic.scss`); los componentes usan solo los semánticos `--ns-*`.

### Color corporativo

| Token semántico | Valor | Uso |
|---|---|---|
| `--ns-brand` / `--ns-accent` | `#32D583` (verde claro del logotipo) | Iconos, enlaces, indicadores, elementos activos y seleccionados, foco |
| `--ns-brand-strong` | `#0B9A5D` (verde del logotipo) | Degradados y detalles de marca |
| `--ns-action-primary` | `#087A49` (hover `#0A844F`, activo `#066B40`) | Botones principales; texto blanco ≈ 5,4:1 (WCAG AA) |
| `--ns-brand-bg` / `--ns-brand-border` | verde al 10 % / 28 % | Fondo y borde de lo seleccionado |
| `--ns-gradient-brand` | degradado verde muy sutil sobre `#050D0A` | Barra lateral, pantallas públicas y superficies de marca |
| `--ns-focus-ring` | `#32D583` | Anillo de foco de 2 px |

El violeta (`--ns-action-ai`) queda reservado a lo que hace la IA.

### Superficies

Nada de negro puro: el lienzo (`--ns-bg`) es `#070B09` y las tarjetas (`--ns-surface`) `#0D1411`, casi negros con un matiz verde. Las superficies interiores usan `--ns-surface-muted` y `--ns-surface-sunken` (blanco al 5 % y 10 %). El isotipo (`public/marca/logo-watermark.svg`) aparece como marca de agua fija y muy tenue (3,5–7 % de opacidad) en el shell, las pantallas públicas, la bienvenida y la política de privacidad; nunca detrás de texto denso con más opacidad.

### Estados de lo seleccionable

Tarjetas, chips, segmentos y casillas siguen el mismo patrón, nunca solo con color:

- **Normal:** superficie diferenciada y borde fino.
- **Hover:** borde verde suave (`--ns-brand-border`).
- **Foco:** anillo verde de 2 px.
- **Seleccionado:** borde verde de 2 px (`inset 0 0 0 1px`), fondo `--ns-brand-bg` e indicador de confirmación (check).
- **Deshabilitado:** 50 % de opacidad y cursor `not-allowed`.

### Navegación (`src/app/core/layout/navegacion.ts`, fuente única)

**Ordenador (≥ 1024 px).** Barra lateral de 248 px con superficie de marca:

- *Principal:* Inicio · Comidas · Mis alimentos · Planificador · Recetas. La Lista de compra se abre desde el Planificador («Lista de la compra» y «Mis listas»).
- *Rendimiento:* Actividad (página de entrenamientos); Estadísticas se abre desde ella.
- *Inteligencia:* Asistente IA.
- Abajo, «Cerrar sesión».

Cabecera sticky y translúcida con el título de la página y el menú del usuario (Perfil · Configuración); sin botón de cámara (la foto del plato se abre desde «Comidas» y el registro). «Cerrar sesión» está solo en la barra lateral. El elemento activo lleva fondo verde suave, icono verde e indicador lateral de 3 px.

**Tableta (768–1023 px).** La misma barra lateral colapsada a 72 px, solo iconos, con tooltip.

**Móvil (< 768 px).** Sin barra lateral.

- *Cabecera:* «+» (Planificador · Crear alimento; la Lista de compra se abre desde el Planificador) · Recetas · logotipo centrado · Asistente IA · Configuración (menú con Configuración, Administración si es ADMIN y Cerrar sesión). El título de la página queda como `h1` solo para lectores de pantalla.
- *Barra inferior fija:* Inicio · Comidas · botón central verde con icono de cámara (Foto del plato · Escanear código) · Actividad (Entrenamientos · Estadísticas) · Perfil.

**Administrador (rol ADMIN, p. ej. `admin@nutrisport.local`).** Navegación propia en cualquier pantalla (la decide el rol, no la URL), sin los apartados de nutrición y deporte del cliente; quien no es ADMIN no ve ningún cambio.

- *Ordenador y tableta:* barra lateral *Principal:* Inicio (`/admin/inicio`) · *Administración:* Usuarios · Catálogo · *Inteligencia:* Asistente IA; «Cerrar sesión» abajo. Cabecera con el título, el distintivo verde «Admin» y el menú de perfil: Perfil (`/admin/perfil`, la cuenta, no el perfil deportivo) · Configuración · Cerrar sesión.
- *Móvil:* cabecera simétrica Asistente IA · logotipo centrado · Configuración (los dos iconos en círculo verde; menú con Configuración y Cerrar sesión) y barra inferior fija con cuatro accesos iguales: Inicio · Usuarios · Catálogo · Perfil (el activo, con el icono en una píldora verde). Sin barra lateral ni drawer.
- *Identidad:* franja superior de 3 px en degradado verde, halo verde algo más presente y el isotipo como marca de agua. Las páginas del administrador comparten las piezas `.ns-pa-*` de `src/styles/components/_panel-admin.scss` (héroe de marca con el isotipo de marca de agua, tarjeta tintada, bloque con cabecera de icono de 44 px, botones en píldora, filas de acceso, barra de progreso y estado vacío).
- *Inicio (`/admin/inicio`)*, solo con datos reales del backend (totales de los listados de administración y las 100 cuentas más recientes; si hay más, se indica): **héroe** con saludo según la hora, fecha, resumen de lo pendiente («Tienes N revisiones pendientes» / «Todo al día»), acción principal (*Revisar pendientes* o *Gestionar usuarios*), *Actualizar* y «Datos en directo · actualizado a las HH:mm»; **cuatro indicadores** iguales (usuarios con las altas de 7 días, activos esta semana con barra, alimentos con los alérgenos por revisar, recetas); **Nuevas cuentas**, barras verdes de 14 días (hoy más intensa, tooltip y tabla para lectores de pantalla); **Requiere atención** (alérgenos, ingredientes con % emparejado, cuentas bloqueadas; ámbar con icono si hay pendientes); **accesos** a Usuarios, Catálogo y Asistente IA en tres tarjetas iguales (icono en degradado verde, descripción, dato real y flecha que se rellena al pasar el ratón); **Últimas altas** y **Estado de las cuentas** (anillo de verificados, activas, administradores). Rejilla de 12 columnas desde 1280 px (8 + 4 en las dos filas de bloques), 2 columnas entre 768 y 1279 px y una en móvil, donde lo pendiente y los accesos van antes que la gráfica y los accesos son filas compactas. Cada petición falla por separado («—»); sin ninguna respuesta, tarjeta de error con *Reintentar*. Esqueletos con la forma de cada bloque.
- *Catálogo › Alimentos (`/admin/catalogo/alimentos`)*: cabecera de marca (icono en degradado verde, total, isotipo de marca de agua) con *Pendientes de revisar* (ámbar; verde con check al activarse), *Importar CSV* y *Nuevo alimento*. Barra con buscador en píldora (lupa verde, borrar) y **un único botón «Filtros»** con el número de filtros activos: abre un **panel de marca** (`ns-drawer variante="marca"`, 480 px: superficie verdosa, isotipo de marca de agua, cabecera con icono de 44 px y subtítulo) con los grupos en orden *Origen · Alérgenos · Estado · Visibilidad* (no hay filtro de categoría ni de validación porque `GET /admin/alimentos` no los admite); cada grupo, una rejilla simétrica de casillas de 48 px («Todos» a lo ancho y el resto en dos columnas iguales), la elegida con borde verde de 2 px, fondo verde y check, y el grupo con un filtro puesto, con borde verde. Pie: *Limpiar filtros* a la izquierda y *Aplicar filtros (N)* verde y más ancho a la derecha; los aplicados se ven como chips verdes que se quitan con un clic. Desde 1280 px, **tabla** sin scroll horizontal (`table-layout: fixed`, anchos por columna y *container queries* sobre el marco) en tarjeta tintada con halo verde: *Alimento* (inicial, nombre en 2 líneas, marca · categoría · preparación) · *Código de barras* (la referencia externa si es un EAN/UPC de 8–14 dígitos; «—» si no) · *Nutrición* por 100 g/ml con macros en su color de dato · *Origen* (fuente y visibilidad) · *Alérgenos* (revisados en verde o «Sin revisar» en ámbar, y nº declarados) · *Estado* en píldora · *Acciones*. Solo Nombre se ordena (`aria-sort`). Acciones de izquierda a derecha: *Ver ficha* · *Revisar alérgenos* (ámbar si está pendiente) · **Editar** (verde relleno, la principal) · ⋯; con la tabla estrecha (< 1180 px de marco) *Ver* y *Alérgenos* quedan solo en el ⋯ y *Editar* pasa a icono. Fila con indicador verde de 3 px al pasar el ratón o con el foco. Por debajo de 1280 px, **tarjetas** (una columna en móvil, dos en tableta y portátil pequeño) con cuatro cifras iguales, origen, alérgenos, código de barras, estado y acciones de 44 px en el mismo orden (Ver · Alérgenos · Editar verde · ⋯). El ⋯ abre un menú con cabecera: *Ver ficha*, *Revisar alérgenos*, *Editar* (verde) y, separada al final, *Eliminar* (rojo; no se ofrece si ya está desactivado; confirmación con consecuencias). No hay *Activar/Desactivar*: la API solo desactiva al eliminar un alimento ya usado. **Crear y editar** en un panel de marca de 800 px con el formulario en seis bloques: *Información general* (nombre y marca) · *Categoría e identificación* (categoría, preparación, unidad y, al crear, fuente y referencia externa) · *Valores nutricionales* · *Alérgenos e intolerancias* (contiene, trazas y lactosa) · *Información adicional* (dietas y porciones caseras) · *Estado y verificación* (solo al editar y de solo lectura: fuente, referencia, visibilidad, validación, alérgenos y estado en celdas iguales); pie con *Cancelar* a la izquierda y *Guardar cambios* verde a la derecha. La **ficha** (consulta) muestra identidad y estado, energía y macros, el resto de nutrientes («Sin dato» si faltan), alérgenos y dietas, origen y raciones caseras, con *Revisar alérgenos* y *Editar*. Estados: esqueletos con la forma de filas o tarjetas, atenuado al recargar, vacío con *Limpiar filtros* o *Nuevo alimento*, error con *Reintentar*; paginación en una tarjeta con el total y la página.
- *Perfil (`/admin/perfil`)*: avatar con aro verde, roles en chips, datos de la cuenta, accesos a Configuración y «Cerrar sesión».
- *Rutas:* `/admin/**` con `adminGuard` (y `hasRole('ADMIN')` en Spring Security). Los apartados del cliente llevan `zonaDeportistaGuard`: el ADMIN va a `/admin/inicio`. El Asistente IA lleva `asistenteGuard`: el ADMIN entra sin perfil deportivo.

### Inicio (`/inicio`)

Responde a «¿cómo voy hoy y qué hago ahora?», en este orden de importancia:

1. **Héroe de marca** (`--ns-gradient-hero`, borde `--ns-brand-border`): fecha en overline verde, saludo, estado del día («1.373 kcal disponibles hoy · 2 comidas registradas») y la tira de fechas sobre una placa translúcida (el día seleccionado, con fondo y borde verdes). El isotipo grande (`logo-watermark.svg`, 7–8 %) hace de marca de agua dentro del héroe.
2. **Energía**: anillo con las kcal restantes y el gasto del entreno, desglose consumido · objetivo · entreno · base y barra de avance con el % del objetivo. La disposición depende del ancho de la tarjeta (container queries), no de la ventana.
3. **Macronutrientes**: un panel con tres celdas (anillo con el % en el color del dato, consumido / objetivo, lo que falta y las 2 comidas que más aportan; estas, desde 480 px).
4. **Comidas del día** como línea de tiempo (punto verde relleno si la franja tiene comidas) · columna lateral con **Entrenamiento** y **Peso** (media móvil en verde con área). Los patrones detectados se consultan en Estadísticas.
5. **Energía de la semana** a todo el ancho: cuatro indicadores (media diaria, días en objetivo, días con registro, días de entreno) y barras en degradado verde, la de hoy más intensa.

Rejilla: 12 columnas desde 1280 px (energía 5 + macros 7; comidas 8 + lateral 4; gráfico 12); 2 columnas entre 768 y 1279 px; una columna en móvil, sin carruseles: los macros van en 3 columnas y la tarjeta «Comidas de hoy» lleva arriba solo «Buscar alimento»; sin comidas, su estado vacío ofrece «Registrar comida» (verde). La foto del plato está en el botón de cámara de la cabecera y de la barra inferior.

Superficies de la página: `--ns-surface-tinted` (tarjetas casi negras que se aclaran en verde arriba), `--ns-surface-tile` (celdas interiores) y `--ns-border-tinted` (líneas finas verdosas). Microinteracciones: borde verde al pasar el ratón y entrada escalonada por opacidad (desactivada con `prefers-reduced-motion`).

### Comidas (`/comidas`)

Historial de comidas agrupado por días, del más reciente al más antiguo.

- **Cabecera de marca** (como la de Inicio, con el isotipo de marca de agua): periodo («Del 30 oct al 28 nov»), botón **«Filtros»** y CTA verde «Registrar comida». Con filtros aplicados, el botón pasa a verde con el número, y debajo aparecen como chips que se quitan con un toque, más «Limpiar filtros».
- **Panel «Filtros»** (`app-filtros-sheet` + `app-filtros-historial`): es un solo componente, que se abre como diálogo centrado de 720 px en ordenador y como *bottom sheet* en móvil. Tiene estructura propia, sobre superficie verdosa y con el isotipo de marca de agua:
  - *Cabecera fija*: icono, «Filtros», número de filtros elegidos y botón de cerrar de 44 px.
  - *Cuerpo con scroll*: barra fina verdosa.
  - *Pie fijo*: «Limpiar todo» como acción secundaria, desactivada si ya están los filtros por defecto, y «Aplicar filtros» como CTA verde, desactivado si el rango de fechas no es válido.
  - *Apartados diferenciados*: periodo rápido (control segmentado de 7, 30 y 90 días), fechas («Desde → Hasta», con el rango resumido; si no es válido, el apartado se marca en rojo con el motivo), tipo de comida (nueve casillas, «Todos» incluido) y origen (seis casillas). En ordenador, periodo y fechas van a la izquierda, tipo a la derecha y origen en una fila debajo.
  - *Casillas uniformes* (icono en un círculo y etiqueta). Normal: borde verdoso. Hover: borde e icono verdes. Foco: anillo verde. Seleccionada: borde verde de 2 px, fondo verde, icono relleno y check. Deshabilitada: 50 % de opacidad.
  - Los cambios se aplican al pulsar «Aplicar filtros».
- **Día**: sello de fecha (día de la semana, número y mes; hoy, en verde), «Hoy · sábado, 28 de noviembre» (en móvil, solo «Hoy · sábado»), número de comidas y P/HC/G del día, y total de kcal en una píldora verde. En ordenador, las comidas cuelgan del sello con un raíl verde.
- **Tarjeta `meal`** (compartida con Inicio): miniatura verde con el icono del tipo; tipo, hora y procedencia, con las kcal a la derecha; alimentos a todo el ancho (dos líneas en móvil); chips P/HC/G y una barra con el reparto de la energía. Menú ⋯ con Ver, Editar, Duplicar y Eliminar.
- **Resumen del periodo** (`app-resumen-periodo`): media diaria, días registrados y comidas, más el reparto medio de la energía. Desde 1280 px va en una columna lateral fija; por debajo, compacto encima de la lista.
- **Estados** (`app-estado-historial`, una misma composición para todos):
  - *Cargando*: esqueletos con la forma de la lista.
  - *Error*: distingue sin conexión (`cloud-off`) de error del servidor, con «Volver a intentar».
  - *Vacío inicial*: si no hay ninguna comida nunca (`GET /alimentos/recientes` vacío), «Empieza a registrar tus comidas», tres beneficios y el CTA «Registrar mi primera comida».
  - *Sin resultados*: «No hay comidas en las fechas seleccionadas», con «Limpiar filtros» si hay alguno y «Cambiar fechas».
- **Paginación**: «Cargar 30 días más» no oculta lo cargado y añade un día en esqueleto mientras llega lo nuevo. Si esos 30 días no tienen comidas, se busca hasta un año atrás: si hay alguna comida, se salta el hueco; si no, aparece «Has llegado al final de tu historial».
- **Confirmaciones**: avisos al guardar (con «Deshacer»), al duplicar y al eliminar (con «Deshacer», que la vuelve a registrar).
- **Paneles de marca** (`ns-panel-marca`, `shared/ui/overlay`): estructura común del detalle de la comida, «Duplicar comida» y la ficha nutricional. Superficie verdosa con el isotipo de marca de agua; cabecera fija (icono de 48 px, overline verde, título y subtítulo, cerrar redondo de 44 px con hover verde); cuerpo con scroll y barra fina verdosa; pie fijo translúcido con un estado a la izquierda y las acciones (la principal, verde y más ancha). En móvil, *bottom sheet* con asa, estado en su fila y botones de 48 px.
- **Detalle de la comida** (`app-detalle-comida`, 720 px): cabecera con el icono del tipo, el tipo y «fecha · hora»; chips de fecha, hora y procedencia (Estimación IA en violeta); tarjeta de energía con el anillo del reparto P/HC/G y las kcal en el centro, gramos, % de la energía y barra de cada macro, y nº de alimentos y peso total; alimentos como tarjetas (inicial, nombre, cantidad, kcal en píldora verde, chips P/HC/G con su color y barra de su parte de la energía; confianza de la IA); notas en una tarjeta con borde verde. Pie: «Duplicar» (secundario) y «Editar comida» (verde).
- **Duplicar comida** (`app-duplicar-comida-dialog`, 560 px): resumen de la original (tipo, fecha y hora, alimentos, kcal y macros) → «Se copiará en»; día con atajos Ayer · Hoy · Mañana y una fecha libre (máximo mañana; error en rojo en el grupo y en el pie); tipo de comida en tarjetas con icono («Mantener» la original a lo ancho); seleccionado con borde verde de 2 px, fondo verde y check. Pie: resumen del destino («Martes, 1 de diciembre · Cena»), «Cancelar» y CTA verde «Duplicar comida» («Duplicando…», sin poder cerrar mientras tanto); al terminar, el aviso de siempre.

### Registrar comida (`/comidas/nueva` y `/comidas/:id/editar`)

- **Cabecera de marca** (con el isotipo de marca de agua): «Nuevo registro» o «Editar registro», el título y los tres accesos rápidos (`app-accesos-registro`) en tarjetas iguales con icono verde: «Código de barras», «Foto del plato» (con una marca «IA» discreta) y «Copiar comida anterior».
- **Dos paneles** desde 1024 px, búsqueda (7/12) y «Tu comida» (5/12). Por debajo, una sola columna.
  - *Panel de búsqueda.* Primero los datos (`app-datos-comida`): fecha y hora con icono verde, y el tipo de comida en ocho casillas con icono, en un grupo de radio con las flechas (la elegida, con borde verde de 2 px, fondo verde y check). Debajo, las pestañas «Alimentos · Recetas» como control segmentado, con la activa rellena de verde.
  - *Buscador.* Campo de 52 px y listas «Resultados · Recientes · Frecuentes · Mis alimentos · Productos» como chips que pasan a otra fila si no caben (la activa, en verde). Cada alimento es una fila-tarjeta con su inicial, nombre, kcal por 100 g, fuente y un botón «+» verde. Estados: inicial (cómo empezar), cargando (esqueletos con forma de fila), sin resultados (con «Buscar en productos» y «Crear alimento propio») y error (con «Volver a intentar»).
  - *Tu comida.* Fija al hacer scroll, con el botón «Guardar comida» siempre al final. Arriba, los totales (kcal en grande, barra del reparto de la energía y gramos de P/HC/G); luego, cada alimento como tarjeta (kcal en píldora, quitar, botones − y + redondos verdes y unidad), y las notas con su contador. Vacía, explica el registro en tres pasos.
- **Móvil:** el mismo orden, en una columna. Encima de la barra inferior hay un resumen fijo (icono con el número de alimentos, «3 alimentos · 382 kcal», «Ver comida» y «Guardar»); «Ver comida» abre «Tu comida» en un *bottom sheet*.
- **Estados de página:** cargando una comida para editar (esqueletos), error al cargarla (con «Volver a intentar») y guardando (el botón muestra «Guardando…» y no se puede pulsar dos veces). Si al guardar hay avisos, se muestran antes de salir; después, aviso «Comida guardada · N kcal» con «Deshacer».

### Escanear código (`/escaner`)

- **Cabecera de marca** (con el isotipo de marca de agua): «Productos envasados» y «Añade un producto con su código de barras». El título «Escanear código» solo aparece en la cabecera de la aplicación, sin repetirse.
- **Escáner** (`ns-barcode-scanner`, solo en esta pantalla):
  - *Visor.* 4:3 en ordenador y 3:4 en móvil, con un marco horizontal de esquinas verdes, una línea que lo barre (quieta si se pide reducir el movimiento) y el resto de la imagen oscurecido.
  - *Indicaciones.* La instrucción va en una píldora; «Activando la cámara…» se muestra mientras arranca, y la linterna aparece si la cámara la admite.
  - *Código a mano.* Debajo, «¿No se lee bien el código?» con «Introducir código». El código a mano usa un campo grande monoespaciado con icono y validación de 8 a 14 dígitos, y permite volver a «Usar la cámara».
- **Resultado:**
  - *Buscando.* Muestra el código y lo que se está consultando.
  - *Producto encontrado.* Cabecera verde y ficha compacta con «Añadir a la comida».
  - *No encontrado.* «Crear alimento» en verde, «Escanear otro» y «Buscar por nombre».
  - *Proveedor no disponible o error.* «Volver a intentar», que repite el mismo código.
  - *Cámara.* Si no se puede usar, un aviso que explica por qué, con el campo manual.
- **Ayuda** (columna lateral en ordenador, al final en móvil): cómo escanear bien, los códigos admitidos (EAN-13, EAN-8, UPC-A, UPC-E) y de dónde salen los datos.

### Registrar con foto (`/comidas/foto`)

- **Cabecera de marca** (con el isotipo de marca de agua): «Análisis con inteligencia artificial», el título y tres pasos que explican cómo funciona y marcan el progreso con `aria-current="step"`: «Haz o sube una foto» · «La IA la analiza» · «Revisa y guarda». El paso actual va en verde y los hechos llevan un check.
- **Captura** (`app-captura-foto`, sustituye a `ns-dropzone` en esta pantalla, sin el icono redundante encima):
  - *Acciones.* Dos tarjetas grandes y diferenciadas: «Hacer foto», la principal, con icono relleno de verde, y «Subir imagen». En ordenador también se puede arrastrar la foto.
  - *Cámara.* «Hacer foto» abre la cámara con `getUserMedia` (la trasera en móvil, la webcam en ordenador), con vista en directo y guías de encuadre. Los controles son cancelar, disparar (anillo blanco con círculo verde) y cambiar de cámara, este último solo si hay más de una. En móvil ocupa toda la pantalla; Escape la cierra. La cámara se libera al cancelar, al disparar y al salir de la pantalla.
  - *Fallos de la cámara.* Permiso denegado, sin cámara, cámara ocupada, o navegador o página no compatibles (exige HTTPS o localhost). Cada uno se explica y ofrece «Subir imagen» y, en móvil, «Cámara del sistema» (`input` con `capture`).
- **Foto elegida:** previsualización con el nombre y el peso, «Repetir foto» (si se hizo con la cámara, vuelve directamente a ella) y «Cambiar foto»; consejos para una buena foto (en móvil, solo icono y título). Al lado, los detalles (tipo, fecha, hora y descripción) y el CTA verde «Analizar mi comida».
- **Estados:** analizando (escaneo sobre la foto y fases con la actual en verde) y error del análisis (con «Volver a intentar» en verde y «Continuar manualmente»). La revisión de los resultados sigue en `/comidas/foto/:id`.

### Planificador (`/planificador`)

- **Cabecera de marca** (con el isotipo de marca de agua): «Planificador nutricional», el nombre del menú (o «Tu semana de comidas») y «Menú semanal · 28 comidas · 5 consumidas». Acciones (sin «Generar menú» en la cabecera: sin menú se genera desde el estado vacío, y con menú desde ⋯): «Lista de la compra» (secundario), «Mis listas» y ⋯ (generar otro, favorito, renombrar, archivar, duplicar en otra semana y eliminar). En móvil, en una fila.
- **Barra de semana fija** (píldora translúcida bajo la cabecera de la app): ‹ «30 nov – 6 dic 2026» ›, «Esta semana» en verde si se está en otra (o «Semana actual» con un punto verde) y el selector de menú si la semana tiene varios.
- **Resumen de la semana**: cuatro indicadores con su icono y su color (media de kcal, ajuste al objetivo —ámbar si sale del ±10 %—, proteína media y días de entreno).
- **Por qué este menú** (plegable, con una línea de resumen: «Todo dentro de tus objetivos» o «2 días fuera del ±10 %»): el texto de la explicación (nunca el volcado técnico del modo simulado) y bloques calculados con los datos reales del menú, cada uno con icono y tono (verde bien, ámbar aviso, cian información): energía frente al objetivo con barra, proteína, entrenos (kcal e hidratos de los días de entreno frente a los de descanso), variedad (recetas distintas y la más repetida) y franjas cubiertas. Debajo, los días fuera del ±10 % con su cifra y su causa real (franja sin receta compatible, comidas ya registradas o «la combinación compatible más cercana») y los avisos del motor agrupados, sin repetirlos día a día.
- **Menú ⋯**: desplegable vertical de 240 px agrupado (Planificar: Generar otro menú, Duplicar en otra semana · Organizar: Favorito, Renombrar, Archivar · Zona peligrosa: Eliminar, en rojo y con confirmación), con icono verde y una línea de ayuda por acción. En móvil, panel inferior con filas de 56 px. Los estilos de `.ns-menu` son globales (`styles.scss`), porque el menú vive en el overlay.
- **Ordenador**: rejilla de 7 columnas × franjas (icono y nombre de la franja fijos a la izquierda). Cada cabecera de día es un botón: día, número, «Hoy», entreno, kcal / objetivo con barra (verde; ámbar si se pasa) y % · HC, y «Regenerar día» (icono). El día elegido (por defecto hoy) va en verde, con su columna tintada, y debajo aparece su **Resumen del día**: energía frente al objetivo (lo que falta o sobra), proteínas, hidratos y grasas frente a su objetivo, y comidas consumidas y pendientes (puntos verdes / vacíos), con «Regenerar día».
- **Móvil**: tira de días de la semana, el Resumen del día elegido y sus comidas por franja (icono, nombre y kcal de la franja), con tarjetas completas y «Añadir receta» de 52 px.
- **Tarjeta de comida** (`app-meal-slot`): miniatura (imagen de la receta o icono de la franja; en la rejilla, compacta sin ella), nombre (2 líneas), kcal en píldora verde, P/HC/G y estado: **Consumida** (borde y fondo verdes, barra verde a la izquierda y check), **Pendiente** (círculo vacío) y **Bloqueada** (candado, borde discontinuo). Toda la tarjeta abre el detalle; el ⋯ (visible al pasar el ratón, con el foco o siempre en táctil) tiene Ver detalle, Sustituir, Regenerar comida, Pedir sugerencia IA, Bloquear, Mover a…, Registrar como consumida, Ver receta, Añadir ingredientes a la lista y Quitar (con confirmación). Se arrastra a otra celda (no las consumidas).
- **Detalle de la comida** (`app-comida-plan-dialog`, panel de marca de 720 px): «30 nov · Cena», nombre de la receta y estado; imagen y tarjeta de nutrientes (kcal grandes y P/HC/G de las raciones planificadas); raciones con − / + (valores previstos al momento; «Aplicar» guarda y el servidor recalcula el día); acciones en tarjetas (Sustituir —alternativas compatibles—, Regenerar, Bloquear, Mover, A la lista, Quitar); meta (tiempo, dificultad, categoría), ingredientes con sus gramos para esas raciones y preparación numerada. Pie: «Ver receta» y CTA verde «Marcar como consumida» (o «Registrada» desactivado). Registrar crea la comida en «Comidas de hoy» (origen Plan) y no se puede repetir.
- **Generar menú** (panel de marca de 560 px): «Tu configuración» (objetivo, energía y macros diarios, entrenamiento, comidas al día, dieta, alergias e intolerancias) con «Cambiar en Perfil»; «Tu menú» (diario o semanal, fecha de inicio, nombre opcional y explicación). Pie: el periodo («7 días desde el lunes, 7 de diciembre»), «Cancelar» y CTA verde. Mientras genera: anillo animado y los tres pasos del motor, sin poder cerrar.
- **Regenerar**: un día (cabecera del día o su resumen) o una comida (⋯ o detalle), siempre con confirmación; se conservan las bloqueadas y las consumidas. `POST /menus/{id}/regenerar?fecha=` o `?comidaId=`.
- **Estados**: cargando (esqueletos con la forma de los indicadores y de los 7 días), actualizando (aviso «Actualizando el menú…» y contenido atenuado), error («No hemos podido cargar el menú» con «Reintentar»), vacío (tarjeta de marca con tres beneficios y «Generar mi menú semanal») y confirmaciones con toasts (generado, regenerado, raciones actualizadas, comida registrada, quitada…).

### Lista de la compra (`/compra` y `/compra/:id`)

- **Mis listas** (`/compra`): cabecera de marca (isotipo de marca de agua) con «Tu compra» y «Listas guardadas» —el título de la página no se repite—, «Ir al planificador» y tres cifras (listas, en curso y productos por comprar; con varias páginas, solo el total). Las listas se agrupan en **En curso** y **Completadas** (también las que tienen todo comprado), con contador. Cada tarjeta (rejilla `auto-fill` de 300 px) es un enlace entero: icono (cesta; check verde si está hecha), nombre (2 líneas), ⋯ (Abrir, Renombrar, Eliminar con confirmación), chips de fechas del menú (o «Sin menú de origen») y nº de productos, barra «12 / 34 comprados» y pie con «22 por comprar · 35 %», «Todo comprado» o «Completada», y «Abrir ›».
- **Detalle** (`/compra/:id`): «‹ Mis listas»; cabecera de marca con el estado en el overline (Compra en curso · Todo comprado · Compra completada), nombre editable en línea, origen (enlace al menú en el planificador, fechas y nº de secciones) y tarjeta de progreso (% grande, «Faltan 3 productos» y barra que se actualiza al marcar). Con todo comprado y la lista sin cerrar, confirmación verde «¡Compra completada!» con «Completar lista». Barra de acciones fija al hacer scroll (Añadir producto, Completar / Reabrir, Compartir y «Ocultar comprados»); en móvil, en dos columnas y el «Añadir» flotante.
- **Secciones** del supermercado con su icono (frutas y verduras, carnes, pescado, lácteos, huevos, congelados, bebidas, aceites, frutos secos, legumbres, cereales, despensa…; el carro para «Otros»), barra de progreso de la sección y contador de pendientes («Todo comprado» y check verde al terminarla). En ordenador, dos columnas equilibradas sin partir ninguna sección.
- **Producto**: casilla redonda de 26 px (verde con check al comprarlo), nombre, «Manual» si se añadió a mano y la cantidad con su unidad en una píldora a la derecha. Comprado: fila con fondo y borde verdes, nombre tachado y cantidad en verde; se mueve al final de su sección (marcado optimista que se revierte si falla). Acciones de 40 px (44 en móvil): desglose por día, editar cantidad y unidad en línea, y quitar.
- **Estados**: esqueletos con la forma de tarjetas y secciones, error con «Reintentar», vacío con tres beneficios y CTA «Ir al planificador», lista vacía, «Lo tienes todo» con los comprados ocultos y «No encontramos esta lista».

### Recetas (`/recetas`)

- **Cabecera de marca** (isotipo de marca de agua): «Recetario» y «Recetas para tu objetivo»; el título de la página no se repite.
- **Pestañas** «Explorar · Favoritas (n)» como control segmentado en píldora, con la activa rellena de verde.
- **Barra de búsqueda**: buscador de 52 px con lupa verde y «×» para borrar (debounce de 400 ms, en la URL) y un único botón **«Filtros»** (en ordenador y en móvil; en pantallas muy estrechas, solo el icono), verde y con el número cuando hay filtros. Debajo, cada filtro aplicado como chip verde que se quita con un toque, y «Limpiar filtros».
- **Panel «Filtros»** (`app-filtros-recetas-sheet`, como el de Comidas: diálogo de 720 px en ordenador y *bottom sheet* en móvil, sobre `ns-panel-marca`): categoría (rejilla simétrica de casillas iguales de 48 px con el icono de cada categoría —desayuno, cena, pollo, pescado, vegana…—, que pasa a check verde al elegirla), ingrediente principal y cocina (campos con icono), origen (Todas · NutriSport · TheMealDB), franja (casillas con el icono de cada comida) y, por ración, calorías máximas y proteínas mínimas con atajos (≤ 400/600/800 kcal, ≥ 20/30/40 g). Lo elegido va en verde (borde de 2 px, fondo y check). Pie: nº de filtros, «Limpiar filtros» y «Aplicar filtros» (una sola navegación con todo y vuelta a la página 1).
- **Resultados**: «Nuestro catálogo» con su total y «De TheMealDB» («se importan al abrirlas»), en una rejilla `auto-fill` de 260 px; paginación del catálogo.
- **Tarjeta de receta** (`ns-recipe-card`, también en las relacionadas del detalle): imagen 16:10 con velo y zoom suave al pasar el ratón (sin imagen, el gorro de chef sobre el degradado de marca), origen sobre la imagen y favorita redonda de 40 px —vacía con contorno o **marcada en verde y rellena**—; categoría · cocina en verde, nombre en 2 líneas, «Compatible» (verde) o «No compatible con tus restricciones» (ámbar), estado del cálculo y, al pie, kcal (verde) y proteína (azul) por ración en dos cifras («≈» si es aproximado; «Se calcula al abrir la receta» si aún no tiene cálculo). Toda la tarjeta abre la receta.
- **Fotos reales**: las recetas de TheMealDB traen la suya; las públicas de NutriSport sin imagen reciben una foto de **Pexels** (backend, `PEXELS_API_KEY`), buscada por su nombre, con la autoría «Foto: autor · Pexels» enlazada sobre las imágenes grandes (detalle de la receta y de la comida planificada) y «fotos de Pexels» en la atribución de la página. Las recetas privadas no se envían fuera.
- **Portadas** (`ns-recipe-image`, en la tarjeta, el detalle de la receta y el planificador): la foto de la receta si la tiene y carga (con su crédito); si no tiene o falla, una portada ilustrada propia de cada receta (`portadaReceta`, determinista): el ingrediente principal del nombre (el primero que aparece; si no hay, el de la categoría, también en inglés; si no, el gorro de chef) en un plato con el color de su grupo —proteína azul, hidratos ámbar, verdura verde, lácteo cian, fruta rosa—, hasta dos ingredientes más alrededor y un patrón de puntos tenue sobre la superficie verdosa de marca. En miniatura (44 px), solo el ingrediente principal.
- **Estados**: esqueletos con la forma de la tarjeta, recarga atenuando los resultados, error con «Reintentar», sin resultados («No hay recetas con estos filtros» con «Quitar filtros») y sin favoritas (corazón, explicación y «Explorar recetas»).

### Detalle de receta (`/recetas/:id`)

- **Cabecera de marca** (isotipo de marca de agua tenue, degradado verde suave): «‹ Recetas» en píldora; foto (16:10 en móvil; en ordenador ocupa el alto del bloque) con su crédito; overline verde con categoría · zona, título (Sora 800, hasta 32 px), insignias (fuente, «Receta original en inglés») y descripción. Los **datos** van en una franja de celdas iguales separadas por líneas finas: icono en cuadro, valor en negrita y etiqueta (kcal/ración en verde, proteína en azul, tiempo, dificultad, raciones «· supuestas»), y debajo las etiquetas `#`.
- **Acciones jerarquizadas en rejilla simétrica 2 × 2** (una columna si el bloque mide menos de 380 px): los cuatro botones con el mismo alto (48 px), ancho, radio y tipografía; la jerarquía la marca el relleno: «Registrar como comida» verde, «Añadir al plan» con borde verde, «Añadir a la lista» y «Favorita» tintados (favorita con `aria-pressed` y corazón rojo relleno). Si la receta no se puede usar, las dos principales se desactivan con el motivo visible (`#motivo-bloqueo`).
- **Ingredientes** (`app-ingredientes-receta`): barra de raciones a lo ancho «Para N raciones» con − / + redondos (recalcula cantidades y nutrición en el backend; «Supuestas» si las raciones no son de la fuente); una única lista con borde y filas separadas por líneas finas, casilla redonda verde para ir marcando, progreso «X de Y listos», gramos alineados a la derecha y medida original con un punto de color por conversión (exacta verde, estimada ámbar, sin datos rojo) y su leyenda.
- **Nutrición** (`app-nutricion-receta`): tarjeta de energía con las kcal en grande y una barra segmentada con el reparto de proteínas, hidratos y grasas; debajo, tres tarjetas iguales de macros (punto de color, gramos, barra y «% de la energía»). Sin totales (cálculo incompleto), un aviso en ámbar. El cálculo se explica en una frase clara con la parte del peso con datos y «Ver cómo se calcula»; se mantiene el aviso de valores estimados.
- **Alérgenos y compatibilidad**: tarjeta verde «Compatible con tus restricciones» (o ámbar si no), lista de alérgenos y «Alérgenos sin verificar» cuando falta algún emparejamiento.
- **Preparación**: pasos numerados en tarjetas separadas, con texto amplio; tocar un paso lo marca como hecho (número → check verde) y el contador «n/total» avanza, para seguir la receta mientras se cocina.
- **Distribución**: en ordenador, ingredientes y pasos a la izquierda y la nutrición fija (*sticky*) a la derecha; en móvil, pestañas Ingredientes · Pasos · Nutrición como control segmentado. Después, recetas relacionadas y la atribución de TheMealDB.
- **Estados**: esqueletos con la forma de la cabecera y las columnas, receta no encontrada, error con «Reintentar», raciones recalculándose (lista atenuada) y confirmaciones de los diálogos y avisos existentes.

### Actividad (`/actividad`)

- **Cabecera de marca** (degradado de héroe e isotipo de marca de agua): overline «Rendimiento deportivo», «Tu semana de entrenamiento» y una línea de ayuda; a la derecha, «Estadísticas» (secundaria) y **«Registrar entrenamiento»** (CTA verde), ambas de 48 px (en móvil, a todo el ancho en dos columnas). Debajo, la **semana en un bloque a todo el ancho**: estado («Semana actual / pasada / próxima») y rango en grande a la izquierda; a la derecha, «N/7 días activos» y «Esta semana» si no es la actual; y la franja simétrica **flecha · 7 días iguales · flecha**, cada día en una casilla con inicial, número, minutos realizados («45 min» o «—») y marcas (punto verde realizado, aro azul planificado). Días con actividad en verde suave; hoy en verde relleno.
- **KPIs** (`app-kpis-semana`): cuatro tarjetas iguales (4 columnas en ordenador, 2 × 2 en móvil, sin carrusel) con icono, valor grande, unidad en color y una explicación breve: sesiones realizadas (+ planificadas), minutos (en horas), gasto estimado (deporte, duración y peso) y carga (duración × RPE, con las sesiones sin RPE).
- **Carga por día** (`app-carga-semana`): resumen de minutos realizados y planificados; barras por día con líneas guía, minutos encima y la columna de hoy resaltada en verde. La intensidad se distingue por color **y** patrón (baja verde con puntos, media ámbar con rayas, alta coral liso); lo planificado va hueco con borde discontinuo del color de su intensidad. Leyenda en dos grupos: intensidad y estado.
- **Alimentación y actividad** (`app-alimentacion-actividad`, solo en esta página; Estadísticas mantiene `app-entreno-descanso`): últimas 4 semanas; energía, hidratos y proteína en tarjetas con su icono y color, con barras de días de entreno (relleno) y de descanso (atenuado) frente al objetivo; y la proteína post-entreno en un anillo con el % de sesiones con ≥ 25 g en las 2 h siguientes.
- **Distribución**: en ordenador, carga y alimentación en **dos paneles iguales y de la misma altura** (la gráfica de carga crece para llenar el suyo); por debajo de 1024 px, una columna. Paneles con superficie tintada, cabecera con icono de 40 px y línea separadora.
- **Entrenamientos** en un panel «Tus entrenamientos» con dos contadores simétricos (Próximos en azul, Realizados en verde), el **filtro por deporte en chips** con el icono de cada deporte («Todas» + los de la semana; el elegido en verde relleno; desliza en horizontal en móvil) y grupos Próximos (aro azul) · Realizados (punto verde) · Omitidos con el número en una píldora, en una rejilla de **columnas iguales** (3 en ordenador, 2 en tablet, 1 en móvil) y tarjetas de la misma altura. El icono de cada deporte es el de su tarjeta del formulario (`ICONOS_DEPORTE`). Cada **tarjeta** lleva el icono del deporte, fecha y hora, estado en píldora, tres celdas iguales (duración, intensidad con barras, gasto) y siempre una fila de dos píldoras iguales, RPE y distancia («—» / «Sin distancia» si faltan), para que todas midan lo mismo. Planificado: borde discontinuo y acento azul; realizado: franja verde; omitido: atenuado y tachado. En el pie, «Marcar como realizado» (si ya ha llegado la hora), «Omitir» y los botones de editar y eliminar (eliminar pide confirmación).
- **Nuevo / Editar entrenamiento** (`app-entrenamiento-form`, panel de marca de 960 px en ordenador y *bottom sheet* en móvil): superficie en **verde corporativo oscuro** (degradado `#12301F` → `#0A1D13` con halos verdes, sin negro) y el **isotipo de NutriSport AI grande y centrado de fondo** (≈ 9 %, visible a través de los bloques translúcidos verdes); campos, tarjetas y píldoras sobre verde profundo translúcido; cabecera con el icono del deporte elegido (aro verde), overline «Rendimiento deportivo» y, desde 768 px, un resumen en vivo en chips (deporte, minutos, intensidad, «Hoy · 18:30»); «×» redonda con hover verde (bloqueada mientras guarda) y scroll con barra fina verde. Bloques **numerados** con su ayuda y marca **Obligatorio** (verde) u **Opcional** (neutra, discontinua): *1 Sesión* a todo el ancho: **deporte en tarjetas con icono** (las mismas 16 del onboarding, `DEPORTES_PRINCIPALES`: 8 columnas en ordenador, 4 en tablet y móvil; la elegida con borde verde de 2 px, icono en verde relleno y check; **respeta el perfil** (`/bienvenida` y Perfil): el deporte principal va el primero con una estrella ámbar arriba a la izquierda (simétrica al indicador de radio) y la línea «Tu deporte principal es Carrera; puedes registrar cualquier otro»; en uno nuevo se preselecciona y la duración parte de la duración media del perfil, si el usuario no los ha cambiado; sin desplegable de catálogo: al editar una actividad que no está entre ellas, se añade su tarjeta) y la tarjeta del elegido (icono, categoría y MET); debajo, fecha y hora · estado en dos columnas: fecha con su lectura («Mañana · 07:00») y atajo «Ahora»; estado Planificado · Realizado en segmentado con icono. *2 Carga*: duración en una **píldora simétrica** (− | cifra grande + unidad centradas | +, foco y error en el contenedor) y cuatro atajos iguales 30 · 45 · 60 · 90 min debajo, del mismo ancho; intensidad en tres **tarjetas de radio** con barras (1-3, verde/ámbar/coral), nombre, frase corta y check, y su descripción debajo. *3 Esfuerzo percibido (RPE)* solo si está realizado: aro con el número y color de la zona, «Duro · 7 de 10» con su explicación, y un **medidor de 10 barras crecientes** pulsables por zonas (el `range` oculto es el control de teclado y su foco rodea el medidor); leyenda de zonas y «Quitar». *Detalles*: la **distancia solo aparece en deportes con distancia** (senderismo, caminar, carrera, ciclismo, fútbol, baloncesto, pádel, tenis, natación, triatlón, esquí y escalada; no en Fitness Hybrid, CrossFit, gimnasio ni trail), con la misma píldora y atajos propios de cada deporte (carrera 5 · 10 · 21,1 · 42,2; ciclismo 20 · 40 · 60 · 100; natación 0,5 · 1 · 1,5 · 2; triatlón Sprint · Olímpico · Medio · Ironman…); al cambiar a un deporte sin distancia se borra. Notas con contador; a todo el ancho, distancia y notas en dos columnas iguales. En ordenador, Carga y RPE (o Detalles) lado a lado. Campos sobre superficie hundida verdosa, foco verde y error en rojo (prevalece). Pie fijo: estado «Falta: deporte» o «Listo para guardar» (check verde), «Cancelar» (secundario) y **«Guardar entrenamiento»** (verde, 220 px, «Guardando…» con indicador). Al enviar con errores, el foco va al primer campo no válido. Mientras guarda, el formulario se atenúa y no responde. Errores del servidor en alerta arriba y el de «futuro y realizado» bajo la fecha.
- **Nombres de los deportes**: en toda la web (tarjetas, filtros, Inicio, asistente, perfil, generar menú) se muestran los nombres cortos de las tarjetas del onboarding —Carrera, Gimnasio, Caminar, Ciclismo…— y no los del catálogo con su variante MET («Carrera 9,7 km/h», «Entrenamiento de fuerza moderado»). La correspondencia está en `core/util/deportes.ts` y se aplica en los servicios; el código que se envía no cambia.
- **Estados**: esqueletos con la forma de KPIs, paneles y lista; error con «Reintentar»; vacío con CTA «Registrar entrenamiento»; avisos (toast) al guardar, realizar, omitir o eliminar, con el del objetivo de hoy si cambia.

### Estadísticas (`/estadisticas`)

- **Cabecera de marca** (degradado de héroe e isotipo de marca de agua): overline «Análisis nutricional», «Tu progreso», el rango (y con qué se compara) y una píldora «N días con registro». Debajo, los **filtros en tres grupos rotulados**: *Periodo* (7 días · 4 semanas · 3 meses · Personalizado), *Agrupar por* (Día · Semana · Mes), en píldoras con la opción elegida en **verde relleno**, y *Comparar con el periodo anterior* como tarjeta-conmutador (borde y fondo verdes al activarse). En móvil, una columna y el periodo en 2 × 2. El rango personalizado, en un recuadro discontinuo con «Aplicar» verde.
- **KPIs** (`app-kpis-periodo`): cuatro tarjetas iguales (4 columnas en ordenador, 2 × 2 en tablet y móvil, sin carrusel) con franja e icono del color del dato (energía verde, proteína azul, días en objetivo verde, peso neutro), el valor con su variación al comparar, una **barra de progreso hacia el objetivo** (verde en rango —energía 90-110 %, proteína ≥ 90 %, adherencia ≥ 50 %—, ámbar fuera) y una nota.
- **Rejilla de 12 columnas** con las tarjetas de cada fila a la misma altura: energía (8) + reparto de macros (4); macros (8) + reparto por comidas (4); peso, adherencia y entreno/descanso (4 + 4 + 4); patrones (6) + alimentos (6). Tarjetas sobre verde translúcido, cabecera con acento verde y línea separadora.
- **Gráficos** (`opciones-graficos.ts`): leyenda arriba con muestras redondeadas, líneas guía discontinuas verdosas y **tooltip de marca** (superficie verde oscura, borde verde, contenido en el gráfico para el táctil) con filas por serie: energía con consumido, objetivo y diferencia («+120 kcal · 106 %», verde en ±10 %, ámbar fuera) y la media anterior; macros con gramos y % de la energía. Los **periodos sin registros** se sombrean con una franja y se explican bajo el gráfico («no cuentan como 0»); un 0 real se pinta como 0. Peso: media móvil verde con área degradada y pesajes en gris. Reparto por comidas: barras en degradado verde con kcal y %. Anillo de macros con separación entre sectores.
- **Adherencia diaria**: recuento de días en objetivo (verde), fuera (ámbar) y sin registro (tenue, discontinuo) que hace de leyenda, y el calendario con celdas redondeadas.
- **Entreno frente a descanso**: días de entreno (verde) y de descanso en dos casillas, y cada medida en su tarjeta.
- **Patrones detectados** (IA, borde índigo): cabecera personalizada («Laura, esto es lo que vemos en tus registros…»), cada patrón en su tarjeta con severidad, título, texto y periodo, una **recomendación «Qué puedes hacer»** según su tipo y el CTA **«Preguntar al asistente»** en píldora (a todo el ancho en móvil).
- **Alimentos más consumidos**: ranking (las tres primeras posiciones en verde) con nombre y fuente, barra de su parte de la energía, % y veces; sin scroll horizontal.
- **Estados**: esqueletos con la forma de KPIs y gráficos; al cambiar de filtros, los datos anteriores atenuados; error y datos insuficientes en una tarjeta centrada con icono (este último con una barra «N de 2 días registrados» y «Registrar comida»).

### Configuración (`/configuracion/cuenta`, `/seguridad`, `/privacidad`, `/uso-ia`)

- **Identidad común**: cabecera de marca (degradado de héroe e isotipo de marca de agua) con el avatar, «Ajustes de tu cuenta», el email y su estado (verificado en verde, sin verificar en ámbar). Cada sección empieza con su cabecera (icono, título y una línea) y usa **la misma tarjeta** (`secciones.scss`): cabecera con icono de 40 px, título y ayuda; cuerpo; y **pie** con una nota o estado a la izquierda y la acción principal (verde) a la derecha (en móvil, a todo el ancho). Campos y selects sobre verde translúcido con foco verde.
- **Navegación**: en tablet y escritorio, menú lateral en una tarjeta tintada (272 px; 232 px en tablet), fijo al hacer scroll; cada sección con icono en casilla, nombre y descripción; la activa con fondo y borde verdes, franja verde a la izquierda e icono en verde relleno. En móvil, la cabecera y la lista de secciones (filas de 64 px); dentro de cada una, «Volver a Configuración» en píldora verde.
- **Cuenta**: nombre y unidades en dos columnas; el email de acceso en una fila con «Cambiar email»; **«Recibir patrones detectados»** como tarjeta-conmutador (texto a la izquierda, interruptor a la derecha; verde al activarse). Pie con «Tienes cambios sin guardar» (punto ámbar) o «Todo guardado» (check verde) y **«Guardar cambios»** (desactivado sin cambios).
- **Seguridad**: *Cambiar contraseña* (actual a lo ancho; nueva y confirmar en dos columnas; medidor de fuerza y **requisitos en vivo** en 2 × 2 —longitud, letra, número, coinciden— que se marcan en verde); *Cambiar email* (email actual destacado; nuevo y contraseña en dos columnas); *Sesiones abiertas* (este dispositivo y los demás, y qué pasa al cerrarlas), con confirmación que enumera las consecuencias.
- **Privacidad y datos**: acceso destacado a la **Política de privacidad**; consentimiento con su estado (Vigente/Revocado), las categorías de datos en tarjetas 2 × 2 y lo que va a la IA en una tarjeta verde; **Exportar mis datos** (verde) con el contenido en una lista de comprobación; **Zona de peligro** con borde y halo rojos sutiles, las consecuencias en filas rojas y la opción de borrado inmediato en un recuadro discontinuo. Las confirmaciones de revocar y eliminar listan las consecuencias (`NsConfirmOpciones.consecuencias`).
- **Uso de IA**: los dos límites diarios en **tarjetas iguales** (cifra grande en verde, para qué sirve y acceso directo). La API no da el consumo de hoy: la barra va vacía y discontinua con «Uso de hoy: aún no disponible», sin inventar el dato. Email verificado con su estado (y «Reenviar» si falta) y «Cómo leer lo que dice la IA» en cuatro tarjetas con el aviso orientativo.

### Mi perfil (`/perfil`)

- **Cabecera de marca** (`app-cabecera-perfil`, degradado de héroe e isotipo de marca de agua): avatar con las iniciales en verde con aro, overline «Tu perfil deportivo», nombre y chips verdes de deporte principal y objetivo (con su icono); a la derecha (debajo por debajo de 1024 px), **cuatro datos iguales**: objetivo diario (destacado en verde), peso, altura y días de entreno por semana (2 × 2 en móvil: resumen nutricional compacto siempre visible). Muestra lo guardado, no lo que se edita.
- **Foto de perfil** (`FotoPerfilService` + `app-foto-perfil-dialog`): el avatar de la cabecera es un botón «Cambiar foto de perfil» con una insignia verde de cámara (también «Cambiar foto» en Configuración › Cuenta). Abre un panel de marca con la foto actual (o las iniciales) y tres opciones en tarjetas: *Elegir de la galería* (JPG, PNG o WebP de hasta 15 MB), *Hacer una foto* (cámara en directo en espejo con guía circular; sin `getUserMedia`, la cámara nativa del móvil) y *Eliminar la foto* (en rojo). La imagen se recorta al centro en cuadrado (320 px, JPEG) y se ve en una **vista previa** con «Elegir otra» / «Guardar foto». Se guarda **en el servidor** (`PUT /cuenta/foto`, data URL de hasta 512 KB; una por cuenta), así que se ve en cualquier dispositivo; el panel avisa de que también la ve el equipo de administración. Se borra al eliminar la cuenta. Las fotos que versiones anteriores guardaban solo en el navegador se suben solas la primera vez. Se muestra en el avatar de la cabecera de la app, de Mi perfil, de Configuración y, para el administrador, en el detalle del usuario y en «Últimas altas» del inicio (`GET /admin/usuarios/{id}/foto`). Las cuentas con el rol ADMIN llevan siempre el **isotipo de NutriSport** como foto (`LOGO_AVATAR`, centrado sobre superficie de marca): no se pide ni se puede cambiar.
- **Pestañas** Datos físicos · Deporte · Objetivo y macros · Alimentación: cuatro iguales en una barra (2 × 2 en móvil, sin scroll horizontal), con icono; la activa en **verde relleno**. Una pestaña con cambios sin guardar lleva un **punto ámbar**. Activación manual (las flechas mueven el foco; Enter o Espacio la abren) para poder preguntar antes de cambiar: con cambios, «¿Cambiar de pestaña sin guardar?» con «Descartar y cambiar» / «Seguir editando»; al aceptar, la pestaña vuelve a lo guardado. Al salir de la página sigue preguntando el guard, y el navegador al cerrar o recargar.
- **Panel de la pestaña**: tarjeta tintada con cabecera (icono de 44 px, título y descripción) y los mismos pasos que `/bienvenida` (tarjetas sobre verde translúcido, seleccionadas con borde verde de 2 px, fondo verde y check; segmentados en píldora con la opción en verde relleno; campos verdosos con foco verde). **Barra de guardado** fija abajo (en móvil, sobre la barra inferior): estado «Todo guardado» (check verde), «Tienes cambios sin guardar» (punto ámbar y borde ámbar) o «Guardando cambios…» (latido verde); «Descartar» (secundario, solo con cambios) y **«Guardar cambios»** (verde, desactivado sin cambios). Mientras guarda, el panel se atenúa.
- **Tus objetivos diarios** (`app-tarjeta-objetivos`, lateral fija de 340 px en ordenador; debajo en móvil): cabecera con icono, «Calculados con tu perfil» / «Fijados por ti» y badge «Manuales»; energía en un **anillo** grande; **tres macros iguales** con franja de su color, gramos, barra y % de la energía; **modo de cálculo** en dos tarjetas (*Automático* · *Manual*, la elegida en verde); con manuales, «Ajustar cifras»; y el **peso actual** con «Registrar peso» (verde).
- **Diálogos** (panel de marca, `ns-panel-marca`): *Registrar peso* (peso destacado con la diferencia respecto al actual, fecha con atajos Hoy · Ayer); *Fijar objetivos manualmente* (cuatro cifras en tarjetas 2 × 2 con el color de su dato y la suma de energía en vivo, ámbar si se descuadra > 10 %); *¿Volver al cálculo automático?* (las cifras actuales y qué cambia, con el aviso «Perderás las cifras que fijaste a mano»).
- **Estados**: esqueletos con la forma de cabecera, pestañas y columnas; error de carga en tarjeta centrada con «Reintentar»; consentimiento revocado; errores de guardado en alerta encima del panel (y el 400 lleva a la pestaña del campo); toast «Perfil guardado» con la pestaña guardada y aviso «Tus objetivos se han recalculado».

### Asistente IA (`/asistente`, `/asistente/:id`)

- **Identidad**: el asistente usa el **verde corporativo** (no el violeta) en botones, iconos, foco y estados; superficies casi negras con matiz verde (`--ns-surface-tinted`, verde translúcido) en lugar de negro puro. El isotipo de NutriSport es el avatar del asistente y la marca de agua del chat (≈ 3,5 %, centrada, detrás de los mensajes).
- **Distribución**: en ordenador, tres paneles en tarjetas de la misma altura, radio y borde, separados 12 px: *historial* (272 px), *chat* (flexible, protagonista, con borde verde y el degradado del héroe) y *contexto de hoy* (300 px, desde 1280 px). Entre 1024 y 1279 px, historial + chat y el contexto en un drawer. Por debajo de 1024 px, solo el chat: historial (drawer por la izquierda) y contexto (drawer por la derecha) se abren desde la cabecera. Solo hacen scroll los mensajes y las listas (barra fina verde); el compositor queda siempre visible abajo.
- **Historial** (`app-lista-conversaciones`): «Nueva conversación» verde en píldora, buscador en píldora con lupa verde, pestañas *Activas · Archivadas* como segmentado de dos mitades iguales con icono. Cada conversación: icono en casilla, título (una línea), fecha a la derecha y vista previa (o «Sin mensajes todavía»). La **seleccionada** con fondo y borde verdes, franja verde a la izquierda e icono en verde relleno. El «⋯» aparece al pasar el ratón (siempre visible en táctil) y abre un menú con cabecera «Conversación» y acciones con icono y descripción: Renombrar · Archivar/Desarchivar · — · Eliminar (rojo, con confirmación). Vacío con icono y texto según el caso.
- **Cabecera del chat**: isotipo en casilla verde, «Asistente NutriSport» y estado con punto verde («Conectado a tus datos · título»; «Escribiendo…» con latido). En móvil y tablet, a la izquierda *Historial* y a la derecha *Nueva conversación* y *Contexto* (píldoras de 44 px).
- **Mensajes** (`ns-chat-message`): hilo centrado a 960 px. Usuario: burbuja verde translúcida a la derecha (máx. 560 px). Asistente: avatar con el isotipo, rótulo «Asistente NutriSport» y respuesta a lo ancho sobre verde oscuro translúcido; los «datos consultados» como chips verdes encabezan la respuesta; Copiar, 👍 y 👎 en botones redondos con hover verde.
- **Estados**: inicial con el isotipo en un aro, «Hola, {nombre}. ¿En qué te ayudo hoy?» y tres tarjetas iguales de lo que sabe hacer (comidas, actividad, progreso); cargando con esqueletos alternos usuario/asistente; «Escribiendo…» como burbuja del asistente con tres puntos verdes; error de carga centrado con icono; error de envío en la burbuja con «Reintentar».
- **Compositor** (`ns-chat-composer`): sugerencias en una **rejilla 2 × N de tarjetas iguales** (una columna en móvil; con número impar, la última a lo ancho; texto en dos líneas como máximo). Caja compacta de **una sola fila** (≈ 48 px, crece con el texto hasta 200 px): campo, contador (solo con texto) y botón **enviar** redondo verde con flecha; borde verde y halo al enfocar. Sugerencias de 44 px. Sin aviso orientativo bajo el compositor, para dar más espacio al chat (excepción al aviso obligatorio de `ns-disclaimer`, decidida por el cliente).
- **Contexto de hoy** (`app-panel-contexto`, datos reales de `GET /seguimiento/resumen` y `/perfil/preferencias`): cabecera con icono y fecha en píldora; **energía** en un anillo (% del objetivo; ámbar si se supera) con consumido / objetivo, lo que queda o el exceso y las kcal añadidas por entreno; **macronutrientes** en tres tarjetas iguales con su color de dato (proteína azul, hidratos ámbar, grasa rosa), gramos / objetivo y barra; comidas registradas hoy; **entrenamientos** con el icono de su deporte, hora, duración, kcal y estado en píldora (o «Día de descanso»); restricciones activas en chips; y el aviso de privacidad con candado.

### Mis alimentos (`/mis-alimentos`)

- **Cabecera de marca** (con el isotipo de marca de agua): «Tu despensa» y «Alimentos creados por ti»; el título de la página («Mis alimentos») no se repite. CTA verde «Crear alimento» (a todo el ancho en móvil), que abre el formulario (ver abajo).
- **Lista:** sin buscar, todos tus alimentos (`GET /alimentos/propios`), del más reciente al más antiguo, de 50 en 50 con «Cargar más alimentos»; la pista dice cuántos tienes. Persisten al recargar aunque no los hayas usado en ninguna comida.
- **Buscador:** caja de 56 px con lupa verde, desde 2 letras y con debounce. Mientras busca muestra un indicador giratorio y atenúa los resultados anteriores. Para borrar hay una «×», Escape o «Borrar búsqueda». Debajo, una pista dice qué se ve: usados, cuántos encontrados o cuántas letras faltan.
- **Tarjetas** (rejilla `auto-fill` de 300 px; una columna en móvil): inicial del alimento, nombre (dos líneas como máximo), marca, kcal/100 g en verde y tres bloques de macros (proteína, hidratos, grasa) con su color de dato. Acciones: «Ficha» en verde, que abre la ficha nutricional completa en un drawer con «Editar alimento», y «Editar» y «Eliminar», este último con confirmación que nombra el alimento. Al pasar el ratón la tarjeta se eleva 2 px; con movimiento reducido, no.
- **Estados:** esqueletos con forma de tarjeta; error con «Volver a intentar»; sin coincidencias, con «Crear alimento» y «Borrar búsqueda»; y vacío inicial con beneficios y «Crear mi primer alimento». Toasts al crear, guardar y eliminar.
- **Ficha nutricional** (`app-ficha-alimento-dialog` + `app-ficha-alimento`, panel de marca de 720 px; sustituye al drawer): nombre en la cabecera y, debajo, marca y categoría. Cuatro bloques: **información general** (fuente, categoría, preparación, unidad y estado de verificación: «Datos validados» en verde o «Sin validar» en azul), **valores por 100 g/ml** (energía destacada en verde y tres tarjetas de macros con su color, gramos y % de la energía; tabla completa con las filas principales en negrita y punto de color y las «de los cuales» sangradas; porciones caseras en tarjetas), **alérgenos** (contiene con icono en un círculo, en rojo si está en tus restricciones; trazas en ámbar con borde discontinuo; revisados por NutriSport en verde o sin revisar en ámbar) y **aptitudes alimentarias** (tarjetas con icono y check verde, aspa gris o aviso ámbar para la lactosa). Las aptitudes se muestran coherentes con los alérgenos: con lácteos, huevos, pescado o marisco no es vegano; con pescado o marisco tampoco vegetariano; y se explica el motivo. Pie: «Cerrar» y «Editar alimento» (verde).
- **Formulario «Crear / Editar alimento»** (`app-alimento-dialog` + `app-alimento-form`): diálogo centrado de 960 px (`size: 'xl'`) en ordenador y *bottom sheet* en móvil, con la estructura del panel «Filtros» (superficie verdosa, isotipo de marca de agua, cabecera y pie fijos, cuerpo con scroll).
  - *Cabecera:* icono verde, overline «Nuevo · Mis alimentos», título y subtítulo (al editar, el nombre del alimento), y cerrar de 44 px.
  - *Bloques* (tarjetas `--ns-surface-tinted` con icono, título y ayuda): **Información general** (nombre a lo ancho; marca, categoría, preparación y «Se mide en»), **Valores por 100 g/ml** (las cuatro cifras clave en tarjetas con el color de su dato y una caja grande de 52 px sin − y +; reparto de la energía según los macros, con aviso si las kcal no cuadran; y el «Detalle nutricional» opcional), **Alérgenos** (pestañas «Contiene · Puede contener trazas» con contador; chips de 40 px con el icono de cada alérgeno en un círculo, marcados en verde o, en trazas, en ámbar; y un resumen siempre visible de lo declarado o «Sin alérgenos declarados») e **información adicional** (porciones caseras y «Lactosa y dietas»: casillas-tarjeta con icono, título, descripción y casilla redonda a la derecha, en dos grupos, «Intolerancias», con la lactosa en ámbar, y «Dietas compatibles», en verde).
  - *Disposición* por container queries: en el diálogo, general y valores a todo el ancho, y alérgenos junto a porciones y dietas; en un drawer de 560 px o en móvil, una columna, con los macros en 2 × 2.
  - *Obligatorios:* asterisco verde y leyenda «* Campo obligatorio»; los opcionales lo indican en la ayuda o en la etiqueta «Opcional».
  - *Pie:* progreso («4 de 6 obligatorios», con barra) o «Todo listo para guardar»; «Cancelar» (secundario) y CTA verde «Crear alimento» / «Guardar cambios», que muestra «Guardando…». En móvil, el estado va en su fila y los botones de 48 px debajo.
  - *Validación:* al guardar con errores, aviso con los campos por revisar (también en el pie), tarjetas y campos en rojo, y el foco va al primero. Cerrar con cambios (Escape, fondo, «×» o «Cancelar») pide confirmar «¿Descartar los cambios?»; mientras se guarda no se puede cerrar.


## Tokens — Colors

| Name | Value | Token | Role |
|------|-------|-------|------|
| Void Black | `#000000` | `--color-void-black` | Page canvas, immersive background, card surfaces when stacked on dark — the absence of surface, not a color |
| Ghost White | `#ffffff` | `--color-ghost-white` | Primary text, icon strokes, high-contrast labels — used at full opacity against pure black |
| Ash Border | `#4d4d4d` | `--color-ash-border` | Card borders, divider hairlines — barely-there separator that defines edges without adding visual weight |
| Smoke | `#808080` | `--color-smoke` | Muted borders on ghost buttons, secondary chrome — recedes behind active controls |
| Fog | `#999999` | `--color-fog` | Medium-contrast borders, control outlines, and structural separators. Do not promote it to the primary CTA color |
| Pale Mist | `#c6c6c6` | `--color-pale-mist` | Tertiary text, link default state, low-priority metadata — sits between white and gray for gentle hierarchy |
| Dusk Violet | `#343755` | `--color-dusk-violet` | Primary action fill — filled pill buttons, the only chromatic accent in the system; muted indigo reads as electric against void black without competing with the rendered scene |

## Tokens — Typography

### nbarchitekt — Navigation, button labels, micro-labels, and link text — the architectural geometric sans carries all UI chrome. Weight 700 (14px) for button labels gives them physical presence; weight 400 (10-12px) for nav and metadata keeps controls whisper-thin. nbarchitekt's geometric DNA makes it feel engineered rather than editorial. · `--font-nbarchitekt`
- **Substitute:** Space Grotesk, Inter, or any clean geometric sans with similar x-height proportions
- **Weights:** 400, 700
- **Sizes:** 10px, 12px, 14px
- **Line height:** 1.20, 1.50, 3.00
- **Letter spacing:** normal
- **Role:** Navigation, button labels, micro-labels, and link text — the architectural geometric sans carries all UI chrome. Weight 700 (14px) for button labels gives them physical presence; weight 400 (10-12px) for nav and metadata keeps controls whisper-thin. nbarchitekt's geometric DNA makes it feel engineered rather than editorial.

### Times — Body copy, card descriptions, inline links — the serif choice is deliberate editorial counterpoint against the geometric UI sans. Times (system) signals that body content should read as written prose, not UI labels, separating voice from chrome. Line height jumps to 1.88 for longer passages. · `--font-times`
- **Substitute:** Times New Roman, Georgia, or any editorial serif — keeping it system-default reinforces the anti-decoration stance
- **Weights:** 400
- **Sizes:** 16px
- **Line height:** 1.20, 1.88
- **Role:** Body copy, card descriptions, inline links — the serif choice is deliberate editorial counterpoint against the geometric UI sans. Times (system) signals that body content should read as written prose, not UI labels, separating voice from chrome. Line height jumps to 1.88 for longer passages.

### Arial — Cookie consent micro-copy — system fallback for compliance text, intentionally utilitarian and non-brand · `--font-arial`
- **Substitute:** Any system sans, Arial itself is fine here
- **Weights:** 400
- **Sizes:** 13px
- **Line height:** 1.20
- **Letter spacing:** normal
- **Role:** Cookie consent micro-copy — system fallback for compliance text, intentionally utilitarian and non-brand

### Type Scale

| Role | Family | Weight | Size | Line Height | Letter Spacing | Token |
|------|--------|--------|------|-------------|----------------|-------|
| caption | — | — | 10px | 1.5 | — | `--text-caption` |
| body-sm | — | — | 12px | 1.5 | — | `--text-body-sm` |
| body | — | — | 14px | 1.5 | — | `--text-body` |

## Tokens — Spacing & Shapes

**Density:** compact

### Spacing Scale

| Name | Value | Token |
|------|-------|-------|
| 4 | 4px | `--spacing-4` |
| 6 | 6px | `--spacing-6` |
| 12 | 12px | `--spacing-12` |
| 13 | 13px | `--spacing-13` |
| 14 | 14px | `--spacing-14` |
| 16 | 16px | `--spacing-16` |
| 18 | 18px | `--spacing-18` |
| 28 | 28px | `--spacing-28` |

### Border Radius

| Element | Value |
|---------|-------|
| tags | 500px |
| cards | 12px |
| inputs | 5px |
| buttons-pill | 500px |
| buttons-ghost | 5px |

### Layout

- **Section gap:** 48px
- **Card padding:** 28px
- **Element gap:** 6px

## Components

### Ghost Navigation Button
**Role:** Top-right nav chrome (Work, Contact)

Transparent background with 2px hairline border at rgba(255,255,255,0.6). 5px corner radius. 1px vertical / 6px horizontal padding — ultra-compact. Uppercase nbarchitekt 10-12px weight 400, white text. Sits flush right in the top-right corner, almost dissolving into the dark canvas.

### Pill Primary Button (Dusk Violet)
**Role:** Filled chromatic CTA on dark

Dusk Violet (#343755) solid fill at full opacity. 500px border radius — fully pill-shaped. 4px vertical / 18px horizontal padding. nbarchitekt 14px weight 700 label in black. The only saturated color in the UI; used sparingly to mark singular actions.

### Pill Primary Button (Void Black)
**Role:** Neutral filled CTA

Black (#000000) at 0.333 opacity over dark backgrounds. 500px border radius. 4px / 18px padding. nbarchitekt 14px weight 700 black text. A tonal alternative to the violet pill — same shape, no chromatic commitment.

### Translucent Cookie Banner
**Role:** Compliance overlay at page base

Dark translucent panel (rgba(0,0,0,0.5)) with 12px radius. 16px top / 28px horizontal / 32px bottom padding — generous bottom padding lifts the dismiss actions. No shadow; relies on backdrop-filter blur(4px) to separate from the 3D scene behind. Body copy in Times 16px lh=1.88, white text.

### Ghost Card Container
**Role:** Project tile, work card, info panel

Pure transparent or near-black fill with 1px Ash Border (#4d4d4d) at 4d4d4d. 12px corner radius. 28px horizontal padding. No elevation shadow — boundaries are communicated by hairline border alone, preserving the floating-in-void feeling.

### Audio Toggle
**Role:** Immersive scene control

Minimal icon-only control, likely ghost-button variant with 5px radius and chevron glyph. Positioned to not interfere with the central 3D composition. No text label — iconographic only.

### Navigation Divider Dot
**Role:** Separator between nav items in the floating top bar

A single small dot or hairline mark between Work and Contact. No fill, just spatial punctuation that avoids a hard line break while keeping the nav visually grouped.

### Hairline Link
**Role:** Inline links within body copy (e.g., Privacy Notice)

Pale Mist (#c6c6c6) text, no underline by default. Times 16px weight 400. Renders at AA contrast against void black — legible but not aggressive, signaling the link is contextual rather than primary.

### Iconic Brand Emblem
**Role:** Centerpiece 3D-rendered logo/portal in hero scene

Circular wireframe portal with internal geometric mark, rendered in WebGL. Cyan-to-magenta gradient glow rim against pure black. Particle field emanating outward in green/gold specks. Not a UI component per se, but functions as the primary brand mark — it IS the hero.

## Do's and Don'ts

### Do
- Use #000000 as the only canvas color — never introduce gray page backgrounds; the void must stay absolute
- Reach for Dusk Violet (#343755) only for singular dominant CTAs — the accent is rationed precisely because it competes with the 3D scene
- Use 500px border radius for all pill controls (buttons, tags) — partial rounding reads as inconsistent against the fully-pill primary
- Set body copy in Times at 16px line-height 1.88 — the serif + generous leading creates editorial breathing room against the dense 3D visuals
- Use 1px borders in #4d4d4d to define cards — never rely on shadows; the void cannot cast them
- Apply backdrop-filter: blur(4px) to any overlay panel — frosted glass is how depth is communicated in this system
- Keep nbarchitekt at 10-12px for nav and 14px weight 700 for button labels — the type scale is deliberately micro so chrome stays invisible

### Don't
- Do not introduce new chromatic accents — the palette is black, white, grays, and one violet; any additional hue will fight the rendered scene
- Do not use box-shadows on any element — elevation must come from translucency stacking and backdrop blur, never projected light
- Do not use solid white or solid gray card backgrounds — all surfaces must be translucent (rgba at 0.1-0.5) so the canvas bleeds through
- Do not set body text in nbarchitekt — Times serif is the deliberate editorial counterpoint; mixing UI sans for prose flattens the voice distinction
- Do not use rounding values between 5px and 500px — buttons are either sharp ghost rectangles (5px) or full pills (500px); intermediate radii look accidental
- Do not add gradients to UI chrome — the 3D scene carries all gradient richness; UI gradients would cheapen the stage
- Do not use light theme components even on bright sections — the system is dark-first; light mode would break the immersive continuity

## Surfaces

| Level | Name | Value | Purpose |
|-------|------|-------|---------|
| 0 | Void Canvas | `#000000` | Immersive WebGL background, the base layer for all rendered scenes |
| 1 | Translucent Overlay | `#00000080` | Cookie banner, modal scrims, tooltip panels — provides separation without solid blocks |
| 2 | Dusk Violet Surface | `#343755` | Filled pill CTA, selected state surfaces — the only chromatic surface tier |
| 3 | Frosted Glass | `#ffffff1a` | Ghost button fills — barely-visible white wash that confirms a button exists on hover/active |

## Elevation

Elevation is achieved through stacking translucency layers over a black void rather than projecting shadows outward. Cards and overlays use rgba(0,0,0,0.5) fills with backdrop-filter: blur(4px) to create frosted-glass depth — the user perceives layering through what is obscured behind, not what is cast forward. This matches the immersive 3D context where shadows would feel physically wrong (there's no light source in space).

## Imagery

This site is an immersive WebGL experience — the screenshot reveals a deep-space cosmic scene with a circular wireframe portal as the centerpiece, emanating a cyan-to-magenta rim glow with a faceted geometric mark at its core. Particle fields of green, gold, and cyan specks burst downward from the portal like a constellation collapsing into a fountain. A subtle green aurora wash bleeds from the top-left corner, adding atmospheric depth without dominating the composition. There is no photography or traditional illustration — the visual language is entirely rendered/real-time 3D. The UI chrome (top-right nav, cookie banner) is deliberately minimal so the 3D composition remains untouchable. Iconography is line-based and geometric when present, matching nbarchitekt's architectural character.

## Layout

Full-bleed immersive canvas with no max-width constraint — the page is a single viewport of rendered 3D space, not a scrolling document. The nav sits as a floating ghost bar pinned to the top-right, occupying minimal visual real estate. The hero composition is centered (the portal emblem sits at the horizontal and vertical center of the viewport) with the aurora wash creating asymmetric balance from the top-left. No grid is visible in the captured section — content density is near zero because the rendered scene carries the visual load. When more conventional sections appear (work listings, contact), they likely overlay the 3D canvas as translucent panels rather than replacing it.

## Agent Prompt Guide

**Quick Color Reference**
- text: #ffffff
- background: #000000
- border: #4d4d4d
- accent / link: #c6c6c6
- primary action: #343755 (filled action)

**Example Component Prompts**

1. Create a ghost navigation button: transparent background, 2px solid rgba(255,255,255,0.6) border, 5px radius, 1px top/bottom and 6px left/right padding. Label in nbarchitekt 10px weight 400, uppercase, white. Position flush in the top-right corner over a pure black canvas.

2. Create a filled pill primary action button: #343755 background, 500px border radius, 4px top/bottom and 18px left/right padding. Label in nbarchitekt 14px weight 700, color black. Use this sparingly — only for singular dominant CTAs.

3. Create a translucent cookie banner: rgba(0,0,0,0.5) background with backdrop-filter blur(4px), 12px corner radius, 16px top padding, 28px horizontal padding, 32px bottom padding. No shadow. Body text in Times 16px line-height 1.88, white. Inline link text in #c6c6c6.

4. Create a ghost card for a project tile: no background fill (transparent), 1px solid #4d4d4d border, 12px corner radius, 28px horizontal padding. Content sits inside without elevation shadow. Title in nbarchitekt 14px weight 700, white. Description in Times 16px line-height 1.88, white.

5. Create a full-viewport immersive hero: pure #000000 canvas, centered 3D composition (abstract wireframe portal or geometric form), aurora gradient wash bleeding from one corner at very low opacity. UI chrome must be invisible at rest — nav appears as ghost button only on cursor approach.

## Motion & Atmosphere

Motion timing follows a deliberate cadence: micro-interactions at 0.2-0.4s with ease-out for UI feedback, while scene-level transitions run 0.8-9s with ease or linear for cinematic pacing. The dominant timing function is ease (61 occurrences) — not the modern cubic-bezier() trend, which signals a preference for organic, non-robotic motion curves. A named 'ticker' animation exists for sequential content reveals. Opacity is the primary transition property — UI elements fade in/out rather than sliding or scaling, reinforcing the ethereal floating-in-void metaphor. Any motion added to new pages should feel gravitational and unhurried, not snappy.

## Why So Minimal

Every color except one muted violet is achromatic. Every UI surface is translucent. Every border is a hairline. This is not laziness — it's because Active Theory's portfolio IS the rendered 3D/immersive experience. If the chrome competed with the WebGL scene, the work would be invisible. The design system is engineered to be a black velvet backdrop: the UI exists only to provide navigation and consent, and recedes the moment the user's attention shifts to the rendered world. When generating new pages for this brand, restraint is not a stylistic preference — it is the functional prerequisite for the immersive content to remain the hero.

## Similar Brands

- **Resn** — Both are immersive WebGL creative studios whose portfolio sites are full-bleed 3D scenes with ghost UI chrome and near-total dark canvases
- **Active Theory itself** — Reference site — the design system described here
- **Unseen Studios** — Same dark-void aesthetic with floating geometric compositions and hairline-border UI; similar whisper-quiet chrome approach
- **Tool of North America** — Dark immersive agency sites where the 3D work is the hero and UI is reduced to ghost labels and pill buttons
- **Resn** — Both are immersive WebGL creative studios whose portfolio sites are full-bleed 3D scenes with ghost UI chrome and near-total dark canvases

## Quick Start

### CSS Custom Properties

```css
:root {
  /* Colors */
  --color-void-black: #000000;
  --color-ghost-white: #ffffff;
  --color-ash-border: #4d4d4d;
  --color-smoke: #808080;
  --color-fog: #999999;
  --color-pale-mist: #c6c6c6;
  --color-dusk-violet: #343755;

  /* Typography — Font Families */
  --font-nbarchitekt: 'nbarchitekt', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-times: 'Times', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-arial: 'Arial', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;

  /* Typography — Scale */
  --text-caption: 10px;
  --leading-caption: 1.5;
  --text-body-sm: 12px;
  --leading-body-sm: 1.5;
  --text-body: 14px;
  --leading-body: 1.5;

  /* Typography — Weights */
  --font-weight-regular: 400;
  --font-weight-bold: 700;

  /* Spacing */
  --spacing-4: 4px;
  --spacing-6: 6px;
  --spacing-12: 12px;
  --spacing-13: 13px;
  --spacing-14: 14px;
  --spacing-16: 16px;
  --spacing-18: 18px;
  --spacing-28: 28px;

  /* Layout */
  --section-gap: 48px;
  --card-padding: 28px;
  --element-gap: 6px;

  /* Border Radius */
  --radius-md: 5px;
  --radius-xl: 12px;
  --radius-full: 500px;

  /* Named Radii */
  --radius-tags: 500px;
  --radius-cards: 12px;
  --radius-inputs: 5px;
  --radius-buttons-pill: 500px;
  --radius-buttons-ghost: 5px;

  /* Surfaces */
  --surface-void-canvas: #000000;
  --surface-translucent-overlay: #00000080;
  --surface-dusk-violet-surface: #343755;
  --surface-frosted-glass: #ffffff1a;
}
```

### Tailwind v4

```css
@theme {
  /* Colors */
  --color-void-black: #000000;
  --color-ghost-white: #ffffff;
  --color-ash-border: #4d4d4d;
  --color-smoke: #808080;
  --color-fog: #999999;
  --color-pale-mist: #c6c6c6;
  --color-dusk-violet: #343755;

  /* Typography */
  --font-nbarchitekt: 'nbarchitekt', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-times: 'Times', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-arial: 'Arial', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;

  /* Typography — Scale */
  --text-caption: 10px;
  --leading-caption: 1.5;
  --text-body-sm: 12px;
  --leading-body-sm: 1.5;
  --text-body: 14px;
  --leading-body: 1.5;

  /* Spacing */
  --spacing-4: 4px;
  --spacing-6: 6px;
  --spacing-12: 12px;
  --spacing-13: 13px;
  --spacing-14: 14px;
  --spacing-16: 16px;
  --spacing-18: 18px;
  --spacing-28: 28px;

  /* Border Radius */
  --radius-md: 5px;
  --radius-xl: 12px;
  --radius-full: 500px;
}
```
