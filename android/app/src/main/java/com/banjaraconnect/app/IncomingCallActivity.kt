package com.banjaraconnect.app

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class IncomingCallActivity : Activity() {
    companion object {
        const val EXTRA_CALL_ID = "call_id"
        const val EXTRA_CALLER = "caller_name"
        const val EXTRA_CALL_TYPE = "call_type"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val callId = intent.getStringExtra(EXTRA_CALL_ID).orEmpty()
        val caller = intent.getStringExtra(EXTRA_CALLER) ?: "Connect caller"
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(28, 28, 28, 28)
        }
        root.addView(TextView(this).apply { text = "Incoming Connect call"; textSize = 25f })
        root.addView(TextView(this).apply { text = caller; textSize = 20f; setPadding(0, 20, 0, 36) })
        root.addView(Button(this).apply {
            text = "Accept"
            setOnClickListener {
                // TODO: invoke authenticated Supabase accept-call RPC, then open call UI.
                stopService(android.content.Intent(this@IncomingCallActivity, CallRingtoneService::class.java))
                finish()
            }
        })
        root.addView(Button(this).apply {
            text = "Decline"
            setOnClickListener {
                // TODO: invoke authenticated Supabase reject-call RPC.
                stopService(android.content.Intent(this@IncomingCallActivity, CallRingtoneService::class.java))
                finish()
            }
        })
        setContentView(root)
        if (callId.isNotBlank()) startService(android.content.Intent(this, CallRingtoneService::class.java))
    }
}
