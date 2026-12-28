#!/bin/bash
# Runs inside the container (see Dockerfile). The libraries are linked statically into the FFmpeg DLLs.
set -euo pipefail
export SOURCE_DATE_EPOCH=1735689600 # fixed: the same sources give the same files
host=x86_64-w64-mingw32
prefix=/deps
jobs=$(nproc)
export PKG_CONFIG_LIBDIR=$prefix/lib/pkgconfig
export CFLAGS="-O2 -ffile-prefix-map=/work=." CXXFLAGS="-O2 -ffile-prefix-map=/work=."

mkdir -p /work "$prefix" /out/bin
for archive in /sources/*.tar.*; do tar xf "$archive" -C /work; done
cd /work

license() { printf '\n==================== %s ====================\n\n' "$1" && cat "$2"; } >> /out/LIBRARIES-LICENSES.txt
autotools() {
  local dir=$1
  shift
  (cd "$dir" && ./configure --host=$host --prefix="$prefix" --disable-shared --enable-static "$@" && make -j"$jobs" && make install)
}

(cd zlib-* && make -f win32/Makefile.gcc -j"$jobs" PREFIX=$host- libz.a &&
  make -f win32/Makefile.gcc install PREFIX=$host- INCLUDE_PATH=$prefix/include LIBRARY_PATH=$prefix/lib BINARY_PATH=$prefix/bin)
license zlib zlib-*/LICENSE

autotools lame-* --disable-frontend --disable-decoder --disable-gtktest --enable-nasm
license lame lame-*/COPYING

autotools libogg-*
license ogg libogg-*/COPYING

autotools libvorbis-* --disable-examples --disable-docs --with-ogg="$prefix"
license vorbis libvorbis-*/COPYING

autotools opus-* --disable-doc --disable-extra-programs
license opus opus-*/COPYING

cat > cross.ini <<INI
[binaries]
c = '$host-gcc'
cpp = '$host-g++'
ar = '$host-ar'
strip = '$host-strip'
windres = '$host-windres'
pkg-config = 'pkg-config'
[host_machine]
system = 'windows'
cpu_family = 'x86_64'
cpu = 'x86_64'
endian = 'little'
INI
meson setup dav1d-build dav1d-*/ --cross-file cross.ini --prefix="$prefix" --libdir=lib --buildtype=release \
  --default-library=static -Denable_tools=false -Denable_tests=false
ninja -C dav1d-build install
license dav1d dav1d-*/COPYING

# No --enable-gpl, --enable-version3 or --enable-nonfree: the result is LGPL 2.1 or later.
# --disable-autodetect: only the libraries named here get in.
(cd ffmpeg-* && ./configure --prefix=/ffmpeg --cross-prefix=$host- --arch=x86_64 --target-os=mingw32 \
  --pkg-config=pkg-config --pkg-config-flags=--static --extra-cflags="-I$prefix/include -ffile-prefix-map=/work=." \
  --extra-ldflags="-L$prefix/lib -static-libgcc" \
  --enable-shared --disable-static --disable-debug --disable-doc --disable-ffplay --disable-avdevice \
  --disable-autodetect --enable-w32threads --enable-schannel --enable-zlib \
  --enable-libmp3lame --enable-libopus --enable-libvorbis --enable-libdav1d &&
  make -j"$jobs" && make install)
cp /ffmpeg/bin/*.exe /ffmpeg/bin/*.dll /out/bin/
$host-strip /out/bin/*
cp ffmpeg-*/COPYING.LGPLv2.1 /out/LICENSE.txt
license ffmpeg ffmpeg-*/LICENSE.md
license mingw-w64 /usr/share/doc/mingw-w64-common/copyright
license gcc-runtime /usr/share/doc/gcc-mingw-w64-base/copyright

# Everything the programs load must be part of Windows or of this folder.
for file in /out/bin/*; do $host-objdump -p "$file" | sed -n 's|.*DLL Name: ||p'; done | sort -fu |
  grep -vixE '(av|sw)[a-z]+-[0-9]+\.dll|(msvcrt|kernel32|user32|shell32|ncrypt|bcrypt|ws2_32|secur32|crypt32|advapi32|ole32)\.dll' &&
  { echo "unexpected DLL needed" >&2; exit 1; }
exit 0
