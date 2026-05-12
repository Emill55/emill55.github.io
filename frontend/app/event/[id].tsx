import React, { useEffect, useState, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Image,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, parseISO } from "date-fns";
import { api } from "../../src/api/client";
import { colors, radius, spacing, shadow } from "../../src/theme";
import Avatar from "../../src/components/Avatar";

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<any>(null);
  const [rides, setRides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [e, r] = await Promise.all([
        api.get(`/events/${id}`),
        api.get(`/rides`, { params: { event_id: id } }),
      ]);
      setEvent(e.data);
      setRides(r.data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) return <View style={styles.loader}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (!event) return <SafeAreaView style={styles.safe}><Text>Event not found</Text></SafeAreaView>;

  const dt = parseISO(event.event_date);

  return (
    <SafeAreaView style={styles.safe} testID="event-detail-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Event</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {event.image_url ? (
          <Image source={{ uri: event.image_url }} style={styles.heroImage} />
        ) : (
          <View style={styles.heroPlaceholder}>
            <Ionicons name="calendar" size={64} color={colors.primary} />
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.eventName}>{event.name}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
            <Text style={styles.metaText}>{format(dt, "EEEE, MMM d • h:mm a")}</Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <Text style={styles.metaText}>{event.location_name}</Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="navigate-outline" size={14} color={colors.textMuted} />
            <Text style={styles.metaText} numberOfLines={2}>{event.location_address}</Text>
          </View>
          {event.description ? (
            <Text style={styles.description}>{event.description}</Text>
          ) : null}
        </View>

        <View style={styles.ridesHeader}>
          <Text style={styles.sectionTitle}>Rides to this event</Text>
          <TouchableOpacity
            testID="event-create-ride-button"
            style={styles.createRideBtn}
            onPress={() => router.push({ pathname: "/create-ride", params: { event_id: id } })}
          >
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={styles.createRideText}>Offer</Text>
          </TouchableOpacity>
        </View>

        {rides.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="car-outline" size={36} color={colors.textLight} />
            <Text style={styles.emptyText}>No rides yet</Text>
            <Text style={styles.emptySub}>Be the first to offer one!</Text>
          </View>
        ) : (
          rides.map((r) => {
            const seatsLeft = r.available_seats - r.booked_seats;
            const rdt = parseISO(r.departure_time);
            return (
              <TouchableOpacity
                key={r.id}
                testID={`event-ride-${r.id}`}
                style={styles.rideCard}
                onPress={() => router.push(`/ride/${r.id}`)}
              >
                <Avatar name={r.driver?.name} uri={r.driver?.profile_image} size={40} verified={r.driver?.verified} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.rideName}>{r.driver?.name}</Text>
                  <Text style={styles.rideSub}>From {r.pickup_name} • {format(rdt, "h:mma")}</Text>
                </View>
                <View style={[styles.seatChip, { backgroundColor: seatsLeft > 0 ? "#EAF4FF" : "#FFEBE7" }]}>
                  <Text style={[styles.seatChipText, { color: seatsLeft > 0 ? colors.primaryDark : colors.error }]}>
                    {seatsLeft > 0 ? `${seatsLeft} left` : "Full"}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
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
  scroll: { paddingBottom: spacing.lg },
  heroImage: { width: "100%", height: 220 },
  heroPlaceholder: { width: "100%", height: 220, alignItems: "center", justifyContent: "center", backgroundColor: "#EAF4FF" },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md,
    margin: spacing.lg, marginTop: -28,
    borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  eventName: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, marginBottom: spacing.sm, letterSpacing: -0.3 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginVertical: 4 },
  metaText: { fontSize: 13, color: colors.textMuted, fontWeight: "600", flex: 1 },
  description: { fontSize: 14, color: colors.textPrimary, marginTop: spacing.sm, lineHeight: 20 },
  ridesHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: spacing.lg, marginBottom: spacing.sm, marginTop: spacing.sm,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: colors.textPrimary },
  createRideBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.accent, paddingHorizontal: 12, height: 32, borderRadius: radius.pill,
  },
  createRideText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  rideCard: {
    flexDirection: "row", alignItems: "center", padding: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.lg, marginHorizontal: spacing.lg, marginBottom: 8,
    borderWidth: 1, borderColor: colors.border,
  },
  rideName: { fontSize: 14, fontWeight: "800", color: colors.textPrimary },
  rideSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  seatChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  seatChipText: { fontSize: 11, fontWeight: "800" },
  empty: { alignItems: "center", padding: spacing.lg, marginHorizontal: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  emptyText: { fontSize: 15, fontWeight: "700", color: colors.textPrimary, marginTop: 6 },
  emptySub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
});
