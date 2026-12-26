# Papertrail · Coloring book proof

[Open the interactive sample](https://ravehorn.github.io/print-file-proof/)

Turn a fictional paid order into two downloadable print files. Choose a rocket color, enter a sample first name, and open **Inside** to flip through all 12 illustrations. The browser builds the first proof automatically. After an edit, choose **Build print files** and select either PDF row to download it.

- **Remove page 7** holds both files. **Restore page 7** runs the checks again.
- **Replay order** simulates a second payment notification. One sample order keeps one simulated print job.
- A changed design starts a new sample order when you build it. Reloading clears all order state.

This is a local simulation of the file assembly step in a Shopify, Customily and Lulu workflow. It uses no credentials, uploads or customer data. After the static site loads, all rendering, checks and PDF downloads happen in the tab. No store, payment system or print service is connected. Use a fictional name because it will appear on the files you save.

## What gets built

| Download | Geometry                                          | Artwork                                                                                        |
| -------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Cover    | One 17.25 × 11.25 inch landscape page             | Back on the left, front on the right, with 0.125 inch outer bleed for a saddle-stitched sample |
| Interior | Twelve 8.5 × 11 inch portrait pages without bleed | Numbered black-and-white coloring sheets, each personalized with the sample name               |

[The renderer](src/pdf.js) creates separate single-page PDFs in a deliberately shuffled sequence. It flattens the color cover into two RGB panels at approximately 300 ppi and packs each 2550 × 3300 pixel interior illustration into one-bit grayscale. The printed text is part of the artwork.

[The assembler](src/assembly.js) checks the order, numbered slots, PDF subject, page count, media and crop boxes, and rotation. It copies pages in numeric order and checks the resulting interior before enabling either download. A PDF subject helps catch accidental file swaps in this controlled sample. It cannot authenticate an external file.

This example does not validate print-provider acceptance. A live implementation needs a verified payment event, actual source files, a product-specific cover template, the provider’s file validation, protected storage and durable dispatch records. Check a physical proof before selling.

[The offline dispatch tests](fulfillment/) demonstrate a separate Python and SQLite approach to retries and ambiguous printer responses and are independent of the interactive sample.

## Run locally

Use Node.js 22.12 or newer and npm. The browser test uses an installed Google Chrome, or a Chromium executable selected via the `CHROME_PATH` environment variable.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run preview
```

`npm test` builds the static site, runs unit tests and opens the production build in headless Chrome. Playwright serves local files at an intercepted subdirectory URL. Unexpected requests fail the test. The browser checks the downloaded PDFs, compares changed artwork, exercises the recovery and replay controls, and saves proof files and screenshots in the ignored `.qa/` folder.

`npm run build` writes a self-contained `dist/` directory with relative asset paths for static hosting.

## Credits

The artwork and page layouts are specific to this sample. The fox portrait was generated with OpenAI image generation. [Credits and third-party notices](public/credits.txt) include the bundled DM Sans and Fredoka font licenses.

## Separate layout sample

[Compare the same A4 product sheet in four languages](https://ravehorn.github.io/print-file-proof/layout/). The Arabic page mirrors the table and diagram. Check the six measurements and the ST-03 code against the other editions. [The single HTML file](public/layout/index.html) contains the vector illustration, font notices and downloadable four-page PDF. It also works offline.

The product and the design brief are fictional. The design, code and example text were made with AI assistance. This is a layout exercise. A production job would use client-approved text and require a final language review.
