package `in`.potenfyr.pathfolio

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

class PathfolioTimerReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra("id", 41001)
        val title = intent.getStringExtra("title") ?: "Pathfolio timer"
        val body = intent.getStringExtra("body") ?: "Your timer has finished."
        cancelLiveTimer(context)
        showTimerNotification(context, id, title, body)
    }

    companion object {
        const val CHANNEL_ID = "pathfolio_timers"
        const val LIVE_CHANNEL_ID = "pathfolio_timer_live_v2"
        const val LIVE_NOTIFICATION_ID = 41500

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                val alertChannel = NotificationChannel(
                    CHANNEL_ID,
                    "Timers and reminders",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Alerts for focus timers, interviews, and placement deadlines."
                }
                manager.createNotificationChannel(alertChannel)

                // IMPORTANCE_DEFAULT (quiet) is required by Android 16 Live Updates / promoted ongoing chips.
                val liveChannel = NotificationChannel(
                    LIVE_CHANNEL_ID,
                    "Active focus timer",
                    NotificationManager.IMPORTANCE_DEFAULT
                ).apply {
                    description = "Live countdown displayed in the status bar and camera area while a timer runs."
                    setSound(null, null)
                    enableVibration(false)
                    enableLights(false)
                    setShowBadge(false)
                }
                manager.createNotificationChannel(liveChannel)
            }
        }

        fun showLiveTimer(context: Context, title: String, subtitle: String, endsAtMs: Long) {
            ensureChannel(context)
            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("screen", "timers")
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                LIVE_NOTIFICATION_ID,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val notification: Notification = if (Build.VERSION.SDK_INT >= 26) {
                val builder = Notification.Builder(context, LIVE_CHANNEL_ID)
                    .setSmallIcon(Icon.createWithResource(context, R.drawable.ic_notification))
                    .setContentTitle(title)
                    .setContentText(subtitle)
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setUsesChronometer(true)
                    .setChronometerCountDown(true)
                    .setWhen(endsAtMs)
                    .setShowWhen(true)
                    .setCategory(Notification.CATEGORY_STOPWATCH)
                    .setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setContentIntent(pendingIntent)
                // Android 16 (API 36+) Live Updates / Dynamic Island chip promotion lives on Notification.Builder.
                if (Build.VERSION.SDK_INT >= 36) {
                    try {
                        builder.javaClass
                            .getMethod("setRequestPromotedOngoing", Boolean::class.javaPrimitiveType)
                            .invoke(builder, true)
                        val remainingMins = ((endsAtMs - System.currentTimeMillis()) / 60_000L).coerceAtLeast(1L)
                        builder.javaClass
                            .getMethod("setShortCriticalText", CharSequence::class.java)
                            .invoke(builder, "${remainingMins}m")
                    } catch (_: Exception) {
                        // Safely ignore on OEMs without the promoted ongoing API.
                    }
                }
                builder.build()
            } else {
                NotificationCompat.Builder(context, LIVE_CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_notification)
                    .setContentTitle(title)
                    .setContentText(subtitle)
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setUsesChronometer(true)
                    .setChronometerCountDown(true)
                    .setWhen(endsAtMs)
                    .setShowWhen(true)
                    .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setContentIntent(pendingIntent)
                    .build()
            }

            try {
                NotificationManagerCompat.from(context).notify(LIVE_NOTIFICATION_ID, notification)
            } catch (_: SecurityException) {
                // Notification permission not granted on Android 13+.
            }
        }

        fun cancelLiveTimer(context: Context) {
            NotificationManagerCompat.from(context).cancel(LIVE_NOTIFICATION_ID)
        }

        fun showTimerNotification(context: Context, id: Int, title: String, body: String) {
            ensureChannel(context)
            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("screen", "timers")
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                id,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()
            try {
                NotificationManagerCompat.from(context).notify(id, notification)
            } catch (_: SecurityException) {
                // Notification permission not granted on Android 13+.
            }
        }
    }
}
