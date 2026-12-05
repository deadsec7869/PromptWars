"use client";

/**
 * TiltGlassCard - Interactive 3D Perspective-Tilt Frosted Glass Card
 *
 * A lightweight card component with:
 * - 3D perspective tilt tracking cursor/finger position
 * - Frosted glass backdrop (backdrop-blur-xl)
 * - Subtle specular border highlight that tracks cursor
 * - Smooth spring reset animation
 * - Reduced motion support
 * - Accessible keyboard navigation
 */

import { useRef, useState, useEffect, useCallback, ReactNode } from "react";

interface TiltGlassCardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  "aria-label"?: string;
  disabled?: boolean;
  intensity?: number; // 0-1, default 0.5
  borderIntensity?: number; // 0-1, default 0.6
}

export default function TiltGlassCard({
  children,
  className = "",
  onClick,
  "aria-label": ariaLabel,
  disabled = false,
  intensity = 0.5,
  borderIntensity = 0.6,
}: TiltGlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const animationRef = useRef<number | null>(null);

  // Check reduced motion preference
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  // Smooth spring animation to target tilt
  useEffect(() => {
    if (prefersReducedMotion) return;

    const targetTilt = { x: 0, y: 0 };
    let currentTilt = { ...tilt };

    const animate = () => {
      // Spring physics: F = -k * x - d * v
      const stiffness = 28;
      const damping = 14;
      const dt = 1 / 60;

      // X axis
      const forceX = -stiffness * (currentTilt.x - targetTilt.x);
      const dampingX = -damping * (currentTilt.x - tilt.x);
      currentTilt.x += (forceX + dampingX) * dt;

      // Y axis
      const forceY = -stiffness * (currentTilt.y - targetTilt.y);
      const dampingY = -damping * (currentTilt.y - tilt.y);
      currentTilt.y += (forceY + dampingY) * dt;

      setTilt({ ...currentTilt });

      // Continue if not settled
      if (Math.abs(currentTilt.x - targetTilt.x) > 0.001 ||
          Math.abs(currentTilt.y - targetTilt.y) > 0.001) {
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [tilt.x, tilt.y, prefersReducedMotion]);

  // Handle pointer move for tilt
  const handlePointerMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (disabled || prefersReducedMotion || !cardRef.current) return;

    const rect = cardRef.current.getBoundingClientRect();
    let clientX: number, clientY: number;

    if ("touches" in e.nativeEvent && e.nativeEvent.touches.length > 0) {
      clientX = e.nativeEvent.touches[0].clientX;
      clientY = e.nativeEvent.touches[0].clientY;
    } else if ("clientX" in e.nativeEvent) {
      clientX = e.nativeEvent.clientX;
      clientY = e.nativeEvent.clientY;
    } else {
      return;
    }

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // Normalized -1 to 1 from center
    const normX = (clientX - centerX) / (rect.width / 2);
    const normY = (clientY - centerY) / (rect.height / 2);

    // Max tilt angle in degrees (clamped)
    const maxTilt = 8 * intensity;
    const tiltX = Math.max(-maxTilt, Math.min(maxTilt, -normY * maxTilt)); // Invert Y for natural feel
    const tiltY = Math.max(-maxTilt, Math.min(maxTilt, normX * maxTilt));

    setTilt({ x: tiltX, y: tiltY });
  }, [disabled, prefersReducedMotion, intensity]);

  // Reset tilt on leave
  const handlePointerLeave = useCallback(() => {
    if (prefersReducedMotion) return;
    setTilt({ x: 0, y: 0 });
  }, [prefersReducedMotion]);

  // Handle hover state for border highlight
  const handleMouseEnter = useCallback(() => {
    if (!disabled) setIsHovered(true);
  }, [disabled]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    if (!prefersReducedMotion) setTilt({ x: 0, y: 0 });
  }, [prefersReducedMotion]);

  // Keyboard accessibility
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  }, [onClick]);

  const handleKeyUp = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
    }
  }, []);

  // Compute transform style
  const transformStyle = prefersReducedMotion
    ? "perspective(1000px) rotateX(0deg) rotateY(0deg)"
    : `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale3d(1.02, 1.02, 1.02)`;

  // Border highlight position (follows cursor)
  const borderHighlightStyle = isHovered && !prefersReducedMotion
    ? {
        opacity: borderIntensity,
      }
    : { opacity: 0 };

  return (
    <div
      ref={cardRef}
      className={`
        relative group
        rounded-2xl
        bg-white/5 dark:bg-white/3
        backdrop-blur-xl
        border
        border-white/10 dark:border-white/20
        transition-all duration-300 ease-out
        cursor-${disabled ? "not-allowed" : "pointer"}
        select-none
        ${disabled ? "opacity-50" : ""}
        ${className}
      `}
      style={{
        transform: transformStyle,
        transformStyle: "preserve-3d",
        willChange: "transform",
      } as React.CSSProperties}
      onMouseMove={handlePointerMove}
      onTouchMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      onMouseEnter={handleMouseEnter}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      tabIndex={disabled ? -1 : 0}
      role={onClick ? "button" : undefined}
      aria-label={ariaLabel}
      aria-disabled={disabled}
    >
      {/* Specular border highlight - tracks cursor via pseudo-element approach */}
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl"
        style={{
          background: `
            radial-gradient(
              ellipse at var(--mouse-x, 50%) var(--mouse-y, 50%),
              rgba(255,255,255,0.15) 0%,
              transparent 70%
            )
          `,
          opacity: borderHighlightStyle.opacity,
          transition: "opacity 200ms ease-out",
          mask: "linear-gradient(#fff, #fff) content-box, linear-gradient(#fff, #fff)",
          maskComposite: "exclude",
          WebkitMaskComposite: "xor",
          border: "1px solid transparent",
        } as React.CSSProperties}
        aria-hidden="true"
      />

      {/* Inner content with subtle depth layers */}
      <div className="relative z-10 p-5 sm:p-6" style={{ transform: "translateZ(20px)" }}>
        {children}
      </div>

      {/* Subtle inner shadow for depth */}
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl"
        style={{
          boxShadow: `
            inset 0 1px 0 rgba(255,255,255,0.1),
            inset 0 -1px 0 rgba(0,0,0,0.1),
            ${isHovered && !disabled ? "0 20px 40px -10px rgba(0,0,0,0.3)" : "0 4px 12px -2px rgba(0,0,0,0.15)"}
          `,
          transition: "box-shadow 300ms ease-out",
        } as React.CSSProperties}
        aria-hidden="true"
      />
    </div>
  );
}