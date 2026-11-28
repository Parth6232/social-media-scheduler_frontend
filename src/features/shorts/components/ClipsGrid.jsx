// NAYA: ClipsGrid — 3 shorts in ONE line with desktop 3-col grid & mobile swipe
import { useState, useRef, useCallback } from 'react';
import { Box, Typography, Button as MuiButton } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import ReplayIcon from '@mui/icons-material/Replay';
import { useTranslation } from '../../../i18n/useTranslation';
import Button from '../../../common/Button';
import ClipCard from './ClipCard';

const TOTAL_CLIPS = 3;

const ClipsGrid = ({ job, onRegenerate, onStartOver, onCreatePost, isRegenerating }) => {
  const { t } = useTranslation();
  const videoRefs = useRef([]);
  const scrollRef = useRef(null);
  const [activeScrollIdx, setActiveScrollIdx] = useState(0);

  // One-at-a-time video player handler
  const handlePlayStart = useCallback((currentElemOrRef) => {
    const activeEl = currentElemOrRef?.current || currentElemOrRef;
    videoRefs.current.forEach((el) => {
      if (el && el !== activeEl && !el.paused) {
        el.pause();
      }
    });
  }, []);

  const handleRegisterVideo = useCallback((el, idx) => {
    videoRefs.current[idx] = el;
  }, []);

  // Update active card index on mobile swipe
  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollLeft, clientWidth } = scrollRef.current;
    if (clientWidth <= 0) return;
    const cardApproxWidth = clientWidth * 0.75;
    const currentIdx = Math.round(scrollLeft / (cardApproxWidth || 1));
    setActiveScrollIdx(Math.min(Math.max(currentIdx, 0), TOTAL_CLIPS - 1));
  }, []);

  const clips = job?.clips || [];
  const totalExpected = TOTAL_CLIPS;
  const isDone = job?.status === 'done';
  const isRendering = job?.status === 'rendering';
  const showCredit = Boolean(job?.videoId && !String(job.videoId).startsWith('up_'));

  const cards = Array.from({ length: totalExpected }, (_, i) => {
    const clip = clips[i];
    const isSkeleton = !clip && (isRendering || !isDone);
    return { clip, isSkeleton, idx: i };
  });

  return (
    <Box sx={{ width: '100%', maxWidth: 1200, mx: 'auto' }}>
      {/* Grid header */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'flex-start' },
          justifyContent: 'space-between',
          gap: 1.5,
          mb: 2.5,
        }}
      >
        {/* Title + caption */}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            variant="subtitle1"
            fontWeight={700}
            sx={{ fontSize: { xs: '1.05rem', sm: '1.15rem' }, letterSpacing: '-0.01em', lineHeight: 1.25 }}
          >
            {clips.length > 0 ? `${clips.length} Shorts Ready` : 'Generating…'}
          </Typography>
          {job?.videoTitle && (
            <Typography
              variant="caption"
              sx={{
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                color: 'text.secondary',
                mt: 0.3,
                lineHeight: 1.35,
                fontSize: '0.78rem',
              }}
            >
              From: {job.videoTitle}
            </Typography>
          )}
        </Box>

        {/* Action buttons */}
        <Box
          sx={{
            display: 'flex',
            gap: 1,
            alignItems: 'center',
            flexShrink: 0,
            width: { xs: '100%', sm: 'auto' },
          }}
        >
          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshIcon />}
            onClick={onRegenerate}
            loading={isRegenerating}
            sx={{
              flex: { xs: 1, sm: 'none' },
              borderRadius: '12px',
              textTransform: 'none',
              fontSize: '0.78rem',
              borderColor: 'divider',
              height: 38,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              '&:hover': { borderColor: '#2563EB', color: '#2563EB' },
            }}
          >
            Generate new 3
          </Button>
          <MuiButton
            variant="text"
            size="small"
            startIcon={<ReplayIcon />}
            onClick={onStartOver}
            disabled={isRegenerating}
            sx={{
              flex: { xs: 'none', sm: 'none' },
              borderRadius: '12px',
              textTransform: 'none',
              fontSize: '0.78rem',
              color: 'text.secondary',
              height: 38,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              '&:hover': { color: 'text.primary', bgcolor: 'transparent' },
            }}
          >
            New video
          </MuiButton>
        </Box>
      </Box>

      {/* 3 shorts container: md+ 3 equal columns; < md swipeable flex row */}
      <Box
        ref={scrollRef}
        onScroll={handleScroll}
        sx={{
          display: { xs: 'flex', md: 'grid' },
          gridTemplateColumns: { md: 'repeat(3, minmax(0, 1fr))' },
          gap: { xs: 2, md: 3 },
          alignItems: 'stretch',
          width: '100%',
          overflowX: { xs: 'auto', md: 'visible' },
          scrollSnapType: { xs: 'x mandatory', md: 'none' },
          mx: { xs: -2, md: 0 },
          px: { xs: 2, md: 0 },
          pb: { xs: 1, md: 0 },
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          '& > *': {
            flex: { xs: '0 0 clamp(250px, 72vw, 320px)', md: 'initial' },
            scrollSnapAlign: { xs: 'center', md: 'none' },
            minWidth: 0,
          },
        }}
      >
        {cards.map(({ clip, isSkeleton, idx }) =>
          isSkeleton ? (
            <ClipCard key={idx} isSkeleton index={idx + 1} showCredit={showCredit} />
          ) : clip ? (
            <ClipCard
              key={idx}
              clip={clip}
              jobId={job?.id}
              isSkeleton={false}
              showCredit={showCredit}
              onPlayStart={handlePlayStart}
              onRegisterVideo={(el) => handleRegisterVideo(el, idx)}
              onCreatePost={onCreatePost}
            />
          ) : null
        )}
      </Box>

      {/* Mobile Swipe Indicator (visible only on < md) */}
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          justifyContent: 'center',
          alignItems: 'center',
          gap: 1.5,
          mt: 2,
        }}
      >
        <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center' }}>
          {cards.map((_, i) => (
            <Box
              key={i}
              sx={{
                width: i === activeScrollIdx ? 18 : 6,
                height: 6,
                borderRadius: 3,
                bgcolor: i === activeScrollIdx ? '#2563EB' : 'divider',
                transition: 'all 0.2s',
              }}
            />
          ))}
        </Box>
        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>
          {activeScrollIdx + 1} / {totalExpected}
        </Typography>
      </Box>
    </Box>
  );
};

export default ClipsGrid;
