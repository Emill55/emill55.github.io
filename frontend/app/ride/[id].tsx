import React, { useEffect, useState, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, Linking,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, parseISO } from "date-fns";
import { api, formatApiError } from "../../src/api/client";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../../src/theme";
import Avatar from "../../src/components/Avatar";
import MapWebView from "../../src/components/MapWebView";

export default function RideDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [ride, setRide] = useState<any>(null);
  const [myBookings, setMyBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [r, b] = await Promise.all([
        api.get(`/rides/${id}`),
        api.get("/bookings/my"),
      ]);
      setRide(r.data);
      setMyBookings(b.data);
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const isDriver = user?.id === ride?.driver?.id;
  const myActiveBooking = myBookings.find(
    (b) => b.ride?.id === id && (b.status === "confirmed" || b.status === "pending")
  );
  const seatsLeft = ride ? ride.available_seats - ride.booked_seats : 0;

  const handleBook = async () => {
    if (!user?.verified) {
      Alert.alert(
        "Verification required",
        "Please verify your student ID before booking a ride.",
        [
          { text: "Later", style: "cancel" },
          { text: "Verify Now", onPress: () => router.push("/verify-profile") },
        ]
      );
      return;
    }
    setBookingLoading(true);
    try {
      await api.post("/bookings", { ride_id: id });
      Alert.alert("Booked! 🎉", "Your seat is confirmed. Check 'My Rides' tab.");
      fetchData();
    } catch (e: any) {
      Alert.alert("Could not book", formatApiError(e));
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancelRide = async () => {
    Alert.alert("Cancel this ride?", "All bookings will be cancelled.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Cancel ride", style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/rides/${id}`);
            router.back();
          } catch (e: any) {
            Alert.alert("Error", formatApiError(e));
          }
        }
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (!ride) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={{ padding: 20 }}>Ride not found.</Text>
      </SafeAreaView>
    );
  }

  const dt = parseISO(ride.departure_time);

  return (
    <SafeAreaView style={styles.safe} testID="ride-detail-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="ride-back-button">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ride Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.mapBox}>
          <MapWebView
            pickupLat={ride.pickup_lat}
            pickupLng={ride.pickup_lng}
            dropoffLat={ride.dropoff_lat}
            dropoffLng={ride.dropoff_lng}
            pickupLabel={ride.pickup_name}
            dropoffLabel={ride.dropoff_name}
            height={220}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.driverRow}>
            <Avatar name={ride.driver?.name} uri={ride.driver?.profile_image} size={52} verified={ride.driver?.verified} />
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.driverName}>{ride.driver?.name}</Text>
              <Text style={styles.driverSchool}>{ride.driver?.school} • Driver</Text>
            </View>
            {ride.driver?.verified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="shield-checkmark" size={12} color="#fff" />
                <Text style={styles.verifiedText}>VERIFIED</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>ROUTE</Text>
          <View style={styles.routeRow}>
            <View style={[styles.routeDot, { backgroundColor: colors.primary }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.routeLabel}>Pickup</Text>
              <Text style={styles.routeName}>{ride.pickup_name}</Text>
              <Text style={styles.routeAddress}>{ride.pickup_address}</Text>
            </View>
          </View>
          <View style={styles.connector} />
          <View style={styles.routeRow}>
            <View style={[styles.routeDot, { backgroundColor: colors.accent }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.routeLabel}>Dropoff</Text>
              <Text style={styles.routeName}>{ride.dropoff_name}</Text>
              <Text style={styles.routeAddress}>{ride.dropoff_address}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>DETAILS</Text>
          <Detail icon="time-outline" label="Departure" value={format(dt, "EEEE, MMM d • h:mm a")} />
          <Detail icon="people-outline" label="Seats" value={`${seatsLeft} of ${ride.available_seats} left`} />
          {ride.is_recurring && <Detail icon="repeat-outline" label="Recurring" value={ride.recurrence_pattern || "Yes"} />}
          {ride.suggested_contribution > 0 && <Detail icon="cash-outline" label="Suggested" value={`$${ride.suggested_contribution.toFixed(2)} via Venmo`} />}
          {ride.notes ? <Detail icon="document-text-outline" label="Notes" value={ride.notes} /> : null}
        </View>

        {ride.event && (
          <TouchableOpacity
            style={styles.eventLink}
            onPress={() => router.push(`/event/${ride.event.id}`)}
            testID="ride-event-link"
          >
            <Ionicons name="calendar" size={18} color={colors.primaryDark} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.eventLinkLabel}>Going to event</Text>
              <Text style={styles.eventLinkName}>{ride.event.name}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
          </TouchableOpacity>
        )}

        {!isDriver && ride.driver?.phone && myActiveBooking && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>CONTACT DRIVER</Text>
            <TouchableOpacity
              style={styles.contactBtn}
              onPress={() => Linking.openURL(`tel:${ride.driver.phone}`)}
              testID="contact-driver-call"
            >
              <Ionicons name="call" size={18} color={colors.primaryDark} />
              <Text style={styles.contactBtnText}>Call {ride.driver.phone}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.contactBtn, { marginTop: 8 }]}
              onPress={() => Linking.openURL(`sms:${ride.driver.phone}`)}
              testID="contact-driver-text"
            >
              <Ionicons name="chatbubble" size={18} color={colors.primaryDark} />
              <Text style={styles.contactBtnText}>Text driver</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <View style={styles.footer}>
        {isDriver ? (
          <TouchableOpacity
            testID="cancel-ride-button"
            style={[styles.footerBtn, styles.dangerBtn]}
            onPress={handleCancelRide}
          >
            <Text style={[styles.footerBtnText, { color: colors.error }]}>Cancel this ride</Text>
          </TouchableOpacity>
        ) : myActiveBooking ? (
          <View style={[styles.footerBtn, styles.bookedBtn]}>
            <Ionicons name="checkmark-circle" size={20} color="#0F8A4A" />
            <Text style={[styles.footerBtnText, { color: "#0F8A4A", marginLeft: 6 }]}>You're booked!</Text>
          </View>
        ) : seatsLeft > 0 ? (
          <TouchableOpacity
            testID="book-ride-button"
            style={[styles.footerBtn, styles.bookBtn, bookingLoading && { opacity: 0.6 }]}
            onPress={handleBook}
            disabled={bookingLoading}
          >
            {bookingLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={[styles.footerBtnText, { color: "#fff" }]}>Book this ride</Text>
            )}
          </TouchableOpacity>
        ) : (
          <View style={[styles.footerBtn, styles.fullBtn]}>
            <Text style={[styles.footerBtnText, { color: colors.textMuted }]}>Ride is full</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

function Detail({ icon, label, value }: any) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  loader: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "800", color: colors.textPrimary },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  mapBox: { borderRadius: radius.xl, overflow: "hidden", marginBottom: spacing.md, ...shadow.card },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md,
    marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  driverRow: { flexDirection: "row", alignItems: "center" },
  driverName: { fontSize: 17, fontWeight: "800", color: colors.textPrimary },
  driverSchool: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  verifiedBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.primary, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill,
  },
  verifiedText: { fontSize: 9, fontWeight: "900", color: "#fff", letterSpacing: 0.5 },
  sectionLabel: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.5, marginBottom: 12 },
  routeRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  routeDot: { width: 12, height: 12, borderRadius: 6, marginTop: 6 },
  routeLabel: { fontSize: 11, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.5 },
  routeName: { fontSize: 15, fontWeight: "700", color: colors.textPrimary, marginTop: 2 },
  routeAddress: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  connector: { width: 2, height: 20, backgroundColor: colors.border, marginLeft: 5, marginVertical: 4 },
  detailRow: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.greyLight,
  },
  detailLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "700", width: 90 },
  detailValue: { flex: 1, fontSize: 13, color: colors.textPrimary, fontWeight: "600" },
  eventLink: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#EAF4FF", padding: spacing.md, borderRadius: radius.lg,
    marginBottom: spacing.md, borderWidth: 1, borderColor: "#C8E2FF",
  },
  eventLinkLabel: { fontSize: 11, fontWeight: "800", color: colors.primaryDark, letterSpacing: 0.8 },
  eventLinkName: { fontSize: 14, fontWeight: "800", color: colors.textPrimary, marginTop: 2 },
  contactBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 14, backgroundColor: "#EAF4FF", borderRadius: radius.pill,
  },
  contactBtnText: { fontSize: 14, fontWeight: "800", color: colors.primaryDark },
  footer: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    padding: spacing.lg, paddingBottom: spacing.xl, backgroundColor: colors.surface,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  footerBtn: {
    height: 52, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center", flexDirection: "row",
  },
  bookBtn: { backgroundColor: colors.accent, ...shadow.button },
  bookedBtn: { backgroundColor: "#E0FBE8", borderWidth: 1.5, borderColor: "#0F8A4A" },
  fullBtn: { backgroundColor: colors.greyLight },
  dangerBtn: { backgroundColor: "#FFEBE7", borderWidth: 1.5, borderColor: colors.error },
  footerBtnText: { fontSize: 15, fontWeight: "800" },
});
