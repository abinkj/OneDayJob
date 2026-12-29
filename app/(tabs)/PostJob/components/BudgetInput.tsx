import React from "react";
import { View, Text, TextInput, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ThemeColors } from "../../../../constants/Colors";

interface BudgetInputProps {
  budget: string | null;
  setBudget: (value: string) => void;
  styles: any;
  colors: ThemeColors;
  isPermanent?: boolean;
}

const ONE_DAY_PRESETS = [300, 500, 800, 1000, 1500, 2000];
const PERMANENT_PRESETS = [8000, 10000, 12000, 15000, 20000];

const BudgetInput: React.FC<BudgetInputProps> = ({
  budget,
  setBudget,
  styles,
  colors,
  isPermanent = false,
}) => {
  const minAmount = isPermanent ? 5000 : 300;
  const presets = isPermanent ? PERMANENT_PRESETS : ONE_DAY_PRESETS;

  const numericBudget = budget ? parseFloat(budget) : null;
  const isBelowMin =
    numericBudget !== null && !isNaN(numericBudget) && numericBudget < minAmount;

  const formatPresetText = (amt: number) => {
    if (amt >= 1000) {
      return `₹${amt.toLocaleString("en-IN")}`;
    }
    return `₹${amt}`;
  };

  return (
    <View style={styles.stepContainer}>
      <Text style={styles.sectionTitle}>
        {isPermanent ? "Enter Monthly Salary Budget" : "Enter Your Budget"}
      </Text>

      {/* Info card */}
      <View style={styles.switchCard}>
        <View style={styles.switchHeader}>
          <View style={styles.switchTitleContainer}>
            <View style={styles.switchTitleRow}>
              <Text style={styles.switchLabel}>
                {isPermanent
                  ? "Monthly Salary Per Person"
                  : "Budget Per Person"}
              </Text>
              <View
                style={[
                  styles.optionalBadge,
                  isPermanent && { backgroundColor: "rgba(99, 102, 241, 0.12)" },
                ]}
              >
                <Text
                  style={[
                    styles.optionalBadgeText,
                    isPermanent && { color: "#6366F1", fontWeight: "700" },
                  ]}
                >
                  Min ₹{minAmount.toLocaleString("en-IN")}{isPermanent ? " / mo" : ""}
                </Text>
              </View>
            </View>
            <Text style={styles.switchSubtitle}>
              {isPermanent
                ? "Monthly salary offered per worker. Monthly wages are paid directly to your staff after the trial."
                : "The budget amount is per person. For multiple vacancies, total payment is calculated accordingly."}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.premiumBudgetContainer}>
        {/* Budget Input */}
        <View
          style={[
            styles.budgetWrapper,
            isBelowMin && { borderBottomColor: colors.red },
          ]}
        >
          <Text
            style={[
              styles.currencyPrefix,
              isBelowMin && { color: colors.red },
            ]}
          >
            ₹
          </Text>
          <TextInput
            style={[
              styles.budgetInput,
              isBelowMin && { color: colors.red },
            ]}
            value={budget ?? ""}
            onChangeText={setBudget}
            placeholder={String(minAmount)}
            placeholderTextColor={colors.grey}
            keyboardType="number-pad"
            inputMode="decimal"
            maxLength={8}
            autoFocus={true}
            autoCorrect={false}
            autoCapitalize="none"
          />
          {isPermanent && (
            <Text
              style={{
                fontSize: 16,
                fontWeight: "600",
                color: colors.grey || "#64748B",
                marginLeft: 4,
                marginBottom: 6,
                alignSelf: "flex-end",
              }}
            >
              / month
            </Text>
          )}
        </View>

        {/* Real-time validation warning */}
        {isBelowMin && (
          <Text style={styles.budgetErrorText}>
            {isPermanent
              ? `Monthly salary must be at least ₹${minAmount.toLocaleString("en-IN")}`
              : `Amount must be at least ₹${minAmount}`}
          </Text>
        )}

        {/* Quick Amount Suggestion Cards */}
        <View style={styles.quickAmountSection}>
          <Text style={styles.quickAmountTitle}>Quick Select Amount</Text>
          <View style={styles.quickAmountGrid}>
            {presets.map((amt) => {
              const isSelected = budget === String(amt);
              return (
                <TouchableOpacity
                  key={amt}
                  style={[
                    styles.quickAmountCard,
                    isSelected && styles.quickAmountCardActive,
                    isPermanent && isSelected && { borderColor: "#6366F1", backgroundColor: "rgba(99, 102, 241, 0.08)" },
                  ]}
                  onPress={() => setBudget(String(amt))}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.quickAmountText,
                      isSelected && styles.quickAmountTextActive,
                      isPermanent && isSelected && { color: "#6366F1", fontWeight: "700" },
                    ]}
                  >
                    {formatPresetText(amt)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Fair Pay & Dispute Prevention Disclaimer */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            backgroundColor: colors.lightOrange || "rgba(245, 158, 11, 0.1)",
            borderWidth: 1,
            borderColor: colors.orange || "#F59E0B",
            borderRadius: 12,
            padding: 12,
            marginTop: 16,
            gap: 10,
          }}
        >
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={colors.orange || "#D97706"}
            style={{ marginTop: 1 }}
          />
          <Text
            style={{
              flex: 1,
              fontSize: 12.5,
              lineHeight: 18,
              color: colors.subGrey || colors.black,
            }}
          >
            <Text style={{ fontWeight: "700", color: colors.black }}>
              Fair Pay Notice:{" "}
            </Text>
            Please ensure the offered pay is fair and reasonable for the expected workload and hours. Clear, fair compensation helps attract reliable workers and prevents payment disputes.
          </Text>
        </View>
      </View>
    </View>
  );
};

export default React.memo(BudgetInput);
