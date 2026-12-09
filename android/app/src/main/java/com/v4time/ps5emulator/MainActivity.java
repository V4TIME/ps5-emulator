package com.v4time.ps5emulator;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
  // Everything is served from inside the APK. A stable HTTPS origin keeps
  // localStorage, media playback and the YouTube embed working without the
  // app depending on the GitHub Pages site.
  private static final String APP_HOST = "appassets.androidplatform.net";
  private static final String START_URL = "https://" + APP_HOST + "/index.html";
  private static final String APP_UA_TOKEN = "GTA6EmulatorApp/1.1";

  private WebView web;
  private FrameLayout root;
  private View customView;
  private WebChromeClient.CustomViewCallback customCallback;

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);

    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setDatabaseEnabled(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setLoadWithOverviewMode(true);
    settings.setUseWideViewPort(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    // Lets the web app hide "download the APK" controls once it is installed.
    settings.setUserAgentString(settings.getUserAgentString() + " " + APP_UA_TOKEN);

    web.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
      try {
        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
      } catch (Exception ignored) {
        // No browser installed; drop the download rather than crash.
      }
    });

    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public void onShowCustomView(View view, CustomViewCallback callback) {
        if (customView != null) {
          callback.onCustomViewHidden();
          return;
        }
        customView = view;
        customCallback = callback;
        root.addView(
            view,
            new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setVisibility(View.GONE);
        hideSystemBars();
      }

      @Override
      public void onHideCustomView() {
        exitFullscreen();
      }
    });

    web.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(
          WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (uri != null && APP_HOST.equals(uri.getHost())) {
          return serveAsset(uri, request.getRequestHeaders());
        }
        return super.shouldInterceptRequest(view, request);
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        // Load embedded content (the YouTube iframe) in place; only leave the
        // app for real external links such as the Instagram payoff.
        if (!request.isForMainFrame()) return false;
        Uri uri = request.getUrl();
        if (uri != null && APP_HOST.equals(uri.getHost())) return false;
        String host = uri == null || uri.getHost() == null ? "" : uri.getHost();
        String path = uri == null || uri.getLastPathSegment() == null
            ? "" : uri.getLastPathSegment();
        boolean external = isHost(host, "instagram.com")
            || isHost(host, "youtube.com")
            || isHost(host, "youtu.be")
            || path.endsWith(".apk");
        if (external) {
          try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
          } catch (Exception ignored) {
            // No browser installed; keep the WebView where it is.
          }
          return true;
        }
        return false;
      }

      @Override
      public void onPageFinished(WebView view, String url) {
        super.onPageFinished(view, url);
        hideSystemBars();
        // target="_blank" links (Instagram, YouTube) would otherwise be dropped by WebView.
        // The observer catches links added later by the React app (e.g. the final screen).
        view.evaluateJavascript(
            "(function(){function fix(){document.querySelectorAll('a[target=\\\"_blank\\\"]')"
                + ".forEach(function(a){a.target='_self'})}"
                + "fix();new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});})();",
            null);
      }
    });

    root = new FrameLayout(this);
    root.setBackgroundColor(Color.BLACK);
    root.addView(
        web,
        new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    setContentView(root);
    hideSystemBars();
    if (state == null || web.restoreState(state) == null) {
      web.loadUrl(START_URL);
    }
  }

  /**
   * Serves android/app/src/main/assets/www over the appassets HTTPS origin.
   * Media ranges are answered with 206 responses so the opening video can seek
   * between checkpoints without unpacking the whole 11 MB capture at once.
   */
  private WebResourceResponse serveAsset(Uri uri, Map<String, String> requestHeaders) {
    String path = uri.getPath();
    if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
    while (path.startsWith("/")) path = path.substring(1);
    if (path.contains("..")) return notFound();

    String assetPath = "www/" + path;
    String mime = mimeFor(path);
    String range = header(requestHeaders, "Range");

    if (range != null && range.startsWith("bytes=")) {
      AssetFileDescriptor afd = null;
      FileInputStream stream = null;
      try {
        afd = getAssets().openFd(assetPath);
        long length = afd.getLength();
        if (length > 0) {
          String[] parts = range.substring(6).trim().split("-", -1);
          long start;
          long end;
          if (parts[0].isEmpty()) {
            // Suffix range: bytes=-500 means the last 500 bytes.
            long suffix = parts.length > 1 && !parts[1].isEmpty()
                ? Long.parseLong(parts[1]) : 0;
            start = Math.max(0, length - suffix);
            end = length - 1;
          } else {
            start = Long.parseLong(parts[0]);
            end = parts.length > 1 && !parts[1].isEmpty()
                ? Long.parseLong(parts[1]) : length - 1;
          }
          start = Math.max(0, Math.min(start, length - 1));
          end = Math.max(start, Math.min(end, length - 1));

          stream = afd.createInputStream();
          // AssetFileDescriptor starts at the asset's offset inside the APK.
          // skip() moves relative to that offset; getChannel().position() would
          // expect an absolute file position and seek to the wrong bytes.
          long skipped = 0;
          while (skipped < start) {
            long step = stream.skip(start - skipped);
            if (step <= 0) throw new IOException("Unable to seek to the range start");
            skipped += step;
          }

          Map<String, String> headers = new HashMap<>();
          headers.put("Accept-Ranges", "bytes");
          headers.put("Content-Range", "bytes " + start + "-" + end + "/" + length);
          headers.put("Content-Length", Long.toString(end - start + 1));
          headers.put("Cache-Control", "no-cache");
          return new WebResourceResponse(
              mime, null, 206, "Partial Content", headers,
              new LimitedInputStream(stream, end - start + 1));
        }
        try {
          afd.close();
        } catch (IOException ignoredClose) {
          // Nothing left to recover.
        }
      } catch (IOException | NumberFormatException ignored) {
        // Fall through to a normal full response.
        if (stream != null) {
          try {
            stream.close();
          } catch (IOException ignoredClose) {
            // Nothing left to recover.
          }
        } else if (afd != null) {
          try {
            afd.close();
          } catch (IOException ignoredClose) {
            // Nothing left to recover.
          }
        }
      }
    }

    Map<String, String> headers = new HashMap<>();
    headers.put("Accept-Ranges", "bytes");
    headers.put("Cache-Control", "no-cache");
    AssetFileDescriptor afd = null;
    try {
      afd = getAssets().openFd(assetPath);
      long length = afd.getLength();
      if (length > 0) headers.put("Content-Length", Long.toString(length));
      InputStream stream = afd.createInputStream();
      // The stream owns the descriptor from here on.
      afd = null;
      return new WebResourceResponse(mime, null, 200, "OK", headers, stream);
    } catch (IOException compressed) {
      try {
        InputStream stream = getAssets().open(assetPath);
        return new WebResourceResponse(mime, null, 200, "OK", headers, stream);
      } catch (IOException missing) {
        return notFound();
      }
    } finally {
      if (afd != null) {
        try {
          afd.close();
        } catch (IOException ignoredClose) {
          // Nothing left to recover.
        }
      }
    }
  }

  private static boolean isHost(String host, String domain) {
    return domain.equals(host) || host.endsWith("." + domain);
  }

  private static String header(Map<String, String> headers, String name) {
    if (headers == null) return null;
    for (Map.Entry<String, String> entry : headers.entrySet()) {
      if (name.equalsIgnoreCase(entry.getKey())) return entry.getValue();
    }
    return null;
  }

  private static String mimeFor(String path) {
    String lower = path.toLowerCase(Locale.US);
    if (lower.endsWith(".html")) return "text/html";
    if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript";
    if (lower.endsWith(".css")) return "text/css";
    if (lower.endsWith(".json")) return "application/json";
    if (lower.endsWith(".webmanifest")) return "application/manifest+json";
    if (lower.endsWith(".png")) return "image/png";
    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
    if (lower.endsWith(".webp")) return "image/webp";
    if (lower.endsWith(".svg")) return "image/svg+xml";
    if (lower.endsWith(".woff2")) return "font/woff2";
    if (lower.endsWith(".woff")) return "font/woff";
    if (lower.endsWith(".mp4")) return "video/mp4";
    if (lower.endsWith(".webm")) return "video/webm";
    if (lower.endsWith(".apk")) return "application/vnd.android.package-archive";
    return "application/octet-stream";
  }

  private static WebResourceResponse notFound() {
    return new WebResourceResponse(
        "text/plain", "utf-8", 404, "Not Found", null,
        new ByteArrayInputStream("Not found".getBytes(StandardCharsets.UTF_8)));
  }

  /** Caps a response body at the length promised by a 206 Content-Range. */
  private static final class LimitedInputStream extends FilterInputStream {
    private long remaining;

    LimitedInputStream(InputStream stream, long limit) {
      super(stream);
      remaining = limit;
    }

    @Override
    public int read() throws IOException {
      if (remaining <= 0) return -1;
      int value = super.read();
      if (value >= 0) remaining--;
      return value;
    }

    @Override
    public int read(byte[] buffer, int offset, int length) throws IOException {
      if (remaining <= 0) return -1;
      int allowed = (int) Math.min(length, remaining);
      int count = super.read(buffer, offset, allowed);
      if (count > 0) remaining -= count;
      return count;
    }

    @Override
    public long skip(long count) throws IOException {
      long skipped = super.skip(Math.min(count, remaining));
      remaining -= skipped;
      return skipped;
    }
  }

  private void exitFullscreen() {
    if (customView == null) return;
    root.removeView(customView);
    customView = null;
    web.setVisibility(View.VISIBLE);
    if (customCallback != null) {
      customCallback.onCustomViewHidden();
      customCallback = null;
    }
    hideSystemBars();
  }

  private void hideSystemBars() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController controller = getWindow().getInsetsController();
      if (controller != null) {
        controller.hide(WindowInsets.Type.systemBars());
        controller.setSystemBarsBehavior(
            WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      }
      return;
    }
    getWindow().getDecorView().setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
  }

  @Override
  protected void onSaveInstanceState(Bundle outState) {
    super.onSaveInstanceState(outState);
    if (web != null) web.saveState(outState);
  }

  @Override
  protected void onPause() {
    if (web != null) {
      web.onPause();
      web.pauseTimers();
    }
    super.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    if (web != null) {
      web.resumeTimers();
      web.onResume();
    }
    hideSystemBars();
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideSystemBars();
  }

  @Override
  public void onBackPressed() {
    if (customView != null) {
      exitFullscreen();
      return;
    }
    if (web == null) {
      super.onBackPressed();
      return;
    }
    // React controls the screens, so ask the web app before touching WebView history.
    web.evaluateJavascript(
        "(window.__gtaBack && window.__gtaBack()) || 'exit'",
        value -> {
          if (value != null && value.contains("handled")) return;
          if (web.canGoBack()) {
            web.goBack();
            return;
          }
          finish();
        });
  }

  @Override
  protected void onDestroy() {
    if (web != null) {
      web.destroy();
      web = null;
    }
    super.onDestroy();
  }
}
