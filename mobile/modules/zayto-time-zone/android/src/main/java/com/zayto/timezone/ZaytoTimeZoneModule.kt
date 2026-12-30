package com.zayto.timezone

import com.facebook.react.bridge.JavaScriptContextHolder
import com.facebook.react.bridge.ReactContext
import com.facebook.react.common.annotations.FrameworkAPI
import com.facebook.react.common.annotations.UnstableReactNativeAPI
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Hermes keeps the time zone it read first and expects the app to report a change. React Native
 * does not do that, so local times would stay wrong until the process ends (ADR-023).
 */
class ZaytoTimeZoneModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ZaytoTimeZone")

    // Not async: a synchronous function runs on the JavaScript thread, as Hermes requires.
    Function("resetCache") { HermesTimeZone.resetCache(findContextHolder()) }
  }

  @OptIn(FrameworkAPI::class, UnstableReactNativeAPI::class)
  private fun findContextHolder(): JavaScriptContextHolder? =
    (appContext.reactContext as? ReactContext)?.javaScriptContextHolder
}
