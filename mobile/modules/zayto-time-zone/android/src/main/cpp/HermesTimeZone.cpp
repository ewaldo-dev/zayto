#include <jni.h>
#include <jsi/hermes-interfaces.h>
#include <jsi/jsi.h>

/**
 * Lets Hermes read the time zone of the device again. Hermes also calls `tzset()` here itself.
 * Returns false for a missing runtime, another engine, or an error; a C++ exception must never
 * cross into Java, because that ends the app.
 */
extern "C" JNIEXPORT jboolean JNICALL
Java_com_zayto_timezone_HermesTimeZone_nativeResetCache(JNIEnv *, jobject, jlong runtimePointer) {
  try {
    auto *runtime = reinterpret_cast<facebook::jsi::Runtime *>(runtimePointer);
    auto *hermes = facebook::jsi::castInterface<facebook::hermes::IHermes>(runtime);
    if (hermes == nullptr) return JNI_FALSE;
    hermes->resetTimezoneCache();
    return JNI_TRUE;
  } catch (...) {
    return JNI_FALSE;
  }
}
