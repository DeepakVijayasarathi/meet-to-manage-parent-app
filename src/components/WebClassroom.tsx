import Feather from "@expo/vector-icons/Feather";
import { useNetInfo } from "@react-native-community/netinfo";
import { Camera } from "expo-camera";
import { useKeepAwake } from "expo-keep-awake";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Alert, BackHandler, Linking, Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewNavigation } from "react-native-webview";

import { Button } from "@/components/ui";
import { fonts, radius, space, type, useColors } from "@/lib/theme";
import { useRequiredSession } from "@/state/session";

type Problem = "denied" | "load" | "expired" | null;

/**
 * The live class in the academy's own classroom screen (the same Meet-style tiles, controls,
 * chat, whiteboard, quiz and stars the website uses) instead of Jitsi's page. The app's session
 * is written into the portal's storage before its scripts run — only for the portal's own origin
 * (same approach as the Portal screen) — and `engine=native` selects the academy's call screen
 * rather than the embedded Jitsi page.
 */
export function WebClassroom({ origin, sessionId }: { origin: string; sessionId: string }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const session = useRequiredSession();
  const net = useNetInfo();
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const [permission, setPermission] = useState<"checking" | "granted" | "denied">("checking");
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [attempt, setAttempt] = useState(0);
  const offline = net.isConnected === false || net.isInternetReachable === false;

  // The phone must not dim or lock in the middle of a class.
  useKeepAwake("class");

  useEffect(() => {
    void (async () => {
      const cam = await Camera.requestCameraPermissionsAsync();
      const mic = await Camera.requestMicrophonePermissionsAsync();
      // The class works with the microphone alone; without either the child can only watch.
      setPermission(mic.granted || cam.granted ? "granted" : "denied");
    })();
  }, []);

  // A slow connection shows a hint instead of an endless spinner.
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setSlow(true), 12000);
    return () => { clearTimeout(t); setSlow(false); };
  }, [loading, attempt]);

  const signIn = useMemo(() => {
    const entries: Record<string, string> = {
      "trn.remember": "true",
      "trn.accessToken": session.token,
      "trn.role": "parent",
      "trn.homePath": "/parent",
      "trn.userName": session.userName,
      "trn.permissions": "[]",
      "trn.classroomEngine": "native",
      ...(session.tenantCode ? { "trn.tenantCode": session.tenantCode } : {}),
    };
    // Also: draw edge to edge on notched phones, and tell the app about script errors.
    return `(function(){try{if(location.origin!==${JSON.stringify(origin)})return;
var e=${JSON.stringify(entries)};for(var k in e)localStorage.setItem(k,e[k]);
document.addEventListener("DOMContentLoaded",function(){var m=document.querySelector('meta[name=viewport]');
if(m&&!/viewport-fit/.test(m.content))m.content+=",viewport-fit=cover";});}catch(_){}})();true;`;
  }, [session, origin]);

  function confirmLeave() {
    Alert.alert("Leave class?", "You can rejoin while the class is still open.", [
      { text: "Stay", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => router.back() },
    ]);
  }

  // Android back: confirm instead of dropping the child out of the class by accident.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (problem) return false;
      confirmLeave();
      return true;
    });
    return () => sub.remove();
  }, [problem]);

  function onNavigation(nav: WebViewNavigation) {
    if (!nav.url.startsWith(origin)) return;
    const path = new URL(nav.url).pathname.replace(/\/$/, "");
    // Leaving in the page lands on the portal home: close back to the app.
    if (path === "/parent" || path.startsWith("/parent/schedule")) router.back();
    // A lost or expired sign-in lands on /login: say so instead of silently closing.
    else if (path === "/login") setProblem("expired");
  }

  function retry() {
    setProblem(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  }

  if (permission === "denied" || problem) {
    const view = permission === "denied" ? "denied" : problem;
    const copy = {
      denied: { icon: "mic-off" as const, title: "Camera and microphone are off", body: "Allow Meet to Manage to use the camera and microphone in your phone's settings so your child can take part in the class.", action: <Button label="Open settings" icon="settings" size="sm" onPress={() => void Linking.openSettings()} /> },
      load: { icon: "wifi-off" as const, title: "Can't open the class", body: "Check your internet connection and try again.", action: <Button label="Try again" icon="refresh-cw" size="sm" onPress={retry} /> },
      expired: { icon: "lock" as const, title: "You've been signed out", body: "Please go back to the app and sign in again, then rejoin the class.", action: <Button label="Back to the app" icon="chevron-left" size="sm" onPress={() => router.back()} /> },
    }[view as "denied" | "load" | "expired"];
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}><Feather name={copy.icon} size={26} color={colors.primary} /></View>
        <Text style={[type.heading, { color: colors.text, textAlign: "center" }]}>{copy.title}</Text>
        <Text style={[type.caption, { color: colors.muted, textAlign: "center" }]}>{copy.body}</Text>
        <View style={{ alignSelf: "stretch", gap: space.sm, marginTop: space.md }}>
          {copy.action}
          {view !== "expired" && <Button label="Back to the app" icon="chevron-left" size="sm" variant="ghost" onPress={() => router.back()} />}
        </View>
      </View>
    );
  }

  return (
    // Edge to edge: the call keeps clear of the notch and the system bars on every side.
    <View style={{ flex: 1, backgroundColor: "#0B0D11", paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: Platform.OS === "android" ? insets.bottom : 0 }}>
      {permission === "granted" && (
        <WebView
          key={attempt}
          ref={web}
          source={{ uri: `${origin}/parent/live/${encodeURIComponent(sessionId)}?engine=native` }}
          injectedJavaScriptBeforeContentLoaded={signIn}
          sharedCookiesEnabled
          domStorageEnabled
          javaScriptEnabled
          setSupportMultipleWindows={false}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grant"
          allowsFullscreenVideo
          onNavigationStateChange={onNavigation}
          onLoadEnd={() => setLoading(false)}
          onError={() => setProblem("load")}
          onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setProblem("load"); }}
          onShouldStartLoadWithRequest={(req) => req.url === "about:blank" || /^https:/i.test(req.url)}
          style={{ flex: 1, backgroundColor: "#0B0D11" }}
        />
      )}
      {offline && !loading && (
        <View style={[styles.banner, { top: insets.top + space.sm, backgroundColor: "#B45309" }]} pointerEvents="none">
          <Feather name="wifi-off" size={14} color="#FFFFFF" />
          <Text style={styles.bannerText}>You&apos;re offline — reconnecting…</Text>
        </View>
      )}
      {(loading || permission === "checking") && (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.background }]}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}><ActivityIndicator size="large" color={colors.primary} /></View>
          <Text style={[type.heading, { color: colors.text }]}>{offline ? "No internet" : "Joining class"}</Text>
          <Text style={[type.caption, { color: colors.muted, textAlign: "center" }]}>
            {offline ? "Waiting for your connection…" : slow ? "This is taking longer than usual. A stronger Wi-Fi or mobile signal will help." : "Connecting you to the classroom…"}
          </Text>
          {slow && <Button label="Try again" icon="refresh-cw" size="sm" variant="ghost" onPress={retry} />}
          <Button label="Cancel" icon="x" size="sm" variant="ghost" onPress={() => router.back()} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.sm, padding: space.xxl },
  icon: { width: 72, height: 72, borderRadius: radius.xl, alignItems: "center", justifyContent: "center", marginBottom: space.sm },
  banner: { position: "absolute", alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  bannerText: { fontFamily: fonts.semibold, fontSize: 13, color: "#FFFFFF" },
});
