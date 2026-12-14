# Carrusel 3D - 1

Plantilla de carrusel 3D tipo coverflow, hecha con HTML, CSS y JavaScript propios y GSAP core (copiado dentro, sin CDN y sin plugins). Para Claude Code de Visual Studio: lee este archivo antes de tocar la plantilla.

## Qué hace
- Tarjetas verticales en perspectiva: la central de frente y más grande, las laterales giradas, más pequeñas y oscurecidas según su distancia. Hueco igual entre todas.
- Al avanzar, todas giran una posición. La tarjeta que sale se desliza hacia dentro, gira y se desvanece bajo su vecina, y reaparece por el otro lado.
- El título y el texto van centrados en la tarjeta central y pueden ser más anchos que ella.
- La tarjeta central se inclina con el ratón (solo escritorio con ratón).
- Autoplay con barra de tiempo a todo el ancho, en el borde inferior. Flechas fuera de las tarjetas exteriores. Teclado (flechas izquierda y derecha) y deslizar con el dedo.
- Botón de pausa solo para teclado y lectores de pantalla: no se ve hasta recibir el foco con Tab (obligatorio por accesibilidad si hay autoplay).
- Se pausa con el ratón encima, con el foco de teclado, con la pestaña oculta y fuera de pantalla. Con `prefers-reduced-motion` no hay animación ni autoplay.
- Solo anima `transform` y `opacity`.

## Cómo está marcado
- `data-slot="..."`: hueco de contenido real (`foto`, `titulo`, `texto`, `eyebrow`, `titulo-seccion`, `fondo`).
- `data-placeholder`: contenido de ejemplo inventado ("Tarjeta 1", fotos y fondos SVG). **Hay que sustituirlo**; al hacerlo se quita este atributo. Si queda alguno al entregar, avisar.
- `<!-- ▶ ... -->`: comentarios con instrucciones. Se borran al terminar.
- `data-cov-*`: ganchos del JS. **No renombrar ni quitar.**

## Qué se reemplaza (solo en `index.html`)
1. Fotos de las tarjetas: `img/tarjeta-N.svg` por fotos reales `.webp` o `.avif` verticales 9:14 (ej. 900x1400), con `width`/`height` reales y `alt` descriptivo.
2. `<h3 data-slot="titulo">` y `<p data-slot="texto">` de cada tarjeta.
3. `eyebrow` y `titulo-seccion` del encabezado (o borrar el `<header>`).
4. `<title>`, `<meta name="description">`, `<html lang>`.
5. Paleta y fuente: variables `:root` y `@font-face` de `css/styles.css` (valores de ejemplo, salen de la dirección de arte de la marca).
6. Fondos (opcional, ver abajo): `data-bg` de cada `<li>`.

**Peso máximo de CUALQUIER imagen (fotos de tarjeta y fondos): 80 KB.**

## Orden y número de tarjetas
- El orden del HTML es el del carrusel. La primera tarjeta aparece en el centro al cargar; la 2, 3, 4… van a su derecha; las últimas quedan a su izquierda (la última, junto a la central). Es un bucle sin fin.
- Mínimo **9 tarjetas** (con 7 visibles en pantallas muy grandes hacen falta 9 para que el giro no parpadee). Para añadir una, copiar un `<li class="cov__panel">` completo.

## Tarjetas visibles según el ancho de pantalla
| Ancho | Tarjetas |
|---|---|
| menos de 700 px (celular) | 1 |
| 700 a 1099 px (tablet) | 3 |
| 1100 a 1920 px (escritorio) | 5 |
| más de 1920 px | 7 |

Siempre hay margen lateral y las flechas quedan dentro de la pantalla. Los cortes están en **dos sitios que hay que mantener iguales**: los `@media` de `--pw` en `css/styles.css` y las condiciones de `gsap.matchMedia()` en `js/main.js`.

## Fondo opcional
- Interruptor: `data-fondo="on"` u `"off"` en la `<section>`.
- `off`: el carrusel no pone fondo propio (es transparente y se ve el de la web) y no se descarga ningún fondo.
- `on`: cada tarjeta lleva su fondo en el atributo `data-bg` del `<li>` (imagen 16:9, 1920x1080, `.webp` o `.avif`). Al cambiar la tarjeta central, el fondo nuevo entra con un pequeño desplazamiento hacia la izquierda (hacia la derecha si se retrocede) mientras se funde con el anterior. Una tarjeta sin `data-bg` deja el fondo vacío.
- Sin capa oscura encima: todo debe verse claro.

## Ajustes (en `js/main.js`, al inicio)
- `data-autoplay="4500"` en la `<section>`: milisegundos entre cambios; `0` apaga el autoplay y desactiva la pausa.
- `POSES`: escala, giro, profundidad y oscurecimiento por posición. `GAP`: hueco entre tarjetas. `DUR`: duración del giro.
- `TILT_SIDE` (lados, 22°) y `TILT_UPDOWN` (arriba y abajo, 8°): inclinación con el ratón; 0 la apaga.
- `BG_SHIFT`: desplazamiento del fondo (2,2% de su ancho).
- Altura de la sección: `--cov-h` en el CSS (`100svh` por defecto, para que la barra de tiempo quede en el borde inferior de la pantalla). Cambiarla si se integra en una web con otro diseño.

## Qué NO incluye
Es solo el componente. Preloader, banner de cookies, SEO, fuentes de la marca y demás van en la web que lo integre, según el CLAUDE.md general. Sin JS se ve como una lista con scroll horizontal.

## Cómo verlo
Abrir `index.html` con Laragon (`http://localhost`). Todas las rutas son relativas.

## Estado
Versión 1, revisada por Ernesto el 2026-12-14 ("me parece bien por ahora"). Medida en anchos de 360 a 3440 px y capturas de 390, 717, 1366, 1440 y 1920 px. No probada en un celular o una tablet reales.
