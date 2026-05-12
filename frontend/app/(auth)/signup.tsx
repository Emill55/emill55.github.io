import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator,
} from "react-native";
import { useRouter, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../../src/theme";
import { formatApiError } from "../../src/api/client";

export default function Signup() {
  const router = useRouter();
  const { register } = useAuth();
  const [form, setForm] = useState({
    name: "", email: "", password: "", phone: "", school: "Lincoln High School", grade: "11",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (key: string, val: string) => setForm({ ...form, [key]: val });

  const handleSignup = async () => {
    setError("");
    if (!form.name || !form.email || !form.password) {
      setError("Name, email, and password are required");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    try {
      await register({ ...form, email: form.email.trim().toLowerCase() });
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setError(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="signup-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} style={styles.back} testID="signup-back-button">
            <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Join HighRide and get to events safely.</Text>

          <View style={styles.card}>
            <Field label="FULL NAME" value={form.name} onChange={(v) => update("name", v)} placeholder="Alex Rivera" testID="signup-name" />
            <Field label="SCHOOL EMAIL" value={form.email} onChange={(v) => update("email", v)} placeholder="you@school.edu" keyboardType="email-address" autoCapitalize="none" testID="signup-email" />
            <Field label="PASSWORD" value={form.password} onChange={(v) => update("password", v)} placeholder="At least 6 characters" secureTextEntry testID="signup-password" />
            <Field label="PHONE" value={form.phone} onChange={(v) => update("phone", v)} placeholder="555-555-5555" keyboardType="phone-pad" testID="signup-phone" />
            <Field label="SCHOOL" value={form.school} onChange={(v) => update("school", v)} placeholder="Lincoln High School" testID="signup-school" />
            <Field label="GRADE" value={form.grade} onChange={(v) => update("grade", v)} placeholder="11" keyboardType="numeric" testID="signup-grade" />

            {error ? <Text style={styles.error} testID="signup-error">{error}</Text> : null}

            <TouchableOpacity
              testID="signup-submit-button"
              style={[styles.button, loading && { opacity: 0.6 }]}
              onPress={handleSignup}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create Account</Text>}
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.footerText}>Have an account? </Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity testID="goto-login-link">
                  <Text style={styles.link}>Sign in</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, placeholder, secureTextEntry, keyboardType, autoCapitalize, testID }: any) {
  return (
    <View style={fstyles.field}>
      <Text style={fstyles.label}>{label}</Text>
      <TextInput
        testID={testID}
        style={fstyles.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textLight}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}

const fstyles = StyleSheet.create({
  field: { marginBottom: spacing.md },
  label: { fontSize: 11, fontWeight: "800", color: colors.textMuted, letterSpacing: 1.2, marginBottom: 6 },
  input: {
    height: 52, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: spacing.md, fontSize: 16, color: colors.textPrimary, backgroundColor: colors.greyLight,
  },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  back: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  title: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, marginTop: spacing.md, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  error: { color: colors.error, fontSize: 14, marginBottom: spacing.sm, fontWeight: "600" },
  button: {
    height: 52, borderRadius: radius.pill, backgroundColor: colors.accent,
    alignItems: "center", justifyContent: "center", marginTop: spacing.sm, ...shadow.button,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: spacing.md },
  footerText: { color: colors.textMuted, fontSize: 14 },
  link: { color: colors.primaryDark, fontSize: 14, fontWeight: "800" },
});
