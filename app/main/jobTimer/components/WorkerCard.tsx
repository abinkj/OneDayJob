import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatDuration } from "../../../../services/api";
import { Image } from "expo-image";
import Images from "../../../../utilities/images";

interface Worker {
  id: string;
  name: string;
  email: string;
  profilePicture?: string;
  profilePictureUrl?: string;
  status: "active" | "paused" | "completed" | "not_started" | "no_show";
  timeSpent: number;
  hasRated?: boolean;
  rating?: number;
  reviewComment?: string | null;
  arrivalStatus?: string;
  isVerified?: boolean;
}

interface WorkerCardProps {
  worker: Worker;
  onRate?: (worker: Worker) => void;
  onViewReview?: (worker: Worker) => void;
  onMarkNoShow?: (worker: Worker) => void;
  onApproveArrival?: (worker: Worker) => void;
  approvingWorkerId?: string | null;
  colors: any;
}

const WorkerCard: React.FC<WorkerCardProps> = React.memo(
  ({
    worker,
    onRate,
    onViewReview,
    onMarkNoShow,
    onApproveArrival,
    approvingWorkerId,
    colors,
  }) => {
    const getStatusConfig = () => {
      switch (worker.status) {
        case "active":
        case "paused":
          return {
            bg: (colors.darkGreen || "#2E7D32") + "18",
            text: colors.darkGreen || "#2E7D32",
            label: "Work in Progress",
          };
        case "completed":
          return {
            bg: (colors.tabBlue || "#1976D2") + "18",
            text: colors.tabBlue || "#1976D2",
            label: worker.hasRated ? "Rated" : "Completed",
          };
        case "no_show":
          return {
            bg: (colors.red || "#DC2626") + "18",
            text: colors.red || "#DC2626",
            label: "No-Show",
          };
        default:
          if (worker.arrivalStatus === "verified" || worker.isVerified) {
            return {
              bg: (colors.darkGreen || "#2E7D32") + "18",
              text: colors.darkGreen || "#2E7D32",
              label: "Arrival Confirmed",
            };
          }
          if (worker.arrivalStatus === "arrived") {
            return {
              bg: (colors.orange || "#D97706") + "18",
              text: colors.orange || "#D97706",
              label: "Waiting Confirmation",
            };
          }
          return {
            bg: colors.border || "#EEEEEE",
            text: colors.grey || "#757575",
            label: "Waiting Arrival",
          };
      }
    };

    const statusConfig = getStatusConfig();

    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.white,
            borderColor: colors.border,
            borderWidth: 1,
          },
        ]}
      >
        <View style={styles.header}>
          <Image
            key={`worker-${worker.id}-${worker.profilePictureUrl || worker.profilePicture || "default"}`}
            source={
              worker.profilePictureUrl &&
              typeof worker.profilePictureUrl === "string" &&
              worker.profilePictureUrl.startsWith("http")
                ? { uri: worker.profilePictureUrl }
                : worker.profilePicture &&
                    typeof worker.profilePicture === "string" &&
                    worker.profilePicture.startsWith("http")
                  ? { uri: worker.profilePicture }
                  : Images.profile.profileImage // Fallback to local asset
            }
            style={[
              styles.avatar,
              { borderColor: colors.border || "rgba(0,0,0,0.1)" },
            ]}
            placeholder={Images.profile.profileImage}
            placeholderContentFit="cover"
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={300}
            onError={(error) => {
              console.log("WorkerCard image error:", error);
            }}
          />

          <View style={styles.info}>
            <Text
              style={[styles.name, { color: colors.black }]}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {worker.name}
            </Text>
          </View>

          <View
            style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}
          >
            <Text
              style={[styles.statusText, { color: statusConfig.text }]}
              numberOfLines={1}
            >
              {statusConfig.label}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.divider,
            { backgroundColor: colors.border || "rgba(0,0,0,0.05)" },
          ]}
        />

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="time-outline" size={18} color={colors.grey} />
            <Text style={[styles.statLabel, { color: colors.grey }]}>
              Time:
            </Text>
            <Text style={[styles.statValue, { color: colors.black }]}>
              {formatDuration(worker.timeSpent || 0)}
            </Text>
          </View>

          {worker.status === "active" && (
            <View style={styles.activeIndicator}>
              <ActivityIndicator size="small" color={colors.darkGreen} />
            </View>
          )}
        </View>

        {/* Rating Section */}
        {worker.status === "completed" && (
          <View
            style={[
              styles.ratingSection,
              { borderTopColor: colors.border || "rgba(0,0,0,0.05)" },
            ]}
          >
            {worker.hasRated ? (
              <TouchableOpacity
                style={styles.ratedContainer}
                onPress={() => onViewReview?.(worker)}
                disabled={!onViewReview}
              >
                <Ionicons name="star" size={18} color="#FFD700" />
                <Text style={[styles.ratedText, { color: colors.black }]}>
                  Rated {worker.rating}/5 {onViewReview ? "• View Review" : ""}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.rateButton, { backgroundColor: colors.primary }]}
                onPress={() => onRate?.(worker)}
              >
                <Ionicons name="star-outline" size={16} color={colors.white} />
                <Text style={[styles.rateButtonText, { color: colors.white }]}>
                  Rate Worker
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Inline Approve Arrival Action */}
        {worker.status === "not_started" &&
          worker.arrivalStatus === "arrived" &&
          onApproveArrival && (
            <View
              style={[
                styles.ratingSection,
                { borderTopColor: colors.border || "rgba(0,0,0,0.05)" },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.rateButton,
                  {
                    backgroundColor: colors.darkGreen || "#10B981",
                    opacity: approvingWorkerId === worker.id ? 0.7 : 1,
                  },
                ]}
                onPress={() => onApproveArrival(worker)}
                disabled={approvingWorkerId === worker.id}
              >
                {approvingWorkerId === worker.id ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color="#FFFFFF"
                    />
                    <Text
                      style={[
                        styles.rateButtonText,
                        { color: "#FFFFFF", marginLeft: 6 },
                      ]}
                    >
                      Confirm Arrival
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

        {/* Mark No-Show Action */}
        {worker.status === "not_started" && onMarkNoShow && (
          <View
            style={[
              styles.ratingSection,
              { borderTopColor: colors.border || "rgba(0,0,0,0.05)" },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.rateButton,
                {
                  backgroundColor: (colors.red || "#DC2626") + "14",
                  borderWidth: 1,
                  borderColor: (colors.red || "#DC2626") + "50",
                },
              ]}
              onPress={() => onMarkNoShow(worker)}
            >
              <Ionicons
                name="person-remove-outline"
                size={16}
                color={colors.red || "#DC2626"}
              />
              <Text
                style={[
                  styles.rateButtonText,
                  { color: colors.red || "#DC2626", marginLeft: 6 },
                ]}
              >
                Mark as Absent / No-Show
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 4,
    borderWidth: 1,
  },
  info: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  name: {
    fontSize: 15.5,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    flexShrink: 0,
    maxWidth: "46%",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  divider: {
    height: 1,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  statLabel: {
    fontSize: 14,
    marginLeft: 6,
    marginRight: 6,
    fontWeight: "500",
  },
  statValue: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  activeIndicator: {
    flexDirection: "row",
    alignItems: "center",
  },
  ratingSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  ratedContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  ratedText: {
    marginLeft: 8,
    fontWeight: "600",
    fontSize: 14,
  },
  rateButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  rateButtonText: {
    fontWeight: "600",
    fontSize: 13,
    marginLeft: 6,
  },
});

export default WorkerCard;
