# Third-party components

The original archive bundles the following OCR components without a build step:

- Tesseract.js 5.1.1 (version identified from the bundled JavaScript), including its worker: https://github.com/naptha/tesseract.js/tree/v5.1.1
- Tesseract.js-core, LSTM and SIMD LSTM WebAssembly JavaScript bundles: https://github.com/naptha/tesseract.js-core
- Tesseract trained language data (English, Russian, Slovak and Ukrainian): https://github.com/tesseract-ocr/tessdata

The supplied Apache 2.0 license texts for Tesseract.js and Tesseract.js-core are retained in `lib/tesseract/`. The exact core build, origins/version of the language files and complete bundled dependency notices have not been independently verified. Confirm upstream versions, original distribution hashes and required notices before public redistribution or if Mozilla requests them.

The application source has not been assigned a new license by this packaging step.
