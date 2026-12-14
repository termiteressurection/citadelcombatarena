import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { Ludus } from './Ludus';
import { Arena } from './Arena';
import { HUD } from './HUD';
import { Ps1Overlay, Ps1Resolution } from './art/Ps1Display';
import { ArtCaptureStage, resolveCaptureMode } from './art/ArtCaptureStage';
import { installInput } from './input';
import { useGame } from './store';

export function App() {
  useEffect(() => {
    const uninstall = installInput();
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyP' && !e.repeat) useGame.getState().togglePs1Mode();
    };
    window.addEventListener('keydown', onKey);
    return () => { uninstall(); window.removeEventListener('keydown', onKey); };
  }, []);
  const scene = useGame((s) => s.scene);
  const captureMode = resolveCaptureMode();
  return (
    <>
      <Canvas shadows camera={{ position: [0, 2.32, 33.45], fov: 60, near: 0.1, far: 1200 }} dpr={[1, 1.5]} gl={{ antialias: false, preserveDrawingBuffer: Boolean(captureMode), toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}>
        <Ps1Resolution />
        {captureMode ? (
          <ArtCaptureStage mode={captureMode} />
        ) : (
          <>
            {scene === 'ludus' && <Ludus />}
            {scene === 'arena' && <Arena />}
          </>
        )}
      </Canvas>
      <Ps1Overlay />
      {!captureMode && <HUD />}
    </>
  );
}
