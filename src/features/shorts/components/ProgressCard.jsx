// NAYA: ProgressCard — job status stepper + progress bar
import {
  Box, Typography, LinearProgress, Stepper, Step, StepLabel, Alert, Chip
} from '@mui/material';
import DownloadingIcon from '@mui/icons-material/Downloading';
import RecordVoiceOverIcon from '@mui/icons-material/RecordVoiceOver';
import SearchIcon from '@mui/icons-material/Search';
import MovieFilterIcon from '@mui/icons-material/MovieFilter';
import { useTranslation } from '../../../i18n/useTranslation';
import Button from '../../../common/Button';
import GlassCard from '../../../common/components/motion/GlassCard';

// NAYA: status se step index nikalo
const STATUS_TO_STEP = {
  queued: 0,
  downloading: 0,
  transcribing: 1,
  analyzing: 2,
  rendering: 3,
  done: 4,
  failed: -1,
};

const STEP_ICONS = [DownloadingIcon, RecordVoiceOverIcon, SearchIcon, MovieFilterIcon];

const ProgressCard = ({ job, onRegenerate, onStartOver, isRegenerating }) => {
  const { t } = useTranslation();

  const steps = [
    t('shorts_stepDownload'),
    t('shorts_stepTranscribe'),
    t('shorts_stepMoments'),
    t('shorts_stepRender'),
  ];

  const activeStep = STATUS_TO_STEP[job?.status] ?? 0;
  const isFailed = job?.status === 'failed';
  const isDone = job?.status === 'done';

  const progress = job?.progress ?? 0;
  const failedStep = progress < 34 ? 0 : progress < 62 ? 2 : 3;

  return (
    <GlassCard sx={{ mb: 3, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {/* Title + status chip on left, big percentage on right */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle2" fontWeight={600} sx={{ fontSize: '0.9rem', letterSpacing: '-0.01em' }}>
              Processing
            </Typography>
            <Chip
              size="small"
              label={job?.status ?? 'queued'}
              sx={{
                fontWeight: 600, fontSize: '0.72rem', textTransform: 'capitalize',
                bgcolor: isFailed
                  ? 'rgba(239,68,68,0.12)'
                  : isDone
                    ? 'rgba(16,185,129,0.12)'
                    : 'rgba(37,99,235,0.1)',
                color: isFailed ? '#EF4444' : isDone ? '#10B981' : '#2563EB',
                border: '1px solid',
                borderColor: isFailed
                  ? 'rgba(239,68,68,0.3)'
                  : isDone
                    ? 'rgba(16,185,129,0.3)'
                    : 'rgba(37,99,235,0.25)',
              }}
            />
          </Box>
          {!isFailed && (
            <Typography
              variant="h6"
              fontWeight={700}
              sx={{ fontVariantNumeric: 'tabular-nums', fontFamily: 'monospace', fontSize: { xs: '1.1rem', sm: '1.25rem' } }}
            >
              {progress}%
            </Typography>
          )}
        </Box>

        {/* Stepper — alternativeLabel with thin connectors */}
        <Stepper
          activeStep={isFailed ? failedStep : activeStep}
          alternativeLabel
          sx={{
            mb: 2.5,
            // thinner connector lines
            '& .MuiStepConnector-line': {
              borderTopWidth: 1,
              borderColor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)',
            },
            '& .MuiStepConnector-root.Mui-completed .MuiStepConnector-line': {
              borderColor: '#10B981',
            },
            '& .MuiStepConnector-root.Mui-active .MuiStepConnector-line': {
              borderColor: '#2563EB',
            },
            '& .MuiStepLabel-label': { fontSize: { xs: '0.65rem', sm: '0.72rem' }, mt: 0.5 },
            // On xs: show only the active step's label to save space
            '& .MuiStepLabel-label:not(.Mui-active)': {
              display: { xs: 'none', sm: 'block' },
            },
            '& .MuiStepIcon-root.Mui-active': { color: '#2563EB' },
            '& .MuiStepIcon-root.Mui-completed': { color: '#10B981' },
          }}
        >
          {steps.map((label, i) => (
            <Step key={label} completed={!isFailed && activeStep > i}>
              <StepLabel
                error={isFailed && i === failedStep}
                icon={(() => {
                  const Icon = STEP_ICONS[i];
                  return <Icon sx={{ fontSize: 18 }} />;
                })()}
              >
                {label}
              </StepLabel>
            </Step>
          ))}
        </Stepper>

        {/* Slim rounded progress bar + stage text underneath */}
        {!isFailed && (
          <Box sx={{ mb: 1 }}>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{
                borderRadius: 4,
                height: 6,
                bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(37,99,235,0.15)' : 'rgba(37,99,235,0.1)',
                '& .MuiLinearProgress-bar': {
                  background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
                  borderRadius: 4,
                },
              }}
            />
            {job?.stage && (
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1, fontSize: '0.72rem' }}>
                {job.stage}
              </Typography>
            )}
          </Box>
        )}

        {/* Warning */}
        {job?.warning && !isFailed && (
          <Alert severity="info" sx={{ mt: 2, borderRadius: 2, '& .MuiAlert-message': { fontSize: '0.8rem' } }}>
            {job.warning}
          </Alert>
        )}

        {/* Failed state */}
        {isFailed && (
          <>
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2, '& .MuiAlert-message': { fontSize: '0.8rem' } }}>
              {job?.error || 'Something went wrong. Please try again.'}
            </Alert>
            {/* Buttons: stacked on xs, side by side on sm+ */}
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5 }}>
              <Button
                variant="contained"
                onClick={onRegenerate}
                loading={isRegenerating}
                fullWidth
                sx={{
                  borderRadius: 2.5,
                  py: 1,
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
                  color: '#fff',
                  minHeight: 44,
                }}
              >
                {t('shorts_tryAgain') || 'Try again'}
              </Button>
              <Button
                variant="outlined"
                onClick={onStartOver}
                disabled={isRegenerating}
                fullWidth
                sx={{ borderRadius: 2.5, py: 1, borderColor: 'divider', minHeight: 44 }}
              >
                {t('shorts_newVideo') || 'New video'}
              </Button>
            </Box>
          </>
        )}
      </Box>
    </GlassCard>
  );
};

export default ProgressCard;
