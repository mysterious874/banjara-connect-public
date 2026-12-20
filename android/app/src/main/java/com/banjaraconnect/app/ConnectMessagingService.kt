package com.banjaraconnect.app

import android.content.Intent
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class ConnectMessagingService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        val data = message.data
        if (data["type"] != "incoming_call") return
        val callId = data["call_id"]?.takeIf { it.isNotBlank() } ?: return
        val intent = Intent(this, IncomingCallActivity::class.java).apply {
            putExtra(IncomingCallActivity.EXTRA_CALL_ID, callId)
            putExtra(IncomingCallActivity.EXTRA_CALLER, data["caller_name"] ?: "Connect caller")
            putExtra(IncomingCallActivity.EXTRA_CALL_TYPE, data["call_type"] ?: "voice")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        startActivity(intent)
    }

    override fun onNewToken(token: String) {
        // TODO: upload token to the authenticated user's Supabase device-token record.
        // Never associate an FCM token with a user before validating the user's session.
    }
}
