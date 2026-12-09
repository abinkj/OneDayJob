import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useTranslation } from "react-i18next";
import CustomSwitch from "../../../components/CustomSwich";
import { Image } from "expo-image";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import * as WebBrowser from "expo-web-browser";
import { useDispatch, useSelector } from "react-redux";
// import { Colors } from "../../../constants/Colors";
import { useTheme } from "../../../contexts/ThemeContext";
import { Header } from "../../../components/header";
import { logoutUser } from "../../../utilities/authentication";
import { deleteUser } from "../../../services/api";
import Images from "../../../utilities/images";
import Toast from "react-native-toast-message";
import styles from "./styles";
import strings from "../../../utilities/strings";
import { useAlert } from "../../../components/CustomAlert/AlertProvider";
import { RootState } from "../../../redux/store";
import { getAadhaarStatus } from "../../../services/api/aadhaarApi";
import {
  completeAadhaarVerification,
  completeVerificationFee,
  completeBackgroundCheck,
} from "../../../redux/reducers/authReducers";

interface SettingsItemProps {
  icon: string;
  iconFamily?: "ionicons" | "material";
  title: string;
  subtitle?: string;
  onPress?: () => void;
  showArrow?: boolean;
  rightComponent?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
}

const SettingsItem: React.FC<SettingsItemProps> = ({
  icon,
  iconFamily = "ionicons",
  title,
  subtitle,
  onPress,
  showArrow = true,
  rightComponent,
  danger = false,
  disabled = false,
}) => {
  const IconComponent = iconFamily === "material" ? MaterialIcons : Ionicons;
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      style={[
        styles.settingsItem,
        { borderBottomColor: colors.addressGrey },
        disabled && { opacity: 0.6 },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress || disabled}
    >
      <View style={styles.settingsItemLeft}>
        <View
          style={[
            styles.iconContainer,
            { backgroundColor: danger ? "#FFE5E5" : colors.categoryBox },
            danger && styles.iconContainerDanger,
          ]}
        >
          <IconComponent
            name={icon as any}
            size={22}
            color={danger ? colors.red : colors.blue}
          />
        </View>
        <View style={styles.settingsItemText}>
          <Text
            style={[
              styles.settingsItemTitle,
              { color: danger ? colors.red : colors.black },
            ]}
          >
            {title}
          </Text>
          {subtitle && (
            <Text style={[styles.settingsItemSubtitle, { color: colors.grey }]}>
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      {rightComponent ||
        (showArrow && (
          <Ionicons name="chevron-forward" size={20} color={colors.grey} />
        ))}
    </TouchableOpacity>
  );
};

interface SettingsSectionProps {
  title: string;
  children: React.ReactNode;
}

const SettingsSection: React.FC<SettingsSectionProps> = ({
  title,
  children,
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.grey }]}>{title}</Text>
      <View style={[styles.sectionContent, { backgroundColor: colors.white }]}>
        {children}
      </View>
    </View>
  );
};

const Settings: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const userData = useSelector(
    (state: RootState) => state.authentication.userData
  );

  console.log("user data",userData)

  const isAadhaarVerified = useSelector(
    (state: RootState) =>
      Boolean(state.authentication.userData?.aadhaarVerification?.isVerified)
  );
  const isFeePaid = useSelector(
    (state: RootState) =>
      Boolean(state.authentication.userData?.verificationFeeDetails?.isPaid)
  );
  const backgroundCheck = useSelector(
    (state: RootState) => state.authentication.userData?.backgroundCheck
  );
  const bgStatus = backgroundCheck?.status || "not_started";
  const isFullyVerified = isAadhaarVerified && isFeePaid && bgStatus === "approved";

  const aadhaarDetails = useSelector(
    (state: RootState) =>
      state.authentication.userData?.aadhaarVerification ||
      (state.authentication as any).aadhaarDetails
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getAadhaarStatus()
        .then((res) => {
          if (!active || !res?.success || !res?.data) return;
          if (res.data.isVerified) {
            dispatch(completeAadhaarVerification(res.data));
          }
          if (res.data.verificationFee?.isPaid) {
            dispatch(
              completeVerificationFee({
                isPaid: true,
                amount: res.data.verificationFee.amount || 50,
                paidAt: res.data.verificationFee.paidAt,
              })
            );
          }
          if (res.data.backgroundCheck) {
            dispatch(completeBackgroundCheck(res.data.backgroundCheck));
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [dispatch])
  );

  // Removed: user, isProfileLoading states — userData from Redux is the source of truth
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTogglingTheme, setIsTogglingTheme] = useState(false);

  const { theme, colors, toggleTheme } = useTheme();
  const darkMode = theme === "dark";

  const { showAlert } = useAlert();

  const handleEditProfile = () => {
    if (userData) {
      navigation.navigate("EditProfile", { user: userData }); // pass userData directly
    }
  };

  const handleLogout = () => {
    showAlert({
      type: "warning",
      title: t("settings.logoutAlertTitle"),
      message: t("settings.logoutAlertMessage"),
      buttons: [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("settings.logout"),
          style: "destructive",
          onPress: () => {
            dispatch(logoutUser() as any);
          },
        },
      ],
    });
  };

  const handleDeleteAccount = () => {
    showAlert({
      type: "warning",
      title: t("settings.deleteAlertTitle"),
      message: t("settings.deleteAlertMessage"),
      buttons: [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("settings.deleteAccount"),
          style: "destructive",
          onPress: async () => {
            const userId = userData?.id || userData?._id;
            if (!userId) return;

            try {
              setIsDeleting(true);
              await deleteUser(userId);

              Toast.show({
                type: "success",
                text1: t("settings.deleteSuccessTitle"),
                text2: t("settings.deleteSuccessMessage"),
              });

              dispatch(logoutUser() as any);
            } catch (error: any) {
              console.error("Error deleting account:", error);
              const serverMessage =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                t("settings.deleteErrorMessage");

              Toast.show({
                type: "error",
                text1: t("settings.deleteErrorTitle"),
                text2: serverMessage,
              });
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ],
    });
  };

  const handleToggleTheme = useCallback(
    async (value) => {
      setIsTogglingTheme(true);
      // Use requestAnimationFrame to defer the theme change
      // This prevents UI freeze by allowing the loading state to render first
      requestAnimationFrame(() => {
        setTimeout(() => {
          toggleTheme();
          // Reset loading state after theme has changed
          setTimeout(() => {
            setIsTogglingTheme(false);
          }, 100);
        }, 50);
      });
    },
    [toggleTheme]
  );

  const handleSavedAddresses = useCallback(
    () => navigation.navigate("SavedAddresses"),
    [navigation]
  );
  const handleLanguage = useCallback(
    () => navigation.navigate("Language"),
    [navigation]
  );
  const handleJobPostingHistory = useCallback(
    () => navigation.navigate("JobPostingHistory"),
    [navigation]
  );
  const handleHelpSupport = useCallback(() => {
    WebBrowser.openBrowserAsync(strings.APP_HELP_CENTER);
  }, []);
  const handleTermsConditions = useCallback(() => {
    WebBrowser.openBrowserAsync(strings.APP_TERMS_CONDITIONS);
  }, []);
  const handlePrivacyPolicy = useCallback(() => {
    WebBrowser.openBrowserAsync(strings.APP_PRIVACY_POLICY);
  }, []);

  // Resolve profile image source from userData (Redux only)
  const profileImageSource =
    userData?.profilePictureUrl &&
    typeof userData.profilePictureUrl === "string" &&
    userData.profilePictureUrl.startsWith("http")
      ? { uri: userData.profilePictureUrl }
      : userData?.profilePicture &&
          typeof userData.profilePicture === "string" &&
          userData.profilePicture.startsWith("http")
        ? { uri: userData.profilePicture }
        : Images.profile.profileImage;

  const renderProfile = () => (
    <View style={[styles.profileCard, { backgroundColor: colors.white }]}>
      <Image
        //key={`settings-${userData?.profilePictureUrl || userData?.profilePicture}`}
        source={profileImageSource}
        style={[styles.profileImage, { backgroundColor: colors.categoryBox }]}
        //placeholder={Images.profile.profileImage}
        placeholderContentFit="cover"
        contentFit="cover"
        cachePolicy="memory-disk"
        //transition={300}
        onError={(error) => {
          console.error("Settings image load error:", error);
          console.error(
            "Failed to load image URL:",
            userData?.profilePictureUrl || userData?.profilePicture
          );
        }}
      />
      <View style={styles.profileInfo}>
        <Text style={[styles.profileName, { color: colors.black }]}>
          {userData?.firstName} {userData?.lastName}
        </Text>
        <Text style={[styles.profileEmail, { color: colors.grey }]}>
          {userData?.phoneNumber}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header title={t("settings.title")} showBackButton />
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        {renderProfile()}

        {/* Account Section */}
        <SettingsSection title={t("settings.account")}>
          <SettingsItem
            icon="person-outline"
            title={t("settings.editProfile")}
            subtitle={t("settings.editProfileSub")}
            onPress={handleEditProfile}
          />
          <SettingsItem
            icon="location-outline"
            title={t("settings.savedAddresses")}
            subtitle={t("settings.savedAddressesSub")}
            onPress={handleSavedAddresses}
          />
          <SettingsItem
            icon="shield-checkmark-outline"
            title="Identity & Background Verification"
            subtitle={
              isFullyVerified
                ? `Verified${aadhaarDetails?.maskedAadhaar ? ` • ${aadhaarDetails.maskedAadhaar}` : ""}`
                : bgStatus === "processing"
                ? "Background check in progress — tap to view"
                : bgStatus === "rejected"
                ? "Verification not approved — tap for details"
                : isAadhaarVerified && isFeePaid
                ? "Tap to complete court background check"
                : isAadhaarVerified
                ? "Aadhaar verified • Tap to complete ₹50 check"
                : "Verify your Aadhaar & background to apply"
            }
            onPress={() => {
              if (isAadhaarVerified && isFeePaid) {
                navigation.navigate("BackgroundCheck");
              } else {
                navigation.navigate("AadhaarVerification");
              }
            }}
            rightComponent={
              isFullyVerified ? (
                <View
                  style={{
                    backgroundColor: "#DCFCE7",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      color: "#166534",
                    }}
                  >
                    VERIFIED
                  </Text>
                </View>
              ) : bgStatus === "processing" ? (
                <View
                  style={{
                    backgroundColor: "#E0E7FF",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      color: "#3730A3",
                    }}
                  >
                    CHECKING
                  </Text>
                </View>
              ) : bgStatus === "rejected" ? (
                <View
                  style={{
                    backgroundColor: "#FEE2E2",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      color: "#991B1B",
                    }}
                  >
                    REJECTED
                  </Text>
                </View>
              ) : isAadhaarVerified ? (
                <View
                  style={{
                    backgroundColor: "#FEF3C7",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      color: "#92400E",
                    }}
                  >
                    PENDING
                  </Text>
                </View>
              ) : undefined
            }
          />
        </SettingsSection>


        {/* Notifications Section */}
        {/* <SettingsSection title="Notifications">
          <SettingsItem
            icon="notifications-outline"
            title="Push Notifications"
            subtitle="Receive push notifications"
            showArrow={false}
            rightComponent={
              <CustomSwitch
                value={pushNotifications}
                onValueChange={setPushNotifications}
              />
            }
          />
          <SettingsItem
            icon="mail-outline"
            title="Email Notifications"
            subtitle="Receive email updates"
            showArrow={false}
            rightComponent={
              <CustomSwitch
                value={emailNotifications}
                onValueChange={setEmailNotifications}
              />
            }
          />
          <SettingsItem
            icon="briefcase-outline"
            title="Job Alerts"
            subtitle="Get notified about new jobs"
            showArrow={false}
            rightComponent={
              <CustomSwitch value={jobAlerts} onValueChange={setJobAlerts} />
            }
          />
        </SettingsSection> */}

        {/* App Settings Section */}
        <SettingsSection title={t("settings.appSettings")}>
          <SettingsItem
            icon="moon-outline"
            title={t("settings.darkMode")}
            subtitle={t("settings.darkModeSub")}
            showArrow={false}
            rightComponent={
              isTogglingTheme ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <CustomSwitch
                  value={darkMode}
                  onValueChange={handleToggleTheme}
                />
              )
            }
          />
          <SettingsItem
            icon="language-outline"
            title={t("settings.language")}
            subtitle={
              i18n.language === "en"
                ? t("languages.en")
                : i18n.language === "es"
                  ? t("languages.es")
                  : t("languages.ml")
            }
            onPress={handleLanguage}
          />
          {/* <SettingsItem
            icon="flash-outline"
            title="Socket IO Test"
            subtitle="Diagnostics & Data Stream test"
            onPress={() => navigation.navigate("TestSocket")}
          /> */}
        </SettingsSection>
        <SettingsSection title={t("settings.jobPostings")}>
          <SettingsItem
            icon="log-out-outline"
            title={t("settings.jobPostingHistory")}
            subtitle={t("settings.jobPostingHistorySub")}
            onPress={handleJobPostingHistory}
            showArrow={false}
          />
        </SettingsSection>
        {/* Support Section */}
        <SettingsSection title={t("settings.support")}>
          <SettingsItem
            icon="help-circle-outline"
            title={t("settings.helpSupport")}
            subtitle={t("settings.helpSupportSub")}
            onPress={handleHelpSupport}
          />
          <SettingsItem
            icon="document-text-outline"
            title={t("settings.termsConditions")}
            onPress={handleTermsConditions}
          />
          <SettingsItem
            icon="shield-checkmark-outline"
            title={t("settings.privacyPolicy")}
            onPress={handlePrivacyPolicy}
          />
        </SettingsSection>

        {/* Danger Zone */}
        <SettingsSection title={t("settings.sessionSection")}>
          <SettingsItem
            icon="log-out-outline"
            title={t("settings.logout")}
            onPress={handleLogout}
            showArrow={false}
            danger
          />
          <SettingsItem
            icon="trash-outline"
            title={t("settings.deleteAccount")}
            subtitle={t("settings.deleteAccountSub")}
            onPress={handleDeleteAccount}
            showArrow={!isDeleting}
            danger
            disabled={isDeleting}
            rightComponent={
              isDeleting ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : undefined
            }
          />
        </SettingsSection>

        {/* App Version */}
        <Text style={styles.appVersionText}>{strings.APP_VERSION}</Text>

        {/* Bottom Spacing */}
        <View style={styles.bottomSpacing} />
      </ScrollView>
    </View>
  );
};

export default Settings;
