// NAYA: ClipCard — vertical card with full 9:16 short visible directly in card
import { useState, useRef, useEffect } from 'react';
import {
  Box, Typography, Tooltip, Skeleton, FormControlLabel, Switch, IconButton,
  CircularProgress
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import DownloadIcon from '@mui/icons-material/Download';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import VideocamOffOutlined from '@mui/icons-material/VideocamOffOutlined';
import { useDispatch } from 'react-redux';
import { useTranslation } from '../../../i18n/useTranslation';
import Button from '../../../common/Button';
import { showToast } from '../../../store/redux/slices/toastSlice';
import { localStore } from '../../../store/localStore';
import { appConstants } from '../../../constant/appConstants';
import { shortsApiAction } from '../shortsApiSlice';

// Format seconds into mm:ss
const fmtTime = (sec) => {
  if (sec == null) return '--:--';
  const m = Math.floor(sec / 60);
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
};

// Format bytes into MB
const fmtMB = (bytes) => {
  if (!bytes) return null;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// Layout readable keys
const LAYOUT_KEYS = {
  center: 'shorts_layoutCenter',
  follow_face: 'shorts_layoutFace',
  facecam_split: 'shorts_layoutSplit',
};

const ClipCard = ({
  clip,
  jobId,
  isSkeleton,
  onPlayStart,
  onRegisterVideo,
  onCreatePost,
  showCredit,
  index,
}) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const videoRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [clipToPost] = shortsApiAction.useClipToPostMutation();
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [includeCredit, setIncludeCredit] = useState(true);

  // Register video element for one-at-a-time playback
  useEffect(() => {
    if (videoRef.current && onRegisterVideo) {
      onRegisterVideo(videoRef.current);
    }
  }, [onRegisterVideo]);

  // Auth-aware download: fetch with Bearer token & trigger download
  const handleDownload = async () => {
    if (clip?.index == null || !jobId) return;
    setIsDownloading(true);
    try {
      const token = localStore.getToken();
      const url = `${appConstants.apiBaseURL}/shorts/jobs/${jobId}/clips/${clip.index}/download`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `postpilot_short_${clip.index}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      dispatch(showToast({ message: 'Download started!', variant: 'success' }));
    } catch {
      dispatch(showToast({ message: 'Download failed. Please try again.', variant: 'error' }));
    } finally {
      setIsDownloading(false);
    }
  };

  // Create Post
  const handleCreatePost = async () => {
    if (!jobId || clip?.index == null) return;
    setIsCreatingPost(true);
    try {
      const result = await clipToPost({ jobId, index: clip.index, includeCredit }).unwrap();
      onCreatePost?.(result);
    } catch {
      // Error toast shown by interceptor
    } finally {
      setIsCreatingPost(false);
    }
  };

  const handlePlayOverlayClick = () => {
    if (videoRef.current) {
      videoRef.current.play();
    }
  };

  // Skeleton Card matching vertical layout
  if (isSkeleton) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '16px',
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
          overflow: 'hidden',
          width: '100%',
        }}
      >
        {/* Top Media Tile Skeleton */}
        <Box
          sx={{
            p: 1.5,
            background: 'linear-gradient(160deg, #0f172a, #111827)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Box
            sx={{
              position: 'relative',
              height: { xs: 380, md: 440, xl: 480 },
              aspectRatio: '9 / 16',
              width: 'auto',
              maxWidth: '100%',
              borderRadius: '12px',
              overflow: 'hidden',
              bgcolor: '#0f172a',
              mx: 'auto',
            }}
          >
            <Skeleton variant="rectangular" sx={{ width: '100%', height: '100%' }} />
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1,
              }}
            >
              <CircularProgress size={28} sx={{ color: '#2563EB' }} />
            </Box>
          </Box>
        </Box>

        {/* Bottom Info Skeleton */}
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.78rem' }}>
            {index ? `Creating Short ${index}…` : 'Creating Short…'}
          </Typography>
          <Skeleton variant="text" width="85%" height={22} />
          <Skeleton variant="text" width="55%" height={18} />
          <Skeleton variant="rounded" width="100%" height={42} sx={{ mt: 'auto', borderRadius: '12px' }} />
        </Box>
      </Box>
    );
  }

  if (!clip) return null;

  const layoutKey = LAYOUT_KEYS[clip.layout] || clip.layout;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '16px',
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
        overflow: 'hidden',
        width: '100%',
        transition: 'border-color 0.2s',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        '&:hover': {
          borderColor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.2)' : '#2563EB',
        },
      }}
    >
      {/* Top: Media Tile with 9:16 Video Hero */}
      <Box
        sx={{
          p: 1.5,
          background: 'linear-gradient(160deg, #0f172a, #111827)',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {!previewFailed ? (
          <Box sx={{ position: 'relative', width: 'auto', maxWidth: '100%', mx: 'auto' }}>
            {/* Native video element */}
            <Box
              component="video"
              ref={videoRef}
              src={`${clip.previewUrl}#t=0.1`}
              poster={clip.thumbUrl}
              controls
              playsInline
              preload="metadata"
              onError={() => setPreviewFailed(true)}
              onPlay={() => {
                setIsPlaying(true);
                onPlayStart?.(videoRef);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              sx={{
                height: { xs: 380, md: 440, xl: 480 },
                aspectRatio: '9 / 16',
                width: 'auto',
                maxWidth: '100%',
                borderRadius: '12px',
                objectFit: 'contain',
                background: '#000',
                display: 'block',
                mx: 'auto',
              }}
            />

            {/* Badges on the media tile */}
            {/* Top-left: Short {clip.index} */}
            <Box
              sx={{
                position: 'absolute',
                top: 8,
                left: 8,
                pointerEvents: 'none',
                bgcolor: 'rgba(0,0,0,0.55)',
                backdropFilter: 'blur(4px)',
                borderRadius: 999,
                px: 1,
                py: 0.35,
                zIndex: 2,
              }}
            >
              <Typography
                variant="caption"
                sx={{ color: '#fff', fontWeight: 700, fontSize: '0.68rem', lineHeight: 1, display: 'block' }}
              >
                Short {clip.index}
              </Typography>
            </Box>

            {/* Top-right: Duration */}
            <Box
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                pointerEvents: 'none',
                bgcolor: 'rgba(0,0,0,0.55)',
                backdropFilter: 'blur(4px)',
                borderRadius: 999,
                px: 1,
                py: 0.35,
                zIndex: 2,
              }}
            >
              <Typography
                variant="caption"
                sx={{ color: '#fff', fontWeight: 700, fontSize: '0.68rem', lineHeight: 1, display: 'block' }}
              >
                {Math.round(clip.duration)}s
              </Typography>
            </Box>

            {/* Play overlay while paused */}
            {!isPlaying && (
              <Box
                onClick={handlePlayOverlayClick}
                role="button"
                tabIndex={0}
                aria-label="Play video"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePlayOverlayClick();
                  }
                }}
                sx={{
                  position: 'absolute',
                  top: 'calc(50% - 22px)',
                  left: 'calc(50% - 22px)',
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  bgcolor: 'rgba(0,0,0,0.6)',
                  backdropFilter: 'blur(6px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  cursor: 'pointer',
                  zIndex: 2,
                  transition: 'transform 0.15s, background-color 0.15s',
                  '&:hover': {
                    transform: 'scale(1.1)',
                    bgcolor: 'rgba(37,99,235,0.85)',
                  },
                }}
              >
                <PlayArrowRounded sx={{ fontSize: 28, ml: 0.3 }} />
              </Box>
            )}
          </Box>
        ) : (
          /* Preview error state */
          <Box
            sx={{
              width: '100%',
              height: { xs: 380, md: 440, xl: 480 },
              aspectRatio: '9 / 16',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              p: 2,
              textAlign: 'center',
              gap: 1,
              bgcolor: '#0a0f1d',
              borderRadius: '12px',
              mx: 'auto',
            }}
          >
            <VideocamOffOutlined sx={{ fontSize: 36, color: '#EF4444' }} />
            <Typography variant="body2" sx={{ color: '#fff', fontWeight: 600 }}>
              Preview unavailable
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', lineHeight: 1.35, maxWidth: 220 }}>
              This clip was removed from the server. Generate new shorts.
            </Typography>
          </Box>
        )}
      </Box>

      {/* Bottom: Info Section */}
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1, flex: 1, minWidth: 0 }}>
        {/* Title + Reason Icon */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 0.75 }}>
          <Typography
            variant="subtitle2"
            sx={{
              flex: 1,
              fontSize: '0.9375rem', // 15px
              fontWeight: 600,
              lineHeight: 1.35,
              letterSpacing: '-0.01em',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {clip.title || `Short ${clip.index}`}
          </Typography>
          {clip.reason && (
            <Tooltip title={clip.reason} placement="top" arrow>
              <IconButton
                size="small"
                aria-label="Why this clip was selected"
                sx={{ flexShrink: 0, mt: -0.25, p: 0.25, minWidth: 26, minHeight: 26 }}
              >
                <InfoOutlinedIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Meta row: AccessTimeIcon + time range + layout · size */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, my: 0.25 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <AccessTimeIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
            <Typography variant="caption" sx={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
              {fmtTime(clip.start)} – {fmtTime(clip.end)}
            </Typography>
          </Box>

          <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.disabled' }}>
            ·
          </Typography>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {clip.layout && (
              <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {t(layoutKey)}
              </Typography>
            )}
            {clip.layout && fmtMB(clip.sizeBytes) && (
              <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.disabled' }}>
                ·
              </Typography>
            )}
            {fmtMB(clip.sizeBytes) && (
              <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                {fmtMB(clip.sizeBytes)}
              </Typography>
            )}
          </Box>
        </Box>

        {/* Credit toggle if showCredit */}
        {showCredit && (
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={includeCredit}
                onChange={(e) => setIncludeCredit(e.target.checked)}
                sx={{
                  mr: 0.5,
                  '& .MuiSwitch-switchBase.Mui-checked': { color: '#2563EB' },
                  '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#2563EB' },
                }}
              />
            }
            label={
              <Typography variant="caption" noWrap sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Credit original creator
              </Typography>
            }
            sx={{ m: 0, width: '100%', mt: 0.5 }}
          />
        )}

        {/* Actions row: Create Post + Download */}
        <Box sx={{ mt: 'auto', pt: 1, display: 'flex', gap: 1, alignItems: 'center' }}>
          <Button
            variant="contained"
            size="small"
            onClick={handleCreatePost}
            loading={isCreatingPost}
            disabled={isDownloading || isCreatingPost || previewFailed}
            sx={{
              flex: 1,
              height: 42,
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
              color: '#fff',
              whiteSpace: 'nowrap',
              fontWeight: 600,
              fontSize: '0.84rem',
              textTransform: 'none',
              boxShadow: 'none',
              '&.Mui-disabled': {
                opacity: 0.5,
                color: '#fff',
              },
            }}
          >
            {t('shorts_createPost')}
          </Button>

          <Tooltip title="Download">
            <span>
              <IconButton
                onClick={handleDownload}
                disabled={isDownloading || isCreatingPost || previewFailed}
                aria-label="Download clip"
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: '12px',
                  border: '1px solid',
                  borderColor: 'divider',
                  color: 'text.primary',
                  transition: 'border-color 0.15s, color 0.15s',
                  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                  '&:hover': { borderColor: '#2563EB', color: '#2563EB' },
                }}
              >
                {isDownloading ? (
                  <Box
                    component="span"
                    sx={{
                      width: 16, height: 16, border: '2px solid currentColor',
                      borderTopColor: 'transparent', borderRadius: '50%',
                      display: 'inline-block',
                      animation: 'spin 0.8s linear infinite',
                      '@keyframes spin': { to: { transform: 'rotate(360deg)' } },
                    }}
                  />
                ) : (
                  <DownloadIcon sx={{ fontSize: 18 }} />
                )}
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
};

export default ClipCard;
