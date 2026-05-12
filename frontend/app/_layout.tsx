import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider } from "../src/contexts/AuthContext";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(faculty)" />
            <Stack.Screen name="approve/[token]" />
            <Stack.Screen name="ride/[id]" />
            <Stack.Screen name="event/[id]" />
            <Stack.Screen name="create-ride" options={{ presentation: "modal" }} />
            <Stack.Screen name="create-event" options={{ presentation: "modal" }} />
            <Stack.Screen name="verify-profile" />
            <Stack.Screen name="emergency-contacts" />
            <Stack.Screen name="edit-profile" />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
