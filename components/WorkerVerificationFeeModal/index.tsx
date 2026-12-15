import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import Toast from "react-native-toast-message";
import { useTheme } from "../../contexts/ThemeContext";
import { ThemeColors } from "../../constants/Colors";
import {
  createVerificationFeeOrder,
  verifyVerificationFeePayment,
} from "../../services/api/aadhaarApi";

interface WorkerVerificationFeeModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const API_BASE = (process.env.EXPO_PUBLIC_API_URL || "https://api.zoopol.com/api").replace(
  /\/$/,
  ""
);
const FEE_CALLBACK_URL = `${API_BASE}/verification/aadhaar/fee/callback`;
const FEE_CALLBACK_SCHEME = "zoopol://verification-fee-callback";

export const WorkerVerificationFeeModal: React.FC<WorkerVerificationFeeModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const { colors, theme } = useTheme();
  const isDark = theme === "dark";
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [paymentSucceeded, setPaymentSucceeded] = useState(false);

  const handlePayFee = async () => {
    try {
      setLoading(true);

      const response = await createVerificationFeeOrder(FEE_CALLBACK_URL);
      if (!response.success || !response.data) {
        throw new Error(response.data?.message || "Failed to initiate verification payment");
      }

      const { alreadyPaid, orderId, paymentSessionId, environment } = response.data;

      if (alreadyPaid) {
        Toast.show({
          type: "success",
          text1: "Already Verified",
          text2: "Your verification fee has already been paid!",
        });
        setLoading(false);
        onSuccess();
        return;
      }

      if (!orderId || !paymentSessionId) {
        throw new Error("Invalid order response from payment server");
      }

      // Cashfree Hosted Checkout Web Bridge:
      // Loads Cashfree v3 JS SDK with paymentSessionId inside a secure mobile browser session
      const checkoutUrl = `${API_BASE}/verification/aadhaar/fee/pay?session_id=${encodeURIComponent(
        paymentSessionId
      )}&env=${encodeURIComponent(environment || "production")}`;

      const result = await WebBrowser.openAuthSessionAsync(
        checkoutUrl,
        FEE_CALLBACK_SCHEME
      );

      setLoading(false);

      // Always verify with backend when browser closes (covers deep-link redirect,
      // Android UPI app switch returns, or manual browser dismiss after paying)
      setVerifying(true);
      const verifyRes = await verifyVerificationFeePayment(orderId);
      setVerifying(false);

      if (verifyRes.success && verifyRes.data.isPaid) {
        Toast.show({
          type: "success",
          text1: "Payment Successful",
          text2: "₹60 verification fee received!",
        });
        setPaymentSucceeded(true);
      } else if (result.type === "cancel") {
        Toast.show({
          type: "info",
          text1: "Payment Cancelled",
          text2: "You can complete the verification payment whenever you are ready.",
        });
      } else {
        Toast.show({
          type: "info",
          text1: "Payment Status",
          text2: verifyRes.data?.message || "Payment not completed yet. Please try again.",
        });
      }
    } catch (error: any) {
      setLoading(false);
      setVerifying(false);
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.error?.message ||
        error?.message ||
        "Failed to process verification fee";
      Toast.show({ type: "error", text1: "Payment Error", text2: msg });
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header Handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          {/* Close Button */}
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            disabled={loading || verifying}
          >
            <Ionicons name="close" size={22} color={isDark ? "#CBD5E1" : "#64748B"} />
          </TouchableOpacity>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {paymentSucceeded ? (
              <>
                <View style={[styles.iconCircle, styles.successIconCircle]}>
                  <Ionicons name="checkmark-circle" size={44} color="#10B981" />
                </View>

                <Text style={styles.title}>Payment Successful!</Text>
                <Text style={styles.subtitle}>
                  Your one-time ₹60 verification fee has been received. Next, we will run an automated court & criminal background check using your verified Aadhaar details.
                </Text>

                <View style={styles.priceCard}>
                  <View style={styles.priceRow}>
                    <View>
                      <Text style={styles.priceLabel}>Status</Text>
                      <Text style={styles.priceSub}>One-time platform fee</Text>
                    </View>
                    <View style={[styles.priceTag, { backgroundColor: "#10B981" }]}>
                      <Text style={[styles.priceAmount, { fontSize: 15 }]}>PAID ₹60</Text>
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.payButton}
                  onPress={() => {
                    setPaymentSucceeded(false);
                    onSuccess();
                  }}
                  activeOpacity={0.85}
                >
                  <View style={styles.payButtonContent}>
                    <Ionicons name="shield-checkmark-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.payButtonText}>Start Background Check</Text>
                  </View>
                </TouchableOpacity>
              </>
            ) : (
              <>
            {/* Shield Icon Badge */}
            <View style={styles.iconCircle}>
              <Ionicons name="shield-checkmark" size={38} color={colors.primary || "#4F46E5"} />
            </View>

            <Text style={styles.title}>Worker Verification & Safety Check</Text>

            <Text style={styles.subtitle}>
              To maintain the highest level of trust and safety across the Zoopol
              network, all workers complete an official identity and background
              verification check before their first job application.
            </Text>

            {/* Price Highlight Card */}
            <View style={styles.priceCard}>
              <View style={styles.priceRow}>
                <View>
                  <Text style={styles.priceLabel}>One-time Processing Fee</Text>
                  <Text style={styles.priceSub}>Lifetime worker access</Text>
                </View>
                <View style={styles.priceTag}>
                  <Text style={styles.priceAmount}>₹60</Text>
                </View>
              </View>
            </View>

            {/* Feature Perks */}
            <View style={styles.perksList}>
              <View style={styles.perkItem}>
                <View style={styles.perkIcon}>
                  <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                </View>
                <View style={styles.perkTextContainer}>
                  <Text style={styles.perkTitle}>Apply to Unlimited Jobs</Text>
                  <Text style={styles.perkDesc}>
                    Pay once and apply for endless one-day & permanent jobs forever.
                  </Text>
                </View>
              </View>

              <View style={styles.perkItem}>
                <View style={styles.perkIcon}>
                  <Ionicons name="shield-outline" size={20} color="#6366F1" />
                </View>
                <View style={styles.perkTextContainer}>
                  <Text style={styles.perkTitle}>Verified Worker Badge</Text>
                  <Text style={styles.perkDesc}>
                    Get prioritized by employers with a verified background check.
                  </Text>
                </View>
              </View>

              <View style={styles.perkItem}>
                <View style={styles.perkIcon}>
                  <Ionicons name="lock-closed-outline" size={20} color="#F59E0B" />
                </View>
                <View style={styles.perkTextContainer}>
                  <Text style={styles.perkTitle}>Secure Cashfree Gateway</Text>
                  <Text style={styles.perkDesc}>
                    Instant and 100% encrypted payment via UPI, Cards, or Netbanking.
                  </Text>
                </View>
              </View>
            </View>

            {/* Action Buttons */}
            <TouchableOpacity
              style={[
                styles.payButton,
                (loading || verifying) && styles.disabledButton,
              ]}
              onPress={handlePayFee}
              disabled={loading || verifying}
              activeOpacity={0.8}
            >
              {loading || verifying ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={styles.loadingText}>
                    {verifying ? "Verifying Payment..." : "Redirecting to Cashfree..."}
                  </Text>
                </View>
              ) : (
                <View style={styles.payButtonContent}>
                  <Ionicons name="card-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.payButtonText}>Pay ₹60 & Complete Verification</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={loading || verifying}
            >
              <Text style={styles.cancelButtonText}>I'll do this later</Text>
            </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default WorkerVerificationFeeModal;

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: isDark ? "rgba(0, 0, 0, 0.78)" : "rgba(15, 23, 42, 0.65)",
      justifyContent: "flex-end",
    },
    modalContainer: {
      backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: "90%",
      paddingBottom: 24,
      borderTopWidth: isDark ? 1 : 0,
      borderColor: isDark ? "#374151" : "transparent",
    },
    handleContainer: {
      alignItems: "center",
      paddingVertical: 10,
    },
    handle: {
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? "#4B5563" : "#CBD5E1",
    },
    closeBtn: {
      position: "absolute",
      top: 14,
      right: 18,
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: isDark ? "#374151" : "#F1F5F9",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    },
    scrollContent: {
      paddingHorizontal: 22,
      paddingTop: 8,
      paddingBottom: 20,
      alignItems: "center",
    },
    iconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: isDark ? "rgba(99, 102, 241, 0.18)" : "#EEF2FF",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
      marginTop: 4,
      borderWidth: 2,
      borderColor: isDark ? "rgba(129, 140, 248, 0.35)" : "#E0E7FF",
    },
    successIconCircle: {
      backgroundColor: isDark ? "rgba(16, 185, 129, 0.18)" : "#ECFDF5",
      borderColor: isDark ? "rgba(52, 211, 153, 0.4)" : "#A7F3D0",
    },
    title: {
      fontSize: 20,
      fontWeight: "800",
      color: isDark ? "#F9FAFB" : "#0F172A",
      textAlign: "center",
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 14,
      color: isDark ? "#D1D5DB" : "#475569",
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 20,
      paddingHorizontal: 8,
    },
    priceCard: {
      width: "100%",
      backgroundColor: isDark ? "#111827" : "#F8FAFC",
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: isDark ? "#374151" : "#E2E8F0",
      padding: 16,
      marginBottom: 20,
    },
    priceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    priceLabel: {
      fontSize: 15,
      fontWeight: "700",
      color: isDark ? "#F3F4F6" : "#1E293B",
    },
    priceSub: {
      fontSize: 12,
      color: isDark ? "#9CA3AF" : "#64748B",
      marginTop: 2,
    },
    priceTag: {
      backgroundColor: colors.primary || "#4F46E5",
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 12,
    },
    priceAmount: {
      fontSize: 20,
      fontWeight: "900",
      color: "#FFFFFF",
    },
    perksList: {
      width: "100%",
      marginBottom: 22,
      gap: 14,
    },
    perkItem: {
      flexDirection: "row",
      alignItems: "flex-start",
    },
    perkIcon: {
      marginRight: 12,
      marginTop: 2,
    },
    perkTextContainer: {
      flex: 1,
    },
    perkTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: isDark ? "#F3F4F6" : "#1E293B",
    },
    perkDesc: {
      fontSize: 12.5,
      color: isDark ? "#9CA3AF" : "#64748B",
      marginTop: 2,
      lineHeight: 17,
    },
    payButton: {
      width: "100%",
      backgroundColor: colors.primary || "#4F46E5",
      borderRadius: 14,
      paddingVertical: 15,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: colors.primary || "#4F46E5",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.35 : 0.25,
      shadowRadius: 8,
      elevation: 4,
      marginBottom: 10,
    },
    disabledButton: {
      opacity: 0.65,
    },
    payButtonContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    payButtonText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "700",
    },
    loadingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    loadingText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "600",
    },
    cancelButton: {
      paddingVertical: 10,
    },
    cancelButtonText: {
      color: isDark ? "#9CA3AF" : "#64748B",
      fontSize: 14,
      fontWeight: "500",
    },
  });
