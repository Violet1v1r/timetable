package com.local.timetable;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView webView;

    @Override
    @SuppressLint("SetJavaScriptEnabled") // Only bundled assets can load in this WebView.
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(245, 247, 243));
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.addJavascriptInterface(new Storage(new File(getFilesDir(), "timetable.json")),
                "TimetableStorage");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String file = url.substring(ORIGIN.length());
                    String mime;
                    switch (file) {
                        case "index.html": mime = "text/html"; break;
                        case "app.css": mime = "text/css"; break;
                        case "app.js":
                        case "schedule.js": mime = "text/javascript"; break;
                        default: return missingAsset();
                    }
                    try {
                        return new WebResourceResponse(mime, "UTF-8", getAssets().open(file));
                    } catch (IOException ignored) {
                        return missingAsset();
                    }
                }
                return missingAsset();
            }
        });

        if (Build.VERSION.SDK_INT >= 35) {
            webView.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                Insets insets = windowInsets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::closeOverlayOrFinish);
        }
        setContentView(webView);
        webView.loadUrl(ORIGIN + "index.html");
    }

    private static WebResourceResponse missingAsset() {
        WebResourceResponse response = new WebResourceResponse(
                "text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
        response.setStatusCodeAndReasonPhrase(404, "Not Found");
        return response;
    }

    @Override
    @SuppressLint("GestureBackNavigation") // API 33 and above use the dispatcher registered in onCreate.
    public void onBackPressed() {
        if (Build.VERSION.SDK_INT < 33) closeOverlayOrFinish();
    }

    private void closeOverlayOrFinish() {
        webView.evaluateJavascript("window.closeOverlay ? window.closeOverlay() : false", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    public static final class Storage {
        private final Path destination;

        Storage(File file) {
            destination = file.toPath();
        }

        @JavascriptInterface
        public String read() {
            try {
                return new String(Files.readAllBytes(destination), StandardCharsets.UTF_8);
            } catch (IOException ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public synchronized boolean save(String schedule) {
            if (schedule == null || schedule.length() > 2_000_000) return false;
            Path staged = destination.resolveSibling("timetable.tmp");
            try {
                try (FileOutputStream file = new FileOutputStream(staged.toFile())) {
                    file.write(schedule.getBytes(StandardCharsets.UTF_8));
                    file.getFD().sync();
                }
                Files.move(staged, destination, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
                return true;
            } catch (IOException ignored) {
                return false;
            }
        }
    }
}
