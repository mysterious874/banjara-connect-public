package com.banjaraconnect.app

import android.app.Activity
import android.os.Bundle
import android.widget.TextView

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val message = TextView(this).apply {
            text = "Connect Android\nNative calling foundation"
            textSize = 22f
            setPadding(32, 48, 32, 32)
        }
        setContentView(message)
    }
}
