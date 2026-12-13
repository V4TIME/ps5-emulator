package com.v4time.ps5emulator;

final class FollowLinkPolicy {
  static final String FOLLOW_URL = "https://www.instagram.com/anandhan.apk?cnvx=Nm1vM3Zwc3JwMm0z";

  private FollowLinkPolicy() {}

  static boolean allows(String url, boolean mainFrame, boolean gesture, boolean redirect, String method) {
    return mainFrame && gesture && !redirect && "GET".equals(method) && FOLLOW_URL.equals(url);
  }
}
