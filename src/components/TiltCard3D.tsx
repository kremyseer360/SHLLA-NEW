import React, { useRef } from 'react';

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
  maxTilt?: number;
  asButton?: boolean;
}

/**
 * Zero-re-render interactive 3D card:
 * - Updates transform directly via DOM ref on desktop mouse hover only
 * - Zero overhead on touch devices (iOS / Android) for instant scroll & tap response
 */
export function TiltCard3D({
  children,
  className = '',
  onClick,
  style,
  maxTilt = 6,
  asButton = true,
}: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    ref.current.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    if (sheenRef.current) {
      sheenRef.current.style.background = `radial-gradient(280px circle at ${Math.round(px * 100)}% ${Math.round(py * 100)}%, rgba(255, 255, 255, 0.14), transparent 68%)`;
    }
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    ref.current.style.transform = '';
  };

  const inner = (
    <>
      <div
        ref={sheenRef}
        className="tilt-sheen hidden sm:block absolute inset-0 rounded-[inherit] z-0"
      />
      <div className="relative z-10 h-full w-full flex flex-col justify-between gap-4">
        {children}
      </div>
    </>
  );

  if (asButton && onClick) {
    return (
      <div
        ref={ref}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={style}
        className={`tilt-card-3d relative overflow-hidden ${className}`}
      >
        <button
          type="button"
          onClick={onClick}
          className="w-full h-full text-right p-5 flex flex-col justify-between gap-4 cursor-pointer active:scale-[0.985] transition-transform"
        >
          {inner}
        </button>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={style}
      className={`tilt-card-3d relative overflow-hidden ${className}`}
    >
      {inner}
    </div>
  );
}
