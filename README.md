# ezequielabregu.net

Source code of [ezequielabregu.net](https://ezequielabregu.net), the website of Ezequiel Abregú: sound art, music, research and code.

A fully static site (HTML, CSS and plain JavaScript, no dependencies or build step), available in English, Spanish and German, and designed to be accessible (WCAG 2.2 AA). It is published with GitHub Pages from the `main` branch.

## Run it locally

The site loads its header, footer and translations with `fetch` and uses root-relative paths, so it must be served over HTTP from the repository root (opening the files with `file://` does not work):

```bash
git clone https://github.com/ezequielabregu/ezequielabregu-web.git
cd ezequielabregu-web
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Structure

| Path | Contents |
| --- | --- |
| `index.html` | Home page |
| `404.html` | Not-found page (served by GitHub Pages for any missing URL) |
| `sitemap.xml`, `robots.txt` | For search engines; add new pages to the sitemap |
| `content/` | Info, Works, Audio, Text and Links pages |
| `content/works/` | One page per work; `_plantilla.html` is the template for new ones |
| `components/` | Shared header and footer, injected by `js/site.js` |
| `css/site.css` | All styles |
| `js/site.js` | Translations, language menu, mobile menu, image viewer, audio players |
| `lang/{en,es,de}.json` | Translations (`data-translate="group:key"`) |
| `img/` | Original images (never modified) |
| `img/opt/` | Optimized copies served on the site, plus `manifest.json` |
| `audio/` | MP3 files and precomputed waveform peaks |
| `documents/` | PDFs of publications |
| `tools/optimize-images.py` | Generates `img/opt/` |

## Images

Every image is served from `img/opt/` as responsive WebP (with a JPEG fallback), generated from the originals at high quality: WebP q92, up to 2560 px wide, converted to sRGB. Work thumbnails are square crops.

Requires macOS `sips` and `cwebp` (`brew install webp`):

```bash
python3 tools/optimize-images.py                                        # regenerate everything
python3 tools/optimize-images.py --add my-image img/portfolio/my-image.jpg   # add a new image
python3 tools/optimize-images.py --add thumb-my-work img/gallery/my-work.jpg # add a works thumbnail
```

The script prints the `srcset`, `src`, `width` and `height` to paste into the HTML.

## Audio waveforms

The audio players draw precomputed peaks, generated with [audiowaveform](https://github.com/bbc/audiowaveform):

```bash
audiowaveform -i track.mp3 -o track.json --pixels-per-second 20 --bits 8
```

Add `--split-channels` to get one waveform per channel.

## Adding a work

1. Copy `content/works/_plantilla.html` to `content/works/<id>.html` and follow the notes inside it.
2. Put the originals in `img/portfolio/` and generate the copies with `tools/optimize-images.py --add`.
3. Add the texts to the three files in `lang/`.
4. Add a card at the top of `content/portfolio.html` and update the previous/next links of the neighbouring works.
5. Add the page's URL to `sitemap.xml`.

## To do

- [ ] Add the Sound Performance article to `text.html`

## License

This project is licensed under the terms of the [LICENSE](LICENSE) file (Apache 2.0).
