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
| `fluent-ffmpeg` (via the exporter) | FFmpeg wrapper | MIT |
| `@ffmpeg-installer/*`, `@ffprobe-installer/*` (via the exporter) | FFmpeg binaries | LGPL-2.1 wrappers; the Windows binaries are GPL-3.0 |

The FFmpeg binaries run as separate programs. If you redistribute
`node_modules`, or bundle the binaries in an installer, the GPL applies to them.

The narration in the sample video was spoken by a voice included with Windows.
Microsoft's terms cover those voices, so check them before using one in
commercial work, or record your own voice.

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
