// NAYA: RangeSelector — video ka sirf ek hissa (timestamp range) chunne ke liye
//  - Video > maxMinutes (60): range ZAROORI (warning ke saath)
//  - Video <= maxMinutes: optional switch ("sirf is hisse se shorts banao")
//  - Range: kam se kam 2 min, zyada se zyada maxRangeMinutes (30)
import { useState, useMemo, useEffect } from 'react';
import { Box, Typography, Switch, FormControlLabel, TextField, Alert, Chip } from '@mui/material';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import GlassCard from '../../../common/components/motion/GlassCard';

const MIN_RANGE_SEC = 120;
const DEFAULT_LIMITS = { maxMinutes: 60, maxRangeMinutes: 30 };

// "90", "1:30", "01:30", "1:02:03" => seconds (galat => null)
export const parseTime = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  const parts = s.split(':');
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
};

export const fmtTime = (sec) => {
  const t = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
};

const RangeSelector = ({ durationSec, limits, disabled, onChange }) => {
  const maxMinutes = limits?.maxMinutes ?? DEFAULT_LIMITS.maxMinutes;
  const maxRangeMinutes = limits?.maxRangeMinutes ?? DEFAULT_LIMITS.maxRangeMinutes;
  const maxRangeSec = maxRangeMinutes * 60;

  const required = durationSec > maxMinutes * 60;
  const defaultEnd = Math.min(durationSec, maxRangeSec);

  const [enabled, setEnabled] = useState(required);
  const [from, setFrom] = useState(required ? '0:00' : '');
  const [to, setTo] = useState(required ? fmtTime(defaultEnd) : '');

  const active = required || enabled;

  const result = useMemo(() => {
    if (!active) return { valid: true, start: null, end: null, error: '' };
    const start = parseTime(from);
    const end = parseTime(to);
    if (start === null || end === null) return { valid: false, start, end, error: 'Enter time like 10:00 or 1:05:30' };
    if (start >= durationSec - 1) return { valid: false, start, end, error: `Start is beyond the video length (${fmtTime(durationSec)})` };
    if (end > durationSec) return { valid: false, start, end, error: `End can't be more than ${fmtTime(durationSec)}` };
    if (end <= start) return { valid: false, start, end, error: 'End time must be after start time' };
    const len = end - start;
    if (len < MIN_RANGE_SEC) return { valid: false, start, end, error: 'Select at least 2 minutes' };
    if (len > maxRangeSec) return { valid: false, start, end, error: `Select at most ${maxRangeMinutes} minutes (you selected ${fmtTime(len)})` };
    return { valid: true, start, end, error: '' };
  }, [active, from, to, durationSec, maxRangeSec, maxRangeMinutes]);

  // parent ko batao
  useEffect(() => {
    onChange({ enabled: active, startSec: result.start, endSec: result.end, valid: result.valid, required });
  }, [active, result.start, result.end, result.valid, required, onChange]);

  const toggle = (e) => {
    const on = e.target.checked;
    setEnabled(on);
    if (on && !from && !to) {
      setFrom('0:00');
      setTo(fmtTime(defaultEnd));
    }
  };

  // lambi video: 30-30 min ke ready-made hisse (max 8)
  const windows = useMemo(() => {
    if (!required) return [];
    const list = [];
    for (let s = 0; s < durationSec && list.length < 8; s += maxRangeSec) {
      list.push([s, Math.min(s + maxRangeSec, durationSec)]);
    }
    return list.filter(([s, e]) => e - s >= MIN_RANGE_SEC);
  }, [required, durationSec, maxRangeSec]);

  return (
    <GlassCard sx={{ width: '100%', minWidth: 0, borderRadius: '16px', border: '1px solid', borderColor: 'divider', mb: 0 }}>
      <Box sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        {/* Header row: 40x40 icon tile + title + subtitle */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 2.5, flexWrap: 'nowrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '12px',
                bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(37,99,235,0.2)' : 'rgba(37,99,235,0.1)',
                color: '#2563EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ContentCutIcon sx={{ fontSize: 19 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight={600} sx={{ lineHeight: 1.25, fontSize: '1rem', letterSpacing: '-0.01em' }}>
                Video Section
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  fontSize: '0.78rem',
                  display: { xs: 'none', sm: '-webkit-box' },
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  mt: 0.25,
                  lineHeight: 1.35,
                }}
              >
                Pick a section of the video for your clips
              </Typography>
            </Box>
          </Box>
          {/* Total duration — right aligned, sm+: inline; xs: hidden (shown below as chip) */}
          <Typography
            variant="caption"
            sx={{
              color: 'text.secondary',
              fontFamily: 'monospace',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
              px: 1.25,
              py: 0.6,
              borderRadius: '8px',
              display: { xs: 'none', sm: 'block' },
              flexShrink: 0,
              fontSize: '0.78rem',
              fontWeight: 500,
            }}
          >
            Total {fmtTime(durationSec)}
          </Typography>
        </Box>

        {/* xs: total duration as chip under header */}
        <Chip
          label={`Total ${fmtTime(durationSec)}`}
          size="small"
          sx={{
            display: { xs: 'inline-flex', sm: 'none' },
            mb: 2,
            fontFamily: 'monospace',
            fontVariantNumeric: 'tabular-nums',
            fontSize: '0.72rem',
            fontWeight: 500,
            height: 24,
            bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
            color: 'text.secondary',
            border: '1px solid',
            borderColor: 'divider',
          }}
        />

        {required ? (
          <Alert
            variant="outlined"
            severity="warning"
            icon={<WarningAmberIcon fontSize="inherit" />}
            sx={{
              mb: 2,
              borderRadius: '12px',
              py: 0.5,
              fontSize: '0.8rem',
              '& .MuiAlert-message': { fontSize: '0.8rem', lineHeight: 1.5 },
            }}
          >
            This video is {fmtTime(durationSec)} long (limit {maxMinutes} min per run). Pick a {maxRangeMinutes}-minute section below.
          </Alert>
        ) : (
          <FormControlLabel
            control={<Switch checked={enabled} onChange={toggle} disabled={disabled} size="small" />}
            label={<Typography variant="body2" sx={{ fontSize: '0.84rem' }}>Create shorts from a specific part of the video</Typography>}
            sx={{ mb: enabled ? 1.5 : 0 }}
          />
        )}

        {active && (
          <>
            {windows.length > 1 && (
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: { xs: 'nowrap', sm: 'wrap' },
                  overflowX: { xs: 'auto', sm: 'visible' },
                  gap: 1,
                  mb: 2,
                  pb: { xs: 0.5, sm: 0 },
                  '&::-webkit-scrollbar': { display: 'none' },
                  scrollbarWidth: 'none',
                }}
              >
                {windows.map(([s, e]) => {
                  const isSelected = parseTime(from) === s && parseTime(to) === e;
                  return (
                    <Chip
                      key={s}
                      size="small"
                      clickable
                      disabled={disabled}
                      label={`${fmtTime(s)} – ${fmtTime(e)}`}
                      onClick={() => { setFrom(fmtTime(s)); setTo(fmtTime(e)); }}
                      sx={{
                        flexShrink: 0,
                        fontFamily: 'monospace',
                        fontVariantNumeric: 'tabular-nums',
                        fontSize: '0.74rem',
                        height: 30,
                        borderRadius: '8px',
                        ...(isSelected
                          ? {
                              background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
                              color: '#fff',
                              fontWeight: 700,
                              border: 'none',
                            }
                          : {
                              bgcolor: (th) => th.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                              borderColor: 'divider',
                            }),
                      }}
                    />
                  );
                })}
              </Box>
            )}

            {/* From/To always side by side, 44px high */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
              <TextField
                size="small"
                label="From"
                placeholder="10:00"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                disabled={disabled}
                error={!result.valid}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '12px',
                    height: 44,
                  },
                }}
              />
              <TextField
                size="small"
                label="To"
                placeholder="40:00"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                disabled={disabled}
                error={!result.valid}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '12px',
                    height: 44,
                  },
                }}
              />
            </Box>
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 0.75, color: result.valid ? 'text.secondary' : 'error.main', fontSize: '0.75rem' }}
            >
              {result.valid
                ? `Selected ${fmtTime(result.end - result.start)} (max ${maxRangeMinutes} min). Format: mm:ss or h:mm:ss`
                : result.error}
            </Typography>
          </>
        )}
      </Box>
    </GlassCard>
  );
};

export default RangeSelector;
