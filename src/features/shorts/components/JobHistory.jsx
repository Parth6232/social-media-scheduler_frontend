// NAYA: JobHistory — previous jobs ki list with thumbnail, status, delete confirm
import { useState } from 'react';
import {
  Box, Typography, List, ListItem, ListItemAvatar, ListItemText, Avatar,
  IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions, Skeleton,
  CircularProgress, Button as MuiButton, Tooltip
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import HistoryIcon from '@mui/icons-material/History';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import VideoFileIcon from '@mui/icons-material/VideoFile';
import { useDispatch } from 'react-redux';
import { formatDistanceToNow } from 'date-fns';
import { useTranslation } from '../../../i18n/useTranslation';
import Button from '../../../common/Button';
import GlassCard from '../../../common/components/motion/GlassCard';
import { shortsApiAction } from '../shortsApiSlice';
import { showToast } from '../../../store/redux/slices/toastSlice';

// NAYA: status ke hisab se chip color
const STATUS_COLOR = {
  done: { bg: 'rgba(16,185,129,0.12)', text: '#10B981', border: 'rgba(16,185,129,0.3)' },
  failed: { bg: 'rgba(239,68,68,0.12)', text: '#EF4444', border: 'rgba(239,68,68,0.3)' },
  rendering: { bg: 'rgba(37,99,235,0.1)', text: '#2563EB', border: 'rgba(37,99,235,0.25)' },
  default: { bg: 'rgba(107,114,128,0.1)', text: '#6B7280', border: 'rgba(107,114,128,0.25)' },
};

const getStatusStyle = (status) => STATUS_COLOR[status] || STATUS_COLOR.default;

const RUNNING_STATUSES = new Set(['queued', 'downloading', 'transcribing', 'analyzing', 'rendering']);

const JobHistory = ({ onSelectJob, activeJobId }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [clearFailedOpen, setClearFailedOpen] = useState(false);
  const [isClearingFailed, setIsClearingFailed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const { data: jobs = [], isLoading } = shortsApiAction.useListJobsQuery(undefined, {
    pollingInterval: 15000,
  });
  const [deleteJob, { isLoading: isDeleting }] = shortsApiAction.useDeleteJobMutation();

  const failedJobs = jobs.filter((j) => j.status === 'failed');
  const failedCount = failedJobs.length;

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteJob(deleteTarget.id).unwrap();
      dispatch(showToast({ message: 'Job deleted.', variant: 'success' }));
    } catch {
      // Error toast shown by interceptor
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleClearFailedConfirm = async () => {
    if (failedJobs.length === 0) return;
    setIsClearingFailed(true);
    try {
      await Promise.allSettled(failedJobs.map((j) => deleteJob(j.id).unwrap()));
      dispatch(showToast({ message: `Cleared ${failedCount} failed jobs.`, variant: 'success' }));
    } catch {
      // Handled
    } finally {
      setIsClearingFailed(false);
      setClearFailedOpen(false);
    }
  };

  if (isLoading) {
    return (
      <GlassCard sx={{ borderRadius: 4, border: '1px solid', borderColor: 'divider', mb: 3 }}>
        <Box sx={{ p: { xs: 2, md: 3 } }}>
          {[1, 2, 3].map((i) => (
            <Box key={i} sx={{ display: 'flex', gap: 1.5, mb: 2 }}>
              <Skeleton variant="rounded" width={48} height={32} sx={{ borderRadius: 1.5, flexShrink: 0 }} />
              <Box sx={{ flex: 1 }}>
                <Skeleton variant="text" width="70%" height={16} />
                <Skeleton variant="text" width="40%" height={14} sx={{ mt: 0.5 }} />
              </Box>
            </Box>
          ))}
        </Box>
      </GlassCard>
    );
  }

  if (jobs.length === 0) return null;

  const displayedJobs = isExpanded ? jobs : jobs.slice(0, 5);

  return (
    <>
      <GlassCard sx={{ borderRadius: 4, border: '1px solid', borderColor: 'divider', mb: 3 }}>
        <Box sx={{ p: { xs: 2, md: 3 } }}>
          {/* Header */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <HistoryIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Typography variant="subtitle2" fontWeight={600} sx={{ fontSize: '0.9rem', letterSpacing: '-0.01em' }}>
                Recent jobs
              </Typography>
              <Chip
                label={jobs.length}
                size="small"
                sx={{ height: 20, fontSize: '0.7rem', fontWeight: 600, bgcolor: 'divider' }}
              />
            </Box>
            {failedCount > 0 && (
              <>
                {/* sm+: text button */}
                <MuiButton
                  variant="text"
                  size="small"
                  color="error"
                  onClick={() => setClearFailedOpen(true)}
                  sx={{
                    textTransform: 'none',
                    fontSize: '0.75rem',
                    py: 0.25, px: 1,
                    minWidth: 0,
                    fontWeight: 600,
                    display: { xs: 'none', sm: 'flex' },
                  }}
                >
                  Clear failed ({failedCount})
                </MuiButton>
                {/* xs: icon button with tooltip */}
                <Tooltip title={`Clear failed (${failedCount})`}>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setClearFailedOpen(true)}
                    aria-label={`Clear ${failedCount} failed jobs`}
                    sx={{
                      display: { xs: 'flex', sm: 'none' },
                      minWidth: 40,
                      minHeight: 40,
                    }}
                  >
                    <DeleteSweepIcon sx={{ fontSize: 20 }} />
                  </IconButton>
                </Tooltip>
              </>
            )}
          </Box>

          <List
            disablePadding
            sx={{
              ...(isExpanded ? {
                maxHeight: 420,
                overflowY: 'auto',
                pr: 0.5,
                '&::-webkit-scrollbar': { width: 4 },
                '&::-webkit-scrollbar-thumb': {
                  backgroundColor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)',
                  borderRadius: 3,
                },
              } : {}),
            }}
          >
            {displayedJobs.map((job) => {
              const style = getStatusStyle(job.status);
              const isActive = job.id === activeJobId;
              const isJobFailed = job.status === 'failed';
              const isJobDone = job.status === 'done';
              const isJobRunning = RUNNING_STATUSES.has(job.status);

              return (
                <ListItem
                  key={job.id}
                  onClick={() => onSelectJob(job.id)}
                  sx={{
                    cursor: 'pointer',
                    borderRadius: 2,
                    mb: 0.5,
                    border: '1px solid',
                    borderColor: isActive ? '#2563EB' : 'transparent',
                    bgcolor: isActive ? 'rgba(37,99,235,0.07)' : 'transparent',
                    opacity: isJobFailed ? 0.75 : 1,
                    px: 1.25,
                    py: 0.75,
                    transition: 'all 0.2s',
                    '&:hover': {
                      bgcolor: isActive
                        ? 'rgba(37,99,235,0.1)'
                        : (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                    },
                  }}
                  secondaryAction={
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        edge="end"
                        onClick={(e) => { e.stopPropagation(); setDeleteTarget(job); }}
                        aria-label="Delete job"
                        sx={{
                          color: 'text.secondary',
                          minWidth: 40,
                          minHeight: 40,
                          '&:hover': { color: '#EF4444' },
                        }}
                      >
                        <DeleteIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  }
                >
                  {/* Thumbnail */}
                  <ListItemAvatar sx={{ minWidth: { xs: 58, sm: 68 } }}>
                    {job.thumbnail ? (
                      <Avatar
                        src={job.thumbnail}
                        alt={job.videoTitle}
                        variant="rounded"
                        sx={{ width: { xs: 48, sm: 56 }, height: { xs: 32, sm: 36 }, borderRadius: 1.5 }}
                      />
                    ) : (
                      <Box
                        sx={{
                          width: { xs: 48, sm: 56 },
                          height: { xs: 32, sm: 36 },
                          borderRadius: 1.5,
                          background: 'linear-gradient(135deg, rgba(37,99,235,0.15), rgba(124,58,237,0.15))',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#2563EB',
                          border: '1px solid rgba(37,99,235,0.2)',
                        }}
                      >
                        <VideoFileIcon sx={{ fontSize: { xs: 18, sm: 20 } }} />
                      </Box>
                    )}
                  </ListItemAvatar>

                  <ListItemText
                    secondaryTypographyProps={{ component: 'div' }}
                    primary={
                      <Typography
                        variant="caption"
                        fontWeight={600}
                        noWrap
                        sx={{ display: 'block', minWidth: 0, fontSize: '0.78rem', lineHeight: 1.3 }}
                      >
                        {job.videoTitle || job.channelTitle || 'Untitled'}
                      </Typography>
                    }
                    secondary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.3, flexWrap: 'wrap' }}>
                        <Chip
                          size="small"
                          label={job.status}
                          icon={
                            isJobDone ? (
                              <CheckCircleIcon sx={{ fontSize: '13px !important' }} />
                            ) : isJobFailed ? (
                              <ErrorOutlineIcon sx={{ fontSize: '13px !important' }} />
                            ) : isJobRunning ? (
                              <CircularProgress size={12} sx={{ color: 'inherit' }} />
                            ) : undefined
                          }
                          sx={{
                            height: 18, fontSize: '0.63rem', fontWeight: 600,
                            bgcolor: style.bg, color: style.text,
                            border: `1px solid ${style.border}`,
                            textTransform: 'capitalize',
                            '& .MuiChip-icon': { ml: '4px', mr: '-2px' },
                          }}
                        />
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                          {job.clips?.length > 0 ? `${job.clips.length} clip${job.clips.length !== 1 ? 's' : ''}` : '0 clips'}
                          {job.createdAt ? ` · ${formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}` : ''}
                        </Typography>
                      </Box>
                    }
                  />
                </ListItem>
              );
            })}
          </List>

          {/* Show all / Show less toggle */}
          {jobs.length > 5 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1.5 }}>
              <MuiButton
                variant="text"
                size="small"
                onClick={() => setIsExpanded((p) => !p)}
                sx={{ textTransform: 'none', fontSize: '0.78rem', color: '#2563EB', fontWeight: 600 }}
              >
                {isExpanded ? 'Show less' : `Show all (${jobs.length})`}
              </MuiButton>
            </Box>
          )}
        </Box>
      </GlassCard>

      {/* Delete Single Job Confirm Dialog */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        sx={{ '& .MuiDialog-paper': { m: 2 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>{t('shorts_confirmDelete')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Delete job for &quot;{deleteTarget?.videoTitle || 'this video'}&quot;? This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            onClick={() => setDeleteTarget(null)}
            disabled={isDeleting}
            sx={{ borderRadius: 2 }}
          >
            {t('cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={handleDeleteConfirm}
            loading={isDeleting}
            sx={{ borderRadius: 2, bgcolor: '#EF4444', '&:hover': { bgcolor: '#DC2626' } }}
          >
            {t('delete')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Clear All Failed Jobs Confirm Dialog */}
      <Dialog
        open={clearFailedOpen}
        onClose={() => !isClearingFailed && setClearFailedOpen(false)}
        maxWidth="xs"
        fullWidth
        sx={{ '& .MuiDialog-paper': { m: 2 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>Clear failed jobs</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Delete all {failedCount} failed jobs? This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            onClick={() => setClearFailedOpen(false)}
            disabled={isClearingFailed}
            sx={{ borderRadius: 2 }}
          >
            {t('cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={handleClearFailedConfirm}
            loading={isClearingFailed}
            sx={{ borderRadius: 2, bgcolor: '#EF4444', '&:hover': { bgcolor: '#DC2626' } }}
          >
            Clear failed
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default JobHistory;
