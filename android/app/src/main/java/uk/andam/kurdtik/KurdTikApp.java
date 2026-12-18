package uk.andam.kurdtik;

import android.app.Application;

/**
 * Starts Firebase with the kept values before anything else runs, so a message that wakes the
 * app finds it ready (the app has no google-services.json; see Push).
 */
public class KurdTikApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Push.createChannels(this);
        Push.start(this);
    }
}
