import React, { useEffect, useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Alert, Switch, ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, formatApiError } from "../src/api/client";
import { colors, radius, spacing, shadow } from "../src/theme";

export default function CreateRide() {
  const router = useRouter();
  const params = useLocalSearchParams<{ event_id?: string }>();
  const [events, setEvents] = useState<any[]>([]);
  const [eventId, setEventId] = useState<string | null>(params.event_id || null);
  const [pickupName, setPickupName] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupLat, setPickupLat] = useState("37.7749");
  const [pickupLng, setPickupLng] = useState("-122.4194");
  const [dropoffName, setDropoffName] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [dropoffLat, setDropoffLat] = useState("37.7849");
  const [dropoffLng, setDropoffLng] = useState("-122.4094");
  const [dateStr, setDateStr] = useState(getDefaultDate());
  const [seats, setSeats] = useState("3");
  const [notes, setNotes] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrence, setRecurrence] = useState<"weekly" | "daily">("weekly");
  const [contribution, setContribution] = useState("5");
  const [loading, setLoading] = useState(false);

  function getDefaultDate() {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setHours(17, 0, 0, 0);
    return d.toISOString().slice(0, 16); // YYYY-MM-DDTHH:mm
  }

  useEffect(() => {
    api.get("/events").then(({ data }) => {
      setEvents(data);
      // Auto-fill if event was selected
      if (params.event_id) {
        const e = data.find((x: any) => x.id === params.event_id);
        if (e) {
          setDropoffName(e.location_name);
          setDropoffAddress(e.location_address);
          setDropoffLat(String(e.latitude));
          setDropoffLng(String(e.longitude));
          // Set departure 30 min before event
          const ed = new Date(e.event_date);
          ed.setMinutes(ed.getMinutes() - 30);
          setDateStr(ed.toISOString().slice(0, 16));
        }
      }
    }).catch(() => {});
  }, [params.event_id]);

  const onEventSelect = (id: string | null) => {
    setEventId(id);
    if (id) {
      const e = events.find((x: any) => x.id === id);
      if (e) {
        setDropoffName(e.location_name);
        setDropoffAddress(e.location_address);
        setDropoffLat(String(e.latitude));
        setDropoffLng(String(e.longitude));
        const ed = new Date(e.event_date);
        ed.setMinutes(ed.getMinutes() - 30);
        setDateStr(ed.toISOString().slice(0, 16));
      }
    }
  };

  const handleSubmit = async () => {
    if (!pickupName || !pickupAddress || !dropoffName || !dropoffAddress) {
      Alert.alert("Missing info", "Please fill pickup and dropoff details");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        event_id: eventId || undefined,
        pickup_name: pickupName,
        pickup_address: pickupAddress,
        pickup_lat: parseFloat(pickupLat) || 37.7749,
        pickup_lng: parseFloat(pickupLng) || -122.4194,
        dropoff_name: dropoffName,
        dropoff_address: dropoffAddress,
        dropoff_lat: parseFloat(dropoffLat) || 37.7849,
        dropoff_lng: parseFloat(dropoffLng) || -122.4094,
        departure_time: new Date(dateStr).toISOString(),
        available_seats: parseInt(seats) || 3,
        notes,
        is_recurring: isRecurring,
        recurrence_pattern: isRecurring ? recurrence : null,
        suggested_contribution: parseFloat(contribution) || 0,
      };
      await api.post("/rides", payload);
      Alert.alert("Ride posted! 🚗", "Other students can now book your ride.");
      router.back();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="create-ride-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} testID="create-ride-close">
          <Ionicons name="close" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Offer a Ride</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.sectionLabel}>EVENT (OPTIONAL)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
            <TouchableOpacity
              style={[styles.eventChip, !eventId && styles.eventChipActive]}
              onPress={() => onEventSelect(null)}
              testID="event-chip-none"
            >
              <Text style={[styles.eventChipText, !eventId && styles.eventChipTextActive]}>No event</Text>
            </TouchableOpacity>
            {events.map((e) => (
              <TouchableOpacity
                key={e.id}
                style={[styles.eventChip, eventId === e.id && styles.eventChipActive]}
                onPress={() => onEventSelect(e.id)}
                testID={`event-chip-${e.id}`}
              >
                <Text style={[styles.eventChipText, eventId === e.id && styles.eventChipTextActive]} numberOfLines={1}>
                  {e.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.sectionLabel}>PICKUP</Text>
          <Field placeholder="Pickup name (e.g. My House)" value={pickupName} onChangeText={setPickupName} testID="pickup-name" />
          <Field placeholder="Pickup address" value={pickupAddress} onChangeText={setPickupAddress} testID="pickup-address" />
          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Field placeholder="Latitude" value={pickupLat} onChangeText={setPickupLat} testID="pickup-lat" keyboardType="numbers-and-punctuation" />
            </View>
            <View style={{ flex: 1 }}>
              <Field placeholder="Longitude" value={pickupLng} onChangeText={setPickupLng} testID="pickup-lng" keyboardType="numbers-and-punctuation" />
            </View>
          </View>

          <Text style={styles.sectionLabel}>DROPOFF</Text>
          <Field placeholder="Dropoff name" value={dropoffName} onChangeText={setDropoffName} testID="dropoff-name" />
          <Field placeholder="Dropoff address" value={dropoffAddress} onChangeText={setDropoffAddress} testID="dropoff-address" />
          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Field placeholder="Latitude" value={dropoffLat} onChangeText={setDropoffLat} testID="dropoff-lat" keyboardType="numbers-and-punctuation" />
            </View>
            <View style={{ flex: 1 }}>
              <Field placeholder="Longitude" value={dropoffLng} onChangeText={setDropoffLng} testID="dropoff-lng" keyboardType="numbers-and-punctuation" />
            </View>
          </View>

          <Text style={styles.sectionLabel}>DEPARTURE</Text>
          <Field placeholder="YYYY-MM-DDTHH:MM" value={dateStr} onChangeText={setDateStr} testID="departure-time" />

          <Text style={styles.sectionLabel}>SEATS & PAY</Text>
          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Field placeholder="Seats" value={seats} onChangeText={setSeats} keyboardType="numeric" testID="ride-seats" />
            </View>
            <View style={{ flex: 1 }}>
              <Field placeholder="$/rider" value={contribution} onChangeText={setContribution} keyboardType="numeric" testID="ride-contribution" />
            </View>
          </View>

          <View style={styles.toggleRow}>
            <View>
              <Text style={styles.toggleLabel}>Make this recurring</Text>
              <Text style={styles.toggleSub}>For daily/weekly rides to the same place</Text>
            </View>
            <Switch
              testID="recurring-switch"
              value={isRecurring}
              onValueChange={setIsRecurring}
              trackColor={{ true: colors.primary, false: colors.greyMid }}
              thumbColor="#fff"
            />
          </View>

          {isRecurring && (
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.recurChip, recurrence === "daily" && styles.recurChipActive]}
                onPress={() => setRecurrence("daily")}
                testID="recurrence-daily"
              >
                <Text style={[styles.recurText, recurrence === "daily" && styles.recurTextActive]}>Daily</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.recurChip, recurrence === "weekly" && styles.recurChipActive]}
                onPress={() => setRecurrence("weekly")}
                testID="recurrence-weekly"
              >
                <Text style={[styles.recurText, recurrence === "weekly" && styles.recurTextActive]}>Weekly</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={styles.sectionLabel}>NOTES (OPTIONAL)</Text>
          <TextInput
            testID="ride-notes"
            placeholder="e.g. Blue Honda Civic, be ready 5 min early"
            placeholderTextColor={colors.textLight}
            value={notes}
            onChangeText={setNotes}
            multiline
            style={[styles.input, { height: 90, textAlignVertical: "top", paddingTop: 12 }]}
          />

          <TouchableOpacity
            testID="submit-ride-button"
            style={[styles.submitBtn, loading && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Post Ride</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ placeholder, value, onChangeText, keyboardType, testID }: any) {
  return (
    <TextInput
      testID={testID}
      placeholder={placeholder}
      placeholderTextColor={colors.textLight}
      value={value}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      style={styles.input}
      autoCapitalize="none"
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  sectionLabel: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.5, marginTop: spacing.md, marginBottom: 6 },
  input: {
    height: 48, backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border, marginBottom: 8,
  },
  row: { flexDirection: "row" },
  eventChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 8, maxWidth: 200,
  },
  eventChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  eventChipText: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  eventChipTextActive: { color: "#fff" },
  toggleRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, marginTop: spacing.md, marginBottom: 8,
  },
  toggleLabel: { fontSize: 14, fontWeight: "800", color: colors.textPrimary },
  toggleSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  recurChip: {
    flex: 1, height: 44, alignItems: "center", justifyContent: "center",
    borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    marginRight: 8,
  },
  recurChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  recurText: { fontSize: 14, fontWeight: "800", color: colors.textPrimary },
  recurTextActive: { color: "#fff" },
  submitBtn: {
    height: 52, backgroundColor: colors.accent, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center", marginTop: spacing.lg, ...shadow.button,
  },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "900" },
});
