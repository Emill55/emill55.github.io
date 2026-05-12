import React, { useCallback, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator,
  Alert,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, parseISO } from "date-fns";
import { api, formatApiError } from "../../src/api/client";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../../src/theme";
import Avatar from "../../src/components/Avatar";

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  pending_faculty: { label: "PENDING", color: "#B45309", bg: "#FEF3C7" },
  approved: { label: "APPROVED", color: "#0F8A4A", bg: "#E0FBE8" },
  checked_out: { label: "OUT FOR LUNCH", color: colors.primaryDark, bg: "#EAF4FF" },
  checked_in: { label: "RETURNED", color: colors.textMuted, bg: colors.greyLight },
  denied: { label: "DENIED", color: colors.error, bg: "#FFEBE7" },
};

export default function FacultyDashboard() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch = useCallback(async () => {
    try {
      const r = await api.get("/lunch/sessions/admin");
      setSessions(r.data);
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetch(); }, [fetch]));

  const action = async (id: string, what: "approve" | "deny") => {
    try {
      await api.post(`/lunch/sessions/${id}/${what}`);
      fetch();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/(auth)/login");
  };

  const visible = filter === "pending"
    ? sessions.filter((s) => s.status === "pending_faculty")
    : sessions;

  const counts = {
    pending: sessions.filter((s) => s.status === "pending_faculty").length,
    out: sessions.filter((s) => s.status === "checked_out").length,
    today: sessions.filter((s) => s.status === "approved" || s.status === "checked_out").length,
  };

  return (
    <SafeAreaView style={styles.safe} testID="faculty-dashboard" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Faculty Dashboard</Text>
          <Text style={styles.sub}>{user?.name}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logout} testID="faculty-logout">
          <Ionicons name="log-out-outline" size={20} color={colors.error} />
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <Stat label="Pending" value={counts.pending} color={colors.accent} bg="#FFEBE7" />
        <Stat label="Active" value={counts.out} color={colors.primaryDark} bg="#EAF4FF" />
        <Stat label="Today" value={counts.today} color={colors.textPrimary} bg={colors.greyLight} />
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          testID="faculty-filter-pending"
          style={[styles.tab, filter === "pending" && styles.tabActive]}
          onPress={() => setFilter("pending")}
        >
          <Text style={[styles.tabText, filter === "pending" && styles.tabTextActive]}>Pending ({counts.pending})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="faculty-filter-all"
          style={[styles.tab, filter === "all" && styles.tabActive]}
          onPress={() => setFilter("all")}
        >
          <Text style={[styles.tabText, filter === "all" && styles.tabTextActive]}>All ({sessions.length})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch(); }} tintColor={colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
        ) : visible.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="checkmark-done" size={42} color={colors.textLight} />
            <Text style={styles.emptyText}>All caught up!</Text>
            <Text style={styles.emptySub}>No {filter} sessions</Text>
          </View>
        ) : (
          visible.map((s) => {
            const meta = STATUS_META[s.status] || STATUS_META.pending_faculty;
            const dt = s.lunch_date ? parseISO(s.lunch_date) : null;
            return (
              <View key={s.id} style={styles.card} testID={`faculty-session-${s.id}`}>
                <View style={styles.cardHead}>
                  <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
                  </View>
                  {dt && <Text style={styles.cardDate}>{format(dt, "EEE, MMM d • h:mma")}</Text>}
                </View>

                <View style={styles.pairRow}>
                  <View style={styles.person}>
                    <Avatar name={s.student?.name} uri={s.student?.profile_image} size={36} verified={s.student?.verified} />
                    <View style={{ marginLeft: 8, flex: 1 }}>
                      <Text style={styles.personName}>{s.student?.name}</Text>
                      <Text style={styles.personSub}>Student • Grade {s.student?.grade}</Text>
                    </View>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color={colors.textLight} />
                  <View style={styles.person}>
                    <Avatar name={s.mentor?.name} uri={s.mentor?.profile_image} size={36} verified />
                    <View style={{ marginLeft: 8, flex: 1 }}>
                      <Text style={styles.personName}>{s.mentor?.name}</Text>
                      <Text style={styles.personSub}>Mentor • Grade {s.mentor?.grade}</Text>
                    </View>
                  </View>
                </View>

                {!!s.notes && <Text style={styles.notes}>"{s.notes}"</Text>}

                {s.checked_out_at && (
                  <Text style={styles.timestamp}>
                    🚪 Out: {format(parseISO(s.checked_out_at), "h:mm a")}
                    {s.checked_in_at && `   ✓ Back: ${format(parseISO(s.checked_in_at), "h:mm a")}`}
                  </Text>
                )}
                {s.approved_by && s.status !== "pending_faculty" && (
                  <Text style={styles.approvedBy}>Approved by {s.approved_by}</Text>
                )}

                {s.status === "pending_faculty" && (
                  <View style={styles.actions}>
                    <TouchableOpacity
                      testID={`faculty-deny-${s.id}`}
                      style={[styles.actionBtn, styles.denyBtn]}
                      onPress={() => action(s.id, "deny")}
                    >
                      <Text style={styles.denyText}>Deny</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      testID={`faculty-approve-${s.id}`}
                      style={[styles.actionBtn, styles.approveBtn]}
                      onPress={() => action(s.id, "approve")}
                    >
                      <Ionicons name="checkmark" size={16} color="#fff" />
                      <Text style={styles.approveText}>Approve</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, color, bg }: any) {
  return (
    <View style={[styles.statCard, { backgroundColor: bg }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={[styles.statLabel, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  title: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  logout: {
    width: 44, height: 44, borderRadius: radius.pill,
    backgroundColor: "#FFEBE7", alignItems: "center", justifyContent: "center",
  },
  statsRow: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  statCard: { flex: 1, padding: spacing.md, borderRadius: radius.lg },
  statValue: { fontSize: 24, fontWeight: "900" },
  statLabel: { fontSize: 11, fontWeight: "700", marginTop: 2, letterSpacing: 0.5 },
  tabBar: {
    flexDirection: "row", marginHorizontal: spacing.lg, marginBottom: spacing.md,
    backgroundColor: colors.greyLight, padding: 4, borderRadius: radius.pill,
  },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: radius.pill },
  tabActive: { backgroundColor: colors.surface, ...shadow.card },
  tabText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  tabTextActive: { color: colors.textPrimary },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md,
    marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  badgeText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.6 },
  cardDate: { fontSize: 12, color: colors.textMuted, fontWeight: "700" },
  pairRow: { flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 8 },
  person: { flex: 1, flexDirection: "row", alignItems: "center" },
  personName: { fontSize: 13, fontWeight: "800", color: colors.textPrimary },
  personSub: { fontSize: 11, color: colors.textMuted },
  notes: { fontSize: 12, color: colors.textMuted, fontStyle: "italic", marginTop: 4 },
  timestamp: { fontSize: 12, color: colors.textPrimary, marginTop: 6 },
  approvedBy: { fontSize: 11, color: colors.success, marginTop: 4, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 8, marginTop: spacing.sm },
  actionBtn: {
    flex: 1, height: 42, borderRadius: radius.pill,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
  },
  denyBtn: { backgroundColor: "#FFEBE7", borderWidth: 1, borderColor: colors.error },
  denyText: { color: colors.error, fontWeight: "800", fontSize: 13 },
  approveBtn: { backgroundColor: colors.success },
  approveText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  empty: { alignItems: "center", padding: spacing.xl, marginTop: spacing.lg },
  emptyText: { fontSize: 16, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.sm },
  emptySub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
});
