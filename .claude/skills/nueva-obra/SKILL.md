---
name: nueva-obra
description: Pasos para añadir una obra nueva al portfolio, generar sus imágenes optimizadas con tools/optimize-images.py o preparar los picos de una pista de audio nueva.
---

# Añadir una obra, imágenes o audio

## Añadir una obra nueva

1. Copiar `content/works/_plantilla.html` a `content/works/<id>.html` (id en minúsculas con guiones) y seguir las instrucciones de su comentario.
2. Poner los originales en `img/portfolio/` (y la imagen de la miniatura en `img/gallery/`) y generar las copias con `tools/optimize-images.py --add` (ver abajo).
3. Añadir los textos en los tres JSON, bajo `works` → `<clave>` (`title`, `text-1`, …).
4. Añadir la tarjeta al principio de la rejilla de `content/portfolio.html` (las obras van de la más reciente a la más antigua).
5. Actualizar los enlaces "anterior / siguiente" de las obras vecinas.
6. Añadir la URL de la obra a `sitemap.xml`.
7. Probar en local en los tres idiomas.

## Imágenes optimizadas

`tools/optimize-images.py` (necesita `sips` de macOS y `cwebp`, `brew install webp`):

- Convierte todo a sRGB.
- **Imágenes:** WebP a 800, 1400, 2000 y 2560 px (solo los anchos menores que el original, más el ancho original hasta 2560).
- **Miniaturas** (claves que empiezan por `thumb-`): recorte cuadrado centrado, WebP a 400, 800 y 1200 px.
- **Respaldo:** un JPEG a 800 px.
- **Calidad:** WebP 92 con `-sharp_yuv`, JPEG 90. No bajarla.

```bash
python3 tools/optimize-images.py                       # regenerar todo
python3 tools/optimize-images.py ayeres-1 thumb-mute   # regenerar algunas
python3 tools/optimize-images.py --add nombre img/portfolio/nombre.jpg        # imagen nueva
python3 tools/optimize-images.py --add thumb-nombre img/gallery/nombre.jpg    # miniatura nueva
```

`--add` con una clave que ya existe la sobrescribe; los archivos de anchos antiguos quedan huérfanos en `img/opt/` y solo se borran con confirmación.

Al terminar imprime el `srcset`, el `src` y el `width`/`height` de cada entrada, listos para pegar en el HTML. `sizes` habituales:

- imagen de una obra: `(min-width: 82.5em) 1224px, 92vw`;
- miniatura de `portfolio.html` (2 por fila desde tablet): `(min-width: 82.5em) 588px, (min-width: 37.5em) 46vw, 92vw`. En Retina la tarjeta pide unos 1176 px: la fuente de una miniatura nueva debería medir al menos eso en su lado menor.

## Audio

Picos para pistas nuevas (con [audiowaveform](https://github.com/bbc/audiowaveform)):

```bash
audiowaveform -i pista.mp3 -o pista.json --pixels-per-second 20 --bits 8
```

Cada pista se inserta como `<div class="player" data-src="/audio/x.mp3" data-peaks="/audio/x.json">`.
