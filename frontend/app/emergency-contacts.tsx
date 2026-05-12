import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput, Alert,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, formatApiError } from "../src/api/client";
import { useAuth } from "../src/contexts/AuthContext";
import { colors, radius, spacing, shadow } from "../src/theme";

export default function EmergencyContacts() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [contacts, setContacts] = useState(user?.emergency_contacts || []);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [saving, setSaving] = useState(false);

  const addContact = () => {
    if (!name || !phone || !relationship) {
      Alert.alert("Missing info", "Fill in name, phone, and relationship");
      return;
    }
    setContacts([...contacts, { name, phone, relationship }]);
    setName(""); setPhone(""); setRelationship("");
  };

  const removeContact = (idx: number) => {
    setContacts(contacts.filter((_: any, i: number) => i !== idx));
  };

  const saveAll = async () => {
    setSaving(true);
    try {
      await api.put("/profile", { emergency_contacts: contacts });
      await refreshUser();
      Alert.alert("Saved", "Emergency contacts updated");
      router.back();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="emergency-contacts-screen" edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Emergency Contacts</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.infoBox}>
            <Ionicons name="alert-circle" size={20} color={colors.accent} />
            <Text style={styles.infoText}>
              These contacts are visible to your driver during active rides. Add at least one parent or guardian.
            </Text>
          </View>

          <Text style={styles.sectionLabel}>SAVED CONTACTS</Text>
          {contacts.length === 0 ? (
            <Text style={styles.empty}>No contacts yet</Text>
          ) : (
            contacts.map((c: any, i: number) => (
              <View key={i} style={styles.contactCard} testID={`contact-card-${i}`}>
                <View style={styles.contactIcon}>
                  <Ionicons name="person" size={20} color={colors.primaryDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.contactName}>{c.name}</Text>
                  <Text style={styles.contactSub}>{c.relationship} • {c.phone}</Text>
                </View>
                <TouchableOpacity onPress={() => removeContact(i)} testID={`remove-contact-${i}`}>
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                </TouchableOpacity>
              </View>
            ))
          )}

          <Text style={styles.sectionLabel}>ADD NEW CONTACT</Text>
          <TextInput
            testID="contact-name-input"
            style={styles.input}
            placeholder="Full name"
            placeholderTextColor={colors.textLight}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            testID="contact-phone-input"
            style={styles.input}
            placeholder="Phone number"
            placeholderTextColor={colors.textLight}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <TextInput
            testID="contact-relationship-input"
            style={styles.input}
            placeholder="Relationship (Mom, Dad, Guardian...)"
            placeholderTextColor={colors.textLight}
            value={relationship}
            onChangeText={setRelationship}
          />
          <TouchableOpacity testID="add-contact-button" style={styles.addBtn} onPress={addContact}>
            <Ionicons name="add" size={18} color={colors.primaryDark} />
            <Text style={styles.addBtnText}>Add to list</Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="save-contacts-button"
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={saveAll}
            disabled={saving}
          >
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save Contacts</Text>}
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
  },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  infoBox: {
    flexDirection: "row", gap: 10, alignItems: "flex-start",
    backgroundColor: "#FFEBE7", padding: spacing.md, borderRadius: radius.lg,
    borderWidth: 1, borderColor: "#FFCFC6", marginBottom: spacing.md,
  },
  infoText: { flex: 1, fontSize: 13, color: colors.textPrimary, lineHeight: 19 },
  sectionLabel: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1.5, marginTop: spacing.md, marginBottom: 8 },
  empty: { fontSize: 13, color: colors.textMuted, fontStyle: "italic", marginBottom: 8 },
  contactCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.lg,
    marginBottom: 8, borderWidth: 1, borderColor: colors.border,
  },
  contactIcon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: "#EAF4FF", alignItems: "center", justifyContent: "center" },
  contactName: { fontSize: 14, fontWeight: "800", color: colors.textPrimary },
  contactSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  input: {
    height: 48, backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border, marginBottom: 8,
  },
  addBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    height: 44, backgroundColor: "#EAF4FF", borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.primary,
  },
  addBtnText: { fontSize: 14, fontWeight: "800", color: colors.primaryDark },
  saveBtn: {
    height: 52, backgroundColor: colors.accent, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center", marginTop: spacing.lg, ...shadow.button,
  },
  saveText: { color: "#fff", fontSize: 16, fontWeight: "900" },
});
