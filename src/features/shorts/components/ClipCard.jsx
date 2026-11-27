// NAYA: ClipCard — 9:16 video player + clip metadata + Download/CreatePost buttons
import { useRef, useState } from 'react';
import {
  Box, Typography, Tooltip, Skeleton, FormControlLabel, Switch, IconButton,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import DownloadIcon from '@mui/icons-material/Download';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import { useDispatch } from 'react-redux';
import { useTranslation } from '../../../i18n/useTranslation';
import Button from '../../../common/Button';
import { showToast } from '../../../store/redux/slices/toastSlice';
import { localStore } from '../../../store/localStore';
import { appConstants } from '../../../constant/appConstants';
import { shortsApiAction } from '../shortsApiSlice';

// NAYA: seconds ko mm:ss format me convert
const fmtTime = (sec) => {
  if (sec == null) return '--:--';
  const m = Math.floor(sec / 60);
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
};

// NAYA: bytes ko MB me convert
const fmtMB = (bytes) => {
  if (!bytes) return null;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// NAYA: layout key ka readable label
const LAYOUT_KEYS = {
  center: 'shorts_layoutCenter',
  follow_face: 'shorts_layoutFace',
  facecam_split: 'shorts_layoutSplit',
};

// Shared card shell styles
const cardShellSx = {
  display: 'flex',
  flexDirection: 'column',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: 4,
  overflow: 'hidden',
  maxWidth: { xs: 380, sm: 'none' },
  mx: { xs: 'auto', sm: 0 },
  bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
  transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
  '&:hover': {
    transform: 'translateY(-3px)',
    boxShadow: '0 12px 32px rgba(37,99,235,0.18)',
    borderColor: '#2563EB',
  },
};

const ClipCard = ({ clip, jobId, isSkeleton, onPlayStart, onCreatePost, showCredit }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const videoRef = useRef(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [clipToPost] = shortsApiAction.useClipToPostMutation();
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [includeCredit, setIncludeCredit] = useState(true);

  // NAYA: video play shuru hone par doosre videos pause karo
  const handlePlay = () => {
    if (onPlayStart) onPlayStart(videoRef);
  };

  // NAYA: auth-aware download — fetch with Bearer token, blob save karo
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

  // NAYA: Create Post — clipToPost call karo, navigate parent ke zariye
  const handleCreatePost = async () => {
    if (!jobId || clip?.index == null) return;
    setIsCreatingPost(true);
    try {
      const result = await clipToPost({ jobId, index: clip.index, includeCredit }).unwrap();
      onCreatePost(result);
    } catch {
      // Error toast shown by interceptor
    } finally {
      setIsCreatingPost(false);
    }
  };

  // NAYA: skeleton card — 9:16 placeholder with new card shell
  if (isSkeleton) {
    return (
      <Box sx={cardShellSx}>
        <Skeleton
          variant="rectangular"
          sx={{ width: '100%', paddingTop: '177.78%' }}
        />
        <Box sx={{ p: 1.75 }}>
          <Skeleton variant="text" width="80%" height={18} sx={{ mb: 0.5 }} />
          <Skeleton variant="text" width="60%" height={14} />
        </Box>
      </Box>
    );
  }

  if (!clip) return null;

  const layoutKey = LAYOUT_KEYS[clip.layout] || clip.layout;

  return (
    <Box sx={cardShellSx}>
      {/* 9:16 Video Player */}
      <Box sx={{ position: 'relative', width: '100%', paddingTop: '177.78%', bgcolor: '#000', flexShrink: 0 }}>
        <Box
          component="video"
          ref={videoRef}
          src={clip.previewUrl}
          poster={clip.thumbUrl}
          controls
          playsInline
          preload="metadata"
          onPlay={handlePlay}
          aria-label={clip.title || `Clip ${clip.index}`}
          sx={{
            position: 'absolute', inset: 0,
            width: '100%', height: '100%',
            objectFit: 'contain',
          }}
        />

        {/* Top-left badge: "Short N" */}
        <Box
          sx={{
            position: 'absolute', top: 8, left: 8,
            pointerEvents: 'none',
            bgcolor: 'rgba(0,0,0,0.55)',
            backdropFilter: 'blur(6px)',
            borderRadius: 999,
            px: 1, py: 0.25,
          }}
        >
          <Typography
            variant="caption"
            sx={{ color: '#fff', fontWeight: 700, fontSize: '0.7rem', lineHeight: 1 }}
          >
            Short {clip.index}
          </Typography>
        </Box>

        {/* Top-right badge: duration */}
        <Box
          sx={{
            position: 'absolute', top: 8, right: 8,
            pointerEvents: 'none',
            bgcolor: 'rgba(0,0,0,0.55)',
            backdropFilter: 'blur(6px)',
            borderRadius: 999,
            px: 1, py: 0.25,
          }}
        >
          <Typography
            variant="caption"
            sx={{ color: '#fff', fontWeight: 700, fontSize: '0.7rem', lineHeight: 1 }}
          >
            {Math.round(clip.duration)}s
          </Typography>
        </Box>
      </Box>

      {/* Info */}
      <Box sx={{ p: 1.75, flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Title row */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, mb: 1 }}>
          <Typography
            variant="subtitle2"
            fontWeight={700}
            sx={{
              flex: 1,
              fontSize: '0.9rem',
              lineHeight: 1.35,
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: 2,
              overflow: 'hidden',
              minHeight: '2.7em',
            }}
          >
            {clip.title || `Short ${clip.index}`}
          </Typography>
          {clip.reason && (
            <Tooltip title={clip.reason} placement="top" arrow>
              <IconButton size="small" sx={{ flexShrink: 0, mt: -0.25, p: 0.25 }}>
                <InfoOutlinedIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Meta row: time range · layout · size */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1.5, alignItems: 'center' }}>
          <AccessTimeIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
          <Typography variant="caption" sx={{ color: 'text.secondary', fontFamily: 'monospace' }}>
            {fmtTime(clip.start)} – {fmtTime(clip.end)}
          </Typography>
          {clip.layout && (
            <>
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>·</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t(layoutKey)}</Typography>
            </>
          )}
          {fmtMB(clip.sizeBytes) && (
            <>
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>·</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{fmtMB(clip.sizeBytes)}</Typography>
            </>
          )}
        </Box>

        {/* Creator credit toggle — only for YouTube-sourced videos */}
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
              <Typography variant="caption" noWrap sx={{ color: 'text.secondary', fontSize: '0.74rem' }}>
                Credit original creator
              </Typography>
            }
            sx={{ m: 0, mb: 1.5, width: '100%', alignItems: 'center' }}
          />
        )}

        {/* Action buttons — spacer pushes to bottom */}
        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="contained"
            size="small"
            onClick={handleCreatePost}
            loading={isCreatingPost}
            disabled={isDownloading || isCreatingPost}
            sx={{
              flex: 1,
              borderRadius: 2.5,
              textTransform: 'none',
              py: 1,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              fontSize: '0.82rem',
            }}
          >
            {t('shorts_createPost')}
          </Button>
          <Tooltip title="Download">
            <span>
              <IconButton
                onClick={handleDownload}
                disabled={isDownloading || isCreatingPost}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2.5,
                  height: 44,
                  width: 44,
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
                  <DownloadIcon sx={{ fontSize: 20 }} />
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
