import React, { useCallback, useEffect, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, parseISO, formatDistanceToNow } from "date-fns";
import { api, formatApiError } from "../../src/api/client";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../../src/theme";
import Avatar from "../../src/components/Avatar";
import MapWebView from "../../src/components/MapWebView";

type Ride = any;

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchRides = useCallback(async () => {
    try {
      const { data } = await api.get("/rides");
      setRides(data);
      setError("");
    } catch (e: any) {
      setError(formatApiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchRides(); }, [fetchRides]));

  // Real-time auto-refresh every 15s
  useEffect(() => {
    const t = setInterval(fetchRides, 15000);
    return () => clearInterval(t);
  }, [fetchRides]);

  const onRefresh = () => { setRefreshing(true); fetchRides(); };

  return (
    <SafeAreaView style={styles.safe} testID="home-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hey, {user?.name?.split(" ")[0] || "there"} 👋</Text>
          <Text style={styles.headerSub}>Find a ride to your next event</Text>
        </View>
        <TouchableOpacity
          testID="create-ride-fab"
          style={styles.createBtn}
          onPress={() => router.push("/create-ride")}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.createBtnText}>Offer Ride</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.statRow}>
          <View style={[styles.statCard, { backgroundColor: "#EAF4FF" }]}>
            <Ionicons name="car" size={20} color={colors.primaryDark} />
            <Text style={styles.statNum}>{rides.length}</Text>
            <Text style={styles.statLabel}>Available rides</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: "#FFEBE7" }]}>
            <Ionicons name="flame" size={20} color={colors.accent} />
            <Text style={[styles.statNum, { color: colors.accent }]}>
              {rides.reduce((acc, r) => acc + (r.available_seats - r.booked_seats), 0)}
            </Text>
            <Text style={styles.statLabel}>Open seats</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Available Rides</Text>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.error} testID="home-error">{error}</Text>
        ) : rides.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="car-outline" size={48} color={colors.textLight} />
            <Text style={styles.emptyText}>No rides available yet</Text>
            <Text style={styles.emptySub}>Be the first to offer a ride!</Text>
          </View>
        ) : (
          rides.map((r) => <RideCard key={r.id} ride={r} onPress={() => router.push(`/ride/${r.id}`)} />)
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function RideCard({ ride, onPress }: { ride: any; onPress: () => void }) {
  const seatsLeft = ride.available_seats - ride.booked_seats;
  const departure = parseISO(ride.departure_time);

  return (
    <TouchableOpacity
      testID={`ride-card-${ride.id}`}
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
    >
      <View style={styles.mapPreview}>
        <MapWebView
          pickupLat={ride.pickup_lat}
          pickupLng={ride.pickup_lng}
          dropoffLat={ride.dropoff_lat}
          dropoffLng={ride.dropoff_lng}
          height={140}
        />
      </View>
      <View style={{ padding: spacing.md }}>
        <View style={styles.driverRow}>
          <Avatar name={ride.driver?.name} uri={ride.driver?.profile_image} size={36} verified={ride.driver?.verified} />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <Text style={styles.driverName} numberOfLines={1}>{ride.driver?.name}</Text>
            <Text style={styles.driverSchool} numberOfLines={1}>{ride.driver?.school}</Text>
          </View>
          {ride.is_recurring && (
            <View style={styles.recurringBadge}>
              <Ionicons name="repeat" size={11} color={colors.primaryDark} />
              <Text style={styles.recurringText}>Recurring</Text>
            </View>
          )}
        </View>

        <View style={styles.routeBox}>
          <View style={styles.routeLine}>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            <Text style={styles.routeText} numberOfLines={1}>{ride.pickup_name}</Text>
          </View>
          <View style={styles.routeConnector} />
          <View style={styles.routeLine}>
            <View style={[styles.dot, { backgroundColor: colors.accent }]} />
            <Text style={styles.routeText} numberOfLines={1}>{ride.dropoff_name}</Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={14} color={colors.textMuted} />
            <Text style={styles.metaText}>{format(departure, "EEE, MMM d • h:mma")}</Text>
          </View>
          <View style={styles.seatBadge}>
            <Ionicons name="people" size={13} color={seatsLeft > 0 ? colors.primaryDark : colors.error} />
            <Text style={[styles.seatText, { color: seatsLeft > 0 ? colors.primaryDark : colors.error }]}>
              {seatsLeft > 0 ? `${seatsLeft} seat${seatsLeft === 1 ? "" : "s"}` : "Full"}
            </Text>
          </View>
        </View>

        {ride.suggested_contribution > 0 && (
          <View style={styles.contribBox}>
            <Ionicons name="cash-outline" size={14} color={colors.accent} />
            <Text style={styles.contribText}>${ride.suggested_contribution.toFixed(2)} suggested</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  greeting: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  headerSub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  createBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: colors.accent, paddingHorizontal: 14, height: 40,
    borderRadius: radius.pill, ...shadow.button,
  },
  createBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  statRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  statCard: {
    flex: 1, padding: spacing.md, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border,
  },
  statNum: { fontSize: 22, fontWeight: "900", color: colors.primaryDark, marginTop: 4 },
  statLabel: { fontSize: 11, color: colors.textMuted, fontWeight: "600", marginTop: 2 },
  sectionTitle: {
    fontSize: 16, fontWeight: "800", color: colors.textPrimary,
    marginBottom: spacing.md, marginTop: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl,
    marginBottom: spacing.md, overflow: "hidden",
    borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  mapPreview: { width: "100%" },
  driverRow: { flexDirection: "row", alignItems: "center", marginBottom: spacing.sm },
  driverName: { fontSize: 15, fontWeight: "800", color: colors.textPrimary },
  driverSchool: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  recurringBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "#EAF4FF", paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: radius.pill,
  },
  recurringText: { fontSize: 10, color: colors.primaryDark, fontWeight: "800", letterSpacing: 0.5 },
  routeBox: { marginVertical: spacing.sm },
  routeLine: { flexDirection: "row", alignItems: "center" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  routeConnector: { width: 2, height: 14, backgroundColor: colors.border, marginLeft: 4, marginVertical: 2 },
  routeText: { fontSize: 14, color: colors.textPrimary, fontWeight: "600", marginLeft: 10, flex: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  seatBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "#EAF4FF", paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: radius.pill,
  },
  seatText: { fontSize: 12, fontWeight: "800" },
  contribBox: {
    flexDirection: "row", alignItems: "center", gap: 4,
    marginTop: spacing.sm, paddingTop: spacing.sm,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  contribText: { fontSize: 12, color: colors.accent, fontWeight: "700" },
  emptyBox: { alignItems: "center", padding: spacing.xl, marginTop: spacing.lg },
  emptyText: { fontSize: 16, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.sm },
  emptySub: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  error: { color: colors.error, padding: spacing.lg, textAlign: "center" },
});
