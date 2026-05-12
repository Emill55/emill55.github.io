import React from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import { colors, radius } from "../theme";

type Props = {
  name?: string;
  uri?: string;
  size?: number;
  verified?: boolean;
};

export default function Avatar({ name = "", uri, size = 44, verified }: Props) {
  const initials = name
    .split(" ")
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {uri ? (
        <Image source={{ uri }} style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]} />
      ) : (
        <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 2 }]}>
          <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{initials || "?"}</Text>
        </View>
      )}
      {verified && (
        <View style={[styles.verifiedDot, { width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15 }]}>
          <Text style={{ color: "#fff", fontSize: size * 0.18, fontWeight: "900" }}>✓</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "relative" },
  image: { backgroundColor: colors.greyLight },
  fallback: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { color: "#fff", fontWeight: "800" },
  verifiedDot: {
    position: "absolute",
    right: -2,
    bottom: -2,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
});
