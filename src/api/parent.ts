import { apiFetch } from "./client";
import type { EnrollmentField } from "@/lib/enrollment";
import type { GameCategory, LearningGame } from "@/lib/learningGames";
import type {
  ApiAppConfig, ApiCertificate, ApiChildRewards, ApiClassSession, ApiSchedulePreference, ApiSchedulePreferenceSave, ApiCourseOption, ApiEnrollmentForm, ApiFamilyAssignment, ApiInvoice, ApiMyAccount, ApiJitsiJoin, ApiPaymentMethod, ApiPaymentResult, ApiPendingParentFeedback, ApiNotificationFeed, ApiParentChild, ApiParentDashboard, ApiParentRecording, ApiProgressReport,
  ApiResource, ApiResourcePlayback, ApiSupportTicketDetail, ApiSupportTicketSummary, LoginResponse, MitoChatResponse, MitoChatTurn, MitoProgressResponse, MitoQuizAnswer, MitoQuizQuestion, MitoTodayResponse, SupportTicketCategory,
} from "./types";

export function login(identifier: string, pin: string): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: identifier.trim(), pin }),
  });
}

/** Permanently deletes the signed-in parent's account and their children's data. The PIN proves it is them. */
export function deleteAccount(token: string, currentPin: string): Promise<void> {
  return apiFetch<void>("/api/auth/me/delete-account", {
    token,
    method: "POST",
    body: JSON.stringify({ currentPin }),
  });
}

export function getChildren(token: string): Promise<ApiParentChild[]> {
  return apiFetch<ApiParentChild[]>("/api/parent-portal/children", { token });
}

export function getSchedule(token: string, from: Date, to: Date): Promise<ApiClassSession[]> {
  const query = `fromUtc=${encodeURIComponent(from.toISOString())}&toUtc=${encodeURIComponent(to.toISOString())}`;
  return apiFetch<ApiClassSession[]>(`/api/parent-portal/schedule?${query}`, { token });
}

export function getDashboard(token: string): Promise<ApiParentDashboard> {
  return apiFetch<ApiParentDashboard>("/api/parent-portal/dashboard", { token });
}

export function getInvoices(token: string): Promise<ApiInvoice[]> {
  return apiFetch<ApiInvoice[]>("/api/parent-portal/invoices", { token });
}

export function getNotifications(token: string, take = 50): Promise<ApiNotificationFeed> {
  return apiFetch<ApiNotificationFeed>(`/api/notifications/mine?take=${take}`, { token });
}

export function markNotificationRead(token: string, id: string): Promise<void> {
  return apiFetch<void>(`/api/notifications/${id}/read`, { token, method: "POST" });
}

export function markAllNotificationsRead(token: string): Promise<void> {
  return apiFetch<void>("/api/notifications/read-all", { token, method: "POST" });
}

export function getProgressReports(token: string): Promise<ApiProgressReport[]> {
  return apiFetch<ApiProgressReport[]>("/api/progress-reports/mine", { token });
}

export function getResources(token: string): Promise<ApiResource[]> {
  return apiFetch<ApiResource[]>("/api/parent-portal/resources", { token });
}

export function getResourcePlayUrl(token: string, id: string): Promise<ApiResourcePlayback> {
  return apiFetch<ApiResourcePlayback>(`/api/parent-portal/resources/${id}/play`, { token });
}

export function getRecordings(token: string): Promise<ApiParentRecording[]> {
  return apiFetch<ApiParentRecording[]>("/api/parent-portal/recordings", { token });
}

export function getSupportTickets(token: string): Promise<ApiSupportTicketSummary[]> {
  return apiFetch<ApiSupportTicketSummary[]>("/api/support-tickets/mine", { token });
}

export function getSupportTicket(token: string, id: string): Promise<ApiSupportTicketDetail> {
  return apiFetch<ApiSupportTicketDetail>(`/api/support-tickets/mine/${id}`, { token });
}

export function createSupportTicket(
  token: string,
  input: { category: SupportTicketCategory; subject: string; message: string; childId?: string | null },
): Promise<ApiSupportTicketDetail> {
  return apiFetch<ApiSupportTicketDetail>("/api/support-tickets/mine", { token, method: "POST", body: JSON.stringify(input) });
}

export function replyToSupportTicket(token: string, id: string, message: string): Promise<ApiSupportTicketDetail> {
  return apiFetch<ApiSupportTicketDetail>(`/api/support-tickets/mine/${id}/messages`, { token, method: "POST", body: JSON.stringify({ message }) });
}

/** Authorizes this family for the session and returns the Jitsi room plus a signed join token. */
export function getJitsiJoin(token: string, sessionId: string): Promise<ApiJitsiJoin> {
  return apiFetch<ApiJitsiJoin>(`/api/sessions/${sessionId}/jitsi-join`, { token });
}

/** Takes effect immediately: the teacher is emailed the reason and a make-up is scheduled. */
export function cancelClass(token: string, sessionId: string, reason: string): Promise<ApiClassSession> {
  return apiFetch<ApiClassSession>(`/api/sessions/${sessionId}/parent-cancel`, { token, method: "POST", body: JSON.stringify({ reason }) });
}

export function getPendingFeedback(token: string): Promise<ApiPendingParentFeedback[]> {
  return apiFetch<ApiPendingParentFeedback[]>("/api/parent-feedback/pending", { token });
}

export function submitFeedback(token: string, pending: ApiPendingParentFeedback, rating: number, comment: string): Promise<void> {
  return apiFetch<void>("/api/parent-feedback", {
    token,
    method: "POST",
    body: JSON.stringify({
      kind: pending.kind, demoBookingId: pending.demoBookingId, batchId: pending.batchId, childId: pending.childId,
      rating, comment: comment.trim() || null,
    }),
  });
}

export function getCourseOptions(token: string): Promise<ApiCourseOption[]> {
  return apiFetch<ApiCourseOption[]>("/api/courses/options", { token });
}

export function getMyAccount(token: string): Promise<ApiMyAccount> {
  return apiFetch<ApiMyAccount>("/api/users/me", { token });
}

export function getMyEnrollmentForms(token: string): Promise<ApiEnrollmentForm[]> {
  return apiFetch<ApiEnrollmentForm[]>("/api/enrollment-forms/mine", { token });
}

/** Answers travel as a JSON document; `childId` fills in details for a child the academy already created. */
export function getEnrollmentFields(token: string): Promise<EnrollmentField[]> {
  return apiFetch<EnrollmentField[]>("/api/enrollment-forms/fields", { token });
}

export function submitEnrollment(token: string, answers: Record<string, unknown>, childId?: string): Promise<ApiEnrollmentForm> {
  return apiFetch<ApiEnrollmentForm>("/api/enrollment-forms", {
    token,
    method: "POST",
    body: JSON.stringify({ formDataJson: JSON.stringify(answers), childId }),
  });
}

export function getAppConfig(token: string): Promise<ApiAppConfig> {
  return apiFetch<ApiAppConfig>("/api/app/config", { token });
}

export function sendAppHeartbeat(token: string, payload: {
  installationId: string; platform: string; appVersion: string; buildNumber?: string | null; runtimeVersion?: string | null;
  notificationsEnabled: boolean; biometricLockEnabled: boolean; successfulSync: boolean; errorCategory?: string | null; pushToken?: string | null;
}): Promise<{ id: string; lastSeenAtUtc: string }> {
  return apiFetch("/api/app/installations/heartbeat", { token, method: "POST", body: JSON.stringify(payload) });
}

export function askMito(token: string, childId: string, messages: MitoChatTurn[], mode = "general"): Promise<MitoChatResponse> {
  return apiFetch<MitoChatResponse>("/api/mito/chat", {
    token,
    method: "POST",
    body: JSON.stringify({ childId, messages, mode }),
  });
}

export function getMitoToday(token: string, childId: string): Promise<MitoTodayResponse> {
  return apiFetch<MitoTodayResponse>(`/api/mito/today?childId=${encodeURIComponent(childId)}`, { token });
}

export function getMitoProgress(token: string, childId: string): Promise<MitoProgressResponse> {
  return apiFetch<MitoProgressResponse>(`/api/mito/progress?childId=${encodeURIComponent(childId)}`, { token });
}

export function startMitoQuiz(token: string, childId: string, count = 5): Promise<MitoQuizQuestion[]> {
  return apiFetch<MitoQuizQuestion[]>("/api/mito/quiz", { token, method: "POST", body: JSON.stringify({ childId, count }) });
}

export function answerMitoQuiz(token: string, childId: string, questionId: string, optionId: string): Promise<MitoQuizAnswer> {
  return apiFetch<MitoQuizAnswer>("/api/mito/quiz/answer", { token, method: "POST", body: JSON.stringify({ childId, questionId, optionId }) });
}

export function getHomework(token: string): Promise<ApiFamilyAssignment[]> {
  return apiFetch("/api/assignments/mine", { token });
}

/** Hands in homework: text, a photo/file, or both. `file` is a local URI from the image picker. */
export function submitHomework(token: string, submissionId: string, answerText: string, file?: { uri: string; name: string; mimeType: string } | null): Promise<ApiFamilyAssignment> {
  const form = new FormData();
  if (answerText.trim()) form.append("answerText", answerText.trim());
  // React Native's FormData accepts { uri, name, type } for files.
  if (file) form.append("file", { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
  return apiFetch(`/api/assignments/mine/${submissionId}/submit`, { method: "POST", body: form, token });
}

/** Reports a Mito answer as wrong or unhelpful so the child's teacher can review and correct it. */
export function flagMitoAnswer(token: string, body: { childId: string; mode: string; question: string; answer: string; reason?: string | null }): Promise<void> {
  return apiFetch("/api/mito/flag", { method: "POST", body: JSON.stringify(body), token });
}

export function getChildRewards(token: string, childId: string): Promise<ApiChildRewards> {
  return apiFetch<ApiChildRewards>(`/api/parent-portal/children/${childId}/rewards`, { token });
}

export function getSchedulePreference(token: string, childId: string): Promise<ApiSchedulePreference> {
  return apiFetch<ApiSchedulePreference>(`/api/parent-portal/children/${childId}/schedule-preference`, { token });
}

export function saveSchedulePreference(token: string, childId: string, body: ApiSchedulePreferenceSave): Promise<ApiSchedulePreference> {
  return apiFetch<ApiSchedulePreference>(`/api/parent-portal/children/${childId}/schedule-preference`, { token, method: "PUT", body: JSON.stringify(body) });
}

export function getTermsStatus(token: string): Promise<{ required: boolean }> {
  return apiFetch<{ required: boolean }>("/api/parent-portal/terms-status", { token });
}

export function acceptTerms(token: string): Promise<void> {
  return apiFetch<void>("/api/parent-portal/terms/accept", { token, method: "POST" });
}

export function getPaymentMethods(token: string): Promise<ApiPaymentMethod[]> {
  return apiFetch<ApiPaymentMethod[]>("/api/parent-portal/payment-methods", { token });
}

/** `amount` omitted pays the whole balance; a smaller value is an installment. */
export function payInvoice(token: string, id: string, methodKey: string, amount?: number): Promise<ApiPaymentResult> {
  return apiFetch<ApiPaymentResult>(`/api/parent-portal/invoices/${id}/pay`, { token, method: "POST", body: JSON.stringify({ methodKey, amount }) });
}

/** Asks the gateway whether the checkout completed and settles the invoice if so (no webhook needed). */
export function refreshInvoicePayment(token: string, id: string): Promise<ApiInvoice> {
  return apiFetch<ApiInvoice>(`/api/parent-portal/invoices/${id}/refresh-payment`, { token, method: "POST" });
}

export function getCertificates(token: string): Promise<ApiCertificate[]> {
  return apiFetch("/api/certificates/mine", { token });
}

// ---- Learning games & XP ----
export function getLearningGames(token: string): Promise<{ subjects: GameCategory[]; games: LearningGame[] }> {
  return apiFetch("/api/learning-games", { token });
}

export interface GameCompletionResult { xpEarned: number; dailyLimitReached: boolean; totalXp: number }

/** Reports a finished game for one of the family's children; the server works out the XP. */
export function completeLearningGame(token: string, childId: string, gameSlug: string, gameTitle: string, correct: number, total: number): Promise<GameCompletionResult> {
  return apiFetch<GameCompletionResult>("/api/gamification/game-xp", {
    token, method: "POST", body: JSON.stringify({ childId, gameSlug, gameTitle, correct, total }),
  });
}

export interface XpLeaderboardEntry { rank: number; displayName: string; xp: number; stars: number; gameXp: number; level: number; isMine: boolean }
export interface XpLeaderboard { entries: XpLeaderboardEntry[]; mine: XpLeaderboardEntry | null }

export function getXpLeaderboard(token: string, childId?: string, top = 20): Promise<XpLeaderboard> {
  const params = new URLSearchParams({ top: String(top) });
  if (childId) params.set("childId", childId);
  return apiFetch<XpLeaderboard>(`/api/gamification/xp-leaderboard?${params}`, { token });
}
