package com.banjaraconnect.app

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class IncomingCallActivity : Activity() {
    companion object {
        const val EXTRA_CALL_ID = "call_id"
        const val EXTRA_CALLER = "caller_name"
        const val EXTRA_CALL_TYPE = "call_type"
        const val EXTRA_CALL_ACTION = "call_action"
    }

    private var callNotificationId: Int = 0
    private var currentCallId: String = ""
    private lateinit var callerLabel: TextView
    private lateinit var callTypeLabel: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, windowInsets ->
            val systemBars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(
                28 + systemBars.left,
                28 + systemBars.top,
                28 + systemBars.right,
                28 + systemBars.bottom
            )
            windowInsets
        }
        ViewCompat.requestApplyInsets(root)
        root.addView(TextView(this).apply { text = "Incoming Connect call"; textSize = 25f })
        callerLabel = TextView(this).apply { textSize = 20f; setPadding(0, 20, 0, 12) }
        root.addView(callerLabel)
        callTypeLabel = TextView(this).apply { textSize = 14f; setPadding(0, 0, 0, 24) }
        root.addView(callTypeLabel)
        root.addView(Button(this).apply {
            text = "Answer"
            setOnClickListener { openConnect("answer") }
        })
        root.addView(Button(this).apply {
            text = "Reject"
            setOnClickListener { openConnect("reject") }
        })
        setContentView(root)

        if (!showCall(intent)) return
        startRinging()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (showCall(intent)) startRinging()
    }

    private fun showCall(source: Intent): Boolean {
        val callId = source.getStringExtra(EXTRA_CALL_ID).orEmpty()
        if (callId.isBlank()) {
            stopRinging()
            finish()
            return false
        }
        currentCallId = callId
        callNotificationId = callId.hashCode()
        callerLabel.text = source.getStringExtra(EXTRA_CALLER)?.takeIf { it.isNotBlank() } ?: "Connect caller"
        callTypeLabel.text = if (source.getStringExtra(EXTRA_CALL_TYPE) == "video") {
            "Incoming video call"
        } else {
            "Incoming voice call"
        }
        return true
    }

    private fun openConnect(action: String) {
        if (currentCallId.isBlank()) return
        stopRinging()
        val openApp = Intent(this, MainActivity::class.java).apply {
            putExtra(MainActivity.EXTRA_INCOMING_CALL_ID, currentCallId)
            putExtra(MainActivity.EXTRA_INCOMING_CALL_ACTION, action)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        startActivity(openApp)
        finish()
    }

    private fun startRinging() {
        try {
            ContextCompat.startForegroundService(this, Intent(this, CallRingtoneService::class.java))
        } catch (_: Exception) {
            // The heads-up/full-screen notification remains available if audio service start is denied.
        }
    }

    private fun stopRinging() {
        stopService(Intent(this, CallRingtoneService::class.java))
        getSystemService(android.app.NotificationManager::class.java).cancel(callNotificationId)
    }

    @Deprecated("Deprecated Android activity result API; retained to stop call audio on Back.")
    override fun onBackPressed() {
        openConnect("reject")
    }

    override fun onDestroy() {
        stopRinging()
        super.onDestroy()
    }
}
