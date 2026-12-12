import { Stack } from "expo-router";

import { WelcomeGate } from "@/components/Welcome";
import { AppMonitoringController, BiometricGate, ConfigSyncBanner, NotificationController, OfflineBanner } from "@/components/MobileServices";
import { OperationalGate } from "@/components/OperationalGate";
import { fonts, useColors } from "@/lib/theme";
import { useAppConfig } from "@/state/appConfig";
import type { ApiAppConfig } from "@/api/types";

type AppFeature = keyof NonNullable<ApiAppConfig["features"]>;

/** Tabs at the root of the signed-in app; detail screens push on top with a back button. */
export default function AppLayout() {
  const colors = useColors();
  const { config } = useAppConfig();
  const enabled = (feature: AppFeature) => config?.features?.[feature] !== false;
  return (
    <>
    <OfflineBanner />
    <ConfigSyncBanner />
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: 17 },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Protected guard={enabled("mito")}>
        <Stack.Screen name="mito" options={{ title: config?.mito?.displayName || "Mito" }} />
        <Stack.Screen name="mito-quiz" options={{ title: `${config?.mito?.displayName || "Mito"} Practice` }} />
      </Stack.Protected>
      <Stack.Protected guard={enabled("classes")}>
        <Stack.Screen name="class/[id]" options={{ title: "Class" }} />
        <Stack.Screen name="live/[id]" options={{ headerShown: false, presentation: "fullScreenModal" }} />
      </Stack.Protected>
      <Stack.Protected guard={enabled("classes") && enabled("rewards")}><Stack.Screen name="rewards" options={{ title: "Stars & badges" }} /></Stack.Protected>
      <Stack.Screen name="game-center" options={{ title: "Game Center" }} />
      <Stack.Screen name="games" options={{ title: "Learning games" }} />
      <Stack.Screen name="leaderboard" options={{ title: "XP leaderboard" }} />
      <Stack.Protected guard={enabled("enrollment")}><Stack.Screen name="enrollment" options={{ title: "Enrollment" }} /></Stack.Protected>
      <Stack.Protected guard={enabled("enrollment") && enabled("schedulePreferences")}><Stack.Screen name="schedule-preference" options={{ title: "Class schedule" }} /></Stack.Protected>
      <Stack.Protected guard={enabled("webPortal")}><Stack.Screen name="portal" options={{ title: "Meet to Manage" }} /></Stack.Protected>
      <Stack.Screen name="pay/[id]" options={{ title: "Pay fees" }} />
      <Stack.Screen name="billing" options={{ title: "Receipts & billing" }} />
      <Stack.Protected guard={enabled("feedback")}><Stack.Screen name="feedback" options={{ title: "Share feedback", presentation: "modal" }} /></Stack.Protected>
      <Stack.Protected guard={enabled("homework")}>
        <Stack.Screen name="homework/index" options={{ title: "Homework & Tests" }} />
        <Stack.Screen name="homework/[id]" options={{ title: "Homework" }} />
      </Stack.Protected>
      <Stack.Protected guard={enabled("certificates")}><Stack.Screen name="certificates/index" options={{ title: "Certificates" }} /></Stack.Protected>
      <Stack.Protected guard={enabled("reports")}>
        <Stack.Screen name="reports/index" options={{ title: "Progress reports" }} />
        <Stack.Screen name="reports/[id]" options={{ title: "Report" }} />
      </Stack.Protected>
      <Stack.Protected guard={enabled("resources")}><Stack.Screen name="resources" options={{ title: "Learning resources" }} /></Stack.Protected>
      <Stack.Protected guard={enabled("recordings")}>
        <Stack.Screen name="recordings/index" options={{ title: "Class recordings" }} />
        <Stack.Screen name="recordings/play" options={{ title: "Recording" }} />
      </Stack.Protected>
      <Stack.Protected guard={enabled("support")}>
        <Stack.Screen name="support/index" options={{ title: "Help & support" }} />
        <Stack.Screen name="support/new" options={{ title: "New request", presentation: "modal" }} />
        <Stack.Screen name="support/[id]" options={{ title: "Request" }} />
      </Stack.Protected>
    </Stack>
    <NotificationController />
    <AppMonitoringController />
    <BiometricGate />
    <OperationalGate />
    <WelcomeGate />
    </>
  );
}
