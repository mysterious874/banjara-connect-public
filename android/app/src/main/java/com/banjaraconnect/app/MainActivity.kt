package com.banjaraconnect.app

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebChromeClient
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import androidx.core.app.ActivityCompat
import android.content.pm.PackageManager
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var pendingFileChooser: ValueCallback<Array<Uri>>? = null
    private var pendingWebPermissionRequest: PermissionRequest? = null
    private var pendingWebResources: Array<String> = emptyArray()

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
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    view: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    val currentUri = view?.url?.let(Uri::parse)
                    if (currentUri?.scheme != "https" || currentUri.host != CONNECT_HOST) {
                        filePathCallback?.onReceiveValue(null)
                        return false
                    }
                    pendingFileChooser?.onReceiveValue(null)
                    pendingFileChooser = filePathCallback ?: return false
                    return try {
                        val chooserIntent = fileChooserParams?.createIntent()
                            ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                addCategory(Intent.CATEGORY_OPENABLE)
                                type = "*/*"
                            }
                        startActivityForResult(chooserIntent, FILE_CHOOSER_REQUEST)
                        true
                    } catch (_: Exception) {
                        pendingFileChooser?.onReceiveValue(null)
                        pendingFileChooser = null
                        false
                    }
                }

                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread { handleWebPermissionRequest(request) }
                }

                override fun onPermissionRequestCanceled(request: PermissionRequest) {
                    if (pendingWebPermissionRequest == request) {
                        pendingWebPermissionRequest = null
                        pendingWebResources = emptyArray()
                    }
                }
            }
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

    private fun handleWebPermissionRequest(request: PermissionRequest) {
        if (request.origin.scheme != "https" || request.origin.host != CONNECT_HOST) {
            request.deny()
            return
        }

        val resources = request.resources.filter {
            it == PermissionRequest.RESOURCE_AUDIO_CAPTURE ||
                it == PermissionRequest.RESOURCE_VIDEO_CAPTURE
        }.toTypedArray()
        if (resources.isEmpty()) {
            request.deny()
            return
        }

        val requiredPermissions = buildList {
            if (resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) add(Manifest.permission.RECORD_AUDIO)
            if (resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) add(Manifest.permission.CAMERA)
        }
        val missingPermissions = requiredPermissions.filter {
            checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }
        if (missingPermissions.isEmpty()) {
            request.grant(resources)
            return
        }

        pendingWebPermissionRequest?.deny()
        pendingWebPermissionRequest = request
        pendingWebResources = resources
        ActivityCompat.requestPermissions(this, missingPermissions.toTypedArray(), REQUEST_WEB_MEDIA)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQUEST_WEB_MEDIA) return

        val request = pendingWebPermissionRequest
        val resources = pendingWebResources
        pendingWebPermissionRequest = null
        pendingWebResources = emptyArray()
        if (request == null) return

        val allGranted = grantResults.isNotEmpty() &&
            grantResults.all { it == PackageManager.PERMISSION_GRANTED }
        if (allGranted) request.grant(resources) else request.deny()
    }

    @Deprecated("Deprecated Android activity result API; WebView file chooser requires this callback.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != FILE_CHOOSER_REQUEST) return
        val result = WebChromeClient.FileChooserParams.parseResult(resultCode, data)
        pendingFileChooser?.onReceiveValue(result)
        pendingFileChooser = null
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
        val callAction = source?.getStringExtra(EXTRA_INCOMING_CALL_ACTION)
            ?.takeIf { it == "answer" || it == "reject" }
        if (callAction != null && !callId.isNullOrBlank()) {
            stopService(Intent(this, CallRingtoneService::class.java))
            getSystemService(NotificationManager::class.java).cancel(callId.hashCode())
        }
        val target = if (!callId.isNullOrBlank()) {
            val actionQuery = callAction?.let { "&callAction=$it" }.orEmpty()
            "$CONNECT_URL/calls?incomingCall=${Uri.encode(callId)}$actionQuery"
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
            // Do not force users out of the app into Settings during startup.
            // Android will show the supported heads-up notification when full-screen
            // intent access has not been granted.
            if (!manager.canUseFullScreenIntent()) return
        }
    }

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        pendingFileChooser?.onReceiveValue(null)
        pendingFileChooser = null
        pendingWebPermissionRequest?.deny()
        pendingWebPermissionRequest = null
        super.onDestroy()
    }

    companion object {
        private const val CONNECT_HOST = "banjara-connect-public.vercel.app"
        private const val CONNECT_URL = "https://banjara-connect-public.vercel.app"
        private const val PREFS = "connect_native"
        private const val FCM_TOKEN = "fcm_token"
        const val EXTRA_INCOMING_CALL_ID = "incoming_call_id"
        const val EXTRA_INCOMING_CALL_ACTION = "incoming_call_action"
        private const val REQUEST_NOTIFICATIONS = 1001
        private const val REQUEST_WEB_MEDIA = 1002
        private const val FILE_CHOOSER_REQUEST = 1003
    }
}
