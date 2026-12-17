package uk.andam.kurdtik;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Map;
import java.util.function.Consumer;

/**
 * Notifications (1.0.15+) through Firebase Cloud Messaging. The build carries no Firebase file:
 * the web app hands the app its project's public values (KurdTikNative.pushRegister), which are
 * kept on the phone so Firebase can start with the app, also when a message wakes it. The server
 * sends data messages; this class turns each into a notification that opens its page.
 */
final class Push {
    static final String PREFS = "kurdtik";
    private static final String KEY_CONFIG = "fcm_config";
    static final String CH_LIVE = "live";
    static final String CH_GENERAL = "general";
    private static final String SITE = "https://tik.andam.uk";

    /** This run's token (never a saved one: a backup restored on another phone would be stale). */
    static volatile String token = "";

    private Push() {}

    /** The page's values {appId, apiKey, projectId, senderId}, checked, or null. */
    static FirebaseOptions options(String json) {
        if (json == null || json.length() > 2000) return null;
        try {
            JSONObject o = new JSONObject(json);
            String appId = o.optString("appId");
            String apiKey = o.optString("apiKey");
            String projectId = o.optString("projectId");
            String senderId = o.optString("senderId");
            if (!appId.matches("1:[0-9]{5,20}:android:[0-9a-f]{6,40}")) return null;
            if (!apiKey.matches("AIza[0-9A-Za-z_-]{20,60}")) return null;
            if (!projectId.matches("[a-z][a-z0-9-]{4,40}")) return null;
            if (!senderId.matches("[0-9]{5,20}")) return null;
            return new FirebaseOptions.Builder()
                    .setApplicationId(appId)
                    .setApiKey(apiKey)
                    .setProjectId(projectId)
                    .setGcmSenderId(senderId)
                    .build();
        } catch (JSONException e) {
            return null;
        }
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Keeps the values for the next start (a changed project takes over from the next start). */
    static void save(Context c, String json) {
        if (!json.equals(prefs(c).getString(KEY_CONFIG, null))) {
            prefs(c).edit().putString(KEY_CONFIG, json).apply();
        }
    }

    /** Starts Firebase once per run from the kept values; true when it is running. */
    static synchronized boolean start(Context c) {
        try {
            if (!FirebaseApp.getApps(c).isEmpty()) return true;
            FirebaseOptions o = options(prefs(c).getString(KEY_CONFIG, null));
            if (o == null) return false;
            FirebaseApp.initializeApp(c, o);
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** This phone's token for the server (async; nothing when Firebase or Google Play services fail). */
    static void fetchToken(Consumer<String> done) {
        try {
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                if (!t.isSuccessful() || t.getResult() == null) return;
                token = t.getResult();
                done.accept(token);
            });
        } catch (RuntimeException ignored) {
            // Firebase did not start (no Google Play services): no notifications on this phone.
        }
    }

    static void createChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel live = new NotificationChannel(
                CH_LIVE, c.getString(R.string.channel_live), NotificationManager.IMPORTANCE_HIGH);
        live.setShowBadge(true);
        NotificationChannel general = new NotificationChannel(
                CH_GENERAL, c.getString(R.string.channel_general), NotificationManager.IMPORTANCE_DEFAULT);
        general.setShowBadge(true);
        nm.createNotificationChannel(live);
        nm.createNotificationChannel(general);
    }

    private static String clip(String s, int max) {
        if (s == null) return "";
        s = s.trim();
        return s.length() > max ? s.substring(0, max) : s;
    }

    /** Only our own pages open from a notification. */
    static String safeUrl(String url) {
        if (url == null) return SITE + "/notifications";
        Uri u = Uri.parse(url);
        boolean own = "https".equals(u.getScheme()) && "tik.andam.uk".equalsIgnoreCase(u.getHost());
        return own ? url : SITE + "/notifications";
    }

    /** One data message → one notification (the same tag replaces the earlier one). */
    static void show(Context c, Map<String, String> d) {
        String title = clip(d.get("title"), 120);
        String body = clip(d.get("body"), 500);
        if (title.isEmpty()) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || !nm.areNotificationsEnabled()) return;
        createChannels(c);
        boolean live = CH_LIVE.equals(d.get("channel"));
        String tag = clip(d.get("tag"), 120);
        int id = (tag.isEmpty() ? title + body : tag).hashCode();

        Intent open = new Intent(c, MainActivity.class)
                .setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse(safeUrl(d.get("url"))))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(
                c, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, live ? CH_LIVE : CH_GENERAL)
                : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_kurdtik)
                .setColor(0xFFFE2C55)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(tap)
                .setShowWhen(true)
                .setWhen(System.currentTimeMillis());
        if (Build.VERSION.SDK_INT < 26) {
            b.setDefaults(Notification.DEFAULT_ALL);
            setPriority(b, live);
        }
        try {
            int unread = Integer.parseInt(clip(d.get("unread"), 6));
            if (unread > 0) b.setNumber(unread);
        } catch (NumberFormatException ignored) {
            // No count.
        }
        try {
            nm.notify("kt", id, b.build());
        } catch (RuntimeException ignored) {
            // The phone refused (notifications turned off meanwhile).
        }
    }

    @SuppressWarnings("deprecation")
    private static void setPriority(Notification.Builder b, boolean live) {
        b.setPriority(live ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT);
    }
}
