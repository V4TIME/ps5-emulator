package com.v4time.ps5emulator;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Arrays;

public final class AssetRangeTest {
  private static int checks;

  private static void check(boolean ok) {
    checks++;
    if (!ok) throw new AssertionError("Failed check " + checks);
  }

  private static void range(String header, long start, long end) {
    AssetRange range = AssetRange.parse(header, 100);
    check(range.start == start && range.end == end);
  }

  public static void main(String[] args) throws Exception {
    range("bytes=0-0", 0, 0);
    range("bytes=5-9", 5, 9);
    range("bytes=90-", 90, 99);
    range("bytes=-5", 95, 99);
    range("bytes=-200", 0, 99);
    range("bytes=99-200", 99, 99);
    range(" BYTES=1-2 ", 1, 2);
    for (String invalid : new String[] {"bytes=100-", "bytes=20-10", "bytes=-0",
        "bytes=-", "bytes=abc-2", "bytes=0-1,3-4", "bytes=1-2-3", "items=0-1",
        "bytes=+1-2", "bytes=9999999999999999999999-"}) {
      try {
        AssetRange.parse(invalid, 100);
        throw new AssertionError("Accepted invalid range: " + invalid);
      } catch (IllegalArgumentException expected) { checks++; }
    }
    try {
      AssetRange.parse("bytes=0-", 0);
      throw new AssertionError("Accepted empty asset");
    } catch (IllegalArgumentException expected) { checks++; }

    byte[] bytes = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9};
    boolean[] closed = {false};
    ByteArrayInputStream input = new ByteArrayInputStream(bytes) {
      @Override public void close() { closed[0] = true; }
    };
    try (AssetRange.LimitedStream stream = new AssetRange.LimitedStream(input, 5)) {
      check(stream.available() == 5);
      check(stream.read() == 0);
      check(stream.available() == 4);
      byte[] buffer = new byte[10];
      check(stream.read(buffer, 0, 2) == 2 && buffer[0] == 1 && buffer[1] == 2);
      check(stream.skip(-1) == 0);
      check(stream.skip(1) == 1);
      check(stream.available() == 1);
      check(Arrays.equals(stream.readAllBytes(), new byte[] {4}));
      check(stream.read() == -1);
      check(stream.read(buffer, 0, 0) == 0);
      check(stream.skip(20) == 0);
      check(!stream.markSupported());
      try { stream.reset(); throw new AssertionError("Allowed reset"); }
      catch (IOException expected) { checks++; }
      try { stream.read(buffer, -1, 0); throw new AssertionError("Invalid offset"); }
      catch (IndexOutOfBoundsException expected) { checks++; }
    }
    check(closed[0]);
    try (AssetRange.LimitedStream stream = new AssetRange.LimitedStream(new ByteArrayInputStream(bytes), 3)) {
      check(stream.skip(20) == 3);
      check(stream.read() == -1);
    }
    System.out.println("PASS " + checks + " native range/stream assertions");
  }
}
