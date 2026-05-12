import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Alert, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, formatApiError } from "../src/api/client";
import { colors, radius, spacing, shadow } from "../src/theme";

const CATS = [
  { key: "game", label: "Game", icon: "football" as const },
  { key: "dance", label: "Dance", icon: "musical-notes" as const },
  { key: "club", label: "Club", icon: "people" as const },
  { key: "other", label: "Other", icon: "calendar" as const },
];

export default function CreateEvent() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [locationName, setLocationName] = useState("");
  const [locationAddress, setLocationAddress] = useState("");
  const [latitude, setLatitude] = useState("37.7749");
  const [longitude, setLongitude] = useState("-122.4194");
  const [eventDate, setEventDate] = useState(getDefault());
  const [category, setCategory] = useState("other");
  const [loading, setLoading] = useState(false);

  function getDefault() {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    d.setHours(18, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  }

  const submit = async () => {
    if (!name || !locationName || !locationAddress) {
      Alert.alert("Missing info", "Please fill name and location");
      return;
    }
    setLoading(true);
    try {
      await api.post("/events", {
        name,
        description,
        location_name: locationName,
        location_address: locationAddress,
        latitude: parseFloat(latitude) || 37.7749,
        longitude: parseFloat(longitude) || -122.4194,
        event_date: new Date(eventDate).toISOString(),
        category,
      });
      Alert.alert("Event created! 🎉", "Students can now find rides to your event.");
      router.back();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="create-event-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} testID="create-event-close">
          <Ionicons name="close" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Event</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>EVENT NAME</Text>
          <TextInput
            testID="event-name"
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Friday Night Football Game"
            placeholderTextColor={colors.textLight}
          />

          <Text style={styles.label}>CATEGORY</Text>
          <View style={styles.catRow}>
            {CATS.map((c) => (
              <TouchableOpacity
                key={c.key}
                testID={`event-cat-${c.key}`}
                style={[styles.catBtn, category === c.key && styles.catBtnActive]}
                onPress={() => setCategory(c.key)}
              >
                <Ionicons name={c.icon} size={18} color={category === c.key ? "#fff" : colors.textPrimary} />
                <Text style={[styles.catText, category === c.key && styles.catTextActive]}>{c.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>DESCRIPTION</Text>
          <TextInput
            testID="event-description"
            style={[styles.input, { height: 80, textAlignVertical: "top", paddingTop: 12 }]}
            value={description}
            onChangeText={setDescription}
            placeholder="Brief description"
            placeholderTextColor={colors.textLight}
            multiline
          />

          <Text style={styles.label}>LOCATION NAME</Text>
          <TextInput
            testID="event-location-name"
            style={styles.input}
            value={locationName}
            onChangeText={setLocationName}
            placeholder="Lincoln High Stadium"
            placeholderTextColor={colors.textLight}
          />

          <Text style={styles.label}>ADDRESS</Text>
          <TextInput
            testID="event-location-address"
            style={styles.input}
            value={locationAddress}
            onChangeText={setLocationAddress}
            placeholder="2162 24th Ave, San Francisco, CA"
            placeholderTextColor={colors.textLight}
          />

          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>LATITUDE</Text>
              <TextInput
                testID="event-lat"
                style={styles.input}
                value={latitude}
                onChangeText={setLatitude}
                keyboardType="numbers-and-punctuation"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>LONGITUDE</Text>
              <TextInput
                testID="event-lng"
                style={styles.input}
                value={longitude}
                onChangeText={setLongitude}
                keyboardType="numbers-and-punctuation"
              />
            </View>
          </View>

          <Text style={styles.label}>WHEN</Text>
          <TextInput
            testID="event-date"
            style={styles.input}
            value={eventDate}
            onChangeText={setEventDate}
            placeholder="YYYY-MM-DDTHH:MM"
            placeholderTextColor={colors.textLight}
          />

          <TouchableOpacity
            testID="submit-event-button"
            style={[styles.submitBtn, loading && { opacity: 0.6 }]}
            onPress={submit}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Create Event</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  label: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.5, marginTop: spacing.md, marginBottom: 6 },
  input: {
    height: 48, backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border,
  },
  row: { flexDirection: "row" },
  catRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  catBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  catText: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  catTextActive: { color: "#fff" },
  submitBtn: {
    height: 52, backgroundColor: colors.accent, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center", marginTop: spacing.lg, ...shadow.button,
  },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "900" },
});
