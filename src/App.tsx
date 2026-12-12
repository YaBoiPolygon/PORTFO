import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OverlayUI } from './components/OverlayUI';
import {
  MountainResortWorld3D,
  WorldInfoModalType,
} from './components/three/MountainResortWorld3D';
import { clamp, remapBulletTimeScroll } from './engine/mountainMap';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const orbitRef = useRef({ x: 0, y: 0 });
  const lenisRef = useRef<Lenis | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const [scrollPhase, setScrollPhase] = useState(0);
  const [portalFlash, setPortalFlash] = useState(0);
  const [activeInfoModal, setActiveInfoModal] = useState<WorldInfoModalType>(null);
  const [workshopOpen, setWorkshopOpen] = useState(false);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const scrubObj = { progress: 0 };
    const ctx = gsap.context(() => {
      gsap.to(scrubObj, {
        progress: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: runwayRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.55,
          onUpdate: (self) => {
            const remapped = remapBulletTimeScroll(self.progress);
            progressRef.current = remapped;
            setScrollPhase((prev) =>
              Math.abs(remapped - prev) > 0.006 ? remapped : prev
            );
          },
        },
      });
    }, runwayRef);

    const onMouseMove = (e: MouseEvent) => {
      if (dragOriginRef.current) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.65;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.45;
      orbitRef.current = { x: clamp(nx, -0.55, 0.55), y: clamp(ny, -0.4, 0.4) };
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  const jumpToT = useCallback((targetT: number) => {
    const clamped = clamp(targetT, 0, 1);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(clamped * maxScroll, { duration: 1.4 });
    } else {
      window.scrollTo({ top: clamped * maxScroll, behavior: 'smooth' });
    }
  }, []);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, input, textarea, [role="dialog"]')) return;
    dragOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: orbitRef.current.x,
      oy: orbitRef.current.y,
    };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const dx = (e.clientX - dragOriginRef.current.x) / 240;
    const dy = (e.clientY - dragOriginRef.current.y) / 240;
    orbitRef.current = {
      x: clamp(dragOriginRef.current.ox - dx, -1.1, 1.1),
      y: clamp(dragOriginRef.current.oy - dy, -0.75, 0.75),
    };
  };

  const handleDragEnd = () => {
    dragOriginRef.current = null;
  };

  return (
    <div
      className="relative min-h-screen cursor-grab active:cursor-grabbing"
      onPointerDown={handleDragStart}
      onPointerMove={handleDragMove}
      onPointerUp={handleDragEnd}
      onPointerCancel={handleDragEnd}
    >
      {/* Extended 900vh Smooth Bullet-Time Runway for Keyframe-to-Keyframe Scrubbing */}
      <div ref={runwayRef} className="w-full" style={{ height: '900vh' }} aria-hidden="true" />

      {/* Real-Time PBR WebGL 3D Resort World with ACES Filmic Tone Mapping */}
      <div className="fixed inset-0 z-0 h-screen w-screen">
        <Canvas
          shadows
          dpr={[1, 1.65]}
          camera={{ position: [-9.8, 42.1, 54.6], fov: 46, near: 0.12, far: 950 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
        >
          <Suspense fallback={null}>
            <MountainResortWorld3D
              progressRef={progressRef}
              orbitRef={orbitRef}
              scrollPhase={scrollPhase}
              onPortalFlashChange={setPortalFlash}
              onOpenInfoModal={setActiveInfoModal}
              onOpenWorkshop={() => setWorkshopOpen(true)}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Zero-Slop Diegetic Cinema Overlay & Interactive Modals */}
      <OverlayUI
        scrollPhase={scrollPhase}
        portalFlash={portalFlash}
        activeInfoModal={activeInfoModal}
        workshopOpen={workshopOpen}
        onSetActiveInfoModal={setActiveInfoModal}
        onSetWorkshopOpen={setWorkshopOpen}
        onJumpToT={jumpToT}
      />
    </div>
  );
}
