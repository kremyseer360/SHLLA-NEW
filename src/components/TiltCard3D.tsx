import React, { useRef, useState } from 'react';

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
  maxTilt?: number;
  asButton?: boolean;
}

/**
 * Apple-inspired interactive 3D perspective card with subtle pointer-reactive
 * tilt and dynamic radial specular glare. Falls back gracefully on touch.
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
  const [transform, setTransform] = useState('perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px)');
  const [glare, setGlare] = useState({ x: 50, y: 20 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    setTransform(`perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`);
    setGlare({ x: Math.round(px * 100), y: Math.round(py * 100) });
  };

  const handleLeave = () => {
    setTransform('perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px)');
  };

  const inner = (
    <>
      <div
        className="tilt-sheen absolute inset-0 rounded-[inherit] z-0"
        style={{
          background: `radial-gradient(280px circle at ${glare.x}% ${glare.y}%, rgba(255, 255, 255, 0.14), transparent 68%)`,
        }}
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
        style={{ ...style, transform }}
        className={`tilt-card-3d relative overflow-hidden ${className}`}
      >
        <button
          type="button"
          onClick={onClick}
          className="w-full h-full text-right p-5 flex flex-col justify-between gap-4 cursor-pointer"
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
      style={{ ...style, transform }}
      className={`tilt-card-3d relative overflow-hidden ${className}`}
    >
      {inner}
    </div>
  );
}
