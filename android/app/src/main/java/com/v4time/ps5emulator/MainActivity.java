package com.v4time.ps5emulator;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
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
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
  private static final String START_URL = "https://v4time.github.io/ps5-emulator/";
  private static final String APP_UA_TOKEN = "GTA6EmulatorApp/1.0";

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
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        // Load iframes (the YouTube embed) in place; only leave the app for real links.
        if (!request.isForMainFrame()) return false;
        Uri uri = request.getUrl();
        String host = uri.getHost() == null ? "" : uri.getHost();
        String path = uri.getLastPathSegment() == null ? "" : uri.getLastPathSegment();
        boolean external = host.endsWith("instagram.com")
            || host.endsWith("youtube.com")
            || host.endsWith("youtu.be")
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
