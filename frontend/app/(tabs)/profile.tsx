import React from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../../src/theme";
import Avatar from "../../src/components/Avatar";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    Alert.alert("Sign out?", "You'll need to log in again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out", style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  if (!user) return null;

  return (
    <SafeAreaView style={styles.safe} testID="profile-screen" edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.profileCard}>
          <Avatar name={user.name} uri={user.profile_image} size={72} verified={user.verified} />
          <Text style={styles.name} testID="profile-name">{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Text style={styles.school}>{user.school || "School not set"} • Grade {user.grade || "—"}</Text>

          <View style={[styles.verifyBadge, { backgroundColor: user.verified ? "#E0FBE8" : "#FFEBE7" }]} testID="profile-verified-status">
            <Ionicons name={user.verified ? "shield-checkmark" : "alert-circle"} size={14} color={user.verified ? "#0F8A4A" : colors.accent} />
            <Text style={[styles.verifyText, { color: user.verified ? "#0F8A4A" : colors.accent }]}>
              {user.verified ? "Verified Student" : "Not yet verified"}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>SAFETY</Text>
          <Row
            icon="card-outline"
            title="Verify Student ID"
            subtitle={user.verified ? "Verified" : "Upload your ID to ride and drive"}
            onPress={() => router.push("/verify-profile")}
            testID="profile-row-verify"
            badge={!user.verified ? "Required" : undefined}
          />
          <Row
            icon="people-outline"
            title="Emergency Contacts"
            subtitle={`${user.emergency_contacts?.length || 0} contact${user.emergency_contacts?.length === 1 ? "" : "s"} saved`}
            onPress={() => router.push("/emergency-contacts")}
            testID="profile-row-emergency"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ACCOUNT</Text>
          <Row
            icon="person-outline"
            title="Edit Profile"
            subtitle="Update name, phone, Venmo, school"
            onPress={() => router.push("/edit-profile")}
            testID="profile-row-edit"
          />
          <Row
            icon="logo-venmo"
            title="Payment Setup"
            subtitle={user.venmo ? `Venmo: ${user.venmo}` : "Add your Venmo username"}
            onPress={() => router.push("/edit-profile")}
            testID="profile-row-venmo"
          />
        </View>

        <TouchableOpacity testID="profile-logout-button" style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>HighRide v1.0 • Built for high schoolers</Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ icon, title, subtitle, onPress, testID, badge }: any) {
  return (
    <TouchableOpacity testID={testID} style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={20} color={colors.primaryDark} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub} numberOfLines={1}>{subtitle}</Text>
      </View>
      {badge && (
        <View style={styles.requiredBadge}>
          <Text style={styles.requiredText}>{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  profileCard: {
    alignItems: "center", padding: spacing.lg,
    backgroundColor: colors.surface, borderRadius: radius.xl,
    borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  name: { fontSize: 20, fontWeight: "900", color: colors.textPrimary, marginTop: spacing.md },
  email: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  school: { fontSize: 13, color: colors.textPrimary, marginTop: 6, fontWeight: "600" },
  verifyBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, marginTop: spacing.md,
  },
  verifyText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.5 },
  section: { marginTop: spacing.lg },
  sectionTitle: {
    fontSize: 11, fontWeight: "900", color: colors.textMuted,
    letterSpacing: 1.5, marginBottom: spacing.sm, marginLeft: 4,
  },
  row: {
    flexDirection: "row", alignItems: "center", gap: spacing.md,
    backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.lg,
    marginBottom: 8, borderWidth: 1, borderColor: colors.border,
  },
  rowIcon: {
    width: 36, height: 36, borderRadius: radius.md,
    backgroundColor: "#EAF4FF", alignItems: "center", justifyContent: "center",
  },
  rowTitle: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  rowSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  requiredBadge: {
    backgroundColor: colors.accent, paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: radius.pill, marginRight: 4,
  },
  requiredText: { fontSize: 9, fontWeight: "900", color: "#fff", letterSpacing: 0.5 },
  logoutBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    marginTop: spacing.lg, paddingVertical: 14, borderRadius: radius.pill,
    borderWidth: 1.5, borderColor: colors.error,
  },
  logoutText: { color: colors.error, fontWeight: "800", fontSize: 14 },
  version: { textAlign: "center", color: colors.textLight, fontSize: 11, marginTop: spacing.md },
});
