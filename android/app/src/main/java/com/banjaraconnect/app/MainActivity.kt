package com.banjaraconnect.app

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.ActivityCompat
import android.content.pm.PackageManager
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging

class MainActivity : Activity() {
    private lateinit var webView: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestCallPermissions()
        refreshFcmTokenIfConfigured()
        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            addJavascriptInterface(NativeBridge(), "ConnectNative")
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    if (uri.scheme == "https" && uri.host == CONNECT_HOST) return false
                    if (uri.scheme == "https" || uri.scheme == "http") {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        return true
                    }
                    return true
                }
            }
        }
        setContentView(webView)
        loadConnect(intent)
    }

    private fun refreshFcmTokenIfConfigured() {
        // google-services.json is intentionally not committed to this repository.
        // Keep the WebView app usable in builds where Firebase config is not supplied,
        // while enabling token retrieval automatically in properly configured builds.
        if (FirebaseApp.getApps(this).isEmpty()) return
        runCatching {
            FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                if (token.isNotBlank()) {
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(FCM_TOKEN, token).apply()
                }
            }
        }
    }

    private inner class NativeBridge {
        @JavascriptInterface
        fun getFcmToken(): String =
            getSharedPreferences(PREFS, MODE_PRIVATE).getString(FCM_TOKEN, "").orEmpty()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        loadConnect(intent)
    }

    private fun loadConnect(source: Intent?) {
        val callId = source?.getStringExtra(EXTRA_INCOMING_CALL_ID)
        val target = if (!callId.isNullOrBlank()) {
            "$CONNECT_URL/calls?incomingCall=${Uri.encode(callId)}"
        } else CONNECT_URL
        webView.loadUrl(target)
    }

    private fun requestCallPermissions() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_NOTIFICATIONS)
        }
        if (Build.VERSION.SDK_INT >= 34) {
            val manager = getSystemService(NotificationManager::class.java)
            if (!manager.canUseFullScreenIntent()) {
                try {
                    startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                        Uri.parse("package:$packageName")))
                } catch (_: Exception) {
                    // Heads-up notification remains the supported fallback.
                }
            }
        }
    }

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    companion object {
        private const val CONNECT_HOST = "banjara-connect-public.vercel.app"
        private const val CONNECT_URL = "https://banjara-connect-public.vercel.app"
        private const val PREFS = "connect_native"
        private const val FCM_TOKEN = "fcm_token"
        const val EXTRA_INCOMING_CALL_ID = "incoming_call_id"
        private const val REQUEST_NOTIFICATIONS = 1001
    }
}
