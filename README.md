# Limpede

A free image enhancer and photo editor that runs in your browser. No account, no watermark, no daily limit, and your pictures are never uploaded.

**Try it: [limpede-image-editor.netlify.app](https://limpede-image-editor.netlify.app)**

![The Limpede editor with a flower photo open](img/screenshot.jpg)

## Why I made it

I wanted to turn small pictures into wallpapers, and I kept finding tools that ask for money, an account, or stop after a few images. So I made one that doesn't.

## What it does

**Editor**
- Enlarges pictures up to 8× with AI, or to the exact size of your screen
- Removes the background
- Erases objects you paint over
- Adjustments, filters, crop, text and drawing

**Converter**
- Images to PDF, PDF to images, merge PDFs, extract PDF pages
- Change format (including iPhone HEIC), compress, resize
- Enhance or cut out many pictures at once
- Copy text out of an image (English, Romanian, Russian)
- Make website icons from a logo

## How it works

The AI models run on your own device with ONNX Runtime Web. They use the graphics card when the browser allows it, and the processor when it doesn't. After the first use, the site also opens offline.

| Task | Model |
| --- | --- |
| Enlarge | Real-ESRGAN |
| Remove background | IS-Net |
| Erase | MI-GAN |
| Read text | Tesseract |

The AI adds detail that looks plausible, so tiny faces and unreadable text can come out wrong.

## Run it yourself

Download the code (**Code**, then **Download ZIP**), extract it and open `index.html` in Chrome or Edge. There is nothing to install.

## Folders

| Path | What is inside |
| --- | --- |
| `src/` | The app's source code, split by feature |
| `js/` | The same code bundled into one file, which the site loads |
| `models/` | AI models and sample photos, packed as text |
| `lib/` | Open-source libraries |
| `_headers` | Security rules for Netlify |

## How it was made

The idea, the features and the design choices are mine. The code was written with AI (Claude), and I reviewed each version, asked for changes and published the site.

## Credits

Limpede uses open-source models and libraries, each under its own license. The full list is in [LICENSES.txt](LICENSES.txt). The flower photo in the screenshot is by [vultilion](https://www.flickr.com/photos/vultilion/6056698931/), CC BY 2.0.
