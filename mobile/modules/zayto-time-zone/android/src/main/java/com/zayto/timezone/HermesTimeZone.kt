package com.zayto.timezone

import com.facebook.react.bridge.JavaScriptContextHolder
import expo.modules.core.interfaces.DoNotStrip

/** Native access to Hermes. `DoNotStrip` keeps the names that the C++ function refers to. */
@DoNotStrip
internal object HermesTimeZone {
  /** False in a build without the library, so a packaging mistake never ends the app. */
  private val isLoaded: Boolean by lazy {
    try {
      System.loadLibrary("zayto-time-zone")
      true
    } catch (_: UnsatisfiedLinkError) {
      false
    }
  }

  @DoNotStrip
  private external fun nativeResetCache(runtimePointer: Long): Boolean

  /** Only call this on the JavaScript thread. The lock keeps the runtime alive during the call. */
  fun resetCache(holder: JavaScriptContextHolder?): Boolean {
    if (holder == null || !isLoaded) return false
    return synchronized(holder) {
      val runtimePointer = holder.get()
      try {
        runtimePointer != 0L && nativeResetCache(runtimePointer)
      } catch (_: UnsatisfiedLinkError) {
        false
      }
    }
  }
}
