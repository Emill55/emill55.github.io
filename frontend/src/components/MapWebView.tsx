import React from "react";
import { View, StyleSheet, Platform } from "react-native";
import { WebView } from "react-native-webview";
import { radius } from "../theme";

type Props = {
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  pickupLabel?: string;
  dropoffLabel?: string;
  height?: number;
  showRoute?: boolean;
};

export default function MapWebView({
  pickupLat,
  pickupLng,
  dropoffLat,
  dropoffLng,
  pickupLabel = "Pickup",
  dropoffLabel = "Dropoff",
  height = 200,
  showRoute = true,
}: Props) {
  const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  body, html, #map { margin:0; padding:0; height:100%; width:100%; background:#F1F5F9; }
  .pickup-pin { background:#7BC0FF; border:3px solid #fff; border-radius:50%; width:18px; height:18px; box-shadow:0 2px 6px rgba(0,0,0,0.2); }
  .dropoff-pin { background:#FF6B57; border:3px solid #fff; border-radius:50%; width:18px; height:18px; box-shadow:0 2px 6px rgba(0,0,0,0.2); }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const pickup = [${pickupLat}, ${pickupLng}];
  const dropoff = [${dropoffLat}, ${dropoffLng}];
  const map = L.map('map', { zoomControl: false, attributionControl: false });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
  }).addTo(map);

  const pickupIcon = L.divIcon({ className: '', html: '<div class="pickup-pin"></div>', iconSize:[18,18], iconAnchor:[9,9] });
  const dropoffIcon = L.divIcon({ className: '', html: '<div class="dropoff-pin"></div>', iconSize:[18,18], iconAnchor:[9,9] });

  L.marker(pickup, { icon: pickupIcon }).addTo(map).bindTooltip(${JSON.stringify(pickupLabel)});
  L.marker(dropoff, { icon: dropoffIcon }).addTo(map).bindTooltip(${JSON.stringify(dropoffLabel)});

  ${showRoute ? `
  L.polyline([pickup, dropoff], { color: '#FF6B57', weight: 4, dashArray: '8,8', opacity: 0.8 }).addTo(map);
  ` : ''}

  const bounds = L.latLngBounds([pickup, dropoff]);
  map.fitBounds(bounds, { padding: [40, 40] });
</script>
</body>
</html>
`;

  // Web fallback: use an iframe via React DOM since react-native-webview doesn't support web
  if (Platform.OS === "web") {
    return (
      <View style={[styles.container, { height }]} testID="map-webview-container">
        {/* @ts-ignore - iframe is a DOM element only available on web */}
        <iframe
          srcDoc={html}
          style={{
            width: "100%",
            height: "100%",
            border: 0,
            borderRadius: radius.lg,
          }}
          title="map"
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { height }]} testID="map-webview-container">
      <WebView
        originWhitelist={["*"]}
        source={{ html }}
        style={styles.webview}
        scrollEnabled={false}
        javaScriptEnabled
        domStorageEnabled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: "#F1F5F9",
  },
  webview: { flex: 1, backgroundColor: "transparent" },
});
