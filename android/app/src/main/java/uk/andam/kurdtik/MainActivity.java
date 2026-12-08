package uk.andam.kurdtik;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

/**
 * Kurd Tik for Android: a full-screen WebView of the Kurd Tik web app, with camera and
 * microphone for LIVE, file picking for uploads, fullscreen video and system back navigation.
 */
public class MainActivity extends Activity {
    private static final String HOST = "tik.andam.uk";
    private static final String HOME = "https://" + HOST + "/";
    private static final int BG = Color.parseColor("#0D131C");
    private static final int REQ_FILES = 41;
    private static final int REQ_MEDIA = 42;

    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> pendingFiles;
    private PermissionRequest pendingPermission;
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        // Keep the page clear of the status and navigation bars (edge-to-edge on Android 15+).
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                l = bars.left; t = bars.top; r = bars.right; b = bars.bottom;
            } else {
                l = insets.getSystemWindowInsetLeft(); t = insets.getSystemWindowInsetTop();
                r = insets.getSystemWindowInsetRight(); b = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(l, fullscreenView != null ? 0 : t, r, fullscreenView != null ? 0 : b);
            return insets;
        });

        web = new WebView(this);
        web.setBackgroundColor(BG);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        // Lay out like the web app, not scaled by the phone's font size setting.
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " KurdTikAndroid/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.addJavascriptInterface(new NativeBridge(), "KurdTikNative");
        web.setWebViewClient(new ShellClient());
        web.setWebChromeClient(new ShellChrome());
        web.setDownloadListener((url, ua, disposition, mime, length) -> openExternal(Uri.parse(url)));

        if (savedInstanceState != null && web.restoreState(savedInstanceState) != null) return;
        web.loadUrl(startUrl(getIntent()));
    }

    private String startUrl(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        if (data != null && "https".equals(data.getScheme()) && HOST.equalsIgnoreCase(data.getHost())) {
            return data.toString();
        }
        return HOME;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getData() != null) web.loadUrl(startUrl(intent));
    }

    private boolean isOwnSite(Uri uri) {
        String host = uri.getHost();
        return host != null && ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))
                && (host.equalsIgnoreCase(HOST) || host.toLowerCase().endsWith("." + HOST));
    }

    private void openExternal(Uri uri) {
        try {
            Intent i = "intent".equals(uri.getScheme())
                    ? Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                    : new Intent(Intent.ACTION_VIEW, uri);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (Exception ignored) {
            // No app can open this link; stay on the current page.
        }
    }

    /** window.KurdTikNative: the Android share sheet and clipboard for the web app. */
    private class NativeBridge {
        @JavascriptInterface
        public void share(String title, String text, String url) {
            runOnUiThread(() -> {
                String body = text == null || text.isEmpty() ? url : text + "\n" + url;
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.putExtra(Intent.EXTRA_TEXT, body);
                try {
                    startActivity(Intent.createChooser(send, title));
                } catch (ActivityNotFoundException ignored) {
                    copy(url);
                }
            });
        }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> {
                ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (clipboard == null) return;
                clipboard.setPrimaryClip(ClipData.newPlainText("Kurd Tik", text));
                // Android 13+ shows its own copied notice.
                if (Build.VERSION.SDK_INT < 33) Toast.makeText(MainActivity.this, "✓", Toast.LENGTH_SHORT).show();
            });
        }
    }

    private class ShellClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (isOwnSite(uri)) return false;
            openExternal(uri);
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            String retry = request.getUrl() != null && isOwnSite(request.getUrl())
                    ? request.getUrl().toString() : HOME;
            view.loadDataWithBaseURL(null, offlinePage(retry), "text/html", "utf-8", null);
        }
    }

    private static String offlinePage(String retry) {
        String safe = retry.replace("\"", "%22").replace("<", "%3C");
        return "<!doctype html><html dir=\"rtl\"><head><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d131c;color:#fff;"
                + "font-family:sans-serif;text-align:center}a{display:inline-block;margin-top:18px;padding:12px 26px;"
                + "border-radius:99px;background:#fe2c55;color:#fff;text-decoration:none;font-weight:700}"
                + "p{color:#9aa3b2;margin:6px 24px}</style></head><body><div><h2>Kurd Tik</h2>"
                + "<p>ئینتەرنێت بەردەست نییە</p><p>No internet connection</p>"
                + "<a href=\"" + safe + "\">دووبارە هەوڵبدەوە · Try again</a></div></body></html>";
    }

    private class ShellChrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(() -> handlePermission(request));
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pendingPermission == request) pendingPermission = null;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (pendingFiles != null) pendingFiles.onReceiveValue(null);
            pendingFiles = callback;
            try {
                Intent picker = pickerFor(params);
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                startActivityForResult(Intent.createChooser(picker, null), REQ_FILES);
                return true;
            } catch (ActivityNotFoundException e) {
                pendingFiles = null;
                return false;
            }
        }

        /**
         * params.createIntent() only honours the first accept type (e.g. PNG only for
         * "image/png,image/jpeg"), so the picker is built with every accepted MIME type.
         */
        private Intent pickerFor(FileChooserParams params) {
            List<String> types = new ArrayList<>();
            String[] accept = params.getAcceptTypes();
            if (accept != null) {
                for (String group : accept) {
                    if (group == null) continue;
                    for (String type : group.split(",")) {
                        String t = type.trim().toLowerCase(java.util.Locale.ROOT);
                        if (t.contains("/") && !types.contains(t)) types.add(t);
                    }
                }
            }
            Intent picker = new Intent(Intent.ACTION_GET_CONTENT);
            picker.addCategory(Intent.CATEGORY_OPENABLE);
            if (types.isEmpty()) {
                picker.setType("*/*");
            } else if (types.size() == 1) {
                picker.setType(types.get(0));
            } else {
                String major = types.get(0).split("/")[0];
                for (String t : types) if (!t.startsWith(major + "/")) { major = "*"; break; }
                picker.setType(major + "/*");
                picker.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
            }
            return picker;
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (fullscreenView != null) { callback.onCustomViewHidden(); return; }
            fullscreenView = view;
            fullscreenCallback = callback;
            root.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            root.requestApplyInsets();
        }

        @Override
        public void onHideCustomView() {
            if (fullscreenView == null) return;
            root.removeView(fullscreenView);
            fullscreenView = null;
            if (fullscreenCallback != null) fullscreenCallback.onCustomViewHidden();
            fullscreenCallback = null;
            root.requestApplyInsets();
        }
    }

    /** Grants the page camera/microphone after Android's own runtime permission is granted. */
    private void handlePermission(PermissionRequest request) {
        if (!isOwnSite(request.getOrigin())) { request.deny(); return; }
        List<String> needed = new ArrayList<>();
        for (String r : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && !has(Manifest.permission.CAMERA)) {
                needed.add(Manifest.permission.CAMERA);
            } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && !has(Manifest.permission.RECORD_AUDIO)) {
                needed.add(Manifest.permission.RECORD_AUDIO);
            }
        }
        if (needed.isEmpty()) { grantAllowed(request); return; }
        if (pendingPermission != null) pendingPermission.deny();
        pendingPermission = request;
        requestPermissions(needed.toArray(new String[0]), REQ_MEDIA);
    }

    private boolean has(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void grantAllowed(PermissionRequest request) {
        List<String> allowed = new ArrayList<>();
        for (String r : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && has(Manifest.permission.CAMERA)) allowed.add(r);
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && has(Manifest.permission.RECORD_AUDIO)) allowed.add(r);
            if (PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID.equals(r)) allowed.add(r);
        }
        if (allowed.isEmpty()) request.deny();
        else request.grant(allowed.toArray(new String[0]));
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != REQ_MEDIA || pendingPermission == null) return;
        PermissionRequest request = pendingPermission;
        pendingPermission = null;
        grantAllowed(request);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_FILES || pendingFiles == null) return;
        Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
        if (result == null && resultCode == RESULT_OK && data != null && data.getClipData() != null) {
            int n = data.getClipData().getItemCount();
            result = new Uri[n];
            for (int i = 0; i < n; i++) result[i] = data.getClipData().getItemAt(i).getUri();
        }
        pendingFiles.onReceiveValue(result);
        pendingFiles = null;
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (fullscreenView != null) {
            if (fullscreenCallback != null) fullscreenCallback.onCustomViewHidden();
            return;
        }
        if (web.canGoBack()) { web.goBack(); return; }
        super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

}
