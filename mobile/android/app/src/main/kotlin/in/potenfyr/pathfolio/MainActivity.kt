package `in`.potenfyr.pathfolio

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var pendingPermission: MethodChannel.Result? = null
    private var channel: MethodChannel? = null
    private val notificationManager get() = NotificationManagerCompat.from(this)

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "pathfolio/push")
        channel?.setMethodCallHandler { call, result ->
            when (call.method) {
                "available" -> result.success(FirebaseApp.getApps(this).isNotEmpty())
                "permission" -> result.success(notificationManager.areNotificationsEnabled())
                "requestPermission" -> requestNotificationPermission(result)
                "token" -> {
                    if (FirebaseApp.getApps(this).isEmpty()) {
                        result.error("unavailable", "Push is unavailable in this build.", null)
                    } else {
                        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                            if (task.isSuccessful) result.success(task.result)
                            else result.error("token", "Unable to register for push. Check Google Play services and your connection.", null)
                        }
                    }
                }
                "deleteToken" -> {
                    if (FirebaseApp.getApps(this).isEmpty()) result.success(null)
                    else FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener { result.success(null) }
                }
                "takeOpened" -> {
                    result.success(intent.getStringExtra("screen") == "notifications")
                    intent.removeExtra("screen")
                }
                else -> result.notImplemented()
            }
        }
        PathfolioMessagingService.events = { event ->
            runOnUiThread { channel?.invokeMethod(event, null) }
        }
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        PathfolioMessagingService.events = null
        pendingPermission?.success(false)
        pendingPermission = null
        channel?.setMethodCallHandler(null)
        channel = null
        super.cleanUpFlutterEngine(flutterEngine)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getStringExtra("screen") == "notifications") {
            intent.removeExtra("screen")
            channel?.invokeMethod("opened", null)
        }
    }

    private fun requestNotificationPermission(result: MethodChannel.Result) {
        if (Build.VERSION.SDK_INT < 33 ||
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
            result.success(notificationManager.areNotificationsEnabled())
            return
        }
        if (pendingPermission != null) {
            result.success(false)
            return
        }
        pendingPermission = result
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1802)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 1802) {
            pendingPermission?.success(grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED)
            pendingPermission = null
        }
    }
}
