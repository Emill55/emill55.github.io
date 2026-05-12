import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Image, Alert, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { api, formatApiError } from "../src/api/client";
import { useAuth } from "../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../src/theme";

type Verdict = {
  ok: boolean;
  confidence?: number;
  reason?: string;
  detected_school?: string;
  detected_name?: string;
};

export default function VerifyProfile() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  const pickImage = async () => {
    setError(null);
    setVerdict(null);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "We need access to your photos to upload your student ID.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 10],
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      const data = a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri;
      setImageBase64(data);
    }
  };

  const submit = async () => {
    if (!imageBase64) {
      Alert.alert("No image", "Please select your student ID photo first.");
      return;
    }
    setLoading(true);
    setError(null);
    setVerdict(null);
    try {
      const { data } = await api.post("/profile/verify-id", { image_base64: imageBase64 });
      setVerdict(data?.verification || { ok: true });
      await refreshUser();
    } catch (e: any) {
      const msg = formatApiError(e);
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setImageBase64(null);
    setError(null);
    setVerdict(null);
  };

  return (
    <SafeAreaView style={styles.safe} testID="verify-profile-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} testID="verify-back-button">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Verify Student ID</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {user?.verified && !verdict ? (
          <View style={styles.successBox} testID="already-verified-box">
            <Ionicons name="shield-checkmark" size={56} color={colors.primary} />
            <Text style={styles.successTitle}>You're verified! ✓</Text>
            <Text style={styles.successSub}>Your student ID has been confirmed. You can ride and drive freely.</Text>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.back()}>
              <Text style={styles.secondaryBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        ) : verdict?.ok ? (
          <View style={styles.successBox} testID="verify-success-box">
            <Ionicons name="shield-checkmark" size={56} color={colors.primary} />
            <Text style={styles.successTitle}>Verified! ✓</Text>
            <Text style={styles.successSub}>Your student ID looks legit. You can now book and offer rides.</Text>
            <View style={styles.verdictMeta}>
              {typeof verdict.confidence === "number" && (
                <Text style={styles.verdictText}>Confidence: <Text style={styles.verdictBold}>{Math.round(verdict.confidence * 100)}%</Text></Text>
              )}
              {!!verdict.detected_school && (
                <Text style={styles.verdictText}>School: <Text style={styles.verdictBold}>{verdict.detected_school}</Text></Text>
              )}
              {!!verdict.detected_name && (
                <Text style={styles.verdictText}>Name on ID: <Text style={styles.verdictBold}>{verdict.detected_name}</Text></Text>
              )}
            </View>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.back()} testID="verify-done-button">
              <Text style={styles.secondaryBtnText}>Continue</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.infoBox}>
              <Ionicons name="shield-checkmark-outline" size={22} color={colors.primaryDark} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.infoTitle}>Why verify?</Text>
                <Text style={styles.infoText}>
                  We use AI + duplicate detection to ensure only real students with unique IDs can ride or drive on HighRide.
                </Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>YOUR STUDENT ID</Text>

            <TouchableOpacity testID="pick-id-image-button" style={styles.uploadBox} onPress={pickImage} activeOpacity={0.85}>
              {imageBase64 ? (
                <Image source={{ uri: imageBase64 }} style={styles.preview} />
              ) : (
                <View style={styles.uploadInner}>
                  <View style={styles.cameraIcon}>
                    <Ionicons name="card" size={24} color={colors.primaryDark} />
                  </View>
                  <Text style={styles.uploadText}>Tap to upload ID photo</Text>
                  <Text style={styles.uploadSub}>Name & school must be visible</Text>
                </View>
              )}
            </TouchableOpacity>

            {imageBase64 && !error && (
              <TouchableOpacity onPress={pickImage} style={styles.replaceLink} testID="replace-image-button">
                <Ionicons name="refresh" size={14} color={colors.primaryDark} />
                <Text style={styles.replaceText}>Replace photo</Text>
              </TouchableOpacity>
            )}

            {error && (
              <View style={styles.errorBox} testID="verify-error-box">
                <Ionicons name="alert-circle" size={20} color={colors.error} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.errorTitle}>Verification failed</Text>
                  <Text style={styles.errorText}>{error}</Text>
                  <TouchableOpacity onPress={reset} style={styles.errorAction} testID="verify-retry-button">
                    <Text style={styles.errorActionText}>Try a different photo</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <View style={styles.tipsBox}>
              <Tip text="Bright lighting, no glare" />
              <Tip text="Card edges fully visible" />
              <Tip text="Each ID can only verify one account" />
            </View>

            <TouchableOpacity
              testID="submit-verification-button"
              style={[styles.submitBtn, (loading || !imageBase64) && { opacity: 0.5 }]}
              onPress={submit}
              disabled={loading || !imageBase64}
            >
              {loading ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <ActivityIndicator color="#fff" />
                  <Text style={styles.submitText}>Verifying with AI...</Text>
                </View>
              ) : (
                <Text style={styles.submitText}>Verify ID</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Tip({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 3 }}>
      <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
      <Text style={{ fontSize: 12, color: colors.textPrimary }}>{text}</Text>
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
  infoBox: {
    flexDirection: "row", alignItems: "flex-start",
    backgroundColor: "#EAF4FF", padding: spacing.md, borderRadius: radius.lg,
    borderWidth: 1, borderColor: "#C8E2FF", marginBottom: spacing.md,
  },
  infoTitle: { fontSize: 13, fontWeight: "900", color: colors.textPrimary },
  infoText: { fontSize: 12, color: colors.textPrimary, marginTop: 2, lineHeight: 17 },
  sectionLabel: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.5, marginBottom: 6 },
  uploadBox: {
    aspectRatio: 16 / 10,
    borderRadius: radius.lg, borderWidth: 2, borderStyle: "dashed",
    borderColor: colors.border, backgroundColor: colors.surface,
    alignItems: "center", justifyContent: "center", overflow: "hidden",
  },
  uploadInner: { alignItems: "center", justifyContent: "center", padding: spacing.md },
  cameraIcon: {
    width: 44, height: 44, borderRadius: radius.md,
    backgroundColor: "#EAF4FF", alignItems: "center", justifyContent: "center", marginBottom: 8,
  },
  preview: { width: "100%", height: "100%", resizeMode: "cover" },
  uploadText: { fontSize: 14, fontWeight: "800", color: colors.textPrimary },
  uploadSub: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  replaceLink: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
    marginTop: 8, paddingVertical: 4,
  },
  replaceText: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },
  errorBox: {
    flexDirection: "row", alignItems: "flex-start",
    backgroundColor: "#FFEBE7", padding: spacing.md, borderRadius: radius.md,
    borderWidth: 1, borderColor: "#FFCFC6", marginTop: spacing.md,
  },
  errorTitle: { fontSize: 13, fontWeight: "900", color: colors.error },
  errorText: { fontSize: 12, color: colors.textPrimary, marginTop: 4, lineHeight: 17 },
  errorAction: { marginTop: 8, alignSelf: "flex-start" },
  errorActionText: { fontSize: 12, fontWeight: "800", color: colors.error, textDecorationLine: "underline" },
  tipsBox: { marginTop: spacing.md, marginBottom: spacing.md },
  submitBtn: {
    height: 52, backgroundColor: colors.accent, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center", flexDirection: "row", marginTop: spacing.sm,
    ...shadow.button,
  },
  submitText: { color: "#fff", fontSize: 15, fontWeight: "900" },
  successBox: {
    alignItems: "center", padding: spacing.lg, backgroundColor: "#EAF4FF",
    borderRadius: radius.xl, borderWidth: 1, borderColor: "#C8E2FF",
  },
  successTitle: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, marginTop: spacing.sm },
  successSub: { fontSize: 13, color: colors.textMuted, textAlign: "center", marginTop: 6, lineHeight: 19 },
  verdictMeta: {
    width: "100%", marginTop: spacing.md, padding: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, gap: 4,
  },
  verdictText: { fontSize: 13, color: colors.textMuted },
  verdictBold: { fontWeight: "800", color: colors.textPrimary },
  secondaryBtn: {
    marginTop: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: 12,
    borderRadius: radius.pill, backgroundColor: colors.primary,
  },
  secondaryBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});
