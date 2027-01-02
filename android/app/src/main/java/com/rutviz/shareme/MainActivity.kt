package com.rutviz.shareme

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {
    private lateinit var web: WebView

    inner class Bridge {
        // Called from receiver JS when a link is opened / auto-opened.
        // Native intents route video links into their apps.
        @JavascriptInterface
        fun openLink(url: String) {
            runOnUiThread {
                val uri = Uri.parse(url)
                val host = uri.host ?: ""
                val pkg = when {
                    host.contains("youtube") || host == "youtu.be" -> "com.google.android.youtube.tv"
                    host.contains("netflix") -> "com.netflix.ninja"
                    host.contains("primevideo") || host.contains("amazon") -> "com.amazon.amazonvideo.livingroom"
                    host.contains("spotify") -> "com.spotify.tv.android"
                    else -> null
                }
                val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                    if (pkg != null) setPackage(pkg)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                try { startActivity(intent) }
                catch (e: Exception) {
                    try { startActivity(Intent(Intent.ACTION_VIEW, uri)) } catch (_: Exception) {}
                }
            }
        }
        @JavascriptInterface fun isTvApp(): Boolean = true
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            userAgentString = userAgentString + " ShareMeTV/0.1"
        }
        web.webChromeClient = WebChromeClient()
        web.webViewClient = WebViewClient()
        web.addJavascriptInterface(Bridge(), "ShareMeAndroid")
        web.isFocusable = true
        web.isFocusableInTouchMode = true
        setContentView(web)
        // KEEP ALWAYS default on own TV: seed mode before page reads it.
        web.loadUrl("https://rutviz.github.io/shareme/")
        web.evaluateJavascript(
            "try{if(!localStorage.getItem('shareme-mode'))localStorage.setItem('shareme-mode','keep')}catch(e){}", null)
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        // D-pad: let WebView handle focus; BACK returns to receiver home.
        if (keyCode == KeyEvent.KEYCODE_BACK && web.canGoBack()) { web.goBack(); return true }
        return super.onKeyDown(keyCode, event)
    }
}
