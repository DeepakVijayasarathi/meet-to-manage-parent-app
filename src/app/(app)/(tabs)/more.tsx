import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { Fragment, useEffect, useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";

import { errorMessage } from "@/api/client";
import type { ApiAppConfig } from "@/api/types";
import { deleteAccount, login } from "@/api/parent";
import { Button, Card, Divider, ListRow, Logo, Screen, type IconName, type Tone } from "@/components/ui";
import { disableBiometricLogin, enableBiometricLogin, readBiometricCredentials, readIdentifier } from "@/lib/biometricLogin";
import { installedVersionLabel } from "@/lib/installedVersion";
import { initials } from "@/lib/format";
import { canUseBiometrics, confirmBiometric, disableClassReminders, enableClassReminders } from "@/components/MobileServices";
import { BIOMETRIC_LOCK_KEY, CLASS_REMINDERS_KEY, readFlag, writeFlag } from "@/lib/preferences";
import { track } from "@/lib/telemetry";
import { fonts, radius, space, type, useColors } from "@/lib/theme";
import { useRequiredSession, useSession } from "@/state/session";
import { useAppConfig } from "@/state/appConfig";

/** `href` is a native screen; `portal` a web-portal page opened in-app, already signed in. */
type Feature = keyof NonNullable<ApiAppConfig["features"]>;
type Item = { label: string; detail: string; icon: IconName; tone: Tone; href?: Href; portal?: string; feature?: Feature | Feature[] };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Learning",
    items: [
      { label: "Homework & tests", detail: "Hand in work and see results", icon: "edit-3", tone: "brand", href: "/homework" as Href, feature: "homework" },
      { label: "Certificates", detail: "Course completion certificates", icon: "award", tone: "success", href: "/certificates" as Href, feature: "certificates" },
      { label: "Game Center", detail: "Your level, games to play and the leaderboard", icon: "award", tone: "brand", href: "/game-center" as Href },
      { label: "Learning games", detail: "Play grammar, phonics, English and abacus games for XP", icon: "play-circle", tone: "brand", href: "/games" as Href },
      { label: "XP leaderboard", detail: "See how your child ranks across the academy", icon: "award", tone: "warning", href: "/leaderboard" as Href },
      { label: "Stars & badges", detail: "Rewards your child has earned in class", icon: "award", tone: "warning", href: "/rewards" as Href, feature: ["classes", "rewards"] },
      { label: "Progress reports", detail: "Monthly notes from teachers", icon: "file-text", tone: "brand", href: "/reports" as Href, feature: "reports" },
      { label: "Learning resources", detail: "Worksheets and reading books", icon: "book-open", tone: "info", href: "/resources" as Href, feature: "resources" },
      { label: "Class recordings", detail: "Watch past classes again", icon: "play-circle", tone: "success", href: "/recordings" as Href, feature: "recordings" },
    ],
  },
  {
    title: "Family",
    items: [
      { label: "Class schedule preferences", detail: "Change your child's preferred days and times", icon: "clock", tone: "info", href: "/schedule-preference" as Href, feature: ["enrollment", "schedulePreferences"] },
      { label: "Add a child / enrollment", detail: "Enrol a brother or sister, or share class preferences", icon: "user-plus", tone: "brand", href: "/enrollment" as Href, feature: "enrollment" },
    ],
  },
  {
    title: "Support",
    items: [
      { label: "Help & support", detail: "Raise a request, chat with the team", icon: "life-buoy", tone: "warning", href: "/support" as Href, feature: "support" },
      { label: "Open web portal", detail: "Everything from the website, already signed in", icon: "globe", tone: "neutral", portal: "/parent", feature: "webPortal" },
    ],
  },
];

export default function More() {
  const colors = useColors();
  const session = useRequiredSession();
  const { signOut } = useSession();
  const { config } = useAppConfig();
  const version = installedVersionLabel();
  const [biometricLock, setBiometricLock] = useState(false);
  const [classReminders, setClassReminders] = useState(false);
  const [settingBusy, setSettingBusy] = useState(false);
  // Fingerprint sign-in needs the PIN once, to keep it for later: asked here, checked with the server before saving.
  const [pinPrompt, setPinPrompt] = useState<{ identifier: string } | null>(null);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  // Account deletion: a second PIN prompt, opened only after an explicit warning.
  const [deletePrompt, setDeletePrompt] = useState(false);
  const [deletePin, setDeletePin] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void Promise.all([readFlag(BIOMETRIC_LOCK_KEY), readFlag(CLASS_REMINDERS_KEY)]).then(([bio, reminders]) => {
      setBiometricLock(bio);
      setClassReminders(reminders);
    });
  }, []);

  const open = (item: Item) => {
    if (item.href) router.push(item.href);
    else if (item.portal) router.push({ pathname: "/portal", params: { path: item.portal, title: item.label } });
  };

  const confirmSignOut = () => Alert.alert(
    "Sign out?",
    "You'll need your email or mobile number and PIN to sign in again.",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ],
  );

  const confirmDeleteAccount = () => Alert.alert(
    "Delete your account?",
    "This permanently deletes your account, your children's profiles, enrolments, invoices, recordings access and messages. This cannot be undone. Any unpaid fees remain between you and your academy.",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Continue", style: "destructive", onPress: () => { setDeletePin(""); setDeleteError(null); setDeletePrompt(true); } },
    ],
  );

  const runDeleteAccount = async () => {
    if (!/^\d{4}$/.test(deletePin) || deleting) return;
    setDeleting(true); setDeleteError(null);
    try {
      await deleteAccount(session.token, deletePin);
      try { await disableBiometricLogin(); } catch { /* nothing stored is fine */ }
      track("account_deleted", {});
      setDeletePrompt(false);
      signOut("Your account has been deleted.");
    } catch (err) { setDeleteError(errorMessage(err, "We couldn't delete your account. Please check your PIN and try again.")); }
    finally { setDeleting(false); }
  };

  const toggleBiometric = async (enabled: boolean) => {
    if (settingBusy) return;
    setSettingBusy(true);
    try {
      if (enabled && !(await canUseBiometrics())) {
        Alert.alert("Biometrics unavailable", "Set up Face ID, Touch ID, or fingerprint unlock in your phone settings first.");
        return;
      }
      if (enabled && !(await confirmBiometric())) return;
      if (!enabled) {
        await disableBiometricLogin();
        setBiometricLock(false);
        track("setting_biometric_lock", { enabled });
        return;
      }
      if (await readBiometricCredentials()) {
        await writeFlag(BIOMETRIC_LOCK_KEY, true);
        setBiometricLock(true);
        track("setting_biometric_lock", { enabled });
        return;
      }
      const identifier = await readIdentifier();
      if (!identifier) {
        Alert.alert("Sign in once more", "Sign out and sign in with your PIN, then choose \"Turn on\" when asked about fingerprint sign-in.");
        return;
      }
      setPin(""); setPinError(null); setPinPrompt({ identifier });
    } finally { setSettingBusy(false); }
  };

  const confirmPin = async () => {
    if (!pinPrompt || !/^\d{4}$/.test(pin)) return;
    setSettingBusy(true); setPinError(null);
    try {
      await login(pinPrompt.identifier, pin);
      await enableBiometricLogin(pinPrompt.identifier, pin);
      setBiometricLock(true);
      setPinPrompt(null);
      track("setting_biometric_lock", { enabled: true });
    } catch (err) { setPinError(errorMessage(err, "That PIN didn't work. Please try again.")); }
    finally { setSettingBusy(false); }
  };

  const toggleReminders = async (enabled: boolean) => {
    if (settingBusy) return;
    setSettingBusy(true);
    try {
      if (enabled && !(await enableClassReminders())) {
        Alert.alert("Notifications are off", "Allow notifications in your phone settings to receive class reminders.");
        return;
      }
      if (!enabled) await disableClassReminders();
      await writeFlag(CLASS_REMINDERS_KEY, enabled);
      setClassReminders(enabled);
      track("setting_class_reminders", { enabled });
    } finally { setSettingBusy(false); }
  };

  return (
    <Screen title="More">
      <Modal visible={!!pinPrompt} transparent animationType="fade" onRequestClose={() => setPinPrompt(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[type.heading, { color: colors.text }]}>Turn on fingerprint sign-in</Text>
            <Text style={[type.body, { color: colors.muted }]}>Enter your 4-digit PIN once. It is kept securely on this phone and only used after your fingerprint or face check.</Text>
            <TextInput
              style={[styles.pinInput, { color: colors.text, backgroundColor: colors.mutedBg }]}
              value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, "").slice(0, 4))}
              secureTextEntry keyboardType="number-pad" maxLength={4} autoFocus placeholder="PIN" placeholderTextColor={colors.muted}
              accessibilityLabel="PIN" onSubmitEditing={() => void confirmPin()}
            />
            {pinError && <Text style={[type.caption, { color: colors.danger }]}>{pinError}</Text>}
            <Button label="Turn on" icon="check" onPress={() => void confirmPin()} disabled={!/^\d{4}$/.test(pin)} loading={settingBusy} />
            <Pressable onPress={() => setPinPrompt(null)} accessibilityRole="button" style={{ alignItems: "center", padding: space.sm }}>
              <Text style={[type.body, { color: colors.muted }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={deletePrompt} transparent animationType="fade" onRequestClose={() => { if (!deleting) setDeletePrompt(false); }}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[type.heading, { color: colors.danger }]}>Confirm account deletion</Text>
            <Text style={[type.body, { color: colors.muted }]}>Enter your 4-digit PIN to permanently delete your account and your children&apos;s data.</Text>
            <TextInput
              style={[styles.pinInput, { color: colors.text, backgroundColor: colors.mutedBg }]}
              value={deletePin} onChangeText={(v) => setDeletePin(v.replace(/\D/g, "").slice(0, 4))}
              secureTextEntry keyboardType="number-pad" maxLength={4} autoFocus placeholder="PIN" placeholderTextColor={colors.muted}
              accessibilityLabel="PIN" onSubmitEditing={() => void runDeleteAccount()}
            />
            {deleteError && <Text style={[type.caption, { color: colors.danger }]}>{deleteError}</Text>}
            <Button label="Delete my account" icon="trash-2" onPress={() => void runDeleteAccount()} disabled={!/^\d{4}$/.test(deletePin)} loading={deleting} />
            <Pressable onPress={() => setDeletePrompt(false)} disabled={deleting} accessibilityRole="button" style={{ alignItems: "center", padding: space.sm }}>
              <Text style={[type.body, { color: colors.muted }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Card style={styles.profile}>
        <LinearGradient colors={[colors.primary, colors.accent]} style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(session.userName)}</Text>
        </LinearGradient>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.heading, { color: colors.text }]} numberOfLines={1}>{session.userName}</Text>
          <Text style={[type.caption, { color: colors.muted }]}>{session.role ?? "Parent"} account{session.tenantCode ? ` · ${session.tenantCode}` : ""}</Text>
        </View>
      </Card>

      {GROUPS.map((group) => ({ ...group, items: group.items.filter(item => [item.feature ?? []].flat().every(f => config?.features?.[f] !== false)) })).filter(group => group.items.length > 0).map((group) => (
        <View key={group.title} style={{ gap: space.sm }}>
          <Text style={[type.overline, { color: colors.muted, paddingHorizontal: 2 }]}>{group.title}</Text>
          <Card padded={false}>
            {group.items.map((item, i) => (
              <Fragment key={item.label}>
                {i > 0 && <Divider />}
                <ListRow icon={item.icon} tone={item.tone} title={item.label} subtitle={item.detail} onPress={() => open(item)} />
              </Fragment>
            ))}
          </Card>
        </View>
      ))}

      <View style={{ gap: space.sm }}>
        <Text style={[type.overline, { color: colors.muted, paddingHorizontal: 2 }]}>App settings</Text>
        <Card padded={false}>
          <ListRow
            icon="bell"
            tone="brand"
            title="Class reminders"
            subtitle="Notify me 10 minutes before class"
            chevron={false}
            right={<Switch value={classReminders} disabled={settingBusy} onValueChange={(value) => void toggleReminders(value)} trackColor={{ true: colors.primary }} />}
          />
          <Divider />
          <ListRow
            icon="shield"
            tone="success"
            title="Biometric lock"
            subtitle="Require face or fingerprint when the app opens"
            chevron={false}
            right={<Switch value={biometricLock} disabled={settingBusy} onValueChange={(value) => void toggleBiometric(value)} trackColor={{ true: colors.primary }} />}
          />
        </Card>
      </View>

      <Card padded={false}>
        <ListRow icon="log-out" tone="danger" title="Sign out" onPress={confirmSignOut} chevron={false} />
        <Divider />
        <ListRow icon="trash-2" tone="danger" title="Delete account" subtitle="Permanently remove your account and your children's data" onPress={confirmDeleteAccount} chevron={false} />
      </Card>

      <View style={styles.footer}>
        <Logo size={28} withWordmark />
        <Text style={[type.caption, { color: colors.muted }]}>Version {version} · © {new Date().getFullYear()} Meet to Manage</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: space.xl },
  modalCard: { width: "100%", maxWidth: 380, borderRadius: radius.xl, padding: space.xl, gap: space.md },
  pinInput: { borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md, fontFamily: fonts.bold, fontSize: 22, letterSpacing: 8, textAlign: "center" },
  profile: { flexDirection: "row", alignItems: "center", gap: space.lg },
  avatar: { width: 56, height: 56, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bold, fontSize: 20, color: "#FFFFFF" },
  footer: { alignItems: "center", gap: space.sm, marginTop: space.md },
});
