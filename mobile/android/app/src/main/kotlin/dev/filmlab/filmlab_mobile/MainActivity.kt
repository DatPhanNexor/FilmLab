package dev.filmlab.filmlab_mobile

import android.content.Intent
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
  private val channelName = "dev.filmlab/auth_callback"
  private var authChannel: MethodChannel? = null
  private var pendingInitialUri: String? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val uri = intent?.data
    if (uri != null && uri.scheme == "filmlab" && uri.host == "auth-callback") {
      pendingInitialUri = uri.toString()
      intent?.data = null
    }
  }

  override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
    super.configureFlutterEngine(flutterEngine)
    val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
    authChannel = channel
    channel.setMethodCallHandler { call, result ->
      if (call.method == "getInitialAuthCallbackUri") {
        val current = pendingInitialUri
        pendingInitialUri = null
        result.success(current)
      } else {
        result.notImplemented()
      }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    val uri = intent.data
    if (uri != null && uri.scheme == "filmlab" && uri.host == "auth-callback") {
      intent.data = null
      authChannel?.invokeMethod("onAuthCallbackUri", uri.toString())
    }
  }
}
