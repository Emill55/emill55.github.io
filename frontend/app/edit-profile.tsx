import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, formatApiError } from "../src/api/client";
import { useAuth } from "../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../src/theme";

export default function EditProfile() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    school: user?.school || "",
    grade: user?.grade || "",
    venmo: user?.venmo || "",
  });
  const [saving, setSaving] = useState(false);

  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  const save = async () => {
    setSaving(true);
    try {
      await api.put("/profile", form);
      await refreshUser();
      Alert.alert("Saved", "Profile updated");
      router.back();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="edit-profile-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Field label="FULL NAME" value={form.name} onChange={(v) => set("name", v)} testID="edit-name" />
          <Field label="PHONE" value={form.phone} onChange={(v) => set("phone", v)} keyboardType="phone-pad" testID="edit-phone" />
          <Field label="SCHOOL" value={form.school} onChange={(v) => set("school", v)} testID="edit-school" />
          <Field label="GRADE" value={form.grade} onChange={(v) => set("grade", v)} keyboardType="numeric" testID="edit-grade" />
          <Field label="VENMO USERNAME" value={form.venmo} onChange={(v) => set("venmo", v)} placeholder="@your-venmo" testID="edit-venmo" />

          <TouchableOpacity
            testID="save-profile-button"
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={save}
            disabled={saving}
          >
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save Changes</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, keyboardType, placeholder, testID }: any) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        style={styles.input}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={colors.textLight}
        autoCapitalize="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  label: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.5, marginBottom: 6 },
  input: {
    height: 48, backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border,
  },
  saveBtn: {
    height: 52, backgroundColor: colors.accent, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center", marginTop: spacing.md, ...shadow.button,
  },
  saveText: { color: "#fff", fontSize: 16, fontWeight: "900" },
});
