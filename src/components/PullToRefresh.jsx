import React, { useState, useRef, useEffect } from 'react';
import { Loader2, ArrowDown } from 'lucide-react';

export default function PullToRefresh({ onRefresh, children, className = '' }) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const containerRef = useRef(null);
  const startYRef = useRef(0);
  const isPullingRef = useRef(false);

  const PULL_THRESHOLD = 65;
  const MAX_PULL = 110;

  const getScrollTop = () => {
    const el = containerRef.current;
    if (!el) return 0;
    if (el.scrollTop > 0) return el.scrollTop;
    const scrollableChild = el.querySelector('.overflow-y-auto') || el.querySelector('[data-scrollable]');
    if (scrollableChild) return scrollableChild.scrollTop;
    return 0;
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleTouchStart = (e) => {
      if (isRefreshing) return;
      if (getScrollTop() <= 0) {
        startYRef.current = e.touches[0].clientY;
        isPullingRef.current = true;
      } else {
        isPullingRef.current = false;
      }
    };

    const handleTouchMove = (e) => {
      if (!isPullingRef.current || isRefreshing) return;
      const currentY = e.touches[0].clientY;
      const diff = currentY - startYRef.current;

      if (diff > 0 && getScrollTop() <= 0) {
        // Apply smooth resistance curve
        const distance = Math.min(MAX_PULL, diff * 0.45);
        setPullDistance(distance);
        if (e.cancelable && distance > 12) {
          e.preventDefault();
        }
      } else {
        setPullDistance(0);
        isPullingRef.current = false;
      }
    };

    const handleTouchEnd = async () => {
      if (!isPullingRef.current) return;
      isPullingRef.current = false;

      if (pullDistance >= PULL_THRESHOLD && !isRefreshing) {
        setIsRefreshing(true);
        setPullDistance(50); // Snap to loading indicator height

        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try { navigator.vibrate(35); } catch (e) {}
        }

        try {
          if (onRefresh) {
            await onRefresh();
          }
        } catch (e) {
          console.warn('PullToRefresh callback error:', e);
        } finally {
          setTimeout(() => {
            setIsRefreshing(false);
            setPullDistance(0);
          }, 350);
        }
      } else {
        setPullDistance(0);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    el.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [pullDistance, isRefreshing, onRefresh]);

  const progress = Math.min(1, pullDistance / PULL_THRESHOLD);
  const showIndicator = pullDistance > 8 || isRefreshing;

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full flex flex-col min-w-0 ${className}`}
    >
      {/* Floating pull indicator */}
      {showIndicator && (
        <div
          className="absolute top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-200"
          style={{
            transform: `translate(-50%, ${isRefreshing ? 10 : Math.min(45, pullDistance * 0.55)}px)`,
            opacity: Math.max(0.4, progress),
          }}
        >
          <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1e1e1e]/95 border border-white/20 text-white shadow-2xl backdrop-blur-md">
            {isRefreshing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#1db954]" />
                <span className="text-xs font-bold text-[#1db954]">Refreshing...</span>
              </>
            ) : (
              <>
                <div
                  className="transition-transform duration-200"
                  style={{
                    transform: `rotate(${progress >= 1 ? 180 : progress * 180}deg)`,
                  }}
                >
                  <ArrowDown
                    className={`w-3.5 h-3.5 ${
                      progress >= 1 ? 'text-[#1db954]' : 'text-white/70'
                    }`}
                  />
                </div>
                <span className="text-xs font-medium text-white/90">
                  {progress >= 1 ? 'Release to refresh' : 'Pull down to refresh'}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
