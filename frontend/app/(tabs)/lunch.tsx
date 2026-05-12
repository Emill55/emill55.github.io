import React, { useCallback, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator,
  Alert, Modal, TextInput, KeyboardAvoidingView, Platform,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, parseISO } from "date-fns";
import { api, formatApiError } from "../../src/api/client";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../../src/theme";
import Avatar from "../../src/components/Avatar";

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  pending_faculty: { label: "Awaiting Faculty", color: "#B45309", bg: "#FEF3C7", icon: "hourglass" },
  approved: { label: "Approved", color: "#0F8A4A", bg: "#E0FBE8", icon: "checkmark-circle" },
  checked_out: { label: "Checked Out", color: colors.primaryDark, bg: "#EAF4FF", icon: "exit" },
  checked_in: { label: "Returned", color: colors.textMuted, bg: colors.greyLight, icon: "checkmark-done" },
  denied: { label: "Denied", color: colors.error, bg: "#FFEBE7", icon: "close-circle" },
};

export default function LunchScreen() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showRequest, setShowRequest] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [s, m] = await Promise.all([
        api.get("/lunch/sessions/my"),
        api.get("/lunch/mentors"),
      ]);
      setSessions(s.data);
      setMentors(m.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchAll(); }, [fetchAll]));

  const action = async (id: string, action: "checkout" | "checkin") => {
    try {
      await api.post(`/lunch/sessions/${id}/${action}`);
      fetchAll();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="lunch-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Lunch Buddy</Text>
          <Text style={styles.subtitle}>Go to lunch with an upperclassman</Text>
        </View>
        <TouchableOpacity
          testID="new-lunch-button"
          style={styles.newBtn}
          onPress={() => setShowRequest(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.newBtnText}>Request</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchAll(); }} tintColor={colors.primary} />}
      >
        <View style={styles.infoBox}>
          <Ionicons name="restaurant" size={18} color={colors.accent} />
          <Text style={styles.infoText}>
            Pair up with a Grade 11 or 12 mentor for lunch. Faculty must approve, and both of you check out / check in to track the trip.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
        ) : sessions.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="restaurant-outline" size={42} color={colors.textLight} />
            <Text style={styles.emptyText}>No lunch sessions yet</Text>
            <Text style={styles.emptySub}>Tap Request to find a mentor</Text>
          </View>
        ) : (
          sessions.map((s) => {
            const meta = STATUS_META[s.status] || STATUS_META.pending_faculty;
            const dt = s.lunch_date ? parseISO(s.lunch_date) : null;
            const isStudent = s.student?.id === user?.id;
            const partner = isStudent ? s.mentor : s.student;
            return (
              <View key={s.id} style={styles.card} testID={`lunch-card-${s.id}`}>
                <View style={styles.cardHead}>
                  <Avatar name={partner?.name} uri={partner?.profile_image} size={42} verified={partner?.verified} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.partnerName}>{partner?.name}</Text>
                    <Text style={styles.partnerSub}>
                      {isStudent ? `Mentor • Grade ${partner?.grade}` : `Student • Grade ${partner?.grade}`}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                    <Ionicons name={meta.icon} size={11} color={meta.color} />
                    <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
                  </View>
                </View>

                {dt && <Text style={styles.dateLine}>📅 {format(dt, "EEE, MMM d")}</Text>}
                {!!s.notes && <Text style={styles.notes}>"{s.notes}"</Text>}

                {s.checked_out_at && (
                  <Text style={styles.timestamp}>
                    🚪 Out: {format(parseISO(s.checked_out_at), "h:mm a")}
                    {s.checked_in_at && `   ✓ In: ${format(parseISO(s.checked_in_at), "h:mm a")}`}
                  </Text>
                )}

                {s.approved_by && (
                  <Text style={styles.approvedBy}>Approved by {s.approved_by}</Text>
                )}

                {s.status === "approved" && (
                  <TouchableOpacity
                    testID={`lunch-checkout-${s.id}`}
                    style={[styles.actionBtn, styles.actionPrimary]}
                    onPress={() => action(s.id, "checkout")}
                  >
                    <Ionicons name="exit" size={16} color="#fff" />
                    <Text style={styles.actionPrimaryText}>Check out for lunch</Text>
                  </TouchableOpacity>
                )}
                {s.status === "checked_out" && (
                  <TouchableOpacity
                    testID={`lunch-checkin-${s.id}`}
                    style={[styles.actionBtn, styles.actionSecondary]}
                    onPress={() => action(s.id, "checkin")}
                  >
                    <Ionicons name="checkmark-done" size={16} color={colors.primaryDark} />
                    <Text style={styles.actionSecondaryText}>Check back in</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      <RequestModal
        visible={showRequest}
        onClose={() => setShowRequest(false)}
        mentors={mentors}
        onCreated={() => { setShowRequest(false); fetchAll(); }}
      />
    </SafeAreaView>
  );
}

function RequestModal({ visible, onClose, mentors, onCreated }: any) {
  const [mentorId, setMentorId] = useState<string | null>(null);
  const [date, setDate] = useState(getTomorrow());
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  function getTomorrow() {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setHours(12, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  }

  const submit = async () => {
    if (!mentorId) {
      Alert.alert("Pick a mentor", "Choose an upperclassman to go to lunch with");
      return;
    }
    setLoading(true);
    try {
      await api.post("/lunch/sessions", {
        mentor_id: mentorId,
        lunch_date: new Date(date).toISOString(),
        notes,
      });
      Alert.alert("Sent! 🍔", "Faculty will review your request.");
      setMentorId(null);
      setNotes("");
      onCreated();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} testID="lunch-request-modal">
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} testID="lunch-request-close">
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Request Lunch</Text>
          <View style={{ width: 26 }} />
        </View>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>PICK A MENTOR (Grade 11/12)</Text>
            {mentors.length === 0 ? (
              <Text style={{ color: colors.textMuted, marginBottom: 12 }}>No mentors available.</Text>
            ) : (
              mentors.map((m: any) => (
                <TouchableOpacity
                  key={m.id}
                  testID={`mentor-option-${m.id}`}
                  style={[styles.mentorRow, mentorId === m.id && styles.mentorRowActive]}
                  onPress={() => setMentorId(m.id)}
                >
                  <Avatar name={m.name} uri={m.profile_image} size={36} verified />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.mentorName}>{m.name}</Text>
                    <Text style={styles.mentorSub}>Grade {m.grade} • {m.school}</Text>
                  </View>
                  {mentorId === m.id && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
                </TouchableOpacity>
              ))
            )}

            <Text style={styles.label}>WHEN</Text>
            <TextInput
              testID="lunch-date-input"
              style={styles.input}
              value={date}
              onChangeText={setDate}
              placeholder="YYYY-MM-DDTHH:MM"
              placeholderTextColor={colors.textLight}
            />

            <Text style={styles.label}>NOTES (OPTIONAL)</Text>
            <TextInput
              testID="lunch-notes-input"
              style={[styles.input, { height: 80, textAlignVertical: "top", paddingTop: 12 }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Where you'd like to go, etc."
              placeholderTextColor={colors.textLight}
              multiline
            />

            <TouchableOpacity
              testID="lunch-submit-button"
              style={[styles.submit, loading && { opacity: 0.6 }]}
              onPress={submit}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Send Request to Faculty</Text>}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  title: { fontSize: 26, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  newBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.accent, paddingHorizontal: 14, height: 40,
    borderRadius: radius.pill, ...shadow.button,
  },
  newBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  infoBox: {
    flexDirection: "row", gap: 10, alignItems: "flex-start",
    backgroundColor: "#FFF3E0", padding: spacing.md, borderRadius: radius.lg,
    borderWidth: 1, borderColor: "#FFE0B2", marginBottom: spacing.md,
  },
  infoText: { flex: 1, fontSize: 12, color: colors.textPrimary, lineHeight: 17 },
  empty: { alignItems: "center", padding: spacing.xl, marginTop: spacing.md },
  emptyText: { fontSize: 15, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.sm },
  emptySub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md,
    marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  cardHead: { flexDirection: "row", alignItems: "center" },
  partnerName: { fontSize: 15, fontWeight: "800", color: colors.textPrimary },
  partnerSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  dateLine: { fontSize: 13, color: colors.textPrimary, fontWeight: "600", marginTop: 8 },
  notes: { fontSize: 13, color: colors.textMuted, fontStyle: "italic", marginTop: 4 },
  timestamp: { fontSize: 12, color: colors.textMuted, marginTop: 6 },
  approvedBy: { fontSize: 11, color: colors.success, marginTop: 4, fontWeight: "700" },
  actionBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    height: 42, borderRadius: radius.pill, marginTop: spacing.sm,
  },
  actionPrimary: { backgroundColor: colors.accent },
  actionPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  actionSecondary: { backgroundColor: "#EAF4FF", borderWidth: 1, borderColor: colors.primary },
  actionSecondaryText: { color: colors.primaryDark, fontWeight: "800", fontSize: 13 },
  // Modal
  modalHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  label: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.2, marginTop: spacing.md, marginBottom: 6 },
  mentorRow: {
    flexDirection: "row", alignItems: "center", padding: spacing.sm,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, marginBottom: 6,
  },
  mentorRowActive: { borderColor: colors.primary, backgroundColor: "#EAF4FF" },
  mentorName: { fontSize: 14, fontWeight: "800", color: colors.textPrimary },
  mentorSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  input: {
    height: 48, backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border,
  },
  submit: {
    height: 52, backgroundColor: colors.accent, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center", marginTop: spacing.lg, ...shadow.button,
  },
  submitText: { color: "#fff", fontSize: 15, fontWeight: "900" },
});
