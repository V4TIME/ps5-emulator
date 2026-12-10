package com.v4time.ps5emulator;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;

/** The asset loader's single-byte-range logic, independent of Android for testing. */
final class AssetRange {
  final long start;
  final long end;

  private AssetRange(long start, long end) {
    this.start = start;
    this.end = end;
  }

  static AssetRange parse(String header, long length) {
    String value = header.trim();
    if (length <= 0 || !value.matches("(?i)bytes=[0-9]*-[0-9]*")) {
      throw new IllegalArgumentException("Unsupported or unsatisfiable byte range");
    }
    String[] parts = value.substring(6).split("-", -1);
    if (parts[0].isEmpty()) {
      long suffix = Long.parseLong(parts[1]);
      if (suffix <= 0) throw new IllegalArgumentException("Empty suffix range");
      return new AssetRange(Math.max(0, length - suffix), length - 1);
    }
    long start = Long.parseLong(parts[0]);
    long end = parts[1].isEmpty() ? length - 1 : Long.parseLong(parts[1]);
    if (start >= length || end < start) throw new IllegalArgumentException("Range outside asset");
    return new AssetRange(start, Math.min(end, length - 1));
  }

  static final class LimitedStream extends FilterInputStream {
    private long remaining;

    LimitedStream(InputStream stream, long limit) {
      super(stream);
      if (limit < 0) throw new IllegalArgumentException("Negative limit");
      remaining = limit;
    }

    @Override
    public int read() throws IOException {
      if (remaining <= 0) return -1;
      int value = in.read();
      if (value >= 0) remaining--;
      return value;
    }

    @Override
    public int read(byte[] buffer, int offset, int length) throws IOException {
      if (offset < 0 || length < 0 || length > buffer.length - offset) {
        throw new IndexOutOfBoundsException();
      }
      if (length == 0) return 0;
      if (remaining <= 0) return -1;
      int count = in.read(buffer, offset, (int) Math.min(length, remaining));
      if (count > 0) remaining -= count;
      return count;
    }

    @Override
    public long skip(long count) throws IOException {
      if (count <= 0) return 0;
      long skipped = in.skip(Math.min(count, remaining));
      remaining -= skipped;
      return skipped;
    }

    @Override
    public int available() throws IOException {
      return (int) Math.min(in.available(), remaining);
    }

    @Override
    public boolean markSupported() { return false; }

    @Override
    public void mark(int readLimit) { }

    @Override
    public void reset() throws IOException { throw new IOException("Range cannot be reset"); }
  }
}
