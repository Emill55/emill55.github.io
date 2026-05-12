import React, { useCallback, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator,
  Alert, Platform,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, parseISO } from "date-fns";
import { api, formatApiError } from "../../src/api/client";
import { colors, radius, spacing, shadow } from "../../src/theme";
import Avatar from "../../src/components/Avatar";

export default function MyRidesScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<"booked" | "driving">("booked");
  const [bookings, setBookings] = useState<any[]>([]);
  const [drivingRides, setDrivingRides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [b, d] = await Promise.all([
        api.get("/bookings/my"),
        api.get("/rides/my/driver"),
      ]);
      setBookings(b.data);
      setDrivingRides(d.data);
    } catch (e) {
      // noop
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchAll(); }, [fetchAll]));

  const cancelBooking = async (id: string) => {
    Alert.alert("Cancel booking?", "You can rebook later if seats are available.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel", style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/bookings/${id}`);
            fetchAll();
          } catch (e: any) {
            Alert.alert("Error", formatApiError(e));
          }
        }
      },
    ]);
  };

  const togglePayment = async (booking: any) => {
    try {
      const newPaid = booking.payment_status !== "paid";
      await api.put(`/bookings/${booking.id}/payment`, { paid: newPaid });
      fetchAll();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="my-rides-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.title}>My Rides</Text>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          testID="my-rides-tab-booked"
          style={[styles.tab, tab === "booked" && styles.tabActive]}
          onPress={() => setTab("booked")}
        >
          <Text style={[styles.tabText, tab === "booked" && styles.tabTextActive]}>Booked ({bookings.filter(b => b.status === "confirmed").length})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="my-rides-tab-driving"
          style={[styles.tab, tab === "driving" && styles.tabActive]}
          onPress={() => setTab("driving")}
        >
          <Text style={[styles.tabText, tab === "driving" && styles.tabTextActive]}>Driving ({drivingRides.length})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchAll(); }} tintColor={colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
        ) : tab === "booked" ? (
          bookings.length === 0 ? (
            <Empty text="No bookings yet" sub="Find a ride from the Rides tab" />
          ) : (
            bookings.map((b) => (
              <BookingCard
                key={b.id}
                booking={b}
                onPress={() => b.ride && router.push(`/ride/${b.ride.id}`)}
                onCancel={() => cancelBooking(b.id)}
                onTogglePay={() => togglePayment(b)}
              />
            ))
          )
        ) : (
          drivingRides.length === 0 ? (
            <Empty text="You haven't offered any rides" sub="Tap Offer Ride on Home to start" />
          ) : (
            drivingRides.map((r) => (
              <DriverRideCard
                key={r.id}
                ride={r}
                onPress={() => router.push(`/ride/${r.id}`)}
                onTogglePayment={togglePayment}
              />
            ))
          )
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Empty({ text, sub }: { text: string; sub: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name="ticket-outline" size={48} color={colors.textLight} />
      <Text style={styles.emptyText}>{text}</Text>
      <Text style={styles.emptySub}>{sub}</Text>
    </View>
  );
}

function BookingCard({ booking, onPress, onCancel, onTogglePay }: any) {
  const ride = booking.ride;
  if (!ride) return null;
  const dt = parseISO(ride.departure_time);
  const isPaid = booking.payment_status === "paid";
  const isCancelled = booking.status === "cancelled" || booking.status === "denied";
  const isPendingGuardian = booking.status === "pending_guardian";
  const isConfirmed = booking.status === "confirmed";

  const approvalUrl = booking.guardian_approval_token
    ? `${BASE}/approve/${booking.guardian_approval_token}`
    : "";

  const shareLink = async () => {
    if (!approvalUrl) return;
    const message = `Hi! Please approve my HighRide booking with ${ride.driver?.name} on ${format(dt, "EEE MMM d 'at' h:mma")}: ${approvalUrl}`;
    try {
      if (Platform.OS === "web") {
        await Clipboard.setStringAsync(approvalUrl);
        Alert.alert("Link copied!", "Paste it in a text or email to your guardian.");
      } else {
        await Share.share({ message, url: approvalUrl });
      }
    } catch {}
  };

  const copyLink = async () => {
    if (!approvalUrl) return;
    await Clipboard.setStringAsync(approvalUrl);
    Alert.alert("Copied!", "Approval link copied to clipboard.");
  };

  return (
    <TouchableOpacity
      testID={`booking-card-${booking.id}`}
      style={[styles.card, isCancelled && { opacity: 0.6 }]}
      onPress={onPress}
      activeOpacity={0.9}
    >
      <View style={styles.cardHeader}>
        <Avatar name={ride.driver?.name} uri={ride.driver?.profile_image} size={42} verified={ride.driver?.verified} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.driverName}>{ride.driver?.name}</Text>
          <Text style={styles.cardSub}>{format(dt, "EEE, MMM d • h:mma")}</Text>
        </View>
        {isCancelled ? (
          <View style={[styles.statusBadge, { backgroundColor: colors.greyLight }]}>
            <Text style={[styles.statusText, { color: colors.textMuted }]}>{booking.status === "denied" ? "DENIED" : "CANCELLED"}</Text>
          </View>
        ) : isPendingGuardian ? (
          <View style={[styles.statusBadge, { backgroundColor: "#FEF3C7" }]}>
            <Text style={[styles.statusText, { color: "#B45309" }]}>AWAITING GUARDIAN</Text>
          </View>
        ) : (
          <View style={[styles.statusBadge, { backgroundColor: "#E0FBE8" }]}>
            <Text style={[styles.statusText, { color: "#0F8A4A" }]}>CONFIRMED</Text>
          </View>
        )}
      </View>

      <View style={styles.routeBox}>
        <Text style={styles.routeText}>📍 {ride.pickup_name}</Text>
        <Text style={styles.routeText}>🎯 {ride.dropoff_name}</Text>
      </View>

      {isPendingGuardian && (
        <View style={styles.guardianBox} testID={`guardian-pending-${booking.id}`}>
          <View style={styles.guardianHeader}>
            <Ionicons name="shield-half" size={16} color="#B45309" />
            <Text style={styles.guardianTitle}>Send this link to {booking.guardian_contact_name || "your guardian"}</Text>
          </View>
          <Text style={styles.guardianUrl} numberOfLines={1}>{approvalUrl}</Text>
          <View style={styles.guardianActions}>
            <TouchableOpacity
              testID={`copy-link-${booking.id}`}
              style={styles.guardianBtn}
              onPress={(e: any) => { e.stopPropagation?.(); copyLink(); }}
            >
              <Ionicons name="copy-outline" size={14} color={colors.primaryDark} />
              <Text style={styles.guardianBtnText}>Copy link</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID={`share-link-${booking.id}`}
              style={[styles.guardianBtn, { backgroundColor: colors.primary }]}
              onPress={(e: any) => { e.stopPropagation?.(); shareLink(); }}
            >
              <Ionicons name="share-outline" size={14} color="#fff" />
              <Text style={[styles.guardianBtnText, { color: "#fff" }]}>Share</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {isConfirmed && booking.guardian_approved_by && (
        <View style={styles.approvedByGuardian}>
          <Ionicons name="checkmark-circle" size={14} color={colors.success} />
          <Text style={styles.approvedByText}>Approved by {booking.guardian_approved_by}</Text>
        </View>
      )}

      {!isCancelled && !isPendingGuardian && ride.suggested_contribution > 0 && (
        <TouchableOpacity
          testID={`booking-pay-toggle-${booking.id}`}
          onPress={(e: any) => { e.stopPropagation?.(); onTogglePay(); }}
          style={[styles.payBox, isPaid ? styles.payBoxPaid : styles.payBoxPending]}
        >
          <Ionicons name={isPaid ? "checkmark-circle" : "cash-outline"} size={16} color={isPaid ? "#0F8A4A" : colors.accent} />
          <Text style={[styles.payText, { color: isPaid ? "#0F8A4A" : colors.accent }]}>
            {isPaid ? `Paid $${ride.suggested_contribution.toFixed(2)}` : `Pay $${ride.suggested_contribution.toFixed(2)} via ${ride.driver?.venmo || "Venmo"}`}
          </Text>
        </TouchableOpacity>
      )}

      {!isCancelled && (
        <TouchableOpacity
          testID={`booking-cancel-${booking.id}`}
          style={styles.cancelBtn}
          onPress={(e: any) => { e.stopPropagation?.(); onCancel(); }}
        >
          <Text style={styles.cancelBtnText}>Cancel booking</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

function DriverRideCard({ ride, onPress, onTogglePayment }: any) {
  const dt = parseISO(ride.departure_time);
  const passengers = ride.passengers || [];

  return (
    <TouchableOpacity
      testID={`driver-ride-card-${ride.id}`}
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.iconBox, { backgroundColor: "#EAF4FF" }]}>
          <Ionicons name="car-sport" size={20} color={colors.primaryDark} />
        </View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.driverName}>{ride.dropoff_name}</Text>
          <Text style={styles.cardSub}>{format(dt, "EEE, MMM d • h:mma")}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: "#EAF4FF" }]}>
          <Text style={[styles.statusText, { color: colors.primaryDark }]}>{passengers.filter((p: any) => p.status === "confirmed").length}/{ride.available_seats}</Text>
        </View>
      </View>

      {passengers.filter((p: any) => p.status === "confirmed").length === 0 ? (
        <Text style={styles.noPax}>No passengers booked yet</Text>
      ) : (
        <View style={{ marginTop: 8 }}>
          <Text style={styles.paxTitle}>Passengers</Text>
          {passengers.filter((p: any) => p.status === "confirmed").map((p: any) => {
            const isPaid = p.payment_status === "paid";
            return (
              <View key={p.id} style={styles.paxRow}>
                <Avatar name={p.passenger?.name} uri={p.passenger?.profile_image} size={32} verified={p.passenger?.verified} />
                <Text style={styles.paxName}>{p.passenger?.name}</Text>
                <TouchableOpacity
                  testID={`driver-toggle-pay-${p.id}`}
                  onPress={(e: any) => { e.stopPropagation?.(); onTogglePayment(p); }}
                  style={[styles.payChip, { backgroundColor: isPaid ? "#E0FBE8" : "#FFEBE7" }]}
                >
                  <Text style={[styles.payChipText, { color: isPaid ? "#0F8A4A" : colors.accent }]}>
                    {isPaid ? "✓ Paid" : "Mark paid"}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  title: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  tabBar: {
    flexDirection: "row", marginHorizontal: spacing.lg, marginBottom: spacing.md,
    backgroundColor: colors.greyLight, padding: 4, borderRadius: radius.pill,
  },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: radius.pill },
  tabActive: { backgroundColor: colors.surface, ...shadow.card },
  tabText: { fontSize: 13, fontWeight: "700", color: colors.textMuted },
  tabTextActive: { color: colors.textPrimary },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md,
    marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  iconBox: { width: 42, height: 42, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  driverName: { fontSize: 15, fontWeight: "800", color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  statusText: { fontSize: 11, fontWeight: "900", letterSpacing: 0.5 },
  routeBox: { marginTop: spacing.sm, gap: 4 },
  routeText: { fontSize: 13, color: colors.textPrimary, fontWeight: "600" },
  payBox: {
    flexDirection: "row", alignItems: "center", gap: 6,
    marginTop: spacing.sm, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: radius.pill, alignSelf: "flex-start",
  },
  payBoxPaid: { backgroundColor: "#E0FBE8" },
  payBoxPending: { backgroundColor: "#FFEBE7" },
  payText: { fontSize: 12, fontWeight: "800" },
  guardianBox: {
    marginTop: spacing.sm, padding: spacing.sm,
    backgroundColor: "#FEF3C7", borderRadius: radius.md,
    borderWidth: 1, borderColor: "#FDE68A",
  },
  guardianHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  guardianTitle: { fontSize: 12, fontWeight: "800", color: "#B45309", flex: 1 },
  guardianUrl: { fontSize: 10, color: colors.textMuted, marginTop: 6, fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }) },
  guardianActions: { flexDirection: "row", gap: 6, marginTop: 8 },
  guardianBtn: {
    flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: radius.pill, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.primary,
  },
  guardianBtnText: { fontSize: 11, fontWeight: "800", color: colors.primaryDark },
  approvedByGuardian: {
    flexDirection: "row", alignItems: "center", gap: 4,
    marginTop: 8, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: colors.greyLight,
  },
  approvedByText: { fontSize: 11, color: colors.success, fontWeight: "700" },
  cancelBtn: { marginTop: spacing.sm, alignSelf: "flex-start", paddingVertical: 4 },
  cancelBtnText: { color: colors.error, fontSize: 12, fontWeight: "700" },
  paxTitle: { fontSize: 11, fontWeight: "800", color: colors.textMuted, letterSpacing: 1, marginBottom: 6 },
  paxRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.greyLight,
  },
  paxName: { flex: 1, fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  payChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  payChipText: { fontSize: 11, fontWeight: "800" },
  noPax: { fontSize: 13, color: colors.textMuted, marginTop: spacing.sm, fontStyle: "italic" },
  empty: { alignItems: "center", padding: spacing.xl, marginTop: spacing.lg },
  emptyText: { fontSize: 16, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.sm },
  emptySub: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
});
