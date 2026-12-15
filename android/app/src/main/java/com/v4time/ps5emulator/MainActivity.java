package com.v4time.ps5emulator;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.text.TextUtils;
import android.view.View;
import android.view.DisplayCutout;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
  // The stable HTTPS origin serves only bundled files, never a localhost server.
  private static final String APP_HOST = "appassets.androidplatform.net";
  private static final String START_URL = "https://" + APP_HOST + "/index.html";
  private static final int PICK_PHOTO = 101;
  private static final String APP_UA_TOKEN = "GTA6EmulatorApp/2.2";

  private WebView web;
  private ValueCallback<Uri[]> pendingPhoto;
  private FrameLayout root;
  private View customView;
  private WebChromeClient.CustomViewCallback customCallback;
  private OnBackInvokedCallback backCallback;
  private boolean webWasPaused;
  private String safeEdges = "[0,0,0,0]";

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
    settings.setAllowFileAccessFromFileURLs(false);
    settings.setAllowUniversalAccessFromFileURLs(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setJavaScriptCanOpenWindowsAutomatically(false);
    settings.setSupportMultipleWindows(false);
    boolean isDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    WebView.setWebContentsDebuggingEnabled(isDebuggable);
    // Selects the bundled-app playback and lifecycle behavior.
    settings.setUserAgentString(settings.getUserAgentString() + " " + APP_UA_TOKEN);

    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
        if (view != web || !START_URL.equals(view.getUrl()) || pendingPhoto != null
            || params.getMode() != FileChooserParams.MODE_OPEN || params.isCaptureEnabled()
            || !"image/jpeg,image/png".equals(TextUtils.join(",", params.getAcceptTypes()))) {
          callback.onReceiveValue(null);
          return true;
        }
        pendingPhoto = callback;
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("image/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"image/jpeg", "image/png"})
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)
            .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        try {
          startActivityForResult(picker, PICK_PHOTO);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
          finishPhoto(null);
          Toast.makeText(MainActivity.this, "No local photo picker available.", Toast.LENGTH_LONG).show();
        }
        return true;
      }

      @Override
      public Bitmap getDefaultVideoPoster() {
        // Keep the first frame black instead of WebView's grey play icon.
        Bitmap poster = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
        poster.eraseColor(Color.BLACK);
        return poster;
      }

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
        if (isAppOrigin(uri) && "GET".equals(request.getMethod())) {
          return serveAsset(uri, request.getRequestHeaders());
        }
        return notFound();
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (isAppOrigin(uri)) return false;
        if (FollowLinkPolicy.allows(uri.toString(), request.isForMainFrame(), request.hasGesture(),
            request.isRedirect(), request.getMethod())) {
          try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
          } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(MainActivity.this, "No app is available to open Instagram.", Toast.LENGTH_LONG).show();
            view.evaluateJavascript("window.__gtaResume && window.__gtaResume();", null);
          }
        }
        // External pages never load inside the offline WebView.
        return true;
      }

      @Override
      public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
        // The bundled origin is HTTPS; never allow an invalid certificate.
        handler.cancel();
      }

      @Override
      public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        finishPhoto(null);
        if (root != null) root.removeView(view);
        if (web == view) web = null;
        view.destroy();
        finish();
        return true;
      }

      @Override
      public void onPageFinished(WebView view, String url) {
        super.onPageFinished(view, url);
        applySafeEdges();
        hideSystemBars();
      }
    });

    root = new FrameLayout(this);
    root.setBackgroundColor(Color.BLACK);
    root.setOnApplyWindowInsetsListener((view, insets) -> {
      int left = 0, top = 0, right = 0, bottom = 0;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        Insets safe = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
        left = safe.left; top = safe.top; right = safe.right; bottom = safe.bottom;
      } else {
        left = insets.getSystemWindowInsetLeft(); top = insets.getSystemWindowInsetTop();
        right = insets.getSystemWindowInsetRight(); bottom = insets.getSystemWindowInsetBottom();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          DisplayCutout cutout = insets.getDisplayCutout();
          if (cutout != null) {
            left = Math.max(left, cutout.getSafeInsetLeft()); top = Math.max(top, cutout.getSafeInsetTop());
            right = Math.max(right, cutout.getSafeInsetRight()); bottom = Math.max(bottom, cutout.getSafeInsetBottom());
          }
        }
      }
      // Padding the WebView itself shifts the video by half the cutout width.
      String edges = "[" + left + "," + top + "," + right + "," + bottom + "]";
      if (!edges.equals(safeEdges)) {
        safeEdges = edges;
        applySafeEdges();
      }
      return insets;
    });
    root.addView(
        web,
        new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    setContentView(root);
    hideSystemBars();
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      backCallback = this::handleBack;
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
          OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
    }
    if (state == null || web.restoreState(state) == null) {
      web.loadUrl(START_URL);
    }
  }

  private void finishPhoto(Uri uri) {
    ValueCallback<Uri[]> callback = pendingPhoto;
    pendingPhoto = null;
    if (callback != null) callback.onReceiveValue(uri == null ? null : new Uri[] {uri});
  }

  @Override
  protected void onActivityResult(int requestCode, int resultCode, Intent data) {
    if (requestCode != PICK_PHOTO) {
      super.onActivityResult(requestCode, resultCode, data);
      return;
    }
    if (pendingPhoto == null) return;
    Uri selected = null;
    if (resultCode == RESULT_OK && web != null && START_URL.equals(web.getUrl())) {
      try {
        Uri uri = data == null ? null : data.getData();
        if (uri != null && "content".equals(uri.getScheme()) && data.getClipData() == null
            && checkCallingOrSelfUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) == PackageManager.PERMISSION_GRANTED
            && DocumentsContract.isDocumentUri(this, uri)) {
          String type = getContentResolver().getType(uri);
          if ("image/jpeg".equals(type) || "image/png".equals(type)) selected = uri;
        }
      } catch (RuntimeException invalid) {
        // A document provider can disappear or revoke a grant before delivery.
      }
      if (selected == null) Toast.makeText(this, "Choose a local JPEG or PNG.", Toast.LENGTH_LONG).show();
    }
    finishPhoto(selected);
  }

  private void applySafeEdges() {
    if (web == null) return;
    web.evaluateJavascript("(function(px){if (!document.documentElement) return;"
        + "['left','top','right','bottom'].forEach(function(edge,i){"
        + "document.documentElement.style.setProperty('--native-'+edge,px[i]/window.devicePixelRatio+'px');"
        + "});})(" + safeEdges + ");", null);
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
    if (path.contains("..") || path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0) return notFound();

    String assetPath = "www/" + path;
    String mime = mimeFor(path);
    String range = header(requestHeaders, "Range");

    if (range != null) {
      AssetFileDescriptor afd = null;
      FileInputStream stream = null;
      try {
        afd = getAssets().openFd(assetPath);
        long length = afd.getLength();
        AssetRange selected;
        try {
          selected = AssetRange.parse(range, length);
        } catch (IllegalArgumentException invalid) {
          Map<String, String> headers = new HashMap<>();
          headers.put("Content-Range", "bytes */" + length);
          return new WebResourceResponse("text/plain", "utf-8", 416,
              "Range Not Satisfiable", headers, new ByteArrayInputStream(new byte[0]));
        }
        long start = selected.start;
        long end = selected.end;

        stream = afd.createInputStream();
        // AssetFileDescriptor starts at the asset's offset inside the APK.
        // skip() is relative; a channel position would address the APK itself.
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
        WebResourceResponse response = new WebResourceResponse(
            mime, null, 206, "Partial Content", headers,
            new AssetRange.LimitedStream(stream, end - start + 1));
        // The response stream owns the descriptor on successful hand-off.
        afd = null;
        stream = null;
        return response;
      } catch (IOException ignored) {
        // Fall through to a normal full response.
      } finally {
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

  private static boolean isAppOrigin(Uri uri) {
    return uri != null && "https".equalsIgnoreCase(uri.getScheme())
        && APP_HOST.equalsIgnoreCase(uri.getHost()) && uri.getUserInfo() == null
        && (uri.getPort() == -1 || uri.getPort() == 443);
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
    if (lower.endsWith(".wasm")) return "application/wasm";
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

  private void exitFullscreen() {
    if (customView == null) return;
    root.removeView(customView);
    customView = null;
    if (web != null) web.setVisibility(View.VISIBLE);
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
      webWasPaused = true;
      web.evaluateJavascript(
          "window.__gtaPause && window.__gtaPause();"
              + "document.querySelectorAll('video').forEach(function(v){v.pause()});", null);
      web.onPause();
    }
    super.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    if (web != null) {
      web.onResume();
      // Reconcile deferred onPause work, but never pause the initial cold-start intro.
      if (webWasPaused) {
        webWasPaused = false;
        web.evaluateJavascript(
            "window.__gtaPause && window.__gtaPause();window.__gtaResume && window.__gtaResume();", null);
      }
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
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      // Android 13+ dispatches through OnBackInvokedCallback instead.
      return;
    }
    handleBack();
  }

  private void handleBack() {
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
          if ("\"handled\"".equals(value) || web == null || isFinishing()) return;
          if (web.canGoBack()) {
            web.goBack();
            return;
          }
          finish();
        });
  }

  @Override
  protected void onDestroy() {
    finishPhoto(null);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backCallback != null) {
      getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
      backCallback = null;
    }
    exitFullscreen();
    if (web != null) {
      root.removeView(web);
      web.destroy();
      web = null;
    }
    super.onDestroy();
  }
}
