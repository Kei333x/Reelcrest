# Third-party notices

Reelcrest itself is released under the [MIT License](LICENSE). It depends on, and its installer bundles,
third-party software. This file lists what is involved and where the licenses can be found.

## Programs bundled with the installer

These are separate executables that Reelcrest starts as child processes. They are not linked into Reelcrest,
they are not stored in this repository, and each one stays under its own license. The exact versions,
download URLs and checksums are pinned in [`src-tauri/sidecars.lock.json`](src-tauri/sidecars.lock.json) and
fetched by [`scripts/fetch-sidecars.ps1`](scripts/fetch-sidecars.ps1).

| Program | Used for | License | Source |
|---|---|---|---|
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) | Reading video pages and downloading media | The Unlicense for yt-dlp's own code. The official Windows executable bundles third-party components under other licenses, including GPLv3+, so the executable as a whole is distributed under GPLv3+. Texts: [`licenses/yt-dlp-LICENSE.txt`](licenses/yt-dlp-LICENSE.txt), [`licenses/yt-dlp-THIRD_PARTY_LICENSES.txt`](licenses/yt-dlp-THIRD_PARTY_LICENSES.txt). | `https://github.com/yt-dlp/yt-dlp/tree/<tag>` |
| [FFmpeg](https://ffmpeg.org) (`ffmpeg`, `ffprobe` and their DLLs), with LAME, Opus, Ogg, Vorbis, dav1d and zlib | Merging, converting and inspecting media | GNU LGPL version 2.1 or later; LAME is under the LGPL too, the other libraries under BSD-style licenses. Texts: `LICENSE.txt` and `LIBRARIES-LICENSES.txt`, installed next to the binaries. | Built from the official source releases by [`scripts/build-ffmpeg.ps1`](scripts/build-ffmpeg.ps1); the sources are attached to the release |
| [Deno](https://deno.com) | JavaScript runtime required by yt-dlp for some sites | MIT. Texts: [`licenses/deno-LICENSE.md`](licenses/deno-LICENSE.md) and, for the crates compiled into it (permissive, a few MPL-2.0), [`licenses/deno-THIRD_PARTY_LICENSES.txt`](licenses/deno-THIRD_PARTY_LICENSES.txt). | `https://github.com/denoland/deno/tree/<tag>` |

The versions and tags to put in those links are the ones in `src-tauri/sidecars.lock.json`. The texts in `licenses/`
belong to the pinned versions: after `scripts/fetch-sidecars.ps1 -Update` changes the pins, refresh them and regenerate
the others with `node scripts/gen-source-offer.mjs` and `node scripts/gen-deno-licenses.mjs <deno source folder>` (the
unpacked source of the pinned Deno version).

FFmpeg's DLLs sit next to `ffmpeg.exe` in the installation folder and can be replaced with a compatible build of your own.
The build is reproducible: the same recipe gives the same files.

FFmpeg is a trademark of Fabrice Bellard, originator of the FFmpeg project. Reelcrest is not affiliated with or
endorsed by the FFmpeg, yt-dlp or Deno projects.

### If you redistribute an installer

Building Reelcrest for yourself needs nothing more. If you publish an installer, you are redistributing the programs
above and must comply with their licenses. The installer built from this repository ships `LICENSE`, this file,
everything in `licenses/` and the license texts of FFmpeg.

What remains your responsibility is the source of the copyleft parts: the yt-dlp executable (GPL, with mutagen and the
PyInstaller bootloader inside), FFmpeg and LAME (LGPL) and the MPL crates in Deno. Offer it next to the installer, for
as long as you offer the installer. Each Reelcrest release has two archives with it, which you can pass on. If you change
the FFmpeg recipe, `scripts/build-ffmpeg.ps1` writes the matching source archive. A modified version also needs its own
name and icon: see [BRAND.md](BRAND.md).

## Font

The titles use "Reelcrest Display" (`src/assets/reelcrest-display.woff`), a renamed copy of
[Merriweather Sans](https://github.com/SorkinType/Merriweather-Sans) ExtraBold Italic with fewer characters. It is
under the SIL Open Font License 1.1, which reserves the original name for the original font. Text:
[`licenses/reelcrest-display-OFL.txt`](licenses/reelcrest-display-OFL.txt).

## Libraries compiled into Reelcrest

Reelcrest is built on [Tauri](https://tauri.app) (MIT or Apache-2.0), [React](https://react.dev) (MIT) and a
number of Rust crates and npm packages. All of them use permissive licenses (mostly MIT, Apache-2.0, BSD, ISC,
Zlib, Unicode-3.0) or the file-level copyleft MPL-2.0; none of them is under the GPL.

Their license texts and copyright notices are reproduced in
[`licenses/THIRD-PARTY-LIBRARIES.txt`](licenses/THIRD-PARTY-LIBRARIES.txt), which is generated from the lock
files and shipped with the installer. Regenerate it after changing dependencies:

```powershell
node scripts/gen-third-party-licenses.mjs
```

The MPL-2.0 crates (`cssparser`, `selectors`, `dtoa-short`, `option-ext` and their macros) are used unmodified;
their source is available from the repositories listed in that file.

## Test data

The files under `tests/fixtures/` are trimmed and sanitized samples of the output that yt-dlp and ffprobe
produce for publicly available videos. They contain no media, only metadata needed by the parser tests.
