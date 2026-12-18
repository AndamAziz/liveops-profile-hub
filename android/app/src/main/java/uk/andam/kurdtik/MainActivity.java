package uk.andam.kurdtik;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.res.Configuration;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ext.SdkExtensions;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Rational;
import android.view.HapticFeedbackConstants;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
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

import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.security.SecureRandom;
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
    private static final int REQ_NOTIFY = 43;
    private static final int REQ_LOCATION = 44;
    /** Android 13+ notification question: asked once, again after 30 days only if not refused for good. */
    private static final long NOTIFY_ASK_MS = 30L * 24 * 60 * 60_000L;
    /** The open activity, for Firebase's new tokens (PushService runs without it). */
    private static WeakReference<MainActivity> current = new WeakReference<>(null);
    /** A Google sign-in started from the app must come back within this time. */
    private static final long LOGIN_MS = 10 * 60_000L;
    private static final String PREFS = "kurdtik";

    private FrameLayout root;
    /** A LIVE room is open: leaving the app floats it in a small window instead (1.0.11+). */
    private boolean pipAllowed = false;
    /** web.onPause() was skipped while the LIVE floated; pause it once the window goes away. */
    private boolean webPaused = false;
    private WebView web;
    private ValueCallback<Uri[]> pendingFiles;
    private PermissionRequest pendingPermission;
    private GeolocationPermissions.Callback pendingGeo;
    private String pendingGeoOrigin;
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    /** The page sends its microphone to a LIVE (KurdTikNative.audio("call")). */
    private boolean callAudio;
    private AudioDeviceCallback audioDevices;
    /** We moved call sound off the earpiece (and put it back when the mic is given up). */
    private boolean movedToSpeaker;
    /** The call sound was put on the headset (Android 12+) or Bluetooth SCO was started (older). */
    private boolean routedToHeadset;
    private boolean scoStarted;
    private AudioManager.OnModeChangedListener modeListener;
    private AudioManager.OnCommunicationDeviceChangedListener deviceListener;
    private final Handler ui = new Handler(Looper.getMainLooper());

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = new WeakReference<>(this);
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
        registerBack();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        // Lay out like the web app, not scaled by the phone's font size setting.
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " KurdTikAndroid/" + BuildConfig.VERSION_NAME
                + ("play".equals(BuildConfig.STORE) ? " KurdTikPlay" : ""));
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.addJavascriptInterface(new NativeBridge(), "KurdTikNative");
        web.setWebViewClient(new ShellClient());
        web.setWebChromeClient(new ShellChrome());
        // Downloads (the APK update) go to a real browser, never back into this app.
        web.setDownloadListener((url, ua, disposition, mime, length) -> openInBrowser(Uri.parse(url)));

        // Back from a Google sign-in after Android closed the app meanwhile: load the session,
        // not the page that was open before.
        boolean login = isLogin(getIntent() != null ? getIntent().getData() : null);
        // Android closed the app while a LIVE was open: start fresh instead of dropping the person
        // back into that LIVE (being away already took them out of it).
        String last = savedInstanceState != null ? savedInstanceState.getString("kt_url") : null;
        boolean wasLive = last != null && Uri.parse(last).getPath() != null
                && Uri.parse(last).getPath().startsWith("/room/");
        // A shared link or a notification opens its own page, never the one from before.
        boolean link = ownLink(getIntent() != null ? getIntent().getData() : null);
        if (!login && !wasLive && !link && savedInstanceState != null
                && web.restoreState(savedInstanceState) != null) return;
        web.loadUrl(startUrl(getIntent()));
    }

    private String startUrl(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        if (isLogin(data)) {
            String session = loginFragment(data);
            // The web app reads the session from the address (as after any Google sign-in),
            // keeps it on this device and goes on to the home page.
            return session != null ? HOME + "?login=app#" + session : HOME;
        }
        if (ownLink(data)) return appPage(data);
        return HOME;
    }

    private static boolean ownLink(Uri data) {
        return data != null && "https".equals(data.getScheme()) && HOST.equalsIgnoreCase(data.getHost());
    }

    /**
     * A shared link's public page (/v/, /u/, /l/ for people without an account) opens as the
     * app's own page; someone signed out is sent back to the public page by the web app.
     */
    private static String appPage(Uri data) {
        String path = data.getPath() != null ? data.getPath() : "/";
        String[][] map = {{"/v/", "/video/"}, {"/u/", "/profile/"}, {"/l/", "/room/"}};
        for (String[] m : map) {
            if (path.startsWith(m[0]) && path.length() > m[0].length()) {
                return data.buildUpon().path(m[1] + path.substring(m[0].length())).build().toString();
            }
        }
        return data.toString();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getData() != null) web.loadUrl(startUrl(intent));
    }

    private static boolean isLogin(Uri uri) {
        return uri != null && "kurdtik".equals(uri.getScheme()) && "login".equals(uri.getHost());
    }

    /**
     * The session from kurdtik://login, only when it carries the one-time code this app made for
     * its own sign-in (used once, for ten minutes), so no other app or page can sign it in.
     */
    private String loginFragment(Uri uri) {
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        String expected = prefs.getString("login_nonce", null);
        long at = prefs.getLong("login_at", 0);
        prefs.edit().remove("login_nonce").remove("login_at").apply();
        String nonce = uri.getQueryParameter("n");
        if (expected == null || nonce == null || !expected.equals(nonce)) return null;
        if (System.currentTimeMillis() - at > LOGIN_MS) return null;
        String access = uri.getQueryParameter("access_token");
        String refresh = uri.getQueryParameter("refresh_token");
        if (access == null || !access.matches("[A-Za-z0-9_.-]+")) return null;
        if (refresh == null || !refresh.matches("[A-Za-z0-9_-]+")) return null;
        StringBuilder f = new StringBuilder()
                .append("access_token=").append(access)
                .append("&refresh_token=").append(refresh)
                .append("&token_type=bearer");
        for (String key : new String[] {"expires_in", "expires_at"}) {
            String v = uri.getQueryParameter(key);
            if (v != null && v.matches("\\d{1,12}")) f.append('&').append(key).append('=').append(v);
        }
        return f.toString();
    }

    /** Opens Google sign-in in the phone's browser (Google refuses it inside a WebView). */
    private void startBrowserLogin() {
        byte[] bytes = new byte[24];
        new SecureRandom().nextBytes(bytes);
        String nonce = Base64.encodeToString(bytes, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
        getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                .putString("login_nonce", nonce)
                .putLong("login_at", System.currentTimeMillis())
                .apply();
        openInBrowser(Uri.parse(HOME + "app-login?n=" + nonce));
    }

    /** A real browser, never this app (it also handles tik.andam.uk links). */
    private void openInBrowser(Uri uri) {
        Intent view = new Intent(Intent.ACTION_VIEW, uri);
        view.addCategory(Intent.CATEGORY_BROWSABLE);
        Intent probe = new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/"));
        probe.addCategory(Intent.CATEGORY_BROWSABLE);
        ResolveInfo preferred = getPackageManager().resolveActivity(probe, PackageManager.MATCH_DEFAULT_ONLY);
        String browser = preferred != null && preferred.activityInfo != null ? preferred.activityInfo.packageName : null;
        if (browser == null || browser.equals(getPackageName()) || "android".equals(browser)) {
            browser = null;
            for (ResolveInfo r : getPackageManager().queryIntentActivities(probe, 0)) {
                String pkg = r.activityInfo != null ? r.activityInfo.packageName : null;
                if (pkg != null && !pkg.equals(getPackageName())) { browser = pkg; break; }
            }
        }
        if (browser != null) view.setPackage(browser);
        try {
            startActivity(view);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No browser found", Toast.LENGTH_SHORT).show();
        }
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

    /** window.KurdTikNative: the Android share sheet, clipboard and Google sign-in for the web app. */
    private class NativeBridge {
        /** Stories are open: Android blocks screenshots and screen recording (black frame) until off. */
        @JavascriptInterface
        public void secure(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }

        /**
         * "call" while the page sends its microphone to a LIVE, "media" once it gives it up:
         * WebView then runs in call mode, where Android may play the LIVE quietly through the
         * earpiece and the volume keys change another stream. The sound goes to the loudspeaker
         * (or a connected headset) and the volume keys follow it.
         */
        @JavascriptInterface
        public void audio(String mode) {
            runOnUiThread(() -> setCallAudio("call".equals(mode)));
        }

        /** JSON: audio mode, output device and volumes, for the LIVE's sound report. */
        @JavascriptInterface
        public String audioState() {
            return MainActivity.this.audioState();
        }

        /** A LIVE room is open (true) or left (false): Home or another app floats it (picture-in-picture). */
        @JavascriptInterface
        public void pip(boolean on) {
            runOnUiThread(() -> {
                pipAllowed = on;
                updatePipParams();
            });
        }

        @JavascriptInterface
        public void openAuth(String provider) {
            if (!"google".equals(provider)) return;
            runOnUiThread(MainActivity.this::startBrowserLogin);
        }

        /**
         * Notifications (1.0.15+): the page hands over the Firebase project's public values once
         * the owner has set them up; the app keeps them, starts Firebase, asks Android 13+ once
         * for permission and sends the page its token (window event kt-push-token).
         */
        @JavascriptInterface
        public void pushRegister(String config) {
            runOnUiThread(() -> registerPush(config));
        }

        /** This run's Firebase token, or "" until Firebase has given one. */
        @JavascriptInterface
        public String pushToken() {
            return Push.token;
        }

        /** A light touch for a like ("tap"), a gift ("send") or a PK win / level up ("success"). */
        @JavascriptInterface
        public void haptic(String kind) {
            runOnUiThread(() -> hapticFeedback(kind));
        }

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

    private void registerPush(String config) {
        String page = web.getUrl();
        if (page == null || !isOwnSite(Uri.parse(page))) return;
        if (Push.options(config) == null) return;
        Push.save(this, config);
        if (!Push.start(this)) return;
        // Android 13+: the token is asked for only after "Allow" (onRequestPermissionsResult).
        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) {
            askNotifications();
            return;
        }
        if (notificationsOn()) Push.fetchToken(this::sendToken);
    }

    /** Notifications allowed for the app (Android settings); without them no token is made. */
    private boolean notificationsOn() {
        android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class);
        return nm != null && nm.areNotificationsEnabled();
    }

    /** Hands the page a new token (from Firebase, possibly while no page is listening). */
    static void tokenChanged(String token) {
        new Handler(Looper.getMainLooper()).post(() -> {
            MainActivity a = current.get();
            if (a != null && !a.isFinishing() && a.web != null) a.sendToken(token);
        });
    }

    private void sendToken(String token) {
        if (token == null || token.isEmpty() || web == null) return;
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('kt-push-token',{detail:"
                + JSONObject.quote(token) + "}))", null);
    }

    private void askNotifications() {
        if (Build.VERSION.SDK_INT < 33 || has(Manifest.permission.POST_NOTIFICATIONS)) return;
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        long asked = prefs.getLong("notify_asked_at", 0);
        if (asked > 0 && (System.currentTimeMillis() - asked < NOTIFY_ASK_MS
                || !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) return;
        prefs.edit().putLong("notify_asked_at", System.currentTimeMillis()).apply();
        requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
    }

    private void hapticFeedback(String kind) {
        if (web == null) return;
        int effect;
        if ("success".equals(kind)) {
            effect = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
        } else if ("send".equals(kind)) {
            effect = HapticFeedbackConstants.VIRTUAL_KEY;
        } else {
            effect = HapticFeedbackConstants.CLOCK_TICK;
        }
        web.performHapticFeedback(effect);
    }

    private void setCallAudio(boolean on) {
        AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (am == null || on == callAudio) return;
        callAudio = on;
        if (on) {
            ensureAudible(am);
            routeCallAudio(am);
            // WebView switches to call mode (and may pick its own output) a moment after the
            // microphone starts, and again when the first guest's sound arrives: check again.
            for (long ms : new long[] {700, 2000, 5000, 10000})
                ui.postDelayed(() -> { if (callAudio) routeCallAudio(am); }, ms);
            audioDevices = new AudioDeviceCallback() {
                @Override
                public void onAudioDevicesAdded(AudioDeviceInfo[] added) {
                    if (callAudio) routeCallAudio(am);
                }

                @Override
                public void onAudioDevicesRemoved(AudioDeviceInfo[] removed) {
                    if (callAudio) routeCallAudio(am);
                }
            };
            am.registerAudioDeviceCallback(audioDevices, ui);
            if (Build.VERSION.SDK_INT >= 31) {
                modeListener = mode -> { if (callAudio) routeCallAudio(am); };
                deviceListener = device -> { if (callAudio) routeCallAudio(am); };
                am.addOnModeChangedListener(getMainExecutor(), modeListener);
                am.addOnCommunicationDeviceChangedListener(getMainExecutor(), deviceListener);
            }
        } else {
            setVolumeControlStream(AudioManager.USE_DEFAULT_STREAM_TYPE);
            if (audioDevices != null) am.unregisterAudioDeviceCallback(audioDevices);
            audioDevices = null;
            try {
                if (Build.VERSION.SDK_INT >= 31) {
                    if (modeListener != null) am.removeOnModeChangedListener(modeListener);
                    if (deviceListener != null) am.removeOnCommunicationDeviceChangedListener(deviceListener);
                    modeListener = null;
                    deviceListener = null;
                    if (movedToSpeaker || routedToHeadset) am.clearCommunicationDevice();
                } else {
                    if (movedToSpeaker && am.isSpeakerphoneOn()) am.setSpeakerphoneOn(false);
                    if (scoStarted) {
                        am.setBluetoothScoOn(false);
                        am.stopBluetoothSco();
                    }
                }
            } catch (RuntimeException ignored) {
                // Audio routing is best effort.
            }
            movedToSpeaker = false;
            routedToHeadset = false;
            scoStarted = false;
        }
    }

    private static boolean isWired(int type) {
        return type == AudioDeviceInfo.TYPE_WIRED_HEADSET
                || type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                || type == AudioDeviceInfo.TYPE_USB_HEADSET;
    }

    /** Bluetooth headphones playing media (music profile or LE Audio), not a watch or car kit. */
    private static boolean isBluetoothMedia(int type) {
        return type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                || (Build.VERSION.SDK_INT >= 31 && type == AudioDeviceInfo.TYPE_BLE_HEADSET);
    }

    /**
     * The headset the call sound and microphone belong on, or null for none (Android 12+): a
     * wired or USB headset, else the Bluetooth headphones that were playing the media (same
     * address). A Bluetooth device that only carries calls (a watch, earbuds' other half) is
     * never chosen, and the loudspeaker stays the choice without headphones.
     */
    private static AudioDeviceInfo headsetFor(AudioManager am) {
        java.util.List<AudioDeviceInfo> comm = am.getAvailableCommunicationDevices();
        for (AudioDeviceInfo d : comm) if (isWired(d.getType())) return d;
        java.util.Set<String> media = new java.util.HashSet<>();
        boolean anyMedia = false;
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS))
            if (isBluetoothMedia(d.getType())) {
                anyMedia = true;
                if (d.getAddress() != null && !d.getAddress().isEmpty()) media.add(d.getAddress());
            }
        if (!anyMedia) return null;
        AudioDeviceInfo only = null;
        int bluetooth = 0;
        for (AudioDeviceInfo d : comm) {
            int t = d.getType();
            if (t != AudioDeviceInfo.TYPE_BLUETOOTH_SCO && t != AudioDeviceInfo.TYPE_BLE_HEADSET) continue;
            if (media.contains(d.getAddress())) return d;
            bluetooth++;
            only = d;
        }
        // Addresses hidden: one Bluetooth call device next to playing headphones is them.
        return media.isEmpty() && bluetooth == 1 ? only : null;
    }

    /**
     * Keeps the LIVE on the headphones you were listening with (wired, USB or Bluetooth: sound
     * and microphone both), otherwise moves call sound from the quiet earpiece to the
     * loudspeaker. A Bluetooth device you were not listening with (a watch, a car, earbuds in
     * their case) is never picked. The volume keys follow the stream that is playing.
     */
    private void routeCallAudio(AudioManager am) {
        boolean call = am.getMode() == AudioManager.MODE_IN_COMMUNICATION;
        setVolumeControlStream(call ? AudioManager.STREAM_VOICE_CALL : AudioManager.USE_DEFAULT_STREAM_TYPE);
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                AudioDeviceInfo now = am.getCommunicationDevice();
                AudioDeviceInfo headset = headsetFor(am);
                if (headset != null) {
                    if (now == null || now.getId() != headset.getId())
                        routedToHeadset = am.setCommunicationDevice(headset) || routedToHeadset;
                    return;
                }
                if (now != null && now.getType() != AudioDeviceInfo.TYPE_BUILTIN_EARPIECE
                        && now.getType() != AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                    // A headset we put the sound on is gone: let Android choose again.
                    if (routedToHeadset && !isWired(now.getType())) {
                        am.clearCommunicationDevice();
                        routedToHeadset = false;
                        now = am.getCommunicationDevice();
                    } else return;
                }
                if (now != null && now.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) return;
                for (AudioDeviceInfo d : am.getAvailableCommunicationDevices())
                    if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                        movedToSpeaker = am.setCommunicationDevice(d) || movedToSpeaker;
                        return;
                    }
            } else if (call) {
                boolean wired = false;
                boolean btMedia = false;
                for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                    if (isWired(d.getType())) wired = true;
                    if (isBluetoothMedia(d.getType())) btMedia = true;
                }
                // Android routes a wired headset by itself.
                if (wired) return;
                if (btMedia && am.isBluetoothScoAvailableOffCall()) {
                    if (!scoStarted) {
                        if (am.isSpeakerphoneOn() && movedToSpeaker) am.setSpeakerphoneOn(false);
                        movedToSpeaker = false;
                        am.startBluetoothSco();
                        am.setBluetoothScoOn(true);
                        scoStarted = true;
                    }
                    return;
                }
                if (scoStarted) {
                    // The headphones went away: back to the loudspeaker.
                    am.setBluetoothScoOn(false);
                    am.stopBluetoothSco();
                    scoStarted = false;
                }
                if (!am.isSpeakerphoneOn()) {
                    am.setSpeakerphoneOn(true);
                    movedToSpeaker = true;
                }
            }
        } catch (RuntimeException ignored) {
            // Audio routing is best effort.
        }
    }

    /**
     * WebView may play the LIVE on the media stream or the call stream once the microphone is
     * live. Many phones keep the call volume very low (1 of 11 was common in the sound reports),
     * so everyone on the mic sounded silent: a volume under 30% is raised to 60% when the mic
     * starts. A microphone Android left muted after a phone call is switched back on.
     */
    private void ensureAudible(AudioManager am) {
        try {
            for (int stream : new int[] {AudioManager.STREAM_MUSIC, AudioManager.STREAM_VOICE_CALL}) {
                int max = am.getStreamMaxVolume(stream);
                if (max > 0 && am.getStreamVolume(stream) * 10 < max * 3)
                    am.setStreamVolume(stream, Math.max(1, (max * 6 + 9) / 10), AudioManager.FLAG_SHOW_UI);
            }
        } catch (RuntimeException ignored) {
            // Do Not Disturb can refuse volume changes; nothing else to do.
        }
        try {
            if (am.isMicrophoneMute()) am.setMicrophoneMute(false);
        } catch (RuntimeException ignored) {
            // Some phones refuse this without MODIFY_AUDIO_SETTINGS rights; nothing else to do.
        }
    }

    /**
     * While the microphone is live the volume keys change both the call and the media volume,
     * since WebView may play the LIVE on either: one key press always changes what you hear.
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (callAudio && (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN)) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    int dir = code == KeyEvent.KEYCODE_VOLUME_UP ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER;
                    try {
                        am.adjustStreamVolume(AudioManager.STREAM_VOICE_CALL, dir, 0);
                        am.adjustStreamVolume(AudioManager.STREAM_MUSIC, dir, AudioManager.FLAG_SHOW_UI);
                    } catch (RuntimeException ignored) {
                        // Do Not Disturb can refuse volume changes.
                    }
                }
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private static String streamVolume(AudioManager am, int stream) {
        return am.getStreamVolume(stream) + "/" + am.getStreamMaxVolume(stream);
    }

    /** What Android does with the sound right now, for the LIVE's sound report. */
    private String audioState() {
        AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return "{}";
        StringBuilder outs = new StringBuilder();
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            if (outs.length() > 0) outs.append(',');
            outs.append(d.getType());
        }
        String device = "";
        if (Build.VERSION.SDK_INT >= 31) {
            AudioDeviceInfo now = am.getCommunicationDevice();
            device = now == null ? "none" : String.valueOf(now.getType());
        }
        return "{\"mode\":" + am.getMode()
                + ",\"call\":" + callAudio
                + ",\"speaker\":" + am.isSpeakerphoneOn()
                + ",\"moved\":" + movedToSpeaker
                + ",\"headset\":" + (routedToHeadset || scoStarted)
                + ",\"device\":\"" + device + "\""
                + ",\"outputs\":\"" + outs + "\""
                + ",\"voice\":\"" + streamVolume(am, AudioManager.STREAM_VOICE_CALL) + "\""
                + ",\"music\":\"" + streamVolume(am, AudioManager.STREAM_MUSIC) + "\""
                + ",\"micMuted\":" + am.isMicrophoneMute()
                + ",\"sdk\":" + Build.VERSION.SDK_INT + "}";
    }

    private class ShellClient extends WebViewClient {
        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            // A fresh page load never keeps the story screenshot block on, nor the call audio.
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            setCallAudio(false);
            // Nor the floating LIVE window: the new page asks again if it is a LIVE.
            pipAllowed = false;
            updatePipParams();
            super.onPageStarted(view, url, favicon);
        }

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

        /** The page's location request (Go LIVE): only our own site, after Android's own prompt. */
        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            runOnUiThread(() -> handleGeolocation(origin, callback));
        }

        @Override
        public void onGeolocationPermissionsHidePrompt() {
            pendingGeo = null;
            pendingGeoOrigin = null;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (pendingFiles != null) pendingFiles.onReceiveValue(null);
            pendingFiles = callback;
            boolean multiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
            // Pictures and videos open the phone's Gallery (like TikTok), never the Files app.
            Intent gallery = galleryFor(acceptTypes(params), multiple);
            if (gallery != null) {
                try {
                    startActivityForResult(gallery, REQ_FILES);
                    return true;
                } catch (ActivityNotFoundException | SecurityException e) {
                    // No gallery on this phone: the usual picker below.
                }
            }
            try {
                Intent picker = pickerFor(params);
                if (multiple) picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                startActivityForResult(Intent.createChooser(picker, null), REQ_FILES);
                return true;
            } catch (ActivityNotFoundException e) {
                pendingFiles = null;
                return false;
            }
        }

        private List<String> acceptTypes(FileChooserParams params) {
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
            return types;
        }

        /**
         * The Gallery for pages that only take pictures and/or videos (1.0.14+): Android's photo
         * picker where the phone has it (Android 13+, or 11-12 updated through Google Play),
         * otherwise the gallery app through ACTION_PICK. Null for anything else (documents),
         * or when no gallery can answer, so the usual picker opens instead.
         */
        private Intent galleryFor(List<String> types, boolean multiple) {
            if (types.isEmpty()) return null;
            boolean images = false;
            boolean videos = false;
            for (String t : types) {
                if (t.startsWith("image/")) images = true;
                else if (t.startsWith("video/")) videos = true;
                else return null;
            }
            String type = images && videos ? null : (images ? "image/*" : "video/*");
            if (photoPicker()) {
                Intent picker = new Intent(MediaStore.ACTION_PICK_IMAGES);
                if (type != null) picker.setType(type);
                if (multiple) {
                    picker.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, MediaStore.getPickImagesMaxLimit());
                }
                return picker;
            }
            if (type == null) return null;
            Intent pick = new Intent(Intent.ACTION_PICK);
            pick.setDataAndType(images
                    ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Video.Media.EXTERNAL_CONTENT_URI, type);
            if (multiple) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            return pick.resolveActivity(getPackageManager()) != null ? pick : null;
        }

        private boolean photoPicker() {
            if (Build.VERSION.SDK_INT >= 33) return true;
            return Build.VERSION.SDK_INT >= 30
                    && SdkExtensions.getExtensionVersion(Build.VERSION_CODES.R) >= 2;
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

    /** Rough location for the LIVE's country / city; never remembered by WebView itself. */
    private void handleGeolocation(String origin, GeolocationPermissions.Callback callback) {
        if (origin == null || !isOwnSite(Uri.parse(origin))) { callback.invoke(origin, false, false); return; }
        if (has(Manifest.permission.ACCESS_COARSE_LOCATION)) { callback.invoke(origin, true, false); return; }
        if (pendingGeo != null) pendingGeo.invoke(pendingGeoOrigin, false, false);
        pendingGeo = callback;
        pendingGeoOrigin = origin;
        requestPermissions(new String[] {Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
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
        if (requestCode == REQ_NOTIFY) {
            if (notificationsOn() && Push.start(this)) Push.fetchToken(this::sendToken);
            return;
        }
        if (requestCode == REQ_LOCATION) {
            if (pendingGeo != null) {
                pendingGeo.invoke(pendingGeoOrigin, has(Manifest.permission.ACCESS_COARSE_LOCATION), false);
            }
            pendingGeo = null;
            pendingGeoOrigin = null;
            return;
        }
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

    // Android 13+ (and always when targeting Android 16) sends Back through OnBackInvokedCallback
    // instead of onBackPressed; both run the same steps.
    private void registerBack() {
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
    }

    private void handleBack() {
        if (fullscreenView != null) {
            if (fullscreenCallback != null) fullscreenCallback.onCustomViewHidden();
            return;
        }
        if (web != null && web.canGoBack()) { web.goBack(); return; }
        // Like Android's own Back on the first screen: leave the app, keep it in Recents.
        moveTaskToBack(true);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
        if (web.getUrl() != null) outState.putString("kt_url", web.getUrl());
    }

    private boolean canPip() {
        return Build.VERSION.SDK_INT >= 26
                && getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }

    private PictureInPictureParams pipParams() {
        PictureInPictureParams.Builder b = new PictureInPictureParams.Builder()
                .setAspectRatio(new Rational(9, 16));
        // Android 12+: a swipe Home floats the LIVE by itself, smoothly.
        if (Build.VERSION.SDK_INT >= 31) b.setAutoEnterEnabled(pipAllowed).setSeamlessResizeEnabled(false);
        return b.build();
    }

    private void updatePipParams() {
        if (!canPip()) return;
        try {
            setPictureInPictureParams(pipParams());
        } catch (Exception ignored) {
            /* PiP turned off for this app in Android settings */
        }
    }

    /** Home, Recents or another app while a LIVE is open: keep it playing in a small window. */
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (!pipAllowed || !canPip() || fullscreenView != null) return;
        if (Build.VERSION.SDK_INT >= 31) return; // auto-enter already handles it
        try {
            enterPictureInPictureMode(pipParams());
        } catch (Exception ignored) {
            /* PiP turned off for this app in Android settings */
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean inPip, Configuration newConfig) {
        super.onPictureInPictureModeChanged(inPip, newConfig);
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('kt-pip',{detail:" + inPip + "}))", null);
    }

    private boolean floating() {
        return Build.VERSION.SDK_INT >= 24 && isInPictureInPictureMode();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        webPaused = false;
    }

    @Override
    protected void onPause() {
        // In the floating window the activity is paused but still on screen: keep the LIVE running.
        if (!floating()) {
            web.onPause();
            webPaused = true;
        }
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onStop() {
        // The floating window was closed (or the app really left): pause like any background app.
        if (!webPaused) {
            web.onPause();
            webPaused = true;
        }
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (current.get() == this) current = new WeakReference<>(null);
        setCallAudio(false);
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

}
