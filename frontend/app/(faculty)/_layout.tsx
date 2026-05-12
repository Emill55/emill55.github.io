import React from "react";
import { Stack, useRouter } from "expo-router";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useAuth } from "../../src/contexts/AuthContext";
import { colors } from "../../src/theme";

export default function FacultyLayout() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading) {
      if (!user) router.replace("/(auth)/login");
      else if (user.role !== "faculty") router.replace("/(tabs)/home");
    }
  }, [loading, user, router]);

  if (loading || !user || user.role !== "faculty") {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
  loader: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
});
