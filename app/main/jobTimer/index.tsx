/**
 * Job Timer Screen
 *
 * Main screen for tracking work time, shared by workers and employers.
 * Features instant updates via Socket.IO and optimistic UI transitions.
 */

import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { View, Text, ScrollView, RefreshControl } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import * as Location from "expo-location";
import { Header } from "../../../components/header";
import { JobDetailsSkeleton } from "../../../components/Shimmer/Skeletons";
import { useTheme } from "../../../contexts/ThemeContext";
import { useAlert } from "../../../components/CustomAlert/AlertProvider";
import Toast from "react-native-toast-message";
import { createStyles } from "./styles";
import RatingModal from "../../../components/RatingModal";
import JobLifecycleGuideModal from "../../../components/JobLifecycleGuideModal";
import {
  getJobGuideDismissed,
  setJobGuideDismissed,
} from "../../../utilities/mmkvStore";
import {
  markWorkerNoShow,
  markArrival,
  approveWorkerArrival,
  submitRating,
} from "../../../services/api";
import { resetActiveJobThrottle } from "../../../hooks/useActiveJob";

// Custom hooks
import { useServerTimer } from "./hooks/useServerTimer";
import { useJobSession } from "./hooks/useJobSession";
import { useEmployerDashboard } from "./hooks/useEmployerDashboard";

// Components
import WorkerTimerView from "./components/WorkerTimerView";
import EmployerDashboardView from "./components/EmployerDashboardView";
import VerificationPendingView from "./components/VerificationPendingView";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../../redux/store";
import { clearActiveJob } from "../../../redux/reducers/jobReducer";

interface JobTimerRouteParams {
  jobId: string;
  jobName: string;
  isEmployer?: boolean;
  employerId?: string;
  employerName?: string;
  employerImage?: string;
  employerPhoneNumber?: string;
}

const JobTimerScreen = () => {
  const dispatch = useDispatch();
  const route = useRoute();
  console.log(route.params);
  const {
    jobId,
    jobName,
    isEmployer = false,
    employerId,
    employerName,
    employerPhoneNumber: employerPhoneNumberParam,
  } = route.params as JobTimerRouteParams;

  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { showAlert } = useAlert();

  // Rating modal state
  const [isRatingModalVisible, setIsRatingModalVisible] = useState(false);
  const [selectedWorkerForRating, setSelectedWorkerForRating] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // Use appropriate hook based on role
  const workerSession = useJobSession(isEmployer ? "" : jobId);
  const employerDashboard = useEmployerDashboard(isEmployer ? jobId : "");

  // Calculate display time for worker (server-side calculation)
  const { displayTime } = useServerTimer(
    isEmployer ? null : workerSession.session?.session || null,
    isEmployer ? null : workerSession.lastSyncTime
  );

  const activeJob = useSelector((state: RootState) => state.activeJob);
  const isRunningActiveSession =
    !isEmployer && workerSession.session?.session?.status === "active";

  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({
      gestureEnabled: !isRunningActiveSession,
    });
  }, [isRunningActiveSession, navigation]);

  // Back button press handler
  const handleBackPress = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.reset({
        index: 0,
        routes: [{ name: "MainHome" as never }],
      });
    }
  }, [navigation]);

  // Determine loading state
  const loading = isEmployer
    ? employerDashboard.loading
    : workerSession.loading;

  // Auto-dismiss and redirect to Home if worker's session/job is completed, no-show, or unassigned
  useEffect(() => {
    if (isEmployer || loading) return;

    const sStatus = workerSession.session?.session?.status;
    const aStatus = (workerSession.session?.session as any)?.arrivalStatus;
    const jStatus = (workerSession.session?.job as any)?.jobStatus;
    const forbidden = workerSession.forbiddenMessage || "";
    const isUnassigned =
      forbidden.toLowerCase().includes("not assigned") ||
      forbidden.toLowerCase().includes("job not found");

    if (
      sStatus === "completed" ||
      (sStatus as any) === "no_show" ||
      aStatus === "no_show" ||
      jStatus === "completed" ||
      jStatus === "cancelled" ||
      isUnassigned
    ) {
      console.log(
        "🧹 [JobTimerScreen] Job is finished, cancelled, or unassigned. Dismissing screen.",
        { sStatus, aStatus, jStatus, forbidden }
      );

      resetActiveJobThrottle();
      dispatch(clearActiveJob());

      if (jStatus === "cancelled") {
        Toast.show({
          type: "info",
          text1: "Job Cancelled",
          text2: "This job has been cancelled.",
        });
      } else if ((sStatus as any) === "no_show" || aStatus === "no_show") {
        Toast.show({
          type: "info",
          text1: "Marked Absent",
          text2: "You were marked as absent for this job.",
        });
      } else if (sStatus === "completed" || jStatus === "completed") {
        Toast.show({
          type: "success",
          text1: "Job Completed",
          text2: "This work session has been completed.",
        });
      } else if (isUnassigned) {
        Toast.show({
          type: "info",
          text1: "Job Ended",
          text2: "You are no longer assigned to this job or it has closed.",
        });
      }

      // Reset navigation back to MainHome tab layout
      navigation.reset({
        index: 0,
        routes: [{ name: "MainHome" as never }],
      });
    }
  }, [
    isEmployer,
    loading,
    workerSession.session?.session?.status,
    (workerSession.session?.job as any)?.jobStatus,
    workerSession.forbiddenMessage,
    dispatch,
    navigation,
  ]);


  // Handle refresh
  const handleRefresh = async () => {
    if (isEmployer) {
      await employerDashboard.refresh();
    } else {
      await workerSession.refresh();
    }
  };

  const [isRatingAll, setIsRatingAll] = useState(false);
  const [ratingAllLoading, setRatingAllLoading] = useState(false);

  // Handle rating submission
  const openRatingModal = (worker: any) => {
    setIsRatingAll(false);
    setSelectedWorkerForRating({ id: worker.id, name: worker.name });
    setIsRatingModalVisible(true);
  };

  const openRateAllModal = () => {
    setIsRatingAll(true);
    setSelectedWorkerForRating(null);
    setIsRatingModalVisible(true);
  };

  const handleSubmitRating = async (rating: number, comment: string) => {
    const workers = employerDashboard.dashboard?.summary?.workers || [];

    if (isRatingAll) {
      const unratedCompleted = workers.filter(
        (w: any) => w.status === "completed" && !w.hasRated
      );
      if (unratedCompleted.length === 0) {
        setIsRatingModalVisible(false);
        setIsRatingAll(false);
        return;
      }

      try {
        setRatingAllLoading(true);
        await Promise.all(
          unratedCompleted.map((w: any) =>
            submitRating({
              ratedUser: w.id,
              job: jobId,
              role: "employee",
              rating,
              comment,
            })
          )
        );
        setIsRatingModalVisible(false);
        setIsRatingAll(false);
        resetActiveJobThrottle();
        await employerDashboard.refresh();
        dispatch(clearActiveJob());
        Toast.show({
          type: "success",
          text1: "All Workers Rated",
          text2: `Rated ${unratedCompleted.length} worker(s) successfully.`,
        });
      } catch (error: any) {
        Toast.show({
          type: "error",
          text1: "Error",
          text2:
            error?.response?.data?.message || "Failed to submit worker ratings.",
        });
      } finally {
        setRatingAllLoading(false);
      }
      return;
    }

    if (!selectedWorkerForRating) return;

    try {
      await employerDashboard.submitWorkerRating(
        selectedWorkerForRating.id,
        rating,
        comment
      );
      setIsRatingModalVisible(false);
      resetActiveJobThrottle();
      await employerDashboard.refresh();

      const remainingUnrated = workers.filter(
        (w: any) =>
          w.id !== selectedWorkerForRating.id &&
          w.status === "completed" &&
          !w.hasRated
      );

      if (remainingUnrated.length === 0) {
        dispatch(clearActiveJob());
        Toast.show({
          type: "success",
          text1: "Rating Submitted",
          text2: "All completed workers have been rated.",
        });
      } else {
        Toast.show({
          type: "success",
          text1: "Rating Submitted",
          text2: `${remainingUnrated.length} worker(s) remaining (optional).`,
        });
      }
    } catch (error) {
      // Error handled in hook
    }
  };

  const [arrivalLoading, setArrivalLoading] = useState(false);
  const [approvingWorkerId, setApprovingWorkerId] = useState<string | null>(
    null
  );

  const handleMarkArrival = useCallback(async () => {
    if (arrivalLoading || !jobId) return;
    setArrivalLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Toast.show({
          type: "error",
          text1: "Location Permission Required",
          text2: "Enable location access to verify you are at the job site.",
        });
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const response = await markArrival(
        jobId,
        loc.coords.latitude,
        loc.coords.longitude
      );

      if (response.data?.success) {
        Toast.show({
          type: "success",
          text1: "Arrival Marked",
          text2:
            response.data?.message ||
            "Waiting for employer approval to start work.",
        });
        await workerSession.refresh();
      } else {
        Toast.show({
          type: "error",
          text1: "Arrival Failed",
          text2: response.data?.message || "Could not mark arrival.",
        });
      }
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Arrival Failed",
        text2:
          error?.response?.data?.message ||
          "Please ensure you are within 500m of the job site.",
      });
    } finally {
      setArrivalLoading(false);
    }
  }, [arrivalLoading, jobId, workerSession]);

  const handleApproveArrival = useCallback(
    async (worker: any) => {
      if (!jobId || !worker?.id || approvingWorkerId) return;
      setApprovingWorkerId(worker.id);
      try {
        const response = await approveWorkerArrival(jobId, worker.id);
        if (response.data?.success) {
          Toast.show({
            type: "success",
            text1: "Arrival Approved",
            text2: `${worker.name} can now start their work timer.`,
          });
          await employerDashboard.refresh();
        } else {
          Toast.show({
            type: "error",
            text1: "Approval Failed",
            text2: response.data?.message || "Could not approve arrival.",
          });
        }
      } catch (error: any) {
        Toast.show({
          type: "error",
          text1: "Approval Failed",
          text2:
            error?.response?.data?.message ||
            "Could not approve worker arrival.",
        });
      } finally {
        setApprovingWorkerId(null);
      }
    },
    [jobId, approvingWorkerId, employerDashboard]
  );

  // Handle marking worker as no-show
  const handleMarkWorkerNoShow = useCallback(
    (worker: any) => {
      showAlert({
        type: "warning",
        title: "Mark as Absent / No-Show",
        message: `Are you sure you want to mark ${worker.name} as absent / no-show? This worker will not participate in this job.`,
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Mark Absent",
            style: "destructive",
            onPress: async () => {
              try {
                const response = await markWorkerNoShow(jobId, worker.id);
                if (response.data?.success) {
                  Toast.show({
                    type: "info",
                    text1: "Worker Marked Absent",
                    text2: `${worker.name} has been marked as absent.`,
                  });
                  await employerDashboard.refresh();
                } else {
                  Toast.show({
                    type: "error",
                    text1: "Failed",
                    text2:
                      response.data?.message ||
                      "Could not mark worker as absent.",
                  });
                }
              } catch (error: any) {
                Toast.show({
                  type: "error",
                  text1: "Error",
                  text2:
                    error?.response?.data?.message ||
                    "Failed to mark worker absent.",
                });
              }
            },
          },
        ],
      });
    },
    [jobId, employerDashboard, showAlert]
  );

  // Handle complete with confirmation
  const handleCompleteWithConfirmation = () => {
    showAlert({
      type: "warning",
      title: "Mark Work Completed",
      message:
        "Only mark the work as completed after finishing your assigned work.",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Mark Completed",
          style: "destructive",
          onPress: () => workerSession.completeSession("Work completed"),
        },
      ],
    });
  };

  const userData = useSelector((state: RootState) => state.authentication.userData);
  const currentUserId = (userData as any)?.id || (userData as any)?._id;
  const [showGuideModal, setShowGuideModal] = useState(false);
  const hasCheckedGuideRef = useRef(false);

  useEffect(() => {
    if (loading || !currentUserId || hasCheckedGuideRef.current) return;
    hasCheckedGuideRef.current = true;
    const role = isEmployer ? "employer" : "worker";
    getJobGuideDismissed(currentUserId, role, "one_day").then((dismissed) => {
      if (!dismissed) {
        setShowGuideModal(true);
      }
    });
  }, [loading, currentUserId, isEmployer]);

  const handleGuideGotIt = () => {
    setShowGuideModal(false);
  };

  const handleGuideDontShowAgain = async () => {
    const role = isEmployer ? "employer" : "worker";
    await setJobGuideDismissed(currentUserId, role, "one_day", true);
    setShowGuideModal(false);
  };

  const handleViewReview = useCallback(
    (worker: any) => {
      showAlert({
        type: "info",
        title: `Review for ${worker.name}`,
        message: `Rating: ${worker.rating}/5${
          worker.reviewComment
            ? `\n\n"${worker.reviewComment}"`
            : "\n\nNo written comment."
        }`,
        buttons: [{ text: "OK", style: "default" }],
      });
    },
    [showAlert]
  );

  const job = isEmployer
    ? employerDashboard.dashboard?.job || employerDashboard.dashboard?.jobInfo
    : workerSession.session?.job;
  const employer = workerSession.session?.employer;

  return (
    <View style={styles.container}>
      <Header
        title={isEmployer ? "Manage Workers" : "Active Job"}
        showBackButton={true}
        disableButtonPress={false}
        onBackPress={handleBackPress}
      />
      {loading ? (
        <JobDetailsSkeleton />
      ) : (
        <>
          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
            alwaysBounceVertical={true}
            bounces={true}
            refreshControl={
              <RefreshControl
                refreshing={loading}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
              />
            }
          >
            {/* Job Info Card */}
            <View style={styles.jobInfoCard}>
              <Text style={styles.jobTitle}>{jobName || job?.name}</Text>
              {employer && !isEmployer && (
                <Text style={styles.employerName}>
                  Employer: {employer.firstName} {employer.lastName}
                </Text>
              )}
              {job?.description && (
                <Text style={styles.jobDescription}>{job.description}</Text>
              )}
            </View>

            {/* Dynamic Views */}
            {isEmployer ? (
              <EmployerDashboardView
                dashboard={employerDashboard.dashboard}
                actionLoading={employerDashboard.actionLoading}
                lastRefreshTime={employerDashboard.lastRefreshTime}
                onInitiateJob={employerDashboard.initiateJob}
                onRateWorker={openRatingModal}
                onRateAllWorkers={openRateAllModal}
                onViewReview={handleViewReview}
                onMarkNoShow={handleMarkWorkerNoShow}
                onApproveArrival={handleApproveArrival}
                onOpenGuide={() => setShowGuideModal(true)}
                approvingWorkerId={approvingWorkerId}
                colors={colors}
                styles={styles}
              />
            ) : workerSession.isPendingVerification ? (
              <VerificationPendingView
                jobId={jobId}
                colors={colors}
                onRefresh={handleRefresh}
                actionLoading={workerSession.actionLoading}
                forbiddenMessage={workerSession.forbiddenMessage}
                employerId={employerId}
                employerName={employerName}
                employerPhoneNumber={
                  employerPhoneNumberParam || employer?.phoneNumber
                }
              />
            ) : (
              <WorkerTimerView
                session={workerSession.session}
                displayTime={displayTime}
                isOnline={workerSession.isOnline}
                lastSyncTime={workerSession.lastSyncTime}
                queueSize={workerSession.queueSize}
                actionLoading={workerSession.actionLoading}
                onStart={workerSession.startSession}
                onPause={workerSession.pauseSession}
                onResume={workerSession.resumeSession}
                onComplete={handleCompleteWithConfirmation}
                onMarkArrival={handleMarkArrival}
                onOpenGuide={() => setShowGuideModal(true)}
                arrivalLoading={arrivalLoading}
                colors={colors}
                styles={styles}
              />
            )}
          </ScrollView>
          <RatingModal
            isVisible={isRatingModalVisible}
            onClose={() => {
              setIsRatingModalVisible(false);
              setIsRatingAll(false);
            }}
            onSubmit={handleSubmitRating}
            isSubmitting={employerDashboard.actionLoading || ratingAllLoading}
            workerName={
              isRatingAll
                ? "All Completed Workers"
                : selectedWorkerForRating?.name || "Worker"
            }
          />
          <JobLifecycleGuideModal
            visible={showGuideModal}
            role={isEmployer ? "employer" : "worker"}
            jobType="one_day"
            onGotIt={handleGuideGotIt}
            onDontShowAgain={handleGuideDontShowAgain}
          />
        </>
      )}
    </View>
  );
};

export default JobTimerScreen;
