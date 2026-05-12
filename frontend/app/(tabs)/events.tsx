import React, { useCallback, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Image, RefreshControl, ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, parseISO } from "date-fns";
import { api, formatApiError } from "../../src/api/client";
import { colors, radius, spacing, shadow } from "../../src/theme";

const CATEGORY_META: Record<string, { icon: any; bg: string; color: string }> = {
  game: { icon: "football", bg: "#FFEBE7", color: colors.accent },
  dance: { icon: "musical-notes", bg: "#EAF4FF", color: colors.primaryDark },
  club: { icon: "people", bg: "#F1F5F9", color: colors.textPrimary },
  other: { icon: "calendar", bg: "#F1F5F9", color: colors.textMuted },
};

export default function EventsScreen() {
  const router = useRouter();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchEvents = useCallback(async () => {
    try {
      const { data } = await api.get("/events");
      setEvents(data);
      setError("");
    } catch (e: any) {
      setError(formatApiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchEvents(); }, [fetchEvents]));

  return (
    <SafeAreaView style={styles.safe} testID="events-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Events</Text>
          <Text style={styles.subtitle}>After-school activities</Text>
        </View>
        <TouchableOpacity
          testID="create-event-button"
          style={styles.createBtn}
          onPress={() => router.push("/create-event")}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchEvents(); }} tintColor={colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : events.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="calendar-outline" size={48} color={colors.textLight} />
            <Text style={styles.emptyText}>No events yet</Text>
          </View>
        ) : (
          events.map((e) => <EventCard key={e.id} event={e} onPress={() => router.push(`/event/${e.id}`)} />)
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function EventCard({ event, onPress }: { event: any; onPress: () => void }) {
  const meta = CATEGORY_META[event.category] || CATEGORY_META.other;
  const date = parseISO(event.event_date);

  return (
    <TouchableOpacity
      testID={`event-card-${event.id}`}
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
    >
      {event.image_url ? (
        <Image source={{ uri: event.image_url }} style={styles.cardImage} />
      ) : (
        <View style={[styles.cardImagePlaceholder, { backgroundColor: meta.bg }]}>
          <Ionicons name={meta.icon} size={48} color={meta.color} />
        </View>
      )}
      <View style={[styles.dateBadge, { backgroundColor: colors.surface }]}>
        <Text style={styles.dateMonth}>{format(date, "MMM").toUpperCase()}</Text>
        <Text style={styles.dateDay}>{format(date, "d")}</Text>
      </View>
      <View style={[styles.catBadge, { backgroundColor: meta.bg }]}>
        <Ionicons name={meta.icon} size={11} color={meta.color} />
        <Text style={[styles.catText, { color: meta.color }]}>{event.category.toUpperCase()}</Text>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.eventName} numberOfLines={1}>{event.name}</Text>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={13} color={colors.textMuted} />
          <Text style={styles.metaText} numberOfLines={1}>{event.location_name}</Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={13} color={colors.textMuted} />
          <Text style={styles.metaText}>{format(date, "EEE, MMM d • h:mma")}</Text>
        </View>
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
  title: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  createBtn: {
    width: 44, height: 44, borderRadius: radius.pill,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", ...shadow.button,
  },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, marginBottom: spacing.md,
    overflow: "hidden", borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  cardImage: { width: "100%", height: 160 },
  cardImagePlaceholder: { width: "100%", height: 160, alignItems: "center", justifyContent: "center" },
  dateBadge: {
    position: "absolute", top: 12, left: 12,
    width: 52, paddingVertical: 6, borderRadius: radius.md, alignItems: "center", ...shadow.card,
  },
  dateMonth: { fontSize: 10, fontWeight: "900", color: colors.accent, letterSpacing: 1 },
  dateDay: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  catBadge: {
    position: "absolute", top: 12, right: 12,
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill,
  },
  catText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  cardBody: { padding: spacing.md },
  eventName: { fontSize: 17, fontWeight: "800", color: colors.textPrimary, marginBottom: 6 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  metaText: { fontSize: 13, color: colors.textMuted, fontWeight: "600", flex: 1 },
  empty: { alignItems: "center", padding: spacing.xl, marginTop: spacing.lg },
  emptyText: { fontSize: 16, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.sm },
  error: { color: colors.error, padding: spacing.lg, textAlign: "center" },
});
