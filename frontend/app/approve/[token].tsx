import React, { useEffect, useState, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator,
  KeyboardAvoidingView, Platform, TextInput,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import axios from "axios";
import { format, parseISO } from "date-fns";
import { colors, radius, spacing, shadow } from "../../src/theme";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function GuardianApprove() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<"approved" | "denied" | null>(null);
  const [error, setError] = useState<string>("");
  const [guardianName, setGuardianName] = useState("");

  const fetchData = useCallback(async () => {
    try {
      const r = await axios.get(`${BASE}/api/approve/${token}`);
      setData(r.data);
      setGuardianName(r.data.guardian_contact_name || "");
      if (r.data.guardian_approval_status !== "pending") {
        setResult(r.data.guardian_approval_status);
      }
    } catch (e: any) {
      setError(e.response?.data?.detail || "Approval link not found or expired.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const submit = async (action: "approve" | "deny") => {
    setSubmitting(true);
    setError("");
    try {
      const r = await axios.post(`${BASE}/api/approve/${token}`, {
        action,
        guardian_name: guardianName,
      });
      setResult(r.data.result);
    } catch (e: any) {
      setError(e.response?.data?.detail || "Could not submit");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}><ActivityIndicator size="large" color={colors.primary} /></View>
    );
  }

  if (error && !data) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={48} color={colors.error} />
          <Text style={styles.errorTitle}>Link issue</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const dt = data.ride.departure_time ? parseISO(data.ride.departure_time) : null;

  if (result) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center} testID={`approval-result-${result}`}>
          <Ionicons
            name={result === "approved" ? "checkmark-circle" : "close-circle"}
            size={72}
            color={result === "approved" ? colors.success : colors.error}
          />
          <Text style={styles.resultTitle}>
            {result === "approved" ? "Ride Approved ✓" : "Ride Denied"}
          </Text>
          <Text style={styles.resultSub}>
            {result === "approved"
              ? `Thanks${guardianName ? ", " + guardianName : ""}! ${data.passenger?.name} can now ride with ${data.driver?.name}.`
              : `${data.passenger?.name}'s booking has been denied.`}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} testID="guardian-approval-screen" edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.brand}>
            <View style={styles.logo}>
              <Ionicons name="shield-checkmark" size={26} color="#fff" />
            </View>
            <Text style={styles.brandText}>HighRide Guardian Approval</Text>
          </View>

          <Text style={styles.heading}>
            <Text style={{ fontWeight: "900" }}>{data.passenger.name}</Text> wants your approval for a ride.
          </Text>
          <Text style={styles.subheading}>Review the details below before approving or denying.</Text>

          <View style={styles.card}>
            <Row label="STUDENT" value={`${data.passenger.name} • Grade ${data.passenger.grade}`} icon="person" />
            <Row label="SCHOOL" value={data.passenger.school} icon="school" />
            <View style={styles.divider} />
            <Row
              label="DRIVER"
              value={`${data.driver.name}${data.driver.verified ? " ✓ Verified" : ""}`}
              icon="car-sport"
            />
            <Row label="DRIVER PHONE" value={data.driver.phone || "Not shared"} icon="call" />
            <View style={styles.divider} />
            <Row label="PICKUP" value={data.ride.pickup_name} sub={data.ride.pickup_address} icon="location" iconColor={colors.primary} />
            <Row label="DROPOFF" value={data.ride.dropoff_name} sub={data.ride.dropoff_address} icon="flag" iconColor={colors.accent} />
            <Row label="WHEN" value={dt ? format(dt, "EEEE, MMM d • h:mm a") : "—"} icon="time" />
            {data.ride.suggested_contribution > 0 && (
              <Row label="COST" value={`$${data.ride.suggested_contribution.toFixed(2)} (cash/Venmo)`} icon="cash" />
            )}
            {data.ride.notes ? (
              <Row label="NOTES" value={data.ride.notes} icon="document-text" />
            ) : null}
          </View>

          <Text style={styles.label}>Your name (so we know who approved)</Text>
          <TextInput
            testID="guardian-name-input"
            style={styles.input}
            value={guardianName}
            onChangeText={setGuardianName}
            placeholder="Parent/Guardian name"
            placeholderTextColor={colors.textLight}
          />

          {error ? <Text style={styles.errorMsg}>{error}</Text> : null}

          <TouchableOpacity
            testID="approve-button"
            style={[styles.approveBtn, submitting && { opacity: 0.6 }]}
            onPress={() => submit("approve")}
            disabled={submitting}
          >
            {submitting ? <ActivityIndicator color="#fff" /> : (
              <>
                <Ionicons name="checkmark" size={20} color="#fff" />
                <Text style={styles.approveText}>Approve this ride</Text>
              </>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            testID="deny-button"
            style={[styles.denyBtn, submitting && { opacity: 0.6 }]}
            onPress={() => submit("deny")}
            disabled={submitting}
          >
            <Ionicons name="close" size={18} color={colors.error} />
            <Text style={styles.denyText}>Deny</Text>
          </TouchableOpacity>

          <Text style={styles.disclaimer}>
            By approving, you confirm you are the parent/guardian of {data.passenger.name} and authorize this ride.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Row({ label, value, sub, icon, iconColor }: any) {
  return (
    <View style={styles.row}>
      <View style={[styles.rowIcon, iconColor && { backgroundColor: iconColor + "22" }]}>
        <Ionicons name={icon} size={16} color={iconColor || colors.primaryDark} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  loader: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: spacing.md },
  logo: {
    width: 40, height: 40, borderRadius: radius.md,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },
  brandText: { fontSize: 14, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.3 },
  heading: { fontSize: 22, color: colors.textPrimary, lineHeight: 28, marginTop: spacing.sm },
  subheading: { fontSize: 13, color: colors.textMuted, marginTop: 6, marginBottom: spacing.md },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md,
    borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 8 },
  rowIcon: {
    width: 32, height: 32, borderRadius: radius.md,
    backgroundColor: "#EAF4FF", alignItems: "center", justifyContent: "center",
  },
  rowLabel: { fontSize: 10, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.2 },
  rowValue: { fontSize: 14, fontWeight: "700", color: colors.textPrimary, marginTop: 2 },
  rowSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.greyLight, marginVertical: 6 },
  label: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.2, marginTop: spacing.md, marginBottom: 6 },
  input: {
    height: 48, backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border,
  },
  errorMsg: { color: colors.error, fontSize: 13, marginTop: 8, fontWeight: "600" },
  approveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    height: 56, backgroundColor: colors.success, borderRadius: radius.pill,
    marginTop: spacing.lg,
  },
  approveText: { color: "#fff", fontSize: 16, fontWeight: "900" },
  denyBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    height: 48, backgroundColor: "#FFEBE7", borderRadius: radius.pill,
    marginTop: 10, borderWidth: 1.5, borderColor: colors.error,
  },
  denyText: { color: colors.error, fontSize: 14, fontWeight: "800" },
  disclaimer: { fontSize: 11, color: colors.textLight, textAlign: "center", marginTop: spacing.md, lineHeight: 16 },
  errorBox: { alignItems: "center", padding: spacing.xl, marginTop: 80 },
  errorTitle: { fontSize: 20, fontWeight: "900", color: colors.textPrimary, marginTop: spacing.md },
  errorText: { fontSize: 14, color: colors.textMuted, textAlign: "center", marginTop: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  resultTitle: { fontSize: 24, fontWeight: "900", color: colors.textPrimary, marginTop: spacing.md, textAlign: "center" },
  resultSub: { fontSize: 14, color: colors.textMuted, marginTop: 8, textAlign: "center", lineHeight: 20 },
});
