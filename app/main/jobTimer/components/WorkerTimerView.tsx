/**
 * WorkerTimerView Component
 *
 * Complete worker view with timer, stats, and action buttons.
 * Supports arrival-based verification states.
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
import TimerDisplay from "./TimerDisplay";
import SyncIndicator from "./SyncIndicator";
import SessionStats from "./SessionStats";
import ActionButtons from "./ActionButtons";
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
  arrivalLoading?: boolean;
  colors: any;
  styles: any; // Parent styles
}

const WorkerTimerView: React.FC<WorkerTimerViewProps> = ({
  session,
  displayTime,
  isOnline,
  lastSyncTime,
  queueSize,
  actionLoading,
  onStart,
  onPause,
  onResume,
  onComplete,
  onMarkArrival,
  arrivalLoading = false,
  colors,
  styles,
}) => {
  const sessionStatus = session?.session?.status || null;
  const arrivalStatus = (session?.session as any)?.arrivalStatus || "pending";
  const canStartWork = (session?.session as any)?.canStartWork || false;

  // Show absent / no-show state
  if (arrivalStatus === "no_show" || (sessionStatus as any) === "no_show") {
    return (
      <View style={arrivalStyles.container}>
        <View
          style={[
            arrivalStyles.iconContainer,
            { backgroundColor: (colors.red || "#EF4444") + "18" },
          ]}
        >
          <Ionicons
            name="close-circle-outline"
            size={64}
            color={colors.red || "#EF4444"}
          />
        </View>
        <Text style={[arrivalStyles.title, { color: colors.red || "#EF4444" }]}>
          Marked as absent
        </Text>
        <Text style={[arrivalStyles.subtitle, { color: colors.grey }]}>
          Contact the employer if you arrived late.
        </Text>
      </View>
    );
  }

  // Show completed state
  if (sessionStatus === "completed") {
    return (
      <View style={arrivalStyles.container}>
        <View
          style={[
            arrivalStyles.iconContainer,
            { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
          ]}
        >
          <Ionicons
            name="checkmark-done-circle"
            size={64}
            color={colors.darkGreen || "#10B981"}
          />
        </View>
        <Text
          style={[
            arrivalStyles.title,
            { color: colors.darkGreen || "#10B981" },
          ]}
        >
          Work Completed
        </Text>
        <Text style={[arrivalStyles.subtitle, { color: colors.grey }]}>
          You have completed your shift for this job.
        </Text>
      </View>
    );
  }

  // Show arrival states before timer
  if (arrivalStatus === "pending") {
    return (
      <View style={arrivalStyles.container}>
        <View
          style={[
            arrivalStyles.iconContainer,
            { backgroundColor: (colors.orange || "#F59E0B") + "18" },
          ]}
        >
          <Ionicons
            name="location-outline"
            size={64}
            color={colors.orange || "#F59E0B"}
          />
        </View>
        <Text style={[arrivalStyles.title, { color: colors.black }]}>
          Mark Your Arrival
        </Text>
        <Text style={[arrivalStyles.subtitle, { color: colors.grey }]}>
          Tap "I Have Arrived" below when you reach the job site so your
          employer can verify your arrival.
        </Text>

        {onMarkArrival && (
          <TouchableOpacity
            style={[
              arrivalStyles.arriveButton,
              { backgroundColor: colors.primary },
              arrivalLoading && { opacity: 0.7 },
            ]}
            onPress={onMarkArrival}
            disabled={arrivalLoading}
            activeOpacity={0.8}
          >
            {arrivalLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="location" size={20} color="#FFFFFF" />
                <Text style={arrivalStyles.arriveButtonText}>
                  I Have Arrived
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <View
          style={[
            arrivalStyles.infoCard,
            {
              backgroundColor: colors.white,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={colors.grey}
          />
          <Text style={[arrivalStyles.infoText, { color: colors.grey }]}>
            You must be within 500m of the job location to mark arrival.
          </Text>
        </View>
      </View>
    );
  }

  if (arrivalStatus === "arrived" && !canStartWork) {
    return (
      <View style={arrivalStyles.container}>
        <View
          style={[
            arrivalStyles.iconContainer,
            { backgroundColor: (colors.darkGreen || "#10B981") + "18" },
          ]}
        >
          <ActivityIndicator
            size={64}
            color={colors.darkGreen || "#10B981"}
          />
        </View>
        <Text
          style={[
            arrivalStyles.title,
            { color: colors.darkGreen || "#10B981" },
          ]}
        >
          Arrival Marked
        </Text>
        <Text style={[arrivalStyles.subtitle, { color: colors.grey }]}>
          Waiting for your employer to approve your arrival. You'll be notified
          once approved.
        </Text>
        <View
          style={[
            arrivalStyles.infoCard,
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
              arrivalStyles.infoText,
              { color: colors.darkGreen || "#059669" },
            ]}
          >
            Your employer has been notified of your arrival. Please wait.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <>
      {/* Ready to start banner */}
      {(!sessionStatus || sessionStatus === "not_started") && (
        <View
          style={{
            backgroundColor: (colors.darkGreen || "#10B981") + "18",
            borderRadius: 12,
            padding: 12,
            marginHorizontal: 20,
            marginBottom: 16,
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderColor: (colors.darkGreen || "#10B981") + "40",
          }}
        >
          <Ionicons
            name="checkmark-circle"
            size={20}
            color={colors.darkGreen || "#059669"}
            style={{ marginRight: 8 }}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "700",
                color: colors.darkGreen || "#065F46",
              }}
            >
              Verified / Ready to start
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.black,
                opacity: 0.8,
                marginTop: 2,
              }}
            >
              Tap "Start Work" below when you begin your shift.
            </Text>
          </View>
        </View>
      )}

      {/* Timer Display */}
      <TimerDisplay
        time={displayTime}
        status={sessionStatus || "not_started"}
        colors={colors}
      />

      {/* Sync Status */}
      <SyncIndicator
        lastSyncTime={lastSyncTime}
        isSyncing={actionLoading}
        isOnline={isOnline}
        queueSize={queueSize}
        colors={colors}
      />

      {/* Session Stats */}
      {session && (
        <SessionStats
          totalWorkedSeconds={session.session.totalWorkedSeconds || 0}
          status={session.session.status}
          targetHours={session.session.targetHours}
          colors={colors}
        />
      )}

      {/* Action Buttons */}
      <ActionButtons
        sessionStatus={sessionStatus}
        loading={actionLoading}
        disabled={!isOnline && queueSize > 5} // Prevent too many queued actions
        onStart={onStart}
        onPause={onPause}
        onResume={onResume}
        onComplete={onComplete}
        colors={colors}
        styles={styles}
      />

      {/* Instructions - Only show when not started */}
      {(!sessionStatus || sessionStatus === "not_started") && (
        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>How it works</Text>
          <Text style={styles.instructionsText}>
            • Step 1: Mark your arrival when at the job site
          </Text>
          <Text style={styles.instructionsText}>
            • Step 2: Wait for employer verification
          </Text>
          <Text style={styles.instructionsText}>
            • Step 3: Start your work session below
          </Text>
        </View>
      )}
    </>
  );
};

const arrivalStyles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 12,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  arriveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginBottom: 20,
    gap: 8,
    minWidth: 200,
  },
  arriveButtonText: {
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
    marginTop: 8,
  },
  infoText: {
    fontSize: 13,
    marginLeft: 10,
    flex: 1,
    lineHeight: 18,
  },
});

export default WorkerTimerView;
