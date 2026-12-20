package com.banjaraconnect.app

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat

class IncomingCallActivity : Activity() {
    companion object {
        const val EXTRA_CALL_ID = "call_id"
        const val EXTRA_CALLER = "caller_name"
        const val EXTRA_CALL_TYPE = "call_type"
    }

    private var callNotificationId: Int = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val callId = intent.getStringExtra(EXTRA_CALL_ID).orEmpty()
        val caller = intent.getStringExtra(EXTRA_CALLER) ?: "Connect caller"
        callNotificationId = callId.hashCode()
        if (callId.isBlank()) { finish(); return }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(28, 28, 28, 28)
        }
        root.addView(TextView(this).apply { text = "Incoming Connect call"; textSize = 25f })
        root.addView(TextView(this).apply { text = caller; textSize = 20f; setPadding(0, 20, 0, 36) })
        root.addView(TextView(this).apply {
            text = "Native call controls are being connected. Use the Connect app to answer or decline."
            textSize = 14f
            setPadding(0, 0, 0, 24)
        })
        root.addView(Button(this).apply {
            text = "Open Connect"
            setOnClickListener {
                stopRinging()
                val openApp = Intent(this@IncomingCallActivity, MainActivity::class.java).apply {
                    putExtra(MainActivity.EXTRA_INCOMING_CALL_ID, intent.getStringExtra(EXTRA_CALL_ID))
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
                startActivity(openApp)
                finish()
            }
        })
        root.addView(Button(this).apply {
            text = "Dismiss"
            setOnClickListener { stopRinging(); finish() }
        })
        setContentView(root)
        try {
            ContextCompat.startForegroundService(this, android.content.Intent(this, CallRingtoneService::class.java))
        } catch (_: Exception) {
            // The heads-up/full-screen notification remains available if audio service start is denied.
        }
    }

    private fun stopRinging() {
        stopService(android.content.Intent(this, CallRingtoneService::class.java))
        getSystemService(android.app.NotificationManager::class.java).cancel(callNotificationId)
    }

    override fun onDestroy() {
        super.onDestroy()
    }
}
