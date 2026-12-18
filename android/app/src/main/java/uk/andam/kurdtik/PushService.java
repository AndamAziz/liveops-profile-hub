package uk.andam.kurdtik;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/** Firebase hands the app new tokens and the server's messages here, also while the app is closed. */
public class PushService extends FirebaseMessagingService {
    @Override
    public void onNewToken(String token) {
        Push.token = token;
        // An open page saves it at once (kt-push-token); otherwise the next start does.
        MainActivity.tokenChanged(token);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        Push.show(this, message.getData());
    }
}
