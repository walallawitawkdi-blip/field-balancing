# Photo reader files

Copied unchanged from npm so the app can read analyzer photos on the phone, offline:

- `tesseract.esm.min.js`, `worker.min.js` – tesseract.js 7.0.0 (Apache License 2.0, see `LICENSE-tesseract.js.md`)
- `core/*.wasm.js` – tesseract.js-core 7.0.0, the Tesseract OCR engine compiled to WebAssembly, LSTM-only builds (Apache License 2.0, see `LICENSE-tesseract.js-core`)
- `lang/eng.traineddata.gz` – English model `4.0.0_best_int` from `@tesseract.js-data/eng` 1.0.0 (tessdata, Apache License 2.0)

Upstream: https://github.com/naptha/tesseract.js and https://github.com/tesseract-ocr/tesseract
