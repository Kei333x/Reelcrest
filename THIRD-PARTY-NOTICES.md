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
| [FFmpeg](https://ffmpeg.org) (`ffmpeg`, `ffprobe` and their DLLs) | Merging, converting and inspecting media | GNU LGPL version 3 (the `lgpl-shared` build from FFmpeg-Builds/FFmpeg-Builds). Text: the `LICENSE.txt` from the build archive, installed next to the binaries. | `https://github.com/FFmpeg/FFmpeg/commit/<commit>` (the commit is the suffix of the pinned version), build scripts at `https://github.com/FFmpeg-Builds/FFmpeg-Builds/tree/<tag>` |
| [Deno](https://deno.com) | JavaScript runtime required by yt-dlp for some sites | MIT. Text: [`licenses/deno-LICENSE.md`](licenses/deno-LICENSE.md). | `https://github.com/denoland/deno/tree/<tag>` |

The versions, tags and commits to put in those links are the ones in `src-tauri/sidecars.lock.json`. The texts
in `licenses/` belong to the pinned versions: after `scripts/fetch-sidecars.ps1 -Update` changes the pins,
refresh them and regenerate `licenses/SOURCES.md` with `node scripts/gen-source-offer.mjs`.

FFmpeg is installed as a shared build: its DLLs sit next to `ffmpeg.exe` in the installation folder and can be
replaced with a compatible build of your own.

FFmpeg is a trademark of Fabrice Bellard, originator of the FFmpeg project. Reelcrest is not affiliated with or
endorsed by the FFmpeg, yt-dlp or Deno projects.

### If you redistribute an installer

Building Reelcrest for yourself needs nothing more. If you publish an installer, you are redistributing the
programs above and must comply with their licenses. The installer built from this repository ships `LICENSE`,
this file, everything in `licenses/` and FFmpeg's `LICENSE.txt`.

The libraries built into the FFmpeg DLLs (LAME, Opus, libvpx, dav1d and others; run `ffmpeg -buildconf` for the
list) have their own licenses, collected in
[`licenses/ffmpeg-libraries-LICENSES.txt`](licenses/ffmpeg-libraries-LICENSES.txt) for the pinned build. For the LGPL
ones you must offer the sources too: take them from the commits pinned in the FFmpeg-Builds scripts. One of them,
zvbi, is distributed as LGPL but has two source files with a GPL-2.0-only notice (`src/packet-830.c`, `src/pdc.c`).

What also remains your responsibility is the source of the GPL and LGPL components (the yt-dlp executable and
FFmpeg). Both licenses let you satisfy this by offering the corresponding source from a network location next
to the binaries. `licenses/SOURCES.md` (bundled in the installer, generated from the pinned versions) lists the
exact upstream source locations. They are upstream URLs that may disappear, so archive copies of those sources
and build scripts and offer them next to the installer for as long as you offer the installer.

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
