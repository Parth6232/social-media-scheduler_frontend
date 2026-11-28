// NAYA: SourceCard — YouTube URL input & Direct Video Upload with 2-Tab Switcher
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Box, TextField, Typography, Chip, Alert, InputAdornment, Skeleton, ButtonBase, Tooltip
} from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import VideoFileIcon from '@mui/icons-material/VideoFile';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { useDropzone } from 'react-dropzone';
import { useDispatch } from 'react-redux';
import { useTranslation } from '../../../i18n/useTranslation';
import Button from '../../../common/Button';
import GlassCard from '../../../common/components/motion/GlassCard';
import { showToast } from '../../../store/redux/slices/toastSlice';
import { shortsApiAction } from '../shortsApiSlice';

// NAYA: YouTube URL validate karo — watch, youtu.be, shorts format support
const isValidYouTubeUrl = (url) => {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com') && (u.pathname.startsWith('/watch') || u.pathname.startsWith('/shorts'))) return true;
    if (u.hostname === 'youtu.be') return true;
    return false;
  } catch {
    return false;
  }
};

// NAYA: seconds ko mm:ss format me convert karo
const formatDuration = (sec) => {
  if (!sec && sec !== 0) return '--:--';
  const m = Math.floor(sec / 60);
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
};

// NAYA: bytes ko MB format me convert karo (e.g. 45.2 MB)
const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
};

const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500MB

const SourceCard = ({ onSourceReady, disabled, resetKey }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  // Tab mode: 'youtube' (default) vs 'upload'
  const [mode, setMode] = useState('youtube');

  // Config query for shorts features
  const { data: config, isLoading: configLoading } = shortsApiAction.useGetShortsConfigQuery();
  const youtubeEnabled = !configLoading && config?.youtubeEnabled === true;

  // YouTube tab state
  const [url, setUrl] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [videoInfo, setVideoInfo] = useState(null);
  const [urlError, setUrlError] = useState('');
  const pasteTimerRef = useRef(null);

  // Upload tab state
  const [videoFile, setVideoFile] = useState(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoPreviewUrl, setVideoPreviewUrl] = useState(null);
  const previewUrlRef = useRef(null);
  const durationRef = useRef(null); // upload ki video ki lambai (seconds) — range check ke liye
  const latestTitleRef = useRef('');

  useEffect(() => {
    latestTitleRef.current = videoTitle;
  }, [videoTitle]);

  // RTK Query source-info mutation
  const [getSourceInfo] = shortsApiAction.useGetSourceInfoMutation();

  // Switch to upload mode once config loads if youtube is disabled
  useEffect(() => {
    if (!configLoading && !youtubeEnabled && mode === 'youtube') {
      setMode('upload');
      if (videoFile) {
        onSourceReady({
          mode: 'upload',
          file: videoFile,
          title: videoTitle || videoFile.name.replace(/\.[^/.]+$/, ''),
          previewUrl: videoPreviewUrl,
          size: videoFile.size,
          durationSec: durationRef.current,
        });
      } else {
        onSourceReady(null);
      }
    }
  }, [configLoading, youtubeEnabled, mode, videoFile, videoTitle, videoPreviewUrl, onSourceReady]);

  // Reset when resetKey changes
  useEffect(() => {
    if (resetKey !== undefined) {
      setUrl('');
      setVideoInfo(null);
      setUrlError('');
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      durationRef.current = null;
      setVideoFile(null);
      setVideoTitle('');
      latestTitleRef.current = '';
      setVideoPreviewUrl(null);
    }
  }, [resetKey]);

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  // Mode change handler
  const handleModeChange = (newMode) => {
    if (newMode === 'youtube' && (!youtubeEnabled || configLoading)) return;
    if (newMode === mode || disabled || configLoading) return;
    setMode(newMode);
    if (newMode === 'youtube') {
      if (url.trim() && videoInfo) {
        onSourceReady({ mode: 'youtube', url: url.trim(), info: videoInfo });
      } else {
        onSourceReady(null);
      }
    } else {
      if (videoFile) {
        onSourceReady({
          mode: 'upload',
          file: videoFile,
          title: videoTitle || videoFile.name.replace(/\.[^/.]+$/, ''),
          previewUrl: videoPreviewUrl,
          size: videoFile.size,
          durationSec: durationRef.current,
        });
      } else {
        onSourceReady(null);
      }
    }
  };

  // ── YouTube handlers ──
  const handleFetch = async (fetchUrl) => {
    const target = fetchUrl ?? url;
    if (!target.trim()) return;
    if (!isValidYouTubeUrl(target.trim())) {
      setUrlError('Please enter a valid YouTube URL (watch, youtu.be, or /shorts).');
      return;
    }
    setUrlError('');
    setIsFetching(true);
    try {
      const info = await getSourceInfo({ url: target.trim() }).unwrap();
      setVideoInfo(info);
      onSourceReady({ mode: 'youtube', url: target.trim(), info });
    } catch {
      setVideoInfo(null);
      onSourceReady(null);
    } finally {
      setIsFetching(false);
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    clearTimeout(pasteTimerRef.current);
    if (isValidYouTubeUrl(pasted.trim())) {
      pasteTimerRef.current = setTimeout(() => handleFetch(pasted.trim()), 300);
    }
  };

  const handleUrlChange = (e) => {
    setUrl(e.target.value);
    if (urlError) setUrlError('');
    if (!e.target.value.trim()) {
      setVideoInfo(null);
      onSourceReady(null);
    }
  };

  // ── Upload handlers ──
  const onDropVideo = useCallback((acceptedFiles, fileRejections) => {
    if (fileRejections && fileRejections.length > 0) {
      const err = fileRejections[0]?.errors?.[0];
      if (err?.code === 'file-too-large') {
        dispatch(showToast({ message: 'Video file exceeds 500MB limit.', variant: 'warning' }));
      } else {
        dispatch(showToast({ message: 'Please upload an MP4, MOV, or WEBM video file (up to 500MB).', variant: 'warning' }));
      }
      return;
    }
    const file = acceptedFiles[0];
    if (!file) return;

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const preview = URL.createObjectURL(file);
    durationRef.current = null;
    previewUrlRef.current = preview;

    const defaultTitle = file.name.replace(/\.[^/.]+$/, '');
    latestTitleRef.current = defaultTitle;
    setVideoFile(file);
    setVideoPreviewUrl(preview);
    setVideoTitle(defaultTitle);

    onSourceReady({
      mode: 'upload',
      file,
      title: defaultTitle,
      previewUrl: preview,
      size: file.size,
      durationSec: null,
    });

    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.muted = true;
    const cleanup = () => {
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute('src');
      probe.load();
    };
    probe.onloadedmetadata = () => {
      const d = probe.duration;
      if (previewUrlRef.current === preview && Number.isFinite(d) && d > 0) { // ignore if the user already changed/removed the file
        durationRef.current = d;
        onSourceReady({
          mode: 'upload',
          file,
          title: latestTitleRef.current || defaultTitle,
          previewUrl: preview,
          size: file.size,
          durationSec: d,
        });
      }
      cleanup();
    };
    probe.onerror = cleanup;
    probe.src = preview;
  }, [dispatch, onSourceReady]);

  const {
    getRootProps: getVideoRootProps,
    getInputProps: getVideoInputProps,
    isDragActive: isVideoDrag,
    open: openVideoPicker,
  } = useDropzone({
    onDrop: onDropVideo,
    accept: {
      'video/mp4': ['.mp4'],
      'video/quicktime': ['.mov'],
      'video/webm': ['.webm'],
    },
    maxFiles: 1,
    maxSize: MAX_VIDEO_BYTES,
    disabled,
  });

  const handleRemoveVideo = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    durationRef.current = null;
    setVideoFile(null);
    setVideoPreviewUrl(null);
    setVideoTitle('');
    latestTitleRef.current = '';
    onSourceReady(null);
  };

  const handleTitleChange = (e) => {
    const val = e.target.value;
    latestTitleRef.current = val;
    setVideoTitle(val);
    if (videoFile) {
      onSourceReady({
        mode: 'upload',
        file: videoFile,
        title: val,
        previewUrl: videoPreviewUrl,
        size: videoFile.size,
        durationSec: durationRef.current,
      });
    }
  };

  // Browser ne video ki lambai bata di => parent ko do (60 min se lambi ho to range zaroori)
  const handleVideoMeta = (e) => {
    const d = e.target.duration;
    if (!videoFile || !Number.isFinite(d) || d <= 0) return;
    durationRef.current = d;
    onSourceReady({
      mode: 'upload',
      file: videoFile,
      title: latestTitleRef.current || videoTitle || videoFile.name.replace(/\.[^/.]+$/, ''),
      previewUrl: videoPreviewUrl,
      size: videoFile.size,
      durationSec: d,
    });
  };

  // Permission badge for YouTube video
  const renderAuthBadge = () => {
    if (!videoInfo) return null;
    if (videoInfo.authorizedBy === 'owner') {
      return (
        <Chip
          size="small"
          icon={<CheckCircleIcon sx={{ fontSize: 14 }} />}
          label={t('shorts_badgeOwner')}
          sx={{ bgcolor: 'rgba(16,185,129,0.12)', color: '#10B981', border: '1px solid rgba(16,185,129,0.3)', fontWeight: 600 }}
        />
      );
    }
    if (videoInfo.authorizedBy === 'creative_commons') {
      return (
        <Chip
          size="small"
          icon={<CheckCircleIcon sx={{ fontSize: 14 }} />}
          label={t('shorts_badgeCC')}
          sx={{ bgcolor: 'rgba(37,99,235,0.1)', color: '#2563EB', border: '1px solid rgba(37,99,235,0.25)', fontWeight: 600 }}
        />
      );
    }
    return null;
  };

  return (
    <GlassCard sx={{ width: '100%', minWidth: 0, borderRadius: '16px', border: '1px solid', borderColor: 'divider', mb: 0 }}>
      <Box sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        {/* Card Header: 40x40 Icon tile + Title + Subtitle */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '12px',
              bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
              color: '#2563EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <CloudUploadIcon sx={{ fontSize: 20 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={600} sx={{ lineHeight: 1.25, fontSize: '1rem', letterSpacing: '-0.01em' }}>
              Video Source
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: '0.78rem',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                mt: 0.25,
                lineHeight: 1.35,
              }}
            >
              {youtubeEnabled ? 'Upload a file or enter a YouTube link' : 'Upload a video file'}
            </Typography>
          </Box>
        </Box>

        {/* Source Mode Switcher: only shown when YouTube is enabled */}
        {youtubeEnabled && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              p: '4px',
              height: 44,
              borderRadius: '12px',
              bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : '#F1F5F9',
              border: '1px solid',
              borderColor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
              mb: 2.5,
              gap: 0.5,
              width: '100%',
              alignItems: 'center',
            }}
          >
            {/* Tab 1: Upload Video */}
            <ButtonBase
              onClick={() => handleModeChange('upload')}
              disabled={disabled || configLoading}
              sx={{
                minWidth: 0,
                height: '100%',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.85,
                fontWeight: 600,
                fontSize: '0.84rem',
                whiteSpace: 'nowrap',
                cursor: (disabled || configLoading) ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                ...(mode === 'upload'
                  ? {
                      bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1E293B' : '#FFFFFF',
                      color: '#2563EB',
                      boxShadow: (theme) => theme.palette.mode === 'dark'
                        ? '0 1px 3px rgba(0,0,0,0.4)'
                        : '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
                      border: (theme) => theme.palette.mode === 'dark'
                        ? '1px solid rgba(255,255,255,0.1)'
                        : '1px solid rgba(0,0,0,0.05)',
                    }
                  : {
                      bgcolor: 'transparent',
                      color: 'text.secondary',
                      '&:hover': {
                        color: 'text.primary',
                        bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.5)',
                      },
                    }),
              }}
            >
              <CloudUploadIcon sx={{ fontSize: 17, color: mode === 'upload' ? '#2563EB' : 'inherit' }} />
              <span>Upload Video</span>
            </ButtonBase>

            {/* Tab 2: YouTube */}
            <ButtonBase
              onClick={() => handleModeChange('youtube')}
              disabled={disabled || configLoading || !youtubeEnabled}
              sx={{
                minWidth: 0,
                height: '100%',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.85,
                fontWeight: 600,
                fontSize: '0.84rem',
                whiteSpace: 'nowrap',
                cursor: (disabled || configLoading || !youtubeEnabled) ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                ...(mode === 'youtube'
                  ? {
                      bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1E293B' : '#FFFFFF',
                      color: '#2563EB',
                      boxShadow: (theme) => theme.palette.mode === 'dark'
                        ? '0 1px 3px rgba(0,0,0,0.4)'
                        : '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
                      border: (theme) => theme.palette.mode === 'dark'
                        ? '1px solid rgba(255,255,255,0.1)'
                        : '1px solid rgba(0,0,0,0.05)',
                    }
                  : {
                      bgcolor: 'transparent',
                      color: !youtubeEnabled ? 'text.disabled' : 'text.secondary',
                      '&:hover': {
                        color: !youtubeEnabled ? 'text.disabled' : 'text.primary',
                        bgcolor: !youtubeEnabled ? 'transparent' : ((theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.5)'),
                      },
                    }),
              }}
            >
              <LinkIcon sx={{ fontSize: 17, color: mode === 'youtube' ? '#2563EB' : 'inherit' }} />
              <span>YouTube</span>
            </ButtonBase>
          </Box>
        )}

        {configLoading ? (
          <Skeleton variant="rounded" height={120} sx={{ borderRadius: 2 }} />
        ) : (
          <>
            {/* ── TAB 1 VIEW: YouTube Link ── */}
        {mode === 'youtube' && (
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <LinkIcon sx={{ color: '#2563EB', fontSize: 20 }} />
              <Typography variant="subtitle2" fontWeight={600}>YouTube Video</Typography>
            </Box>

            {/* URL Input row */}
            <Box sx={{ display: 'flex', gap: 1.5, mb: 1 }}>
              <TextField
                fullWidth
                size="small"
                placeholder={t('shorts_urlPlaceholder')}
                value={url}
                onChange={handleUrlChange}
                onPaste={handlePaste}
                disabled={disabled || isFetching}
                error={!!urlError}
                helperText={urlError || ''}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <LinkIcon sx={{ color: 'text.disabled', fontSize: 18 }} />
                      </InputAdornment>
                    ),
                  },
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <Button
                variant="contained"
                onClick={() => handleFetch()}
                loading={isFetching}
                disabled={disabled || !url.trim() || isFetching}
                sx={{ minWidth: 90, borderRadius: 2, flexShrink: 0 }}
              >
                {t('shorts_fetch')}
              </Button>
            </Box>

            {/* Helper text — rights note */}
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 2 }}>
              {t('shorts_rightsNote')}
            </Typography>

            {/* Loading skeleton */}
            {isFetching && (
              <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
                <Skeleton variant="rounded" width={120} height={68} sx={{ borderRadius: 2, flexShrink: 0 }} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="80%" height={20} />
                  <Skeleton variant="text" width="50%" height={16} sx={{ mt: 0.5 }} />
                  <Skeleton variant="text" width="30%" height={16} sx={{ mt: 0.5 }} />
                </Box>
              </Box>
            )}

            {/* Video info card */}
            {!isFetching && videoInfo && (
              <Box sx={{ mt: 2 }}>
                <Box
                  sx={{
                    display: 'flex', gap: 2,
                    p: 2, borderRadius: 2,
                    border: '1px solid', borderColor: 'divider',
                    bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                  }}
                >
                  {/* Thumbnail */}
                  {videoInfo.thumbnail && (
                    <Box
                      component="img"
                      src={videoInfo.thumbnail}
                      alt={videoInfo.title}
                      sx={{ width: 120, height: 68, objectFit: 'cover', borderRadius: 1.5, flexShrink: 0 }}
                    />
                  )}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="subtitle2"
                      fontWeight={600}
                      sx={{
                        display: '-webkit-box', WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical', overflow: 'hidden',
                        lineHeight: 1.35, mb: 0.5,
                      }}
                    >
                      {videoInfo.title}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                      {videoInfo.channelTitle}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.75, flexWrap: 'wrap' }}>
                      <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace' }}>
                        {formatDuration(videoInfo.durationSec)}
                      </Typography>
                      {renderAuthBadge()}
                    </Box>
                  </Box>
                </Box>

                {/* Unauthorized warning */}
                {videoInfo.authorized === false && (
                  <Alert
                    severity="warning"
                    icon={<WarningAmberIcon fontSize="inherit" />}
                    sx={{ mt: 1.5, borderRadius: 2, '& .MuiAlert-message': { fontSize: '0.8rem' } }}
                  >
                    {videoInfo.authMessage}
                  </Alert>
                )}
              </Box>
            )}
          </Box>
        )}

        {/* ── TAB 2 VIEW: Upload Video File ── */}
        {mode === 'upload' && (
          <Box>
            {!videoFile ? (
              /* Drag & Drop Upload Box */
              <Box
                {...getVideoRootProps()}
                sx={{
                  p: 3,
                  minHeight: { xs: 200, md: 240 },
                  borderRadius: '16px',
                  border: '2px dashed',
                  borderColor: isVideoDrag ? '#2563EB' : 'divider',
                  bgcolor: isVideoDrag
                    ? 'rgba(37, 99, 235, 0.08)'
                    : (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 1.5,
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    borderColor: disabled ? 'divider' : '#2563EB',
                    bgcolor: disabled ? 'transparent' : (theme) => theme.palette.mode === 'dark' ? 'rgba(37,99,235,0.04)' : 'rgba(37,99,235,0.02)',
                  },
                }}
              >
                <input {...getVideoInputProps()} />
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    background: (th) => th.palette.mode === 'dark'
                      ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.25), rgba(124, 58, 237, 0.25))'
                      : 'linear-gradient(135deg, rgba(37, 99, 235, 0.12), rgba(124, 58, 237, 0.12))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#2563EB',
                  }}
                >
                  <CloudUploadIcon sx={{ fontSize: 28 }} />
                </Box>
                <Box>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.25, fontSize: '0.95rem' }}>
                    Drop your video here
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5, fontSize: '0.8rem' }}>
                    or click to browse
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 0.75 }}>
                    <Chip
                      label="MP4 · MOV · WEBM · Max 500 MB"
                      size="small"
                      variant="outlined"
                      sx={{
                        height: 24,
                        fontSize: '0.72rem',
                        fontWeight: 500,
                        borderColor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)',
                        color: 'text.secondary',
                        bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                      }}
                    />
                  </Box>
                </Box>
              </Box>
            ) : (
              /* Uploaded Video Details + Preview + Controls */
              <Box>
                {/* 16:9 Video preview */}
                {videoPreviewUrl && (
                  <Box
                    sx={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '16 / 9',
                      maxHeight: { xs: 220, md: 260 },
                      borderRadius: '12px',
                      overflow: 'hidden',
                      bgcolor: '#000',
                      mb: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Box
                      component="video"
                      src={videoPreviewUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={handleVideoMeta}
                      sx={{
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        objectFit: 'contain',
                      }}
                    />
                  </Box>
                )}

                {/* File row: grid '40px minmax(0, 1fr) auto' */}
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                    mb: 2,
                  }}
                >
                  {/* Row 1: file icon tile | name with ellipsis | size caption */}
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: '40px minmax(0, 1fr) auto',
                      alignItems: 'center',
                      gap: 1.25,
                    }}
                  >
                    <Box
                      sx={{
                        width: 40,
                        height: 40,
                        borderRadius: '10px',
                        bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(37,99,235,0.15)' : 'rgba(37,99,235,0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#2563EB',
                      }}
                    >
                      <VideoFileIcon sx={{ fontSize: 22 }} />
                    </Box>
                    <Tooltip title={videoFile.name} placement="top">
                      <Typography
                        variant="body2"
                        fontWeight={600}
                        noWrap
                        sx={{ fontSize: '0.875rem', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.3 }}
                      >
                        {videoFile.name}
                      </Typography>
                    </Tooltip>
                    <Typography
                      variant="caption"
                      sx={{
                        color: 'text.secondary',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                        fontVariantNumeric: 'tabular-nums',
                        fontSize: '0.75rem',
                      }}
                    >
                      {formatFileSize(videoFile.size)}
                    </Typography>
                  </Box>

                  {/* Row 2: Change / Remove buttons in a 2-column grid, height 40, radius 12px */}
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 1.5 }}>
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={openVideoPicker}
                      disabled={disabled}
                      startIcon={<CloudUploadIcon sx={{ fontSize: 16 }} />}
                      sx={{
                        borderRadius: '12px',
                        textTransform: 'none',
                        fontSize: '0.78rem',
                        height: 40,
                        whiteSpace: 'nowrap',
                        fontWeight: 600,
                        borderColor: 'divider',
                      }}
                    >
                      Change
                    </Button>
                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      onClick={handleRemoveVideo}
                      disabled={disabled}
                      startIcon={<DeleteOutlinedIcon sx={{ fontSize: 16 }} />}
                      sx={{
                        borderRadius: '12px',
                        textTransform: 'none',
                        fontSize: '0.78rem',
                        height: 40,
                        whiteSpace: 'nowrap',
                        fontWeight: 600,
                      }}
                    >
                      Remove
                    </Button>
                  </Box>
                </Box>

                {/* Video Title input: full width, caption below */}
                <TextField
                  fullWidth
                  size="small"
                  label={t('shorts_videoTitleLabel') || 'Video Title (Optional)'}
                  value={videoTitle}
                  onChange={handleTitleChange}
                  placeholder={videoFile.name.replace(/\.[^/.]+$/, '')}
                  helperText={t('shorts_videoTitleHelper') || 'Defaults to filename without extension'}
                  disabled={disabled}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '12px' } }}
                />
              </Box>
            )}
          </Box>
        )}
          </>
        )}
      </Box>
    </GlassCard>
  );
};

export default SourceCard;
