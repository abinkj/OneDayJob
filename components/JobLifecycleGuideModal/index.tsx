import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../contexts/ThemeContext";

export interface JobLifecycleGuideModalProps {
  visible: boolean;
  role: "worker" | "employer";
  jobType?: "one_day" | "permanent";
  onGotIt: () => void;
  onDontShowAgain: () => void;
}

interface GuideContent {
  title: string;
  subtitle: string;
  steps: string[];
  notice: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const getGuideContent = (
  role: "worker" | "employer",
  jobType: "one_day" | "permanent"
): GuideContent => {
  if (jobType === "permanent") {
    if (role === "worker") {
      return {
        title: "How your permanent placement works",
        subtitle: "Follow these steps for your Day 1 reporting and 7-day trial.",
        icon: "briefcase-outline",
        steps: [
          "Report to the workplace on your scheduled joining date.",
          "Tap Reached Location when you arrive at the workplace.",
          "Wait for the employer to confirm your Day 1 reporting.",
          "Your 7-day placement trial begins automatically after confirmation.",
          "Complete your 7-day trial period — no daily work timer is needed.",
        ],
        notice:
          "Confirm your arrival only when you are physically at the workplace on your joining date.",
      };
    }

    return {
      title: "How permanent hiring works",
      subtitle: "Manage Day 1 reporting and the 7-day trial period.",
      icon: "business-outline",
      steps: [
        "Review and select the best candidate for your permanent role.",
        "Wait for the candidate to report on Day 1 and mark arrival.",
        "Confirm their Day 1 arrival to start the 7-day placement trial.",
        "No daily timer is required during the 7-day trial period.",
        "After 7 days, submit your placement review and rating.",
      ],
      notice:
        "Confirm Day 1 arrival only when the candidate has physically reported for work.",
    };
  }

  if (role === "worker") {
    return {
      title: "How to complete your job",
      subtitle: "Simple steps from reaching the site to finishing your work.",
      icon: "checkmark-circle-outline",
      steps: [
        "Reach the location specified by the employer.",
        "Tap Reached Location when you arrive.",
        "Wait for the employer to confirm your arrival.",
        "Your work session will start automatically after approval.",
        "Complete the assigned work.",
        "Tap Mark Work Completed when you finish.",
        "Wait for the employer's rating and final closure.",
      ],
      notice:
        "Please make sure you are at the correct job location before confirming your arrival. Only mark the work as completed after finishing your assigned work.",
    };
  }

  return {
    title: "How to manage your workers",
    subtitle: "Track attendance, work progress, and ratings for each worker.",
    icon: "people-outline",
    steps: [
      "Review and accept suitable applicants.",
      "Wait for accepted workers to reach the job location.",
      "Confirm each worker's arrival individually.",
      "Work begins automatically once arrival is confirmed.",
      "Monitor each worker's job status from the active job section.",
      "Review completion notifications.",
      "Rate each worker after they complete their work.",
      "The job closes automatically once all required worker sessions are resolved.",
    ],
    notice:
      "Confirm arrival only when the worker is physically present. Each worker's attendance, completion and rating must be managed individually.",
  };
};

const JobLifecycleGuideModal: React.FC<JobLifecycleGuideModalProps> = ({
  visible,
  role,
  jobType = "one_day",
  onGotIt,
  onDontShowAgain,
}) => {
  const { colors } = useTheme();
  const content = getGuideContent(role, jobType);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onGotIt}
    >
      <SafeAreaView style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.white,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.header}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: colors.primary + "18" },
              ]}
            >
              <Ionicons name={content.icon} size={28} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.black }]}>
              {content.title}
            </Text>
            <Text style={[styles.subtitle, { color: colors.grey }]}>
              {content.subtitle}
            </Text>
          </View>

          <ScrollView
            style={styles.scrollArea}
            showsVerticalScrollIndicator={false}
          >
            {content.steps.map((step, index) => (
              <View key={index} style={styles.stepRow}>
                <View
                  style={[
                    styles.stepNumber,
                    { backgroundColor: colors.primary + "18" },
                  ]}
                >
                  <Text
                    style={[styles.stepNumberText, { color: colors.primary }]}
                  >
                    {index + 1}
                  </Text>
                </View>
                <Text style={[styles.stepText, { color: colors.black }]}>
                  {step}
                </Text>
              </View>
            ))}

            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: (colors.orange || "#F59E0B") + "14",
                  borderColor: (colors.orange || "#F59E0B") + "40",
                },
              ]}
            >
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={colors.orange || "#D97706"}
                style={{ marginRight: 8, marginTop: 1 }}
              />
              <Text style={[styles.noticeText, { color: colors.black }]}>
                {content.notice}
              </Text>
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
              onPress={onDontShowAgain}
              activeOpacity={0.8}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.grey }]}>
                Don't show again
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              onPress={onGotIt}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "86%",
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  header: {
    alignItems: "center",
    marginBottom: 14,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  title: {
    fontSize: 19,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  scrollArea: {
    marginBottom: 16,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    marginTop: 1,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: "700",
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  noticeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 6,
  },
  noticeText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});

export default JobLifecycleGuideModal;
