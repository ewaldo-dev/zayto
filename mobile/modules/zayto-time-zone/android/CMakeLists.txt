cmake_minimum_required(VERSION 3.13)

project(zayto-time-zone)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(ReactAndroid REQUIRED CONFIG)

add_library(zayto-time-zone SHARED src/main/cpp/HermesTimeZone.cpp)

# Only the JNI function needs to be public.
target_compile_options(zayto-time-zone PRIVATE -fvisibility=hidden)

target_link_libraries(zayto-time-zone ReactAndroid::jsi)
