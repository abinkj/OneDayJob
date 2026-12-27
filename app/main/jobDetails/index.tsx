import { useState, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Linking,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { useTheme } from "../../../contexts/ThemeContext";
import { createStyles } from "./styles";
import { JobPost } from "../../../types";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Header } from "../../../components/header";
import { openMap } from "../../../utilities/mapUtils";
import {
  applyJob,
  createConversation,
  getCurrentUser,
  getEmployeeVerificationStatus,
  markArrival,
  getJobPosting,
  startWorkerSession,
} from "../../../services/api";
import { applyJobOffline } from "../../../services/offlineQueueExamples";
import socketService from "../../../services/socketService";
import SuccessAnimation from "../../../components/SuccessAnimation";
import JobAppliedModal from "../../../components/JobAppliedModal";
import Toast from "react-native-toast-message";
import { useNotifications } from "../../../contexts/NotificationContext";
import { JobDetailsSkeleton } from "../../../components/Shimmer/Skeletons";
import * as Location from "expo-location";
import CustomButton from "../../../components/CustomButton";
import RepostJobModal from "../../../components/RepostJobModal";
import WorkerVerificationFeeModal from "../../../components/WorkerVerificationFeeModal";
import JobLifecycleGuideModal from "../../../components/JobLifecycleGuideModal";
import {
  getJobGuideDismissed,
  setJobGuideDismissed,
} from "../../../utilities/mmkvStore";
import { completeAadhaarVerification, completeVerificationFee, completeBackgroundCheck } from "../../../redux/reducers/authReducers";
import { getAadhaarStatus } from "../../../services/api/aadhaarApi";
import { CustomAlertManager } from "../../../components/CustomAlert/AlertProvider";
import {
  defaultJobCategories,
  getCategoryIcon,
} from "../../../constants/JobConstants";
import {
  isJobOwner,
  isAssignedWorker,
  handleArrivalAction,
  formatDateDDMMYYYY,
  formatTimePreference,
  format24to12h,
  normalizeLocationCoordinates,
  canEditJob,
  isJobToday,
  formatJobDate,
} from "../../../utilities/jobUtils";
import { useQueryClient } from "@tanstack/react-query";
import { setActiveJob } from "../../../redux/reducers/jobReducer";

const JobDetails = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { kycStatus, isAadhaarVerified, userData } = useSelector(
    (state: any) => state.authentication
  );
  const userRole = userData?.role;
  const { jobId, jobData } = route.params || {};

  const [job, setJob] = useState<JobPost | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const [showAppliedModal, setShowAppliedModal] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<any>(null);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Notification context
  const { sendJobUpdateNotification } = useNotifications();

  const [arrivalLoading, setArrivalLoading] = useState(false);
  const [showRepostModal, setShowRepostModal] = useState(false);
  const [showVerificationFeeModal, setShowVerificationFeeModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const hasCheckedGuideRef = useRef(false);
  const [currentLocationAddress, setCurrentLocationAddress] = useState<string>(
    "Getting location..."
  );

  // Helper variables for role-based logic
  const isEmployer = isJobOwner(job, userData?.id || userData?._id);
  const isAccepted = isAssignedWorker(job, userData?.id || userData?._id);
  const isPhoneUnlocked = isEmployer || isAccepted;
  const currentUserId = userData?.id || userData?._id;
  const guideJobType: "one_day" | "permanent" =
    job?.jobType === "permanent" ? "permanent" : "one_day";

  useEffect(() => {
    if (!job || !isAccepted || !currentUserId || hasCheckedGuideRef.current) {
      return;
    }
    hasCheckedGuideRef.current = true;
    getJobGuideDismissed(currentUserId, "worker", guideJobType).then(
      (dismissed) => {
        if (!dismissed) {
          setShowGuideModal(true);
        }
      }
    );
  }, [job, isAccepted, currentUserId, guideJobType]);

  const isEditable = useMemo(() => {
    if (!job || !isEmployer) return false;
    if (job.canEdit !== undefined) return job.canEdit;
    return canEditJob(job, userData?.id || userData?._id).canEdit;
  }, [job, isEmployer, userData]);

  const handleEdit = () => {
    if (!job) return;
    const eligibility = canEditJob(job, userData?.id || userData?._id);
    if (!eligibility.canEdit) {
      CustomAlertManager.show(
        "Cannot Edit Job",
        eligibility.reason || "This job can no longer be edited.",
        [{ text: "OK", style: "cancel" }],
        { type: "warning" }
      );
      return;
    }
    navigation.navigate("MainHome", {
      screen: "PostJob",
      params: { editJob: job, isEditMode: true },
    });
  };

  // Fetch current location on mount
  useEffect(() => {
    const fetchLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          const loc = await Location.getCurrentPositionAsync({});
          const reverseGeocode = await Location.reverseGeocodeAsync({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
          if (reverseGeocode.length > 0) {
            const addr = reverseGeocode[0];
            const displayAddr =
              `${addr.name || ""} ${addr.street || ""}, ${addr.city || ""}`.trim();
            setCurrentLocationAddress(displayAddr || "Location found");
          }
        }
      } catch (err) {
        console.log("Error getting location in JobDetails:", err);
      }
    };
    if (isAccepted) fetchLocation();
  }, [isAccepted]);

  useEffect(() => {
    const loadJobDetails = async () => {
      if (jobData) {
        console.log("Job data received:", JSON.stringify(jobData, null, 2));
        setJob(jobData);

        // FIX 4: Only check verification status if job requires verification AND user is not the employer
        const isEmployerCheck = isJobOwner(
          jobData,
          userData?.id || userData?._id
        );
        if (jobData.requiresVerification && jobId && !isEmployerCheck) {
          checkVerificationStatus();
        }
      } else if (jobId) {
        try {
          setLoading(true);
          setError(null);
          const response = await getJobPosting(jobId);
          if (response.data?.success && response.data?.data) {
            const fetchedJob = response.data.data;
            setJob(fetchedJob);

            const isEmployerCheck = isJobOwner(
              fetchedJob,
              userData?.id || userData?._id
            );
            if (fetchedJob.requiresVerification && !isEmployerCheck) {
              checkVerificationStatus();
            }
          } else {
            setError("Job data not available. Please go back and try again.");
          }
        } catch (err) {
          console.log("Error fetching job details:", err);
          setError("Failed to load job details. Please try again.");
        } finally {
          setLoading(false);
        }
      } else {
        setError("No job information provided");
      }
    };

    loadJobDetails();
  }, [jobId, jobData]);

  useEffect(() => {
    if (!jobId || isEmployer) return;

    const handleVerificationStatusUpdated = (data: any) => {
      console.log("📊 Verification/arrival status updated via Socket.IO:", data);
      if (!data || data.jobId === jobId || data.id === jobId) {
        checkVerificationStatus();
      }
    };

    const handleJobUpdated = async (data: any) => {
      if (!data || data.jobId === jobId || data.id === jobId) {
        try {
          const response = await getJobPosting(jobId);
          if (response.data?.success && response.data?.data) {
            setJob(response.data.data);
          }
          if (data?.status === "cancelled") {
            Toast.show({
              type: "info",
              text1: "Job Cancelled",
              text2: "This job has been cancelled by the employer.",
            });
          }
        } catch {
          // Ignore refresh failure on socket event
        }
      }
    };

    socketService.on("verification-status-updated", handleVerificationStatusUpdated);
    socketService.on("worker-arrival-approved", handleVerificationStatusUpdated);
    socketService.on("arrival-approved", handleVerificationStatusUpdated);
    socketService.on("worker-marked-no-show", handleVerificationStatusUpdated);
    socketService.on("worker-late-arrival-allowed", handleVerificationStatusUpdated);
    socketService.on("session_status_updated", handleVerificationStatusUpdated);
    socketService.on("job_updated", handleJobUpdated);

    return () => {
      socketService.off("verification-status-updated", handleVerificationStatusUpdated);
      socketService.off("worker-arrival-approved", handleVerificationStatusUpdated);
      socketService.off("arrival-approved", handleVerificationStatusUpdated);
      socketService.off("worker-marked-no-show", handleVerificationStatusUpdated);
      socketService.off("worker-late-arrival-allowed", handleVerificationStatusUpdated);
      socketService.off("session_status_updated", handleVerificationStatusUpdated);
      socketService.off("job_updated", handleJobUpdated);
    };
  }, [jobId, isEmployer]);

  const checkVerificationStatus = async () => {
    if (!jobId) return;

    try {
      setCheckingVerification(true);
      const response = await getEmployeeVerificationStatus(jobId);

      if (response.data.success) {
        setVerificationStatus(response.data.data);
        console.log("Verification status:", response.data.data);
      }
    } catch (error) {
      console.log(
        "No verification status available or user not assigned to job:",
        error.message
      );
      // This is expected for users who haven't applied or been accepted
    } finally {
      setCheckingVerification(false);
    }
  };

  const dispatch = useDispatch();

  const [startingWork, setStartingWork] = useState(false);

  // Worker starts work explicitly
  const handleStartWork = async () => {
    console.log("Starting work for job:", job);
    const sStatus = verificationStatus?.sessionStatus;

    // If session is already active or paused, navigate to timer
    if (sStatus === "active" || sStatus === "paused") {
      dispatch(
        setActiveJob({
          activeJobId: job._id,
          activeJobName: job.name,
          employerId: job.userId?._id || job.userId?.id || job.userId,
          employerName:
            `${job.userId?.firstName || ""} ${job.userId?.lastName || ""}`.trim(),
          employerImage: job.userId?.profilePicture,
        })
      );
      navigation.navigate("JobTimer", {
        jobId: job._id,
        jobName: job.name,
        employerId: job.userId?._id || job.userId?.id || job.userId,
        employerName:
          `${job.userId?.firstName || ""} ${job.userId?.lastName || ""}`.trim(),
        employerImage: job.userId?.profilePicture,
      });
      return;
    }

    try {
      setStartingWork(true);
      const response = await startWorkerSession(job._id);

      if (response.data?.success) {
        dispatch(
          setActiveJob({
            activeJobId: job._id,
            activeJobName: job.name,
            employerId: job.userId?._id || job.userId?.id || job.userId,
            employerName:
              `${job.userId?.firstName || ""} ${job.userId?.lastName || ""}`.trim(),
            employerImage: job.userId?.profilePicture,
          })
        );
        navigation.navigate("JobTimer", {
          jobId: job._id,
          jobName: job.name,
          employerId: job.userId?._id || job.userId?.id || job.userId,
          employerName:
            `${job.userId?.firstName || ""} ${job.userId?.lastName || ""}`.trim(),
          employerImage: job.userId?.profilePicture,
        });
      } else {
        Toast.show({
          type: "error",
          text1: "Failed to Start",
          text2: response.data?.message || "Could not start work session.",
        });
      }
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2:
          error?.response?.data?.message || "Failed to start work session.",
      });
    } finally {
      setStartingWork(false);
    }
  };

  // const handleApply = () => {
  //   Alert.alert(
  //     "Apply for Job",
  //     "Are you sure you want to apply for this job?",
  //     [
  //       { text: "Cancel", style: "cancel" },
  //       { text: "Apply", onPress: () => console.log("Applied for job") }
  //     ]
  //   );
  // };

  const executeApplyJob = async () => {
    setIsLoading(true);
    try {
      const result = await applyJobOffline(jobId);

      // Check if request was queued (offline) or succeeded immediately (online)
      if ("queued" in result && result.queued) {
        // Request was queued - user is offline
        Toast.show({
          type: "info",
          text1: "Application Queued",
          text2:
            "You are offline. Your application will be submitted when you reconnect.",
          visibilityTime: 4000,
        });

        // Still update local state optimistically
        setJob((prevJob) => ({
          ...prevJob!,
          hasApplied: true,
          applicantCount: (prevJob?.applicantCount || 0) + 1,
        }));

        // Go back after showing message
        setTimeout(() => {
          navigation.goBack();
        }, 2000);
      } else {
        // Request succeeded immediately - user is online
        const res = result as any; // Type assertion since we know it's the API response
        if (res.data?.success) {
          // Update local job state to reflect that user has applied
          setJob((prevJob) => ({
            ...prevJob!,
            hasApplied: true,
            applicantCount: (prevJob?.applicantCount || 0) + 1,
          }));

          setApplied(true);
          setShowAppliedModal(true); // ✅ show interactive peak modal
        }
      }
    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.error?.message ||
        err?.message ||
        "Something went wrong";

      if (
        errorMessage.includes("overlapping this time slot") ||
        errorMessage.includes("user_1_onDate_1_fromTime_1_toTime_1")
      ) {
        Toast.show({
          type: "error",
          text1: "Application Failed",
          text2: "You can't apply for multiple jobs in the same time slot",
        });
      } else if (errorMessage.includes("already applied")) {
        // User has already applied - update local state
        setJob((prevJob) => ({
          ...prevJob!,
          hasApplied: true,
        }));
        setApplied(true);
        setShowAppliedModal(true);
        Toast.show({
          type: "info",
          text1: "Already Applied",
          text2: "You have already applied for this job",
        });
      } else if (errorMessage.includes("already processed")) {
        // Duplicate request prevented by queue
        Toast.show({
          type: "info",
          text1: "Already Queued",
          text2: "This application is already queued for submission",
        });
      } else if (errorMessage.includes("Aadhaar verification is required")) {
        Toast.show({
          type: "info",
          text1: "Aadhaar Verification Required",
          text2: "Please complete your Aadhaar verification to apply for jobs",
        });
        navigation.navigate("AadhaarVerification", {
          onSuccess: () => executeApplyJob(),
        });
      } else if (
        errorMessage.includes("Verification processing fee") ||
        errorMessage.includes("verification fee")
      ) {
        setShowVerificationFeeModal(true);
      } else if (errorMessage.includes("Background verification")) {
        navigation.navigate("BackgroundCheck", {
          onSuccess: () => executeApplyJob(),
        });
      } else {
        Toast.show({
          type: "error",
          text1: "Error",
          text2: errorMessage,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleApply = async () => {
    let verified = Boolean(
      isAadhaarVerified ||
        userData?.aadhaarVerification?.isVerified ||
        kycStatus === "completed"
    );
    let feePaid = Boolean(userData?.verificationFeeDetails?.isPaid);
    let bgStatus: string = userData?.backgroundCheck?.status || "not_started";

    // Sync latest verification, fee, and background check status from backend
    if (!verified || !feePaid || bgStatus !== "approved") {
      try {
        const statusRes = await getAadhaarStatus();
        if (statusRes?.success && statusRes?.data) {
          if (statusRes.data.isVerified) {
            verified = true;
            dispatch(completeAadhaarVerification(statusRes.data));
          }
          if (statusRes.data.verificationFee?.isPaid) {
            feePaid = true;
            dispatch(
              completeVerificationFee({
                isPaid: true,
                amount: statusRes.data.verificationFee.amount || 60,
                paidAt: statusRes.data.verificationFee.paidAt,
              })
            );
          }
          if (statusRes.data.backgroundCheck?.status) {
            bgStatus = statusRes.data.backgroundCheck.status;
            dispatch(completeBackgroundCheck(statusRes.data.backgroundCheck));
          }
        }
      } catch {
        // Silent fallback to local Redux state if offline
      }
    }

    if (!verified) {
      Toast.show({
        type: "info",
        text1: "Aadhaar Verification Required",
        text2: "Please complete your Aadhaar verification to apply for jobs",
      });
      navigation.navigate("AadhaarVerification", {
        onSuccess: async () => {
          try {
            const latest = await getAadhaarStatus();
            if (latest?.success && latest?.data) {
              const latestFeePaid = Boolean(latest.data.verificationFee?.isPaid);
              const latestBgStatus = latest.data.backgroundCheck?.status || "not_started";
              if (latestFeePaid) {
                dispatch(
                  completeVerificationFee({
                    isPaid: true,
                    amount: latest.data.verificationFee.amount || 60,
                    paidAt: latest.data.verificationFee.paidAt,
                  })
                );
              }
              if (latest.data.backgroundCheck) {
                dispatch(completeBackgroundCheck(latest.data.backgroundCheck));
              }
              if (latestFeePaid && latestBgStatus === "approved") {
                await executeApplyJob();
                return;
              }
              if (latestFeePaid) {
                navigation.navigate("BackgroundCheck", {
                  onSuccess: () => executeApplyJob(),
                });
                return;
              }
            }
          } catch {
            // Fallback to fee modal if status check fails
          }
          setShowVerificationFeeModal(true);
        },
      });
      return;
    }

    if (!feePaid) {
      setShowVerificationFeeModal(true);
      return;
    }

    if (bgStatus !== "approved") {
      navigation.navigate("BackgroundCheck", {
        onSuccess: () => executeApplyJob(),
      });
      return;
    }

    await executeApplyJob();
  };

  const handleChat = async () => {
    if (!job?.userId) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Employer information not available",
      });
      return;
    }

    // Get current user to check if they're trying to chat with themselves
    const currentUser = await getCurrentUser();
    const jobPosterId = job.userId._id || job.userId.id;
    if (
      currentUser &&
      (currentUser.id === jobPosterId || currentUser._id === jobPosterId)
    ) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "You cannot chat with yourself",
      });
      return;
    }

    try {
      // Create or get existing conversation with the job poster
      //console.log("Creating conversation with job poster ID:", jobPosterId);
      const conversation = await createConversation(jobPosterId);
      //console.log("Conversation created:", conversation);

      // Navigate to chat screen with conversation data
      const navigationParams = {
        conversationId: conversation.data._id,
        participant: {
          id: job.userId._id || job.userId.id,
          name: `${job.userId.firstName} ${job.userId.lastName}`,
          avatar: job.userId.profilePicture,
        },
      };
      console.log("Navigating to ChatScreen with params:", navigationParams);
      navigation.navigate("ChatScreen", navigationParams);
    } catch (error) {
      console.error("Error starting chat:", error);
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to start chat. Please try again.",
      });
    }
  };

  const handleCall = async () => {
    if (!isPhoneUnlocked) {
      CustomAlertManager.show(
        "Phone Number Locked",
        "The employer's direct phone number is locked until your application is accepted for this job.\n\nYou can use in-app chat anytime to message the employer directly.",
        [
          { text: "Open In-App Chat", onPress: handleChat },
          { text: "OK", style: "cancel" },
        ],
        { type: "info" }
      );
      return;
    }

    if (!job?.userId?.phoneNumber) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Phone number not available",
      });
      return;
    }

    const phoneNumber = job.userId.phoneNumber;
    const phoneUrl = `tel:${phoneNumber}`;

    try {
      const supported = await Linking.canOpenURL(phoneUrl);
      if (supported) {
        await Linking.openURL(phoneUrl);
      } else {
        Toast.show({
          type: "error",
          text1: "Error",
          text2: "Unable to make phone calls on this device",
        });
      }
    } catch (error) {
      console.error("Error making phone call:", error);
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to initiate call. Please try again.",
      });
    }
  };

  const formatRequirements = (reqs: string[]) => {
    if (!reqs || reqs.length === 0) return "No specific requirements";
    return reqs.join(", ");
  };

  const handleArrival = async () => {
    const result = await handleArrivalAction(jobId, setArrivalLoading);
    if (result.success) {
      // Invalidate queries to sync with backend
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      // Immediately refresh local verification status
      checkVerificationStatus();
    }
  };

  const handleReportJob = () => {
    if (!jobId) return;

    CustomAlertManager.show(
      "Report Job Listing",
      "Is there something wrong with this job listing? We will review it within 24 hours.",
      [
        {
          text: "Report Job",
          style: "destructive",
          onPress: () => {
            CustomAlertManager.show(
              "Reason for Reporting",
              "Please select a reason:",
              [
                {
                  text: "Inappropriate",
                  onPress: () =>
                    submitJobReport(jobId, "Inappropriate Content"),
                },
                {
                  text: "Scam/Fraud",
                  onPress: () => submitJobReport(jobId, "Scam"),
                },
                {
                  text: "Misleading",
                  onPress: () => submitJobReport(jobId, "False Information"),
                },
                { text: "Cancel", style: "cancel" },
              ],
              { type: "info" }
            );
          },
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ],
      { type: "warning", dismissable: true }
    );
  };

  const submitJobReport = async (id: string, reason: string) => {
    try {
      const { reportJob } = require("../../../services/api");
      await reportJob(id, reason);
      CustomAlertManager.show(
        "Report Submitted",
        "Thank you for the feedback. We will review this listing shortly.",
        [],
        { type: "success" }
      );
    } catch (error) {
      CustomAlertManager.show(
        "Report Submitted",
        "We will review this listing shortly.",
        [],
        { type: "success" }
      );
    }
  };

  if (showSuccessAnimation) {
    return (
      <SuccessAnimation
        visible={showSuccessAnimation}
        message="Application Submitted Successfully"
        onAnimationFinish={() => setShowSuccessAnimation(false)}
      />
    );
  }

  if (loading) {
    return <JobDetailsSkeleton />;
  }

  if (error || !job) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={64} color={colors.grey} />
        <Text style={styles.errorText}>{error || "Job not found"}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.retryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header
        title="Job Details"
        showBackButton
        showChatButton={!job?.isExpired}
        disableButtonPress={isLoading}
        onChatPress={handleChat}
        headerRight={
          isEmployer ? (
            isEditable ? (
              <TouchableOpacity
                onPress={handleEdit}
                style={{ marginLeft: 10, padding: 4 }}
                activeOpacity={0.7}
              >
                <Ionicons name="create-outline" size={22} color={colors.primary} />
              </TouchableOpacity>
            ) : null
          ) : !job?.isExpired ? (
            <TouchableOpacity
              onPress={handleReportJob}
              style={{ marginLeft: 10 }}
              disabled={!isLoading}
            >
              <Ionicons name="flag-outline" size={22} color={colors.red} />
            </TouchableOpacity>
          ) : null
        }
      />
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
      //bounces={false}
      >
        {/* Job Header */}
        <View style={styles.jobHeader}>
          <View style={styles.categoryContainer}>
            <Image
              style={styles.categoryIcon}
              source={getCategoryIcon(job.category?.name)}
            />
            <Text style={styles.categoryText}>
              {job.category?.name?.toUpperCase() || "GENERAL"}
            </Text>
          </View>
          {job.jobType === "permanent" && (
            <View
              style={{
                backgroundColor: "#EEF2FF",
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: "#C7D2FE",
              }}
            >
              <Text
                style={{
                  color: "#4F46E5",
                  fontWeight: "800",
                  fontSize: 11,
                  letterSpacing: 0.5,
                }}
              >
                PERMANENT ROLE
              </Text>
            </View>
          )}
          {job?.isExpired && (
            <View style={[styles.statusContainer, { backgroundColor: "#FFEBEE" }]}>
              <Text style={[styles.statusText, { color: "#F44336" }]}>Expired</Text>
            </View>
          )}
        </View>

        {/* Job Title and Budget */}
        <View style={styles.titleSection}>
          <Text style={styles.jobTitle}>{job.name}</Text>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.budgetText}>
              ₹{job.budget?.toLocaleString() || "0"}
            </Text>
            {job.jobType === "permanent" && (
              <Text style={{ fontSize: 11, color: colors.grey, fontWeight: "600" }}>
                per month
              </Text>
            )}
          </View>
        </View>

        {/* Description */}
        {job.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.descriptionText}>{job.description}</Text>
          </View>
        )}

        {/* Location */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location</Text>
          <TouchableOpacity
            style={styles.locationCard}
            onPress={() => openMap(job.location, job.name || "Job Location")}
            disabled={
              job.isRemote ||
              job.jobStatus === "completed" ||
              job.status === "completed"
            }
            activeOpacity={0.7}
          >
            <View style={styles.mapIconContainer}>
              <Image
                source={require("../../../assets/images/google_maps.png")}
                style={{ width: 24, height: 24 }}
                resizeMode="contain"
              />
            </View>
            <View style={styles.locationTextContainer}>
              <Text
                style={[
                  styles.locationTextPrimary,
                  (job.jobStatus === "completed" ||
                    job.status === "completed") && { color: colors.grey },
                ]}
                numberOfLines={2}
              >
                {job.isRemote
                  ? "Remote Work"
                  : `${job.location?.address || ""}${job.location?.city ? ", " + job.location.city : ""
                  }${job.location?.state ? ", " + job.location.state : ""}${job.location?.country ? ", " + job.location.country : ""
                  }`}
              </Text>
              {!job.isRemote &&
                !(
                  job.jobStatus === "completed" || job.status === "completed"
                ) && (
                  <Text style={styles.tapToViewText}>
                    Tap to view on Google Maps
                  </Text>
                )}
            </View>
            {!job.isRemote &&
              !(
                job.jobStatus === "completed" || job.status === "completed"
              ) && (
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={colors.primary}
                />
              )}
          </TouchableOpacity>
        </View>

        {/* Time Preference */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {job.jobType === "permanent" ? "Reporting Time" : "Time Preference"}
          </Text>
          <View style={styles.timeContainer}>
            <Ionicons name="time-outline" size={20} color={colors.grey} />
            <Text style={styles.timeText}>
              {job.jobType === "permanent" && job.reportingTime
                ? `Report by: ${job.reportingTime}`
                : formatTimePreference(job.timePreference)}
              {job.isFlexible && " (Flexible)"}
              {job.fromTime && job.toTime && !job.reportingTime && (
                <Text style={{ fontWeight: "600", color: colors.black }}>
                  {`\nExact Time: ${format24to12h(
                    job.fromTime
                  )} - ${format24to12h(job.toTime)}`}
                </Text>
              )}
            </Text>
          </View>
        </View>

        {/* Requirements */}
        {job.requirements && job.requirements.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Requirements</Text>
            <Text style={styles.requirementsText}>
              {formatRequirements(job.requirements)}
            </Text>
          </View>
        )}

        {/* Job Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Job Details</Text>
          <View style={styles.detailsGrid}>
            <View style={styles.detailItem}>
              <Ionicons name="people-outline" size={20} color={colors.grey} />
              <Text style={styles.detailLabel}>Vacancies</Text>
              <Text style={styles.detailValue}>{job.participantsNumber}</Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons
                name="person-add-outline"
                size={20}
                color={colors.grey}
              />
              <Text style={styles.detailLabel}>Applicants</Text>
              <Text style={styles.detailValue}>{job.applicantCount}</Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="calendar-outline" size={20} color={colors.grey} />
              <Text style={styles.detailLabel}>
                {job.jobType === "permanent"
                  ? "Start Date"
                  : job.isFlexible && job.beforeDate && !job.onDate
                    ? "Before"
                    : "Date"}
              </Text>
              <Text style={styles.detailValue}>
                {job.startDate
                  ? formatDateDDMMYYYY(job.startDate)
                  : job.onDate
                    ? formatDateDDMMYYYY(job.onDate)
                    : job.beforeDate
                      ? formatDateDDMMYYYY(job.beforeDate)
                      : job.createdAt
                        ? formatDateDDMMYYYY(job.createdAt)
                        : "N/A"}
              </Text>
            </View>
          </View>
        </View>

        {/* Employer Verification Shortcut */}
        {isEmployer && job?.requiresVerification && !job?.isExpired && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Manage Workers</Text>
            <View
              style={{
                backgroundColor: colors.primary + "10",
                padding: 16,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.primary + "20",
              }}
            >
              <Text
                style={{ fontSize: 13, color: colors.grey, marginBottom: 12 }}
              >
                Assigned workers must reach the location and be verified by you
                before the timer starts.
              </Text>
              <TouchableOpacity
                style={{
                  backgroundColor: colors.primary,
                  paddingVertical: 12,
                  borderRadius: 10,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                onPress={() =>
                  navigation.navigate("RequestVerification", {
                    jobId,
                    jobName: job.name,
                  })
                }
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color="#fff"
                  style={{ marginRight: 8 }}
                />
                <Text style={{ color: "#fff", fontWeight: "700" }}>
                  Verify Arrived Workers
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Verification & Arrival Section - NEW STRATEGY */}
        {job.requiresVerification && !isEmployer && isAccepted && !job?.isExpired && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Job Verification</Text>

            {job.isCompletedByWorker ? (
              <View style={styles.verificationStatusContainer}>
                <View style={styles.verificationStatusRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={24}
                    color={colors.darkGreen}
                  />
                  <View style={styles.verificationStatusInfo}>
                    <Text
                      style={[
                        styles.verificationStatusText,
                        { color: colors.darkGreen },
                      ]}
                    >
                      Job Completed
                    </Text>
                    <Text style={styles.verificationMessageText}>
                      This job has been completed successfully.
                    </Text>
                  </View>
                </View>
              </View>
            ) : checkingVerification ? (
              <View style={styles.verificationLoadingContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.verificationLoadingText}>
                  Checking arrival status...
                </Text>
              </View>
            ) : (
              <View style={styles.verificationStatusContainer}>
                {/* Status based on arrivalStatus and sessionStatus from API */}
                {(() => {
                  const arrivalStatus =
                    verificationStatus?.arrivalStatus || "pending";
                  const sessionStatus = verificationStatus?.sessionStatus;
                  const canStartWork =
                    verificationStatus?.canStartWork || false;
                  const isNoShow =
                    arrivalStatus === "no_show" || sessionStatus === "no_show";
                  const isCompleted = sessionStatus === "completed";

                  if (isNoShow) {
                    return (
                      <View style={styles.verificationStatusRow}>
                        <Ionicons
                          name="close-circle-outline"
                          size={24}
                          color="#EF4444"
                        />
                        <View style={styles.verificationStatusInfo}>
                          <Text
                            style={[
                              styles.verificationStatusText,
                              { color: "#EF4444" },
                            ]}
                          >
                            Marked as absent
                          </Text>
                          <Text style={styles.verificationMessageText}>
                            Contact the employer if you arrived late.
                          </Text>
                          <TouchableOpacity
                            style={[
                              styles.refreshCodeButtonLarge,
                              {
                                marginTop: 12,
                                backgroundColor: colors.primary,
                              },
                            ]}
                            onPress={checkVerificationStatus}
                          >
                            <Text style={styles.refreshCodeButtonText}>
                              Refresh Status
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  }

                  if (isCompleted) {
                    return (
                      <View style={styles.verificationStatusRow}>
                        <Ionicons
                          name="checkmark-done-circle"
                          size={24}
                          color="#10B981"
                        />
                        <View style={styles.verificationStatusInfo}>
                          <Text
                            style={[
                              styles.verificationStatusText,
                              { color: "#10B981" },
                            ]}
                          >
                            Work Completed
                          </Text>
                          <Text style={styles.verificationMessageText}>
                            You have completed your shift for this job.
                          </Text>
                        </View>
                      </View>
                    );
                  }

                  if (arrivalStatus === "pending") {
                    const canArriveNow =
                      job?.jobType === "permanent" ||
                      job?.jobStatus === "in_progress" ||
                      isJobToday(job);

                    if (!canArriveNow) {
                      const scheduledLabel = formatJobDate(
                        (job as any)?.startDate || job?.onDate || job?.beforeDate
                      );
                      return (
                        <View style={styles.verificationStatusRow}>
                          <Ionicons
                            name="calendar-outline"
                            size={24}
                            color={colors.primary}
                          />
                          <View style={styles.verificationStatusInfo}>
                            <Text
                              style={[
                                styles.verificationStatusText,
                                { color: colors.primary },
                              ]}
                            >
                              Accepted — Scheduled
                            </Text>
                            <Text style={styles.verificationMessageText}>
                              {scheduledLabel
                                ? `Scheduled for ${scheduledLabel}. Reached Location will open on the job day.`
                                : "Reached Location will open on the scheduled job day."}
                            </Text>
                          </View>
                        </View>
                      );
                    }

                    return (
                      <View style={styles.verificationStatusRow}>
                        <Ionicons
                          name="location-outline"
                          size={24}
                          color="#F59E0B"
                        />
                        <View style={styles.verificationStatusInfo}>
                          <Text
                            style={[
                              styles.verificationStatusText,
                              { color: "#F59E0B" },
                            ]}
                          >
                            Arrival Required
                          </Text>
                          <Text style={styles.verificationMessageText}>
                            You must reach the job site and mark your arrival to
                            proceed.
                          </Text>
                          <TouchableOpacity
                            style={[
                              styles.refreshCodeButtonLarge,
                              {
                                marginTop: 12,
                                backgroundColor: colors.darkGreen,
                              },
                            ]}
                            onPress={handleArrival}
                            disabled={arrivalLoading}
                          >
                            {arrivalLoading ? (
                              <ActivityIndicator size="small" color="#fff" />
                            ) : (
                              <Text style={styles.refreshCodeButtonText}>
                                Reached Location
                              </Text>
                            )}
                          </TouchableOpacity>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              marginTop: 8,
                            }}
                          >
                            <Ionicons
                              name="navigate-outline"
                              size={14}
                              color={colors.grey}
                            />
                            <Text
                              style={{
                                fontSize: 12,
                                color: colors.grey,
                                marginLeft: 4,
                              }}
                            >
                              Current: {currentLocationAddress}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  } else if (arrivalStatus === "arrived" && !canStartWork) {
                    return (
                      <View style={styles.verificationStatusRow}>
                        <ActivityIndicator
                          size="small"
                          color={colors.darkGreen}
                          style={{ marginRight: 10 }}
                        />
                        <View style={styles.verificationStatusInfo}>
                          <Text
                            style={[
                              styles.verificationStatusText,
                              { color: colors.darkGreen },
                            ]}
                          >
                            Arrived ✅
                          </Text>
                          <Text style={styles.verificationMessageText}>
                            Waiting for employer to approve your arrival. If the
                            employer is nearby, you can ask them to verify you
                            on their "Verify" tab.
                          </Text>
                          <TouchableOpacity
                            style={[
                              styles.refreshCodeButtonLarge,
                              {
                                marginTop: 12,
                                backgroundColor: colors.primary,
                              },
                            ]}
                            onPress={checkVerificationStatus}
                          >
                            <Text style={styles.refreshCodeButtonText}>
                              Refresh Status
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  } else if (canStartWork || arrivalStatus === "verified") {
                    const isWorking = sessionStatus === "active";
                    const isPaused = sessionStatus === "paused";

                    return (
                      <View style={styles.verificationStatusRow}>
                        <Ionicons
                          name="checkmark-circle"
                          size={24}
                          color={colors.darkGreen}
                        />
                        <View style={styles.verificationStatusInfo}>
                          <Text
                            style={[
                              styles.verificationStatusText,
                              { color: colors.darkGreen },
                            ]}
                          >
                            Verified
                          </Text>
                          <Text style={styles.verificationMessageText}>
                            {job?.jobType === "permanent"
                              ? "Day 1 arrival confirmed! Active 7-day trial period."
                              : isWorking
                                ? "You are currently working."
                                : isPaused
                                  ? "Your work session is paused."
                                  : "Ready to start"}
                          </Text>
                          {job?.jobType !== "permanent" && (
                            <TouchableOpacity
                              style={[
                                styles.refreshCodeButtonLarge,
                                {
                                  marginTop: 12,
                                  backgroundColor: isWorking
                                    ? colors.darkGreen
                                    : colors.primary,
                                },
                              ]}
                              onPress={handleStartWork}
                              disabled={startingWork}
                            >
                              {startingWork ? (
                                <ActivityIndicator size="small" color="#fff" />
                              ) : (
                                <Text style={styles.refreshCodeButtonText}>
                                  {isWorking || isPaused
                                    ? "View Active Job"
                                    : "View Active Job"}
                                </Text>
                              )}
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  }
                  return null;
                })()}
              </View>
            )}
          </View>
        )}

        {/* Message if verification is required but user hasn't applied/been assigned */}
        {job.requiresVerification &&
          !applied &&
          !job.hasApplied &&
          !isAccepted &&
          !verificationStatus &&
          !job?.isExpired && (
            <View style={styles.section}>
              <View style={styles.verificationNotAssignedContainer}>
                <Ionicons
                  name="information-circle-outline"
                  size={24}
                  color={colors.grey}
                />
                <Text style={styles.verificationNotAssignedText}>
                  Verification status will be available after you apply and are
                  accepted for this job.
                </Text>
              </View>
            </View>
          )}

        {/* Employer Info */}
        {!job?.isExpired && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Employer</Text>
            <View style={styles.employerContainer}>
              {job.userId?.profilePicture ? (
                <Image
                  source={{ uri: job.userId.profilePicture }}
                  style={styles.employerAvatar}
                />
              ) : (
                <View style={styles.employerAvatar}>
                  <Text style={styles.employerInitials}>
                    {job.userId?.firstName?.charAt(0)}
                    {job.userId?.lastName?.charAt(0)}
                  </Text>
                </View>
              )}
              <View style={styles.employerInfo}>
                <Text style={styles.employerName}>
                  {job.userId?.firstName} {job.userId?.lastName}
                </Text>
                {isPhoneUnlocked ? (
                  <Text style={styles.employerPhone}>
                    {job.userId?.phoneNumber || "Phone on file"}
                  </Text>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleCall}
                    style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}
                  >
                    <Ionicons name="lock-closed" size={12} color={colors.grey} />
                    <Text style={styles.employerPhone}>
                      +91 ••••• ••••• (Locked)
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={[
                  styles.contactButton,
                  !isPhoneUnlocked && {
                    backgroundColor: colors.border,
                    shadowOpacity: 0,
                    elevation: 0,
                  },
                ]}
                onPress={handleCall}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={isPhoneUnlocked ? "call" : "lock-closed"}
                  size={18}
                  color="#fff"
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Action Buttons - Hide for Employer and Expired Jobs */}
      {!isEmployer && !job?.isExpired && (
        <View
          style={[
            styles.actionContainer,
            //{ paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          {applied ||
            job.hasApplied ||
            isAccepted ||
            (job.applicants &&
              Array.isArray(job.applicants) &&
              job.applicants.some(
                (applicant: any) =>
                  applicant === userData?.id ||
                  applicant === userData?._id ||
                  applicant?.id === userData?.id ||
                  applicant?._id === userData?._id
              )) ? (
            <CustomButton
              text="Applied"
              onPress={() => { }}
              disabled={true}
              color="#ccc"
              style={{ flex: 1 }}
            />
          ) : job.jobStatus === "completed" ||
            job.status === "completed" ||
            job.jobStatus === "filled" ? (
            <CustomButton
              text={job.jobStatus === "filled" ? "Job Filled" : "Job Completed"}
              onPress={() => { }}
              disabled={true}
              color="#ccc"
              style={{ flex: 1 }}
            />
          ) : (
            <CustomButton
              text="Apply"
              onPress={handleApply}
              isLoading={isLoading}
              style={{ flex: 1 }}
            />
          )}
        </View>
      )}

      {/* Action Buttons for Employer */}
      {isEmployer && (
        <View style={styles.actionContainer}>
          {isEditable && (
            <TouchableOpacity
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.primary,
                paddingVertical: 14,
                borderRadius: 12,
                gap: 8,
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.25,
                shadowRadius: 4,
                elevation: 3,
              }}
              onPress={handleEdit}
              activeOpacity={0.8}
            >
              <Ionicons name="create-outline" size={20} color="#fff" />
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>
                Edit Job
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#10B981",
              paddingVertical: 14,
              borderRadius: 12,
              gap: 8,
              shadowColor: "#10B981",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.25,
              shadowRadius: 4,
              elevation: 3,
            }}
            onPress={() => setShowRepostModal(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="repeat" size={20} color="#fff" />
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>
              {isEditable ? "Repost" : "Repost This Job"}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Elderly-Friendly Fast Repost Modal */}
      <RepostJobModal
        visible={showRepostModal}
        job={job}
        onClose={() => setShowRepostModal(false)}
        onSuccess={() => {
          navigation.goBack();
        }}
        onEditFullDetails={(jobData) => {
          navigation.navigate("MainHome", {
            screen: "PostJob",
            params: { editJob: jobData },
          });
        }}
      />

      <JobLifecycleGuideModal
        visible={showGuideModal}
        role="worker"
        jobType={guideJobType}
        onGotIt={() => setShowGuideModal(false)}
        onDontShowAgain={async () => {
          await setJobGuideDismissed(currentUserId, "worker", guideJobType, true);
          setShowGuideModal(false);
        }}
      />

      {/* Interactive Worker Job Applied Peak Modal */}
      <JobAppliedModal
        visible={showAppliedModal}
        jobTitle={job?.name}
        onClose={() => {
          setShowAppliedModal(false);
          navigation.goBack();
        }}
        onViewApplications={() => {
          setShowAppliedModal(false);
          (navigation as any).navigate("MainHome", {
            screen: "Status",
          });
        }}
        onExploreMore={() => {
          setShowAppliedModal(false);
          navigation.goBack();
        }}
      />

      {/* Worker Background Verification Fee Modal (₹60) */}
      <WorkerVerificationFeeModal
        visible={showVerificationFeeModal}
        onClose={() => setShowVerificationFeeModal(false)}
        onSuccess={() => {
          dispatch(completeVerificationFee({ isPaid: true, amount: 60 }));
          setShowVerificationFeeModal(false);
          if (userData?.backgroundCheck?.status === "approved") {
            executeApplyJob();
          } else {
            navigation.navigate("BackgroundCheck", {
              onSuccess: () => executeApplyJob(),
            });
          }
        }}
      />
    </View>
  );
};

export default JobDetails;
