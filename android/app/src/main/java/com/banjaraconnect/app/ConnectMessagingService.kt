package com.banjaraconnect.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class ConnectMessagingService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        val data = message.data
        if (data["type"] != "incoming_call") return
        val callId = data["call_id"]?.takeIf { it.isNotBlank() } ?: return
        val caller = data["caller_name"]?.takeIf { it.isNotBlank() } ?: "Connect caller"
        val callType = data["call_type"]?.takeIf { it.isNotBlank() } ?: "voice"

        createCallChannel()
        try {
            ContextCompat.startForegroundService(this, Intent(this, CallRingtoneService::class.java))
        } catch (_: Exception) {
            // Android may deny background service startup; the call notification remains available.
        }
        val fullScreenIntent = Intent(this, IncomingCallActivity::class.java).apply {
            putExtra(IncomingCallActivity.EXTRA_CALL_ID, callId)
            putExtra(IncomingCallActivity.EXTRA_CALLER, caller)
            putExtra(IncomingCallActivity.EXTRA_CALL_TYPE, callType)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val fullScreenPendingIntent = PendingIntent.getActivity(
            this, callId.hashCode(), fullScreenIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        fun callActionPendingIntent(action: String, requestCode: Int): PendingIntent {
            val actionIntent = Intent(this, MainActivity::class.java).apply {
                putExtra(MainActivity.EXTRA_INCOMING_CALL_ID, callId)
                putExtra(MainActivity.EXTRA_INCOMING_CALL_ACTION, action)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            return PendingIntent.getActivity(
                this,
                requestCode,
                actionIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }
        val notification = NotificationCompat.Builder(this, CALL_CHANNEL)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle(caller)
            .setContentText(if (callType == "video") "Incoming video call" else "Incoming voice call")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setFullScreenIntent(fullScreenPendingIntent, true)
            .setContentIntent(fullScreenPendingIntent)
            .addAction(
                android.R.drawable.sym_action_call,
                "Answer",
                callActionPendingIntent("answer", callId.hashCode() + 1)
            )
            .addAction(
                android.R.drawable.ic_menu_close_clear_cancel,
                "Reject",
                callActionPendingIntent("reject", callId.hashCode() + 2)
            )
            .setTimeoutAfter(60_000L)
            .build()

        // Android/OEM policy may show this as a heads-up notification instead of
        // launching the full-screen activity. Never bypass background-launch rules.
        try {
            NotificationManagerCompat.from(this).notify(callId.hashCode(), notification)
        } catch (_: SecurityException) {
            // Notifications are unavailable until the user grants POST_NOTIFICATIONS.
        }
    }

    private fun createCallChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(
                NotificationChannel(CALL_CHANNEL, "Incoming calls", NotificationManager.IMPORTANCE_HIGH).apply {
                    description = "Alerts for incoming Connect voice and video calls"
                    lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                    setSound(
                        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 700, 350, 700, 350, 1200)
                }
            )
        }
    }

    override fun onNewToken(token: String) {
        // The web session registers this token against its authenticated user via the
        // restricted ConnectNative bridge. Never accept a user ID from the FCM payload.
        getSharedPreferences("connect_native", MODE_PRIVATE)
            .edit()
            .putString("fcm_token", token)
            .apply()
    }

    companion object { private const val CALL_CHANNEL = "connect_incoming_calls_v3" }
}
