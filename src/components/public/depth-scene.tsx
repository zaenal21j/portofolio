'use client';

import { useEffect, type PointerEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion';

export function useScenePointer(enabled: boolean) {
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const x = useSpring(targetX, { stiffness: 65, damping: 26 });
  const y = useSpring(targetY, { stiffness: 65, damping: 26 });

  useEffect(() => {
    if (!enabled) {
      targetX.set(0);
      targetY.set(0);
    }
  }, [enabled, targetX, targetY]);

  function move(event: PointerEvent<HTMLElement>) {
    if (!enabled || event.pointerType !== 'mouse') return;
    targetX.set(2 * event.clientX / window.innerWidth - 1);
    targetY.set(2 * event.clientY / window.innerHeight - 1);
  }

  function reset() {
    targetX.set(0);
    targetY.set(0);
  }

  return { x, y, move, reset };
}

export function DepthScene({ x, y, animate }: { x: MotionValue<number>; y: MotionValue<number>; animate: boolean }) {
  const farX = useTransform(x, [-1, 1], [-24, 24]);
  const farY = useTransform(y, [-1, 1], [-15, 15]);
  const nearX = useTransform(x, [-1, 1], [-48, 48]);
  const nearY = useTransform(y, [-1, 1], [-26, 26]);

  return <div className="depth-scene" aria-hidden="true">
    <motion.div className="scene-sky" style={animate ? { x: farX, y: farY } : undefined}>
      <span className="scene-swell swell-high" />
      <span className="scene-swell swell-low" />
      <span className="scene-sunlight" />
    </motion.div>
    <motion.div className="scene-floor-track" style={animate ? { x: farX, y: farY } : undefined}>
      <div className="scene-floor" />
    </motion.div>
    <motion.div className="scene-foreground" style={animate ? { x: nearX, y: nearY } : undefined}>
      <span className="scene-sphere sphere-near" />
      <span className="scene-sphere sphere-far" />
      <span className="scene-sphere sphere-small" />
      <span className="scene-sphere sphere-distant" />
    </motion.div>
  </div>;
}
