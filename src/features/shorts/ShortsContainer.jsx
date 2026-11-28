// NAYA: ShortsContainer — AI Shorts feature ka main orchestrator
import { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import MovieFilterIcon from '@mui/icons-material/MovieFilter';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';

import { useTranslation } from '../../i18n/useTranslation';
import PageHeader from '../../common/components/motion/PageHeader';
import AnimatedSection from '../../common/components/motion/AnimatedSection';
import { showToast } from '../../store/redux/slices/toastSlice';
import { shortsApiAction } from './shortsApiSlice';

import SourceCard from './components/SourceCard';
import OptionsPanel from './components/OptionsPanel';
import ProgressCard from './components/ProgressCard';
import ClipsGrid from './components/ClipsGrid';
import RangeSelector from './components/RangeSelector';
import JobHistory from './components/JobHistory';

// NAYA: active status check — polling ke liye
const ACTIVE_STATUSES = new Set(['queued', 'downloading', 'transcribing', 'analyzing', 'rendering']);

// NAYA: default options
const DEFAULT_OPTIONS = {
  facecamCrop: false,
  captions: true,
  originalAudio: true,
  musicTrack: null,
  musicVolume: 25,
  voiceoverFile: null,
  voiceoverVolume: 100,
  minSec: 20,
  maxSec: 60,
};

const DEFAULT_RANGE = { enabled: false, startSec: null, endSec: null, valid: true, required: false };

const ShortsContainer = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Ref for scrolling results into view on mobile when job starts
  const resultsRef = useRef(null);

  // NAYA: state management
  const [sourceData, setSourceData] = useState(null);
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [activeJobId, setActiveJobId] = useState(() => searchParams.get('job') || null);
  const [isCreatingJob, setIsCreatingJob] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [range, setRange] = useState(DEFAULT_RANGE);
  const handleRangeChange = useCallback((r) => setRange(r), []);

  // NAYA: RTK Query hooks
  const { data: config } = shortsApiAction.useGetShortsConfigQuery();
  const [createJob] = shortsApiAction.useCreateJobMutation();
  const [createUploadJob] = shortsApiAction.useCreateUploadJobMutation();
  const [regenerate, { isLoading: isRegenerating }] = shortsApiAction.useRegenerateMutation();
  const { data: jobsList = [], refetch: refetchListJobs } = shortsApiAction.useListJobsQuery();

  // NAYA: active job polling
  const jobState = shortsApiAction.endpoints.getJob.useQueryState(activeJobId);
  const activeJob = jobState.data;
  const isJobActive = Boolean(activeJobId && (!activeJob || ACTIVE_STATUSES.has(activeJob.status)));
  shortsApiAction.endpoints.getJob.useQuerySubscription(activeJobId, {
    skip: !activeJobId,
    pollingInterval: isJobActive ? 4000 : 0,
  });

  // NAYA: job done/failed hone par listJobs refetch karo
  useEffect(() => {
    if (activeJob?.status === 'done' || activeJob?.status === 'failed') {
      refetchListJobs();
    }
  }, [activeJob?.status, refetchListJobs]);

  // NAYA: URL me job id sync karo
  useEffect(() => {
    if (location.pathname !== '/shorts') return;
    if (activeJobId) {
      if (searchParams.get('job') === activeJobId) return;
      setSearchParams({ job: activeJobId }, { replace: true });
    } else {
      if (!searchParams.has('job')) return;
      setSearchParams({}, { replace: true });
    }
  }, [activeJobId, location.pathname, searchParams, setSearchParams]);

  // NAYA: mobile me results scroll — when job starts on any screen size
  useEffect(() => {
    if (activeJobId && resultsRef.current) {
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 200);
    }
  }, [activeJobId]);

  // Source selection handler
  const handleSourceReady = useCallback((data) => {
    setSourceData(data);
  }, []);

  // Range constants
  const sourceDurationSec = sourceData?.mode === 'upload' ? sourceData?.durationSec : sourceData?.info?.durationSec;
  const rangeShown = Boolean(sourceDurationSec);
  const rangeActive = rangeShown && range.enabled;
  const rangeBlocked = rangeActive && !range.valid;

  const buildJobFormData = () => {
    const fd = new FormData();
    if (sourceData.mode === 'upload') {
      fd.append('video', sourceData.file);
      if (sourceData.title?.trim()) fd.append('title', sourceData.title.trim());
    } else {
      fd.append('url', sourceData.url);
    }
    fd.append('facecamCrop', String(options.facecamCrop));
    fd.append('captions', String(options.captions));
    fd.append('originalAudio', String(options.originalAudio));
    fd.append('musicVolume', String(options.musicVolume));
    fd.append('voiceoverVolume', String(options.voiceoverVolume));
    fd.append('minSec', String(options.minSec));
    fd.append('maxSec', String(options.maxSec));
    if (rangeActive) {
      fd.append('rangeStart', String(range.startSec));
      fd.append('rangeEnd', String(range.endSec));
    }
    if (options.musicTrack?._id) fd.append('musicTrackId', options.musicTrack._id);
    if (options.voiceoverFile) fd.append('voiceover', options.voiceoverFile);
    return fd;
  };

  const handleGenerate = async () => {
    if (!sourceData) {
      dispatch(showToast({ message: 'Please provide a video source first.', variant: 'warning' }));
      return;
    }
    if (sourceData.mode === 'upload' && !sourceData.file) {
      dispatch(showToast({ message: 'Please select a video file first.', variant: 'warning' }));
      return;
    }
    if (sourceData.mode !== 'upload' && !sourceData.url) {
      dispatch(showToast({ message: 'Please fetch a video first.', variant: 'warning' }));
      return;
    }
    if (rangeBlocked) {
      dispatch(showToast({ message: 'Please fix the timestamp range first.', variant: 'warning' }));
      return;
    }

    setIsCreatingJob(true);
    try {
      const fd = buildJobFormData();
      const result = sourceData.mode === 'upload'
        ? await createUploadJob(fd).unwrap()
        : await createJob(fd).unwrap();
      const newId = result?.id || result?._id || result?.jobId;
      if (newId) setActiveJobId(newId);
    } catch (err) {
      // 409 = a job is already running -> resume it
      if (err?.status === 409) {
        dispatch(showToast({ message: 'A job is already running. Resuming it.', variant: 'info' }));
        const running = jobsList.find((j) => ACTIVE_STATUSES.has(j.status));
        if (running) setActiveJobId(running.id);
      }
      // Safety net: if the browser could not read the video length, the backend tells us.
      // Use it so the "Video section" card appears and the user can pick a range.
      if (err?.data?.code === 'VIDEO_TOO_LONG' && err?.data?.data?.durationSec && sourceData?.mode === 'upload') {
        setSourceData((prev) => (prev ? { ...prev, durationSec: err.data.data.durationSec } : prev));
      }
      // Other errors: toast is already shown by the API interceptor
    } finally {
      setIsCreatingJob(false);
    }
  };

  // Regenerate handler
  const handleRegenerate = async () => {
    if (!activeJobId) return;
    try {
      const res = await regenerate(activeJobId).unwrap();
      if (res?.id) {
        setActiveJobId(res.id);
        dispatch(showToast({ message: 'Regenerating 3 new shorts...', variant: 'success' }));
      }
    } catch {
      // Handled
    }
  };

  // Start over handler
  const handleStartOver = () => {
    setActiveJobId(null);
    setSourceData(null);
    setOptions(DEFAULT_OPTIONS);
    setRange(DEFAULT_RANGE);
    setResetKey((k) => k + 1);
  };

  const handleCreatePost = useCallback((presetData) => {
    navigate('/create', { state: { shortsPreset: presetData } });
  }, [navigate]);

  const handleSelectJob = (jobId) => {
    setActiveJobId(jobId);
  };

  const isJobRunning = activeJob && ACTIVE_STATUSES.has(activeJob.status);
  const showProgress = activeJob && !['done'].includes(activeJob.status) && activeJob.status !== undefined;
  const authorized = sourceData?.mode === 'upload' ? true : sourceData?.info?.authorized;

  return (
    <AnimatedSection direction="none" sx={{ width: '100%', overflowX: 'hidden', px: { xs: 1.5, sm: 2, md: 0 } }}>
      <PageHeader
        icon={<MovieFilterIcon sx={{ fontSize: { xs: 24, sm: 28 } }} />}
        title={t('shorts_title')}
        subtitle={
          config?.youtubeEnabled !== true
            ? 'Turn your long videos into 3 viral-ready short clips with AI.'
            : t('shorts_subtitle')
        }
      />

      {/* Main Content: Flex column with responsive ordering (< md: results first when activeJob) */}
      <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%', position: 'relative', zIndex: 1 }}>
        {/* SECTION A — Setup */}
        <Box
          sx={{
            order: { xs: activeJob ? 2 : 1, md: 1 },
            display: 'grid',
            gap: { xs: 2, md: 3 },
            width: '100%',
            '& > *': { minWidth: 0 },
          }}
        >
          {/* Row 1: SourceCard and (when rangeShown) RangeSelector */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                md: rangeShown ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 760px)',
              },
              justifyContent: 'center',
              alignItems: 'start',
              gap: { xs: 2, md: 3 },
              width: '100%',
              mx: 'auto',
              '& > *': { minWidth: 0, mb: '0 !important' },
            }}
          >
            <SourceCard
              onSourceReady={handleSourceReady}
              disabled={isJobRunning || isCreatingJob}
              resetKey={resetKey}
            />

            {rangeShown && (
              <RangeSelector
                key={`${resetKey}-${sourceData?.mode}-${sourceData?.url || sourceData?.file?.name}-${sourceData?.file?.size || 0}`}
                durationSec={sourceDurationSec}
                limits={sourceData?.info?.limits}
                disabled={isJobRunning || isCreatingJob}
                onChange={handleRangeChange}
              />
            )}
          </Box>

          {/* Row 2: OptionsPanel, full width */}
          <Box sx={{ width: '100%', '& > *': { mb: '0 !important' } }}>
            <OptionsPanel
              options={options}
              onChange={setOptions}
              onGenerate={handleGenerate}
              isGenerating={isCreatingJob}
              isDisabled={isJobRunning || isCreatingJob}
              authorized={authorized}
              generateBlocked={rangeBlocked}
              blockedReason="Fix the timestamp range above to continue."
            />
          </Box>
        </Box>

        {/* SECTION B — Results, full width placed BELOW the setup */}
        <Box
          ref={resultsRef}
          sx={{
            order: { xs: activeJob ? 1 : 2, md: 2 },
            mt: { xs: 2, md: 3 },
            scrollMarginTop: 16,
            width: '100%',
          }}
        >
          {showProgress && activeJob?.status !== 'done' && (
            <ProgressCard
              job={activeJob}
              onRegenerate={handleRegenerate}
              onStartOver={handleStartOver}
              isRegenerating={isRegenerating}
            />
          )}

          {Boolean(activeJob?.clips?.length > 0) && (
            <ClipsGrid
              job={activeJob}
              onRegenerate={handleRegenerate}
              onStartOver={handleStartOver}
              onCreatePost={handleCreatePost}
              isRegenerating={isRegenerating}
            />
          )}

          {/* Job History */}
          <Box sx={{ mt: 4 }}>
            <JobHistory onSelectJob={handleSelectJob} activeJobId={activeJobId} />
          </Box>
        </Box>
      </Box>
    </AnimatedSection>
  );
};

export default ShortsContainer;
