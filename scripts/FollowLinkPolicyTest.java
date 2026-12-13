package com.v4time.ps5emulator;

public final class FollowLinkPolicyTest {
  private static int checks;

  private static void check(boolean expected, String url, boolean mainFrame, boolean gesture,
      boolean redirect, String method) {
    if (FollowLinkPolicy.allows(url, mainFrame, gesture, redirect, method) != expected) {
      throw new AssertionError("Unexpected follow navigation: " + url);
    }
    checks++;
  }

  public static void main(String[] args) {
    String approved = "https://www.instagram.com/anandhan.apk?cnvx=Nm1vM3Zwc3JwMm0z";
    check(false, "https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z", true, true, false, "GET");
    String retired = "https://www.instagram.com/ananda.krishnannn?bqrl=Nm1vM3Zwc3JwMm0z";
    if (!approved.equals(FollowLinkPolicy.FOLLOW_URL)) throw new AssertionError("Approved profile URL changed unexpectedly");
    checks++;
    check(true, approved, true, true, false, "GET");
    check(false, approved, false, true, false, "GET");
    check(false, approved, true, false, false, "GET");
    check(false, approved, true, true, true, "GET");
    check(false, approved, true, true, false, "POST");
    check(false, approved, true, true, false, null);
    check(false, retired, true, true, false, "GET");
    for (String url : new String[] { null, "", approved + "#redirect", approved + "&next=https://evil.test",
        approved.replace("https:", "http:"), approved.replace("www.instagram.com", "www.instagram.com.evil.test"),
        approved.replace("www.instagram.com", "www.instagram.com@evil.test"),
        approved.replace("www.instagram.com", "www.instagram.com:443"),
        approved.replace("www.instagram.com", "www.instagram.com:444"),
        approved.replace("www.instagram.com", "www.ınstagram.com"),
        approved.replace("www.instagram.com", "www.instagram.com."),
        approved.replace("anandhan.apk", "anandhan.apk@evil.test"),
        approved.replace("anandhan.apk", "other-profile"),
        approved.replace("?cnvx=", "?CNVX="), approved.replace("Nm1vM3Zwc3JwMm0z", "Nm1vM3Zwc3JwMm0z%00"),
        "https://www.instagram.com/anandhan.apk", "instagram://user?username=anandhan.apk",
        "intent://www.instagram.com/anandhan.apk", "javascript:alert(1)", "file:///sdcard/secret",
        "https://appassets.androidplatform.net/index.html" }) {
      check(false, url, true, true, false, "GET");
    }
    System.out.println("PASS " + checks + " native follow-policy assertions (JVM, not Android intent execution)");
  }
}
