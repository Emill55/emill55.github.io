import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { useRouter, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../../src/theme";
import { formatApiError } from "../../src/api/client";

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("demo@lincoln.edu");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");
    if (!email || !password) {
      setError("Please enter email and password");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setError(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="login-screen">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.logoBox}>
              <Ionicons name="car-sport" size={36} color="#fff" />
            </View>
            <Text style={styles.brandText}>HighRide</Text>
            <Text style={styles.brandSub}>Rideshare for high schoolers</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to find rides to events</Text>

            <View style={styles.field}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                testID="login-email-input"
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@school.edu"
                placeholderTextColor={colors.textLight}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>PASSWORD</Text>
              <TextInput
                testID="login-password-input"
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.textLight}
                secureTextEntry
              />
            </View>

            {error ? <Text style={styles.error} testID="login-error">{error}</Text> : null}

            <TouchableOpacity
              testID="login-submit-button"
              style={[styles.button, loading && { opacity: 0.6 }]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Sign In</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.footerText}>New here? </Text>
              <Link href="/(auth)/signup" asChild>
                <TouchableOpacity testID="goto-signup-link">
                  <Text style={styles.link}>Create account</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>

          <View style={styles.demoBox} testID="demo-info">
            <Text style={styles.demoTitle}>Demo Login</Text>
            <Text style={styles.demoText}>demo@lincoln.edu / demo1234</Text>
            <Text style={styles.demoText}>Other: alex@lincoln.edu / password123</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: spacing.lg, justifyContent: "center" },
  brand: { alignItems: "center", marginBottom: spacing.xl },
  logoBox: {
    width: 76, height: 76, borderRadius: radius.xl,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center",
    ...shadow.button,
  },
  brandText: {
    fontSize: 30, fontWeight: "900", color: colors.textPrimary,
    marginTop: spacing.md, letterSpacing: -0.5,
  },
  brandSub: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  title: { fontSize: 24, fontWeight: "800", color: colors.textPrimary },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4, marginBottom: spacing.lg },
  field: { marginBottom: spacing.md },
  label: {
    fontSize: 11, fontWeight: "800", color: colors.textMuted,
    letterSpacing: 1.2, marginBottom: 6,
  },
  input: {
    height: 52, borderWidth: 1.5, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: 16,
    color: colors.textPrimary, backgroundColor: colors.greyLight,
  },
  error: { color: colors.error, fontSize: 14, marginBottom: spacing.sm, fontWeight: "600" },
  button: {
    height: 52, borderRadius: radius.pill, backgroundColor: colors.accent,
    alignItems: "center", justifyContent: "center", marginTop: spacing.sm,
    ...shadow.button,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: spacing.lg },
  footerText: { color: colors.textMuted, fontSize: 14 },
  link: { color: colors.primaryDark, fontSize: 14, fontWeight: "800" },
  demoBox: {
    marginTop: spacing.lg, padding: spacing.md,
    backgroundColor: "#EAF4FF", borderRadius: radius.md,
    borderWidth: 1, borderColor: "#C8E2FF",
  },
  demoTitle: { fontSize: 12, fontWeight: "800", color: colors.primaryDark, letterSpacing: 1, marginBottom: 4 },
  demoText: { fontSize: 12, color: colors.textMuted },
});
