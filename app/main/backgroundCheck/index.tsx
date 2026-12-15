import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Linking,
  AppState,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useDispatch } from "react-redux";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../contexts/ThemeContext";
import { ThemeColors } from "../../../constants/Colors";
import {
  initiateBackgroundCheck,
  getBackgroundCheckStatus,
  BackgroundCheckStatusData,
} from "../../../services/api/aadhaarApi";
import { completeBackgroundCheck } from "../../../redux/reducers/authReducers";

export const BackgroundCheckScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const dispatch = useDispatch();
  const { colors, theme } = useTheme();
  const isDark = theme === "dark";
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const onSuccess = route.params?.onSuccess;

  const [checkData, setCheckData] = useState<BackgroundCheckStatusData>({
    status: "processing",
    currentStage: "initializing",
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const clearPollTimer = () => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const syncReduxAndHandleResult = useCallback(
    (data: BackgroundCheckStatusData) => {
      dispatch(completeBackgroundCheck(data));
      setCheckData(data);

      if (data.status === "processing") {
        const delayMs = (data.retryAfterSeconds || 5) * 1000;
        clearPollTimer();
        pollTimerRef.current = setTimeout(() => {
          if (mountedRef.current) {
            pollStatus();
          }
        }, delayMs);
      } else {
        clearPollTimer();
      }
    },
    [dispatch]
  );

  const pollStatus = useCallback(async () => {
    try {
      const res = await getBackgroundCheckStatus();
      if (!mountedRef.current || !res?.success || !res?.data) return;

      if (res.data.status === "not_started") {
        // Initiate if not yet started
        const initRes = await initiateBackgroundCheck();
        if (!mountedRef.current || !initRes?.success || !initRes?.data) return;
        syncReduxAndHandleResult(initRes.data);
      } else {
        syncReduxAndHandleResult(res.data);
      }
    } catch (err: any) {
      if (!mountedRef.current) return;
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Unable to check background verification status.";
      setErrorMsg(msg);
      // Retry polling softly in 6s if transient error
      clearPollTimer();
      pollTimerRef.current = setTimeout(() => {
        if (mountedRef.current) pollStatus();
      }, 6000);
    }
  }, [syncReduxAndHandleResult]);

  useEffect(() => {
    mountedRef.current = true;
    pollStatus();

    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && mountedRef.current) {
        pollStatus();
      }
    });

    return () => {
      mountedRef.current = false;
      clearPollTimer();
      sub.remove();
    };
  }, [pollStatus]);

  const handleRetry = async () => {
    setErrorMsg(null);
    setCheckData({ status: "processing", currentStage: "retrying" });
    try {
      const res = await initiateBackgroundCheck();
      if (res?.success && res?.data) {
        syncReduxAndHandleResult(res.data);
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to restart background check.";
      setErrorMsg(msg);
      Toast.show({ type: "error", text1: "Error", text2: msg });
    }
  };

  const handleContactSupport = () => {
    const subject = encodeURIComponent(
      `Background Verification Review${checkData.code ? ` (${checkData.code})` : ""}`
    );
    const body = encodeURIComponent(
      `Hello Zoopol Support,\n\nI believe my background verification result needs manual review.\nReference Code: ${checkData.code || "N/A"}\n\nPlease assist.`
    );
    Linking.openURL(`mailto:support@zoopol.com?subject=${subject}&body=${body}`).catch(() => {
      Toast.show({
        type: "info",
        text1: "Customer Care",
        text2: "Please email us at support@zoopol.com with your registered phone number.",
      });
    });
  };

  const handleContinue = () => {
    navigation.goBack();
    if (onSuccess) {
      onSuccess();
    }
  };

  const getStageLabel = (stage?: string | null) => {
    if (!stage || stage === "queued" || stage === "initializing") {
      return "Queued for court record screening...";
    }
    if (stage === "court_search" || stage === "running") {
      return "Scanning District, High & Supreme Court records...";
    }
    return `Processing: ${stage.replace(/_/g, " ")}...`;
  };

  const progressPct =
    checkData.progress && checkData.progress.total > 0
      ? Math.min(100, Math.round((checkData.progress.completed / checkData.progress.total) * 100))
      : null;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="close" size={22} color={isDark ? "#E2E8F0" : "#1E293B"} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Background Verification</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Security Header Badge */}
        <View style={styles.securityBadge}>
          <Ionicons name="shield-checkmark" size={18} color="#10B981" />
          <Text style={styles.securityText}>
            Automated Court & Criminal Record Screening • Powered by eCourtsIndia
          </Text>
        </View>

        {checkData.status === "processing" && (
          <View style={styles.card}>
            <View style={[styles.iconCircle, styles.loadingIconCircle]}>
              <ActivityIndicator size="large" color={colors.primary || "#4F46E5"} />
            </View>

            <Text style={styles.title}>Checking Court & Criminal Records</Text>
            <Text style={styles.subtitle}>
              We are verifying your background using your Aadhaar details. This may take a few minutes (usually 1–2 minutes). Please wait...
            </Text>

            <View style={styles.stageBox}>
              <Text style={styles.stageText}>{getStageLabel(checkData.currentStage)}</Text>
              {progressPct !== null && (
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
                </View>
              )}
              {checkData.code && (
                <Text style={styles.refCode}>Ref: {checkData.code}</Text>
              )}
            </View>

            <View style={styles.infoNote}>
              <Ionicons name="information-circle-outline" size={18} color={isDark ? "#93C5FD" : "#2563EB"} />
              <Text style={styles.infoNoteText}>
                You can safely minimize or close the app — your check continues in the background and will update automatically when you return.
              </Text>
            </View>

            {errorMsg && <Text style={styles.softError}>{errorMsg}</Text>}
          </View>
        )}

        {checkData.status === "approved" && (
          <View style={[styles.card, styles.approvedCard]}>
            <View style={[styles.iconCircle, styles.approvedIconCircle]}>
              <Ionicons name="checkmark-sharp" size={44} color="#FFFFFF" />
            </View>

            <Text style={styles.title}>Verification Cleared!</Text>
            <Text style={styles.subtitle}>
              Your DigiLocker identity, ₹60 processing fee, and court background check are all verified. You are now approved to apply for jobs across Zoopol!
            </Text>

            <View style={styles.statusSummary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>DigiLocker Aadhaar</Text>
                <Text style={styles.summaryValueGreen}>VERIFIED</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Processing Fee</Text>
                <Text style={styles.summaryValueGreen}>PAID (₹60)</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Court Background Check</Text>
                <View style={styles.greenPill}>
                  <Text style={styles.greenPillText}>CLEAR</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity style={styles.primaryButton} onPress={handleContinue}>
              <Text style={styles.primaryButtonText}>
                {onSuccess ? "Continue to Apply" : "Done"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {checkData.status === "rejected" && (
          <View style={[styles.card, styles.rejectedCard]}>
            <View style={[styles.iconCircle, styles.rejectedIconCircle]}>
              <Ionicons name="alert-circle" size={44} color="#EF4444" />
            </View>

            <Text style={styles.title}>Verification Not Approved</Text>
            <Text style={styles.subtitle}>
              Unfortunately, we could not approve your profile based on the background verification report.
            </Text>

            <View style={styles.reasonBox}>
              <Text style={styles.reasonLabel}>Reason</Text>
              <Text style={styles.reasonText}>
                {checkData.rejectionReason ||
                  "Adverse court record match found during automated screening."}
              </Text>
              {checkData.code && (
                <Text style={styles.refCode}>Reference ID: {checkData.code}</Text>
              )}
            </View>

            <Text style={styles.supportHint}>
              If you think this result is wrong or belongs to a namesake, please contact Zoopol Customer Care for manual verification.
            </Text>

            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: "#EF4444" }]}
              onPress={handleContactSupport}
            >
              <View style={styles.buttonContent}>
                <Ionicons name="headset-outline" size={20} color="#FFFFFF" />
                <Text style={styles.primaryButtonText}>Contact Customer Care</Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {checkData.status === "failed" && (
          <View style={styles.card}>
            <View style={[styles.iconCircle, { backgroundColor: isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7" }]}>
              <Ionicons name="warning-outline" size={40} color="#F59E0B" />
            </View>

            <Text style={styles.title}>Check Could Not Complete</Text>
            <Text style={styles.subtitle}>
              {checkData.rejectionReason ||
                "A temporary error occurred while contacting court servers. You can safely retry without any extra charge."}
            </Text>

            <TouchableOpacity style={styles.primaryButton} onPress={handleRetry}>
              <Text style={styles.primaryButtonText}>Retry Background Check</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default BackgroundCheckScreen;

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: isDark ? "#111827" : "#F8FAFC",
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? "#1F2937" : "#E2E8F0",
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? "#1F2937" : "#F1F5F9",
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: isDark ? "#F9FAFB" : "#0F172A",
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 40,
    },
    securityBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: isDark ? "rgba(16, 185, 129, 0.12)" : "#ECFDF5",
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      marginBottom: 18,
      gap: 8,
    },
    securityText: {
      flex: 1,
      fontSize: 12,
      color: isDark ? "#6EE7B7" : "#065F46",
      fontWeight: "600",
    },
    card: {
      backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
      borderRadius: 20,
      padding: 24,
      alignItems: "center",
      borderWidth: 1,
      borderColor: isDark ? "#374151" : "#E2E8F0",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.25 : 0.06,
      shadowRadius: 10,
      elevation: 3,
    },
    approvedCard: {
      borderColor: isDark ? "rgba(16, 185, 129, 0.4)" : "#A7F3D0",
    },
    rejectedCard: {
      borderColor: isDark ? "rgba(239, 68, 68, 0.4)" : "#FECACA",
    },
    iconCircle: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 18,
    },
    loadingIconCircle: {
      backgroundColor: isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
    },
    approvedIconCircle: {
      backgroundColor: "#10B981",
    },
    rejectedIconCircle: {
      backgroundColor: isDark ? "rgba(239, 68, 68, 0.18)" : "#FEE2E2",
    },
    title: {
      fontSize: 20,
      fontWeight: "800",
      color: isDark ? "#F9FAFB" : "#0F172A",
      textAlign: "center",
      marginBottom: 10,
    },
    subtitle: {
      fontSize: 14,
      color: isDark ? "#D1D5DB" : "#475569",
      textAlign: "center",
      lineHeight: 21,
      marginBottom: 20,
    },
    stageBox: {
      width: "100%",
      backgroundColor: isDark ? "#111827" : "#F8FAFC",
      borderRadius: 14,
      padding: 16,
      alignItems: "center",
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDark ? "#374151" : "#E2E8F0",
    },
    stageText: {
      fontSize: 13.5,
      fontWeight: "600",
      color: isDark ? "#E5E7EB" : "#1E293B",
      textAlign: "center",
    },
    progressTrack: {
      width: "100%",
      height: 6,
      borderRadius: 3,
      backgroundColor: isDark ? "#374151" : "#E2E8F0",
      marginTop: 12,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: colors.primary || "#4F46E5",
    },
    refCode: {
      fontSize: 11.5,
      color: isDark ? "#9CA3AF" : "#64748B",
      marginTop: 8,
    },
    infoNote: {
      flexDirection: "row",
      alignItems: "flex-start",
      backgroundColor: isDark ? "rgba(59, 130, 246, 0.12)" : "#EFF6FF",
      padding: 12,
      borderRadius: 12,
      gap: 8,
      width: "100%",
    },
    infoNoteText: {
      flex: 1,
      fontSize: 12.5,
      color: isDark ? "#BFDBFE" : "#1E40AF",
      lineHeight: 18,
    },
    softError: {
      marginTop: 12,
      fontSize: 12,
      color: "#F59E0B",
      textAlign: "center",
    },
    statusSummary: {
      width: "100%",
      backgroundColor: isDark ? "#111827" : "#F8FAFC",
      borderRadius: 14,
      padding: 14,
      gap: 10,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: isDark ? "#374151" : "#E2E8F0",
    },
    summaryRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    summaryLabel: {
      fontSize: 13,
      color: isDark ? "#9CA3AF" : "#64748B",
      fontWeight: "500",
    },
    summaryValueGreen: {
      fontSize: 13,
      color: "#10B981",
      fontWeight: "700",
    },
    greenPill: {
      backgroundColor: "#DCFCE7",
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
    },
    greenPillText: {
      fontSize: 11.5,
      fontWeight: "800",
      color: "#166534",
    },
    reasonBox: {
      width: "100%",
      backgroundColor: isDark ? "rgba(239, 68, 68, 0.1)" : "#FEF2F2",
      borderRadius: 12,
      padding: 14,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#FECACA",
    },
    reasonLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: "#EF4444",
      marginBottom: 4,
      textTransform: "uppercase",
    },
    reasonText: {
      fontSize: 13.5,
      color: isDark ? "#FCA5A5" : "#991B1B",
      lineHeight: 19,
    },
    supportHint: {
      fontSize: 13,
      color: isDark ? "#9CA3AF" : "#64748B",
      textAlign: "center",
      lineHeight: 19,
      marginBottom: 18,
    },
    primaryButton: {
      width: "100%",
      backgroundColor: colors.primary || "#4F46E5",
      borderRadius: 14,
      paddingVertical: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 15.5,
      fontWeight: "700",
    },
  });
