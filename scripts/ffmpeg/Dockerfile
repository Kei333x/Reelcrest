# Cross-compiles FFmpeg for Windows. Run by scripts/build-ffmpeg.ps1, which puts the verified sources in the context.
FROM debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979 AS build
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc-mingw-w64-x86-64-win32 g++-mingw-w64-x86-64-win32 mingw-w64-tools gcc libc6-dev \
    make meson ninja-build nasm pkg-config xz-utils bzip2 perl
COPY sources /sources
COPY build.sh /build.sh
RUN --network=none bash /build.sh

FROM scratch
COPY --from=build /out /
