# Third-party notices

Frame Assistant's own code and artwork are MIT licensed (see `LICENSE`). It
depends on the packages below, which are installed from npm and are not copied
into this repository. Each keeps its own license, found in its folder under
`node_modules/`.

| Package | Used for | License |
| --- | --- | --- |
| `@motion-canvas/core`, `2d`, `ui`, `vite-plugin`, `ffmpeg` 3.17.2 | Rendering, editor, export | MIT, © 2022 motion-canvas |
| `@fontsource/baloo-2` | Typeface | SIL OFL 1.1, © 2019 The Baloo 2 Project Authors |
| `vite`, `vitest`, `tsx` | Dev server, tests, scripts | MIT |
| `typescript`, `puppeteer-core` | Type checking, driving the local browser | Apache-2.0 |
| `kokoro-js` 1.2.1, with its voice files | Running the voice model | Apache-2.0 |
| `@huggingface/transformers` 3.8.1 (via `kokoro-js`) | Model loading | Apache-2.0 |
| `phonemizer` 1.2.1 (direct, and via `kokoro-js`) | Pronunciation, for Kokoro and for mouth shapes | Apache-2.0; contains eSpeak NG, see below |
| `onnxruntime-node` 1.21.0 (via `transformers`) | Running the model on the processor | MIT |
| `sharp` 0.34.5 (via `transformers`; not used here) | Images | Apache-2.0; its Windows binary also contains LGPL-3.0-or-later parts |
| `fluent-ffmpeg` (via the exporter) | FFmpeg wrapper | MIT |
| `@ffmpeg-installer/*`, `@ffprobe-installer/*` (via the exporter) | FFmpeg binaries | LGPL-2.1 wrappers; the Windows binaries are GPL-3.0 |

The FFmpeg binaries run as separate programs. If you redistribute
`node_modules`, or bundle the binaries in an installer, the GPL applies to them.

`phonemizer` is labelled Apache-2.0, but it contains a compiled copy of
[eSpeak NG](https://github.com/espeak-ng/espeak-ng) and its language data. That
project is GPL-3.0-or-later, which the files in `phonemizer` do not mention.
The same caution applies if you redistribute it. It does not affect the videos
you make.

## Voice models

`npm run voice:setup` installs the following in `.voice-env/` and `models/`. None
of it is copied into this repository. Exact versions are in `voice/requirements.txt`.

| Component | Used for | License |
| --- | --- | --- |
| [Chatterbox](https://github.com/resemble-ai/chatterbox) and the [Chatterbox Nano](https://huggingface.co/ResembleAI/chatterbox-nano) weights | Speaking the script | MIT, © 2025 Resemble AI |
| [Perth](https://github.com/resemble-ai/Perth) | Resemble AI's watermark, applied to all Chatterbox speech | MIT, © Resemble AI |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) and its `small.en` model | Checking and timing the speech | MIT |
| [PyTorch](https://github.com/pytorch/pytorch) | Running Chatterbox | BSD-3-Clause |
| [uv](https://github.com/astral-sh/uv) | Installing Python and the packages | MIT or Apache-2.0 |

Other Python packages keep their own licenses, found beside each one in
`.voice-env/venv/Lib/site-packages/`.

Using a Kokoro voice for the first time downloads
[Kokoro 82M v1.0](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad, in the
[ONNX version with word timings](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped)
published by onnx-community. Both are Apache-2.0. The model is pinned to one
revision, checked against its published checksum, and not copied into this
repository.

## Motion Canvas license

    MIT License

    Copyright (c) 2022 motion-canvas

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
