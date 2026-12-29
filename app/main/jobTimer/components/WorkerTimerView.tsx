/**
 * WorkerTimerView Component
 *
 * Simplified status-based active job view for workers:
 * Ready to arrive -> Arrival submitted -> Work in progress -> Work completed.
 */

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SessionData } from "../hooks/useJobSession";

interface WorkerTimerViewProps {
  session: SessionData | null;
  displayTime: number;
  isOnline: boolean;
  lastSyncTime: number | null;
  queueSize: number;
  actionLoading: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onComplete: () => void;
  onMarkArrival?: () => void;
  onOpenGuide?: () => void;
  arrivalLoading?: boolean;
  colors: any;
  styles: any;
}

const WorkerTimerView: React.FC<WorkerTimerViewProps> = ({
  session,
  isOnline,
  actionLoading,
  onStart,
  onComplete,
  onMarkArrival,
  onOpenGuide,
  arrivalLoading = false,
  colors,
}) => {
  const sessionStatus = session?.session?.status || null;
  const arrivalStatus = (session?.session as any)?.arrivalStatus || "pending";
  const canStartWork = (session?.session as any)?.canStartWork || false;
  const startedAt = (session?.session as any)?.startedAt;

  const formatStartedTime = (iso?: string) => {
    if (!iso) return null;
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return null;
    }
  };

  const renderGuideLink = () =>
    onOpenGuide ? (
      <TouchableOpacity
        style={[
          statusStyles.guideButton,
          { borderColor: colors.border, backgroundColor: colors.white },
        ]}
        onPress={onOpenGuide}
        activeOpacity={0.8}
      >
        <Ionicons name="help-circle-outline" size={18} color={colors.primary} />
        <Text style={[statusStyles.guideButtonText, { color: colors.primary }]}>
          How it works
        </Text>
      </TouchableOpacity>
    ) : null;

  // 1. No-Show
  if (arrivalStatus === "no_show" || (sessionStatus as any) === "no_show") {
    return (
      <View style={statusStyles.container}>
        <View
          style={[
            statusStyles.iconContainer,
            { backgroundColor: (colors.red || "#EF4444") + "18" },
          ]}
        >
          <Ionicons
            name="close-circle-outline"
            size={60}
            color={colors.red || "#EF4444"}
          />
        </View>
        <View
          style={[
            statusStyles.badge,
            { backgroundColor: (colors.red || "#EF4444") + "18" },
          ]}
        >
          <Text style={[statusStyles.badgeText, { color: colors.red || "#EF4444" }]}>
            No-Show
          </Text>
        </View>
        <Text style={[statusStyles.title, { color: colors.black }]}>
          Marked as Absent
        </Text>
        <Text style={[statusStyles.subtitle, { color: colors.grey }]}>
          You were marked as absent for this job. Contact the employer if you arrived late.
        </Text>
        {renderGuideLink()}
      </View>
    );
  }

  // 2. Work Completed
  if (sessionStatus === "completed") {
    return (
      <View style={statusStyles.container}>
        <View
          style={[
            statusStyles.iconContainer,
            { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
          ]}
        >
          <Ionicons
            name="checkmark-done-circle"
            size={60}
            color={colors.darkGreen || "#10B981"}
          />
        </View>
        <View
          style={[
            statusStyles.badge,
            { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
          ]}
        >
          <Text
            style={[
              statusStyles.badgeText,
              { color: colors.darkGreen || "#10B981" },
            ]}
          >
            Work Completed
          </Text>
        </View>
        <Text style={[statusStyles.title, { color: colors.black }]}>
          Waiting for Review
        </Text>
        <Text style={[statusStyles.subtitle, { color: colors.grey }]}>
          You have marked this work as completed. The employer will review and rate your work shortly.
        </Text>
        {renderGuideLink()}
      </View>
    );
  }

  // 3. Ready to Arrive (Pending Arrival)
  if (
    arrivalStatus === "pending" &&
    sessionStatus !== "active" &&
    sessionStatus !== "paused"
  ) {
    return (
      <View style={statusStyles.container}>
        <View
          style={[
            statusStyles.iconContainer,
            { backgroundColor: (colors.orange || "#F59E0B") + "18" },
          ]}
        >
          <Ionicons
            name="location-outline"
            size={60}
            color={colors.orange || "#F59E0B"}
          />
        </View>
        <View
          style={[
            statusStyles.badge,
            { backgroundColor: (colors.orange || "#F59E0B") + "18" },
          ]}
        >
          <Text
            style={[
              statusStyles.badgeText,
              { color: colors.orange || "#D97706" },
            ]}
          >
            Ready to Arrive
          </Text>
        </View>
        <Text style={[statusStyles.title, { color: colors.black }]}>
          Confirm When You Reach the Site
        </Text>
        <Text style={[statusStyles.subtitle, { color: colors.grey }]}>
          Tap Reached Location once you arrive at the job address. Your work will start automatically after employer confirmation.
        </Text>

        {onMarkArrival && (
          <TouchableOpacity
            style={[
              statusStyles.primaryButton,
              { backgroundColor: colors.primary },
              arrivalLoading && { opacity: 0.7 },
            ]}
            onPress={onMarkArrival}
            disabled={arrivalLoading}
            activeOpacity={0.85}
          >
            {arrivalLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="location" size={20} color="#FFFFFF" />
                <Text style={statusStyles.primaryButtonText}>
                  Reached Location
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <View
          style={[
            statusStyles.infoCard,
            { backgroundColor: colors.white, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={colors.grey}
          />
          <Text style={[statusStyles.infoText, { color: colors.grey }]}>
            Please make sure you are within 500m of the job location before tapping Reached Location.
          </Text>
        </View>
        {renderGuideLink()}
      </View>
    );
  }

  // 4. Waiting for Employer Confirmation
  if (
    arrivalStatus === "arrived" &&
    !canStartWork &&
    sessionStatus !== "active" &&
    sessionStatus !== "paused"
  ) {
    return (
      <View style={statusStyles.container}>
        <View
          style={[
            statusStyles.iconContainer,
            { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
          ]}
        >
          <ActivityIndicator
            size={48}
            color={colors.darkGreen || "#10B981"}
          />
        </View>
        <View
          style={[
            statusStyles.badge,
            { backgroundColor: (colors.orange || "#F59E0B") + "18" },
          ]}
        >
          <Text
            style={[
              statusStyles.badgeText,
              { color: colors.orange || "#D97706" },
            ]}
          >
            Arrival Submitted
          </Text>
        </View>
        <Text style={[statusStyles.title, { color: colors.black }]}>
          Waiting for Employer Confirmation
        </Text>
        <Text style={[statusStyles.subtitle, { color: colors.grey }]}>
          Your employer has been notified of your arrival. Your work session will start automatically as soon as they confirm.
        </Text>
        <View
          style={[
            statusStyles.infoCard,
            {
              backgroundColor: (colors.darkGreen || "#10B981") + "14",
              borderColor: (colors.darkGreen || "#10B981") + "35",
            },
          ]}
        >
          <Ionicons
            name="time-outline"
            size={20}
            color={colors.darkGreen || "#10B981"}
          />
          <Text
            style={[
              statusStyles.infoText,
              { color: colors.darkGreen || "#059669" },
            ]}
          >
            No further action is needed right now — this screen updates automatically.
          </Text>
        </View>
        {renderGuideLink()}
      </View>
    );
  }

  // 5. Legacy fallback: verified + not_started (from pre-redesign app sessions)
  if (sessionStatus === "not_started" && (canStartWork || arrivalStatus === "verified")) {
    return (
      <View style={statusStyles.container}>
        <View
          style={[
            statusStyles.iconContainer,
            { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
          ]}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={60}
            color={colors.darkGreen || "#10B981"}
          />
        </View>
        <View
          style={[
            statusStyles.badge,
            { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
          ]}
        >
          <Text
            style={[
              statusStyles.badgeText,
              { color: colors.darkGreen || "#10B981" },
            ]}
          >
            Arrival Confirmed
          </Text>
        </View>
        <Text style={[statusStyles.title, { color: colors.black }]}>
          Ready to Begin Work
        </Text>
        <Text style={[statusStyles.subtitle, { color: colors.grey }]}>
          Your arrival is confirmed. Tap below to begin your active work session.
        </Text>
        <TouchableOpacity
          style={[
            statusStyles.primaryButton,
            { backgroundColor: colors.primary },
            actionLoading && { opacity: 0.7 },
          ]}
          onPress={onStart}
          disabled={actionLoading}
          activeOpacity={0.85}
        >
          {actionLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="play-circle-outline" size={20} color="#FFFFFF" />
              <Text style={statusStyles.primaryButtonText}>Begin Work</Text>
            </>
          )}
        </TouchableOpacity>
        {renderGuideLink()}
      </View>
    );
  }

  // 6. Work in Progress (active or legacy paused)
  const startedLabel = formatStartedTime(startedAt);

  return (
    <View style={statusStyles.container}>
      <View
        style={[
          statusStyles.iconContainer,
          { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
        ]}
      >
        <Ionicons
          name="briefcase-outline"
          size={60}
          color={colors.darkGreen || "#10B981"}
        />
      </View>

      <View
        style={[
          statusStyles.badge,
          { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
        ]}
      >
        <Text
          style={[
            statusStyles.badgeText,
            { color: colors.darkGreen || "#10B981" },
          ]}
        >
          Work in Progress
        </Text>
      </View>

      <Text style={[statusStyles.title, { color: colors.black }]}>
        Your Work Has Started
      </Text>

      <Text style={[statusStyles.subtitle, { color: colors.grey }]}>
        {startedLabel
          ? `Started at ${startedLabel}. Complete your assigned tasks, then tap Mark Work Completed.`
          : "Complete your assigned tasks, then tap Mark Work Completed when finished."}
      </Text>

      {!isOnline && (
        <View
          style={[
            statusStyles.infoCard,
            {
              backgroundColor: (colors.orange || "#F59E0B") + "14",
              borderColor: (colors.orange || "#F59E0B") + "40",
              marginBottom: 16,
            },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={20}
            color={colors.orange || "#D97706"}
          />
          <Text style={[statusStyles.infoText, { color: colors.black }]}>
            You appear to be offline. Reconnect to internet to mark work completed.
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[
          statusStyles.primaryButton,
          { backgroundColor: colors.darkGreen || "#10B981" },
          actionLoading && { opacity: 0.7 },
        ]}
        onPress={onComplete}
        disabled={actionLoading}
        activeOpacity={0.85}
      >
        {actionLoading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="checkmark-done-outline" size={22} color="#FFFFFF" />
            <Text style={statusStyles.primaryButtonText}>
              Mark Work Completed
            </Text>
          </>
        )}
      </TouchableOpacity>

      <View
        style={[
          statusStyles.infoCard,
          { backgroundColor: colors.white, borderColor: colors.border },
        ]}
      >
        <Ionicons
          name="shield-checkmark-outline"
          size={20}
          color={colors.grey}
        />
        <Text style={[statusStyles.infoText, { color: colors.grey }]}>
          Only mark the work as completed after finishing your assigned work at the job location.
        </Text>
      </View>

      {renderGuideLink()}
    </View>
  );
};

const statusStyles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
  },
  iconContainer: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  badge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "700",
  },
  title: {
    fontSize: 21,
    fontWeight: "700",
    marginBottom: 10,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14.5,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 22,
    paddingHorizontal: 8,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    paddingHorizontal: 26,
    borderRadius: 14,
    marginBottom: 18,
    gap: 8,
    width: "100%",
    maxWidth: 340,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    width: "100%",
  },
  infoText: {
    fontSize: 13,
    marginLeft: 10,
    flex: 1,
    lineHeight: 18,
  },
  guideButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 18,
    gap: 6,
  },
  guideButtonText: {
    fontSize: 13.5,
    fontWeight: "600",
  },
});

export default WorkerTimerView;
