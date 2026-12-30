package `in`.potenfyr.pathfolio

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class PathfolioMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        events?.invoke("tokenChanged")
    }

    override fun onMessageReceived(message: RemoteMessage) {
        if (message.data["screen"] == "notifications") events?.invoke("received")
    }

    companion object {
        @Volatile var events: ((String) -> Unit)? = null
    }
}
