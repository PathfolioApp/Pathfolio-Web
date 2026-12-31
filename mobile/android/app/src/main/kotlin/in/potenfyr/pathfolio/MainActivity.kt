package `in`.potenfyr.pathfolio

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.ActionCodeSettings
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.messaging.FirebaseMessaging
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var pendingPermission: MethodChannel.Result? = null
    private var pendingGoogleSignIn: MethodChannel.Result? = null
    private var channel: MethodChannel? = null
    private var authChannel: MethodChannel? = null
    private var timerChannel: MethodChannel? = null
    private var iconChannel: MethodChannel? = null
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
        authChannel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "pathfolio/auth")
        authChannel?.setMethodCallHandler { call, result ->
            when (call.method) {
                "available" -> result.success(FirebaseApp.getApps(this).isNotEmpty())
                "signInWithGoogle" -> startGoogleSignIn(result)
                "signInWithEmail" -> {
                    val email = call.argument<String>("email")?.trim().orEmpty()
                    val password = call.argument<String>("password").orEmpty()
                    signInWithFirebaseEmail(email, password, result)
                }
                "sendSignInLink" -> {
                    val email = call.argument<String>("email")?.trim().orEmpty()
                    sendFirebaseSignInLink(email, result)
                }
                "isSignInLink" -> {
                    val link = call.argument<String>("link").orEmpty()
                    result.success(FirebaseApp.getApps(this).isNotEmpty() && link.isNotEmpty() && FirebaseAuth.getInstance().isSignInWithEmailLink(link))
                }
                "signInWithEmailLink" -> {
                    val email = call.argument<String>("email")?.trim().orEmpty()
                    val link = call.argument<String>("link").orEmpty()
                    signInWithFirebaseEmailLink(email, link, result)
                }
                "signOut" -> {
                    if (FirebaseApp.getApps(this).isNotEmpty()) {
                        FirebaseAuth.getInstance().signOut()
                        val clientIdRes = resources.getIdentifier("default_web_client_id", "string", packageName)
                        if (clientIdRes != 0) {
                            val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                                .requestIdToken(getString(clientIdRes))
                                .requestEmail()
                                .setHostedDomain("kiit.ac.in")
                                .build()
                            GoogleSignIn.getClient(this, gso).signOut()
                        }
                    }
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }
        PathfolioTimerReceiver.ensureChannel(this)
        timerChannel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "pathfolio/timer")
        timerChannel?.setMethodCallHandler { call, result ->
            when (call.method) {
                "schedule" -> {
                    val id = call.argument<Int>("id") ?: 41001
                    val title = call.argument<String>("title") ?: "Pathfolio timer"
                    val body = call.argument<String>("body") ?: "Your timer has finished."
                    val triggerAtMs = call.argument<Long>("triggerAtMs")
                        ?: (System.currentTimeMillis() + 1000L)
                    val intent = Intent(this, PathfolioTimerReceiver::class.java).apply {
                        putExtra("id", id)
                        putExtra("title", title)
                        putExtra("body", body)
                    }
                    val pending = PendingIntent.getBroadcast(
                        this,
                        id,
                        intent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                    val alarmManager = getSystemService(Context.ALARM_SERVICE) as AlarmManager
                    try {
                        alarmManager.setAndAllowWhileIdle(
                            AlarmManager.RTC_WAKEUP,
                            triggerAtMs,
                            pending
                        )
                        result.success(true)
                    } catch (_: SecurityException) {
                        result.success(false)
                    }
                }
                "cancel" -> {
                    val id = call.argument<Int>("id") ?: 41001
                    val intent = Intent(this, PathfolioTimerReceiver::class.java)
                    val pending = PendingIntent.getBroadcast(
                        this,
                        id,
                        intent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                    val alarmManager = getSystemService(Context.ALARM_SERVICE) as AlarmManager
                    alarmManager.cancel(pending)
                    result.success(null)
                }
                "showNow" -> {
                    val id = call.argument<Int>("id") ?: 41999
                    val title = call.argument<String>("title") ?: "Pathfolio timer"
                    val body = call.argument<String>("body") ?: "Timer notifications are active."
                    PathfolioTimerReceiver.showTimerNotification(this, id, title, body)
                    result.success(notificationManager.areNotificationsEnabled())
                }
                "startLive" -> {
                    val title = call.argument<String>("title") ?: "Focus timer"
                    val subtitle = call.argument<String>("subtitle") ?: "Timer running"
                    val endsAtMs = call.argument<Long>("endsAtMs")
                        ?: (System.currentTimeMillis() + 60_000L)
                    PathfolioTimerReceiver.showLiveTimer(this, title, subtitle, endsAtMs)
                    result.success(true)
                }
                "stopLive" -> {
                    PathfolioTimerReceiver.cancelLiveTimer(this)
                    result.success(true)
                }
                else -> result.notImplemented()
            }
        }
        iconChannel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "pathfolio/icon")
        iconChannel?.setMethodCallHandler { call, result ->
            val holidayComponent = ComponentName(this, "in.potenfyr.pathfolio.MainActivityHoliday")
            val defaultComponent = ComponentName(this, "in.potenfyr.pathfolio.MainActivity")
            when (call.method) {
                "getIcon" -> {
                    val state = packageManager.getComponentEnabledSetting(holidayComponent)
                    result.success(if (state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) "holiday" else "classic")
                }
                "setIcon" -> {
                    val icon = call.argument<String>("icon") ?: "classic"
                    try {
                        if (icon == "holiday") {
                            packageManager.setComponentEnabledSetting(
                                holidayComponent,
                                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                                PackageManager.DONT_KILL_APP
                            )
                            packageManager.setComponentEnabledSetting(
                                defaultComponent,
                                PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                                PackageManager.DONT_KILL_APP
                            )
                        } else {
                            packageManager.setComponentEnabledSetting(
                                defaultComponent,
                                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                                PackageManager.DONT_KILL_APP
                            )
                            packageManager.setComponentEnabledSetting(
                                holidayComponent,
                                PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                                PackageManager.DONT_KILL_APP
                            )
                        }
                        result.success(true)
                    } catch (_: Exception) {
                        result.success(false)
                    }
                }
                else -> result.notImplemented()
            }
        }
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        PathfolioMessagingService.events = null
        pendingPermission?.success(false)
        pendingPermission = null
        pendingGoogleSignIn?.error("cancelled", "Sign-in interrupted.", null)
        pendingGoogleSignIn = null
        channel?.setMethodCallHandler(null)
        channel = null
        authChannel?.setMethodCallHandler(null)
        authChannel = null
        timerChannel?.setMethodCallHandler(null)
        timerChannel = null
        iconChannel?.setMethodCallHandler(null)
        iconChannel = null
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

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == 1803) {
            val pending = pendingGoogleSignIn ?: return
            pendingGoogleSignIn = null
            if (data == null) {
                pending.error("cancelled", "Google sign-in was cancelled.", null)
                return
            }
            try {
                val account = GoogleSignIn.getSignedInAccountFromIntent(data).getResult(ApiException::class.java)
                val idToken = account.idToken
                if (idToken.isNullOrBlank()) {
                    pending.error("auth", "Google sign-in did not return an ID token.", null)
                    return
                }
                FirebaseAuth.getInstance()
                    .signInWithCredential(GoogleAuthProvider.getCredential(idToken, null))
                    .addOnCompleteListener { authTask ->
                        if (!authTask.isSuccessful) {
                            pending.error("auth", authTask.exception?.message ?: "Firebase sign-in failed.", null)
                            return@addOnCompleteListener
                        }
                        val user = FirebaseAuth.getInstance().currentUser
                        if (user == null) {
                            pending.error("auth", "Firebase user unavailable.", null)
                            return@addOnCompleteListener
                        }
                        user.getIdToken(true).addOnCompleteListener { tokenTask ->
                            if (tokenTask.isSuccessful && !tokenTask.result?.token.isNullOrBlank()) {
                                pending.success(tokenTask.result?.token)
                            } else {
                                pending.error("token", tokenTask.exception?.message ?: "Unable to fetch Firebase ID token.", null)
                            }
                        }
                    }
            } catch (error: ApiException) {
                pending.error("auth", "Google sign-in failed (code ${error.statusCode}).", null)
            }
        }
    }

    private fun startGoogleSignIn(result: MethodChannel.Result) {
        if (FirebaseApp.getApps(this).isEmpty()) {
            result.error("unavailable", "Firebase is unavailable in this build.", null)
            return
        }
        val clientIdRes = resources.getIdentifier("default_web_client_id", "string", packageName)
        if (clientIdRes == 0) {
            result.error("unavailable", "Google Sign-In client ID is not configured.", null)
            return
        }
        if (pendingGoogleSignIn != null) {
            result.error("busy", "A Google sign-in is already in progress.", null)
            return
        }
        val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(getString(clientIdRes))
            .requestEmail()
            .setHostedDomain("kiit.ac.in")
            .build()
        pendingGoogleSignIn = result
        @Suppress("DEPRECATION")
        startActivityForResult(GoogleSignIn.getClient(this, gso).signInIntent, 1803)
    }

    private fun signInWithFirebaseEmail(email: String, password: String, result: MethodChannel.Result) {
        if (FirebaseApp.getApps(this).isEmpty()) {
            result.error("unavailable", "Firebase is unavailable in this build.", null)
            return
        }
        if (email.isEmpty() || password.isEmpty()) {
            result.error("invalid", "Enter your email and password.", null)
            return
        }
        FirebaseAuth.getInstance().signInWithEmailAndPassword(email, password)
            .addOnCompleteListener { authTask ->
                if (!authTask.isSuccessful) {
                    result.error("auth", authTask.exception?.message ?: "Invalid institutional email or password.", null)
                    return@addOnCompleteListener
                }
                val user = FirebaseAuth.getInstance().currentUser
                if (user == null) {
                    result.error("auth", "Firebase user unavailable.", null)
                    return@addOnCompleteListener
                }
                if (!user.isEmailVerified) {
                    user.sendEmailVerification()
                    result.error("unverified", "Verify your email address using the link sent to your inbox, then sign in again.", null)
                    return@addOnCompleteListener
                }
                user.getIdToken(true).addOnCompleteListener { tokenTask ->
                    if (tokenTask.isSuccessful && !tokenTask.result?.token.isNullOrBlank()) {
                        result.success(tokenTask.result?.token)
                    } else {
                        result.error("token", tokenTask.exception?.message ?: "Unable to fetch Firebase ID token.", null)
                    }
                }
            }
    }

    private fun sendFirebaseSignInLink(email: String, result: MethodChannel.Result) {
        if (FirebaseApp.getApps(this).isEmpty()) {
            result.error("unavailable", "Firebase is unavailable in this build.", null)
            return
        }
        if (email.isEmpty()) {
            result.error("invalid", "Enter your email address.", null)
            return
        }
        if (email.equals("admin@kiit.ac.in", ignoreCase = true)) {
            result.error("invalid", "This email address is reserved and cannot be used.", null)
            return
        }
        val settings = ActionCodeSettings.newBuilder()
            .setUrl("https://pathfolio.potenfyr.in/signin")
            .setHandleCodeInApp(true)
            .setAndroidPackageName(packageName, true, null)
            .build()
        FirebaseAuth.getInstance().sendSignInLinkToEmail(email, settings)
            .addOnCompleteListener { task ->
                if (task.isSuccessful) result.success(true)
                else result.error("auth", task.exception?.message ?: "Unable to send sign-in link.", null)
            }
    }

    private fun signInWithFirebaseEmailLink(email: String, link: String, result: MethodChannel.Result) {
        if (FirebaseApp.getApps(this).isEmpty()) {
            result.error("unavailable", "Firebase is unavailable in this build.", null)
            return
        }
        if (email.isEmpty() || link.isEmpty()) {
            result.error("invalid", "Email and sign-in link are required.", null)
            return
        }
        FirebaseAuth.getInstance().signInWithEmailLink(email, link)
            .addOnCompleteListener { authTask ->
                if (!authTask.isSuccessful) {
                    result.error("auth", authTask.exception?.message ?: "Invalid or expired sign-in link.", null)
                    return@addOnCompleteListener
                }
                val user = FirebaseAuth.getInstance().currentUser
                if (user == null) {
                    result.error("auth", "Firebase user unavailable.", null)
                    return@addOnCompleteListener
                }
                user.getIdToken(true).addOnCompleteListener { tokenTask ->
                    if (tokenTask.isSuccessful && !tokenTask.result?.token.isNullOrBlank()) {
                        result.success(tokenTask.result?.token)
                    } else {
                        result.error("token", tokenTask.exception?.message ?: "Unable to fetch Firebase ID token.", null)
                    }
                }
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
