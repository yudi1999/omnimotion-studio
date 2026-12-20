import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import type { StudioCharId, StudioMood, StudioPose, StudioProp } from "./StudioCharacter";

export interface Podcast3DStageProps {
  width: number;
  height: number;
  leftChar: StudioCharId;
  rightChar: StudioCharId | null;
  isLeftSpeaking: boolean;
  speakerMood: StudioMood;
  leftPose: StudioPose;
  rightPose: StudioPose;
  poseBlend: number;
  isSpeakingNow: boolean;
  leftProp: StudioProp;
  rightProp: StudioProp;
  focusPanX: number;
  camZoom: number;
  cameraMode: "medium" | "closeup" | "dramatic_zoom";
  shakeX: number;
  shakeY: number;
}

const ANIME_PALETTE: Record<
  StudioCharId,
  { skin: string; shirt: string; accent: string; hair: string; iris: string }
> = {
  raka: { skin: "#ffe4d6", shirt: "#2563eb", accent: "#facc15", hair: "#1e1b2e", iris: "#3b82f6" },
  dito: { skin: "#ffeadb", shirt: "#059669", accent: "#f59e0b", hair: "#0f172a", iris: "#10b981" },
  kael: { skin: "#f1f5f9", shirt: "#312e81", accent: "#a855f7", hair: "#6d28d9", iris: "#a855f7" },
  sari: { skin: "#ffe4d6", shirt: "#0d9488", accent: "#fbbf24", hair: "#27272a", iris: "#14b8a6" },
};

function createAnimeToonGradient(): THREE.DataTexture {
  const colors = new Uint8Array([95, 95, 110, 255, 195, 195, 205, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

interface Host3DProps {
  character: StudioCharId;
  position: [number, number, number];
  rotationY: number;
  isSpeaking: boolean;
  isTalkingNow: boolean;
  mood: StudioMood;
  pose: StudioPose;
  prop: StudioProp;
  frame: number;
  toonMap: THREE.DataTexture;
}

const AnimeHost3D: React.FC<Host3DProps> = ({
  character,
  position,
  rotationY,
  isSpeaking,
  isTalkingNow,
  mood,
  pose,
  prop,
  frame,
  toonMap,
}) => {
  const pal = ANIME_PALETTE[character] || ANIME_PALETTE.raka;
  const blinkOffset = character === "dito" ? 29 : character === "kael" ? 53 : 0;
  const isBlinking = (frame + blinkOffset) % 88 >= 84;
  const breathY = Math.sin(frame * 0.08 + blinkOffset) * 0.015;
  const leanZ = isTalkingNow
    ? Math.sin(frame * 0.12) * 0.035
    : Math.sin(frame * 0.06) * 0.014;
  const headTiltZ = isTalkingNow
    ? Math.sin(frame * 0.16 - 0.5) * 0.065
    : Math.sin(frame * 0.07) * 0.022;
  const headBobY = isTalkingNow ? Math.abs(Math.sin(frame * 0.32)) * 0.024 : 0;
  const mouthCycle = isTalkingNow ? Math.floor(frame / 2.5) % 4 : 0;
  const armWave = isTalkingNow ? Math.sin(frame * 0.18) * 0.08 : Math.sin(frame * 0.07) * 0.015;

  const isPanic = mood === "panic";
  const isAngry = mood === "angry";
  const eyeScaleY = isBlinking ? 0.08 : pose === "shrug" && !isPanic && !isAngry ? 0.58 : 1.0;

  return (
    <group position={[position[0], position[1] + breathY, position[2]]} rotation={[0, rotationY, leanZ]}>
      {/* Anime Slim Neck */}
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.24, 16]} />
        <meshToonMaterial color={pal.skin} gradientMap={toonMap} />
      </mesh>

      {/* 3D Anime Hoodie / Jacket Torso */}
      <mesh position={[0, -0.4, 0]} scale={[1.08, 1.0, 0.72]} castShadow receiveShadow>
        <cylinderGeometry args={[0.31, 0.4, 0.88, 24]} />
        <meshToonMaterial color={pal.shirt} gradientMap={toonMap} />
      </mesh>
      {/* Anime Jacket Collar */}
      <mesh position={[0, -0.02, 0.02]} rotation={[Math.PI / 2 - 0.2, 0, 0]}>
        <torusGeometry args={[0.21, 0.055, 12, 24]} />
        <meshToonMaterial color={pal.shirt} gradientMap={toonMap} />
      </mesh>
      {/* Hoodie Pocket & Drawstrings */}
      <mesh position={[0, -0.58, 0.26]} castShadow>
        <boxGeometry args={[0.36, 0.22, 0.07]} />
        <meshToonMaterial color={pal.shirt} gradientMap={toonMap} />
      </mesh>
      {[-0.08, 0.08].map((dx, di) => (
        <mesh key={di} position={[dx, -0.18, 0.25]}>
          <cylinderGeometry args={[0.014, 0.014, 0.26, 8]} />
          <meshToonMaterial color={pal.accent} gradientMap={toonMap} />
        </mesh>
      ))}

      {/* Left Arm (anchored at shoulder joint) */}
      <group position={[-0.36, -0.08, 0.04]} rotation={[0.55, 0, 0.16]}>
        <mesh castShadow>
          <sphereGeometry args={[0.068, 14, 14]} />
          <meshToonMaterial color={pal.shirt} gradientMap={toonMap} />
        </mesh>
        <mesh position={[0, -0.21, 0]} castShadow>
          <cylinderGeometry args={[0.058, 0.052, 0.42, 14]} />
          <meshToonMaterial color={pal.shirt} gradientMap={toonMap} />
        </mesh>
        <mesh position={[0, -0.44, 0]} castShadow>
          <sphereGeometry args={[0.075, 14, 14]} />
          <meshToonMaterial color={pal.skin} gradientMap={toonMap} />
        </mesh>
        {prop === "coffee" && (
          <group position={[0, -0.42, 0.1]} rotation={[-0.55, 0, -0.16]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.075, 0.064, 0.17, 16]} />
              <meshToonMaterial color="#f8fafc" gradientMap={toonMap} />
            </mesh>
            <mesh position={[0, 0.09, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.03, 16]} />
              <meshToonMaterial color="#78350f" gradientMap={toonMap} />
            </mesh>
          </group>
        )}
      </group>

      {/* Right Arm (Expressive Gesture Limb) */}
      <group
        position={[0.36, -0.08, 0.04]}
        rotation={[
          pose === "facepalm" ? -1.8 : pose === "cheer" ? -2.2 : -0.65 - armWave * 1.6,
          0,
          pose === "shrug" ? 0.62 : pose === "point" ? 0.34 : 0.22 + armWave,
        ]}
      >
        <mesh castShadow>
          <sphereGeometry args={[0.068, 14, 14]} />
          <meshToonMaterial color={pal.shirt} gradientMap={toonMap} />
        </mesh>
        <mesh position={[0, -0.21, 0]} castShadow>
          <cylinderGeometry args={[0.058, 0.052, 0.42, 14]} />
          <meshToonMaterial color={pal.shirt} gradientMap={toonMap} />
        </mesh>
        <mesh position={[0, -0.44, 0]} castShadow>
          <sphereGeometry args={[0.075, 14, 14]} />
          <meshToonMaterial color={pal.skin} gradientMap={toonMap} />
        </mesh>
      </group>

      {/* 3D Anime Head Group */}
      <group position={[0, 0.44 + headBobY, 0]} rotation={[0, 0, headTiltZ]}>
        {/* Tapered Anime Head + Back Ink Outline */}
        <mesh scale={[0.93, 1.04, 0.92]} castShadow receiveShadow>
          <sphereGeometry args={[0.41, 32, 32]} />
          <meshToonMaterial color={pal.skin} gradientMap={toonMap} />
        </mesh>
        <mesh scale={[0.96, 1.07, 0.95]}>
          <sphereGeometry args={[0.41, 24, 24]} />
          <meshBasicMaterial color="#18121e" side={THREE.BackSide} />
        </mesh>

        {/* Subtle Anime Nose */}
        <mesh position={[0, -0.04, 0.39]} rotation={[0.3, 0, 0]}>
          <coneGeometry args={[0.025, 0.065, 8]} />
          <meshToonMaterial color={pal.skin} gradientMap={toonMap} />
        </mesh>

        {/* Soft Anime Cheek Blush */}
        {[-0.19, 0.19].map((cx, ci) => (
          <mesh key={ci} position={[cx, -0.07, 0.34]} scale={[1.4, 0.65, 0.3]}>
            <sphereGeometry args={[0.042, 12, 12]} />
            <meshBasicMaterial color="#fb7185" transparent opacity={0.45} />
          </mesh>
        ))}

        {/* Layered 3D Anime Hair (Back Crown + Bangs + Side Locks) */}
        <group>
          {/* Back Hair Volume */}
          <mesh position={[0, 0.06, -0.05]} scale={[0.98, 1.06, 0.96]} castShadow>
            <sphereGeometry args={[0.425, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshToonMaterial color={pal.hair} gradientMap={toonMap} />
          </mesh>
          {/* Front Spiky Anime Bangs (Maegami) */}
          {[-0.22, -0.11, 0, 0.11, 0.22].map((bx, bi) => (
            <mesh
              key={bi}
              position={[bx, 0.26 - Math.abs(bx) * 0.12, 0.28 - Math.abs(bx) * 0.25]}
              rotation={[2.75, 0, -bx * 0.7]}
              castShadow
            >
              <coneGeometry args={[0.075, 0.24, 10]} />
              <meshToonMaterial color={pal.hair} gradientMap={toonMap} />
            </mesh>
          ))}
          {/* Side Hair Locks (Yokogami) */}
          {[-0.36, 0.36].map((sx, si) => (
            <mesh
              key={si}
              position={[sx, -0.04, 0.12]}
              rotation={[0.1, 0, si === 0 ? -0.15 : 0.15]}
              castShadow
            >
              <coneGeometry args={[0.07, 0.34, 10]} />
              <meshToonMaterial color={pal.hair} gradientMap={toonMap} />
            </mesh>
          ))}
        </group>

        {/* Raka's Anime Cap (sits cleanly above anime bangs) */}
        {character === "raka" && (
          <group position={[0, 0.16, -0.02]}>
            <mesh castShadow>
              <sphereGeometry args={[0.39, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.46]} />
              <meshToonMaterial color="#ef4444" gradientMap={toonMap} />
            </mesh>
            <mesh position={[0.12, 0.04, 0.3]} rotation={[0.05, 0.25, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.24, 0.032, 18, 1, false, -Math.PI * 0.45, Math.PI * 0.9]} />
              <meshToonMaterial color="#b91c1c" gradientMap={toonMap} />
            </mesh>
          </group>
        )}

        {/* 3D Studio Over-Ear Headphones */}
        <group>
          <mesh position={[0, 0.08, 0]} castShadow>
            <torusGeometry args={[0.45, 0.042, 14, 32, Math.PI]} />
            <meshToonMaterial color="#1e293b" gradientMap={toonMap} />
          </mesh>
          {[-0.43, 0.43].map((ex, ei) => (
            <group key={ei} position={[ex, 0.0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.13, 0.13, 0.09, 20]} />
                <meshToonMaterial color="#0f172a" gradientMap={toonMap} />
              </mesh>
              <mesh position={[0, ei === 0 ? 0.048 : -0.048, 0]}>
                <torusGeometry args={[0.105, 0.015, 10, 24]} />
                <meshStandardMaterial color="#00dfd8" emissive="#00dfd8" emissiveIntensity={isSpeaking ? 1.2 : 0.35} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Large Expressive 3D Anime Eyes (Sclera + Colored Iris + Pupil + Dual Sparkles + Eyelash) */}
        {[-0.145, 0.145].map((ex, ei) => (
          <group key={ei} position={[ex, 0.01, 0.35]} scale={[0.92, 1.22 * eyeScaleY, 0.55]}>
            {/* Sclera */}
            <mesh>
              <sphereGeometry args={[isPanic ? 0.088 : 0.08, 18, 18]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            {/* Colored Anime Iris */}
            <mesh position={[0, -0.005, 0.055]} scale={[0.85, 0.92, 0.5]}>
              <sphereGeometry args={[0.056, 16, 16]} />
              <meshBasicMaterial color={pal.iris} />
            </mesh>
            {/* Dark Pupil */}
            <mesh position={[0, -0.005, 0.072]} scale={[0.85, 0.92, 0.5]}>
              <sphereGeometry args={[isPanic ? 0.022 : 0.03, 14, 14]} />
              <meshBasicMaterial color="#090d16" />
            </mesh>
            {/* Dual Anime Eye Sparkles */}
            <mesh position={[-0.022, 0.025, 0.088]}>
              <sphereGeometry args={[0.015, 10, 10]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0.02, -0.02, 0.086]}>
              <sphereGeometry args={[0.008, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            {/* Thick Curved Upper Anime Eyelash */}
            <mesh position={[0, 0.078, 0.035]} rotation={[0.15, 0, ei === 0 ? 0.08 : -0.08]}>
              <boxGeometry args={[0.15, 0.022, 0.04]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
          </group>
        ))}

        {/* 3D Anime Glasses for Dito */}
        {character === "dito" && (
          <group position={[0, 0.01, 0.415]}>
            <mesh position={[-0.145, 0, 0]}>
              <torusGeometry args={[0.098, 0.012, 10, 24]} />
              <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
            </mesh>
            <mesh position={[0.145, 0, 0]}>
              <torusGeometry args={[0.098, 0.012, 10, 24]} />
              <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.009, 0.009, 0.09, 8]} />
              <meshStandardMaterial color="#0f172a" metalness={0.6} />
            </mesh>
          </group>
        )}

        {/* Anime Eyebrows */}
        {[-0.145, 0.145].map((bx, bi) => (
          <mesh
            key={bi}
            position={[bx, 0.14 + (isSpeaking ? Math.abs(Math.sin(frame * 0.25)) * 0.015 : 0), 0.37]}
            rotation={[0, 0, isAngry ? (bi === 0 ? -0.28 : 0.28) : isPanic ? (bi === 0 ? 0.22 : -0.22) : 0]}
          >
            <boxGeometry args={[0.12, 0.02, 0.025]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
        ))}

        {/* 3D Anime Lip-Synced Mouth */}
        <mesh
          position={[0, -0.175, 0.375]}
          scale={
            mouthCycle === 1
              ? [1.05, 1.35, 0.8]
              : mouthCycle === 2
              ? [0.7, 0.95, 0.8]
              : mouthCycle === 3
              ? [0.85, 0.6, 0.8]
              : [0.85, 0.16, 0.8]
          }
        >
          <sphereGeometry args={[0.06, 14, 14]} />
          <meshBasicMaterial color={isTalkingNow ? "#be123c" : "#1e293b"} />
        </mesh>
      </group>
    </group>
  );
};

export const Podcast3DStage: React.FC<Podcast3DStageProps> = ({
  width,
  height,
  leftChar,
  rightChar,
  isLeftSpeaking,
  speakerMood,
  leftPose,
  rightPose,
  isSpeakingNow,
  leftProp,
  rightProp,
  focusPanX,
  camZoom,
  cameraMode,
  shakeX,
  shakeY,
}) => {
  const frame = useCurrentFrame();
  const toonMap = useMemo(() => createAnimeToonGradient(), []);

  const panNorm = focusPanX / 135;
  const targetX = rightChar ? -panNorm * 0.65 : 0;
  const camX = targetX * 0.65 + shakeX * 0.012;
  const camY = (cameraMode === "closeup" ? 0.65 : 0.78) + shakeY * 0.012;
  const camZ =
    cameraMode === "closeup"
      ? 4.65
      : cameraMode === "dramatic_zoom"
      ? 5.25
      : 6.75 - (camZoom - 1) * 1.2;

  const onAirGlow = 1.1 + Math.sin(frame * 0.14) * 0.35;

  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows
      camera={{ position: [camX, camY, camZ], fov: 44, near: 0.1, far: 50 }}
      onCreated={({ camera }) => {
        camera.position.set(camX, camY, camZ);
        camera.lookAt(new THREE.Vector3(targetX * 0.75, 0.32, 0));
      }}
    >
      <color attach="background" args={["#09070a"]} />
      <fog attach="fog" args={["#09070a", 6.5, 16]} />

      {/* 3D Anime Studio Lighting */}
      <ambientLight intensity={0.62} color="#fde68a" />
      <directionalLight position={[1.5, 4.5, 3.5]} intensity={1.8} color="#fffbeb" castShadow />
      <pointLight position={[-3.2, 2.2, -1.2]} intensity={14} color="#f59e0b" distance={9} />
      <pointLight position={[3.2, 2.2, -1.2]} intensity={14} color="#ef4444" distance={9} />
      <pointLight
        position={[isLeftSpeaking ? -1.15 : 1.15, 1.4, 2.0]}
        intensity={6}
        color="#ffffff"
        distance={5}
      />

      {/* Back Wall & Floor */}
      <mesh position={[0, 1.4, -2.5]} receiveShadow>
        <planeGeometry args={[14, 9]} />
        <meshStandardMaterial color="#120d0c" roughness={0.85} />
      </mesh>
      <mesh position={[0, -1.45, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 10]} />
        <meshStandardMaterial color="#0d0a0b" roughness={0.75} />
      </mesh>

      {/* 3D Angled Wood-Slat Acoustic Side Walls */}
      {[-2.35, 2.35].map((wx, wi) => (
        <group
          key={wi}
          position={[wx, 1.1, -1.55]}
          rotation={[0, wi === 0 ? 0.42 : -0.42, 0]}
        >
          <mesh receiveShadow>
            <boxGeometry args={[2.1, 4.6, 0.14]} />
            <meshStandardMaterial color="#160f0c" roughness={0.7} />
          </mesh>
          {Array.from({ length: 7 }, (_, si) => (
            <mesh key={si} position={[-0.78 + si * 0.26, 0, 0.1]} castShadow>
              <boxGeometry args={[0.14, 4.2, 0.12]} />
              <meshStandardMaterial color={si % 2 === 0 ? "#4e342e" : "#3b231d"} roughness={0.55} />
            </mesh>
          ))}
          <mesh position={[wi === 0 ? 1.06 : -1.06, 0, 0.12]}>
            <boxGeometry args={[0.05, 4.2, 0.05]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* 3D Circular Studio Halo + ON AIR Sign + Live 3D EQ Bars */}
      <group position={[0, 1.85, -2.15]}>
        <mesh>
          <torusGeometry args={[1.05, 0.04, 16, 48]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[0, 0.45, 0.08]}>
          <boxGeometry args={[1.3, 0.34, 0.1]} />
          <meshStandardMaterial color="#1c0a0a" emissive="#ef4444" emissiveIntensity={onAirGlow * 0.45} />
        </mesh>
        <mesh position={[-0.45, 0.45, 0.14]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={onAirGlow * 1.6} />
        </mesh>
        {Array.from({ length: 10 }, (_, bi) => {
          const bh = 0.14 + Math.abs(Math.sin(frame * 0.22 + bi * 0.65)) * 0.58;
          return (
            <mesh key={bi} position={[-0.58 + bi * 0.13, -0.35 + bh / 2, 0.08]}>
              <boxGeometry args={[0.07, bh, 0.06]} />
              <meshStandardMaterial
                color={bi % 2 === 0 ? "#f59e0b" : "#ef4444"}
                emissive={bi % 2 === 0 ? "#f59e0b" : "#ef4444"}
                emissiveIntensity={1.1}
              />
            </mesh>
          );
        })}
      </group>

      {/* 3D Hanging Edison Bulbs */}
      {[-1.35, 1.35].map((bx, bi) => (
        <group key={bi} position={[bx, 2.7, -0.9]}>
          <mesh position={[0, 0.7, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 1.4, 8]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.11, 18, 18]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.8} />
          </mesh>
        </group>
      ))}

      {/* 3D Anime Hosts */}
      {rightChar ? (
        <>
          <AnimeHost3D
            character={leftChar}
            position={[-1.08, 0.12, -0.15]}
            rotationY={0.28}
            isSpeaking={isLeftSpeaking}
            isTalkingNow={isLeftSpeaking && isSpeakingNow}
            mood={isLeftSpeaking ? speakerMood : "normal"}
            pose={leftPose}
            prop={leftProp}
            frame={frame}
            toonMap={toonMap}
          />
          <AnimeHost3D
            character={rightChar}
            position={[1.08, 0.12, -0.15]}
            rotationY={-0.28}
            isSpeaking={!isLeftSpeaking}
            isTalkingNow={!isLeftSpeaking && isSpeakingNow}
            mood={!isLeftSpeaking ? speakerMood : "normal"}
            pose={rightPose}
            prop={rightProp}
            frame={frame}
            toonMap={toonMap}
          />
        </>
      ) : (
        <AnimeHost3D
          character={leftChar}
          position={[0, 0.12, -0.15]}
          rotationY={0}
          isSpeaking={true}
          isTalkingNow={isSpeakingNow}
          mood={speakerMood}
          pose={leftPose}
          prop={leftProp}
          frame={frame}
          toonMap={toonMap}
        />
      )}

      {/* 3D Mahogany Podcast Desk */}
      <group position={[0, -0.68, 0.55]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.14, 1.25]} />
          <meshStandardMaterial color="#3e2723" roughness={0.38} metalness={0.12} />
        </mesh>
        <mesh position={[0, -0.45, 0.45]} receiveShadow>
          <boxGeometry args={[4.3, 0.8, 0.12]} />
          <meshStandardMaterial color="#1b100c" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.05, 0.63]}>
          <boxGeometry args={[4.4, 0.025, 0.02]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.9} />
        </mesh>

        {/* Center 3D Audio Mixer */}
        <mesh position={[0, 0.1, 0.08]} castShadow>
          <boxGeometry args={[0.72, 0.08, 0.42]} />
          <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.5} />
        </mesh>
        {Array.from({ length: 5 }, (_, mi) => {
          const mh = 0.02 + Math.abs(Math.sin(frame * 0.28 + mi)) * 0.06;
          return (
            <mesh key={mi} position={[-0.18 + mi * 0.09, 0.15 + mh / 2, 0.12]}>
              <boxGeometry args={[0.04, mh, 0.04]} />
              <meshStandardMaterial color="#00dfd8" emissive="#00dfd8" emissiveIntensity={1.2} />
            </mesh>
          );
        })}
      </group>

      {/* Dual 3D Boom-Arm Condenser Microphones */}
      {[-1, 1].map((side, si) => {
        const active = (side === -1 && isLeftSpeaking) || (side === 1 && !isLeftSpeaking);
        const col = side === -1 ? "#00dfd8" : "#ff007a";
        return (
          <group key={si}>
            <mesh position={[side * 1.48, -0.38, 0.45]} rotation={[0, 0, side * 0.35]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 0.65, 10]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[side * 1.15, -0.1, 0.35]} rotation={[0, 0, -side * 0.95]} castShadow>
              <cylinderGeometry args={[0.025, 0.025, 0.62, 10]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
            </mesh>
            <group position={[side * 0.88, -0.02, 0.28]} rotation={[0.15, 0, side * 0.35]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.055, 0.05, 0.18, 16]} />
                <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.06, 0]}>
                <torusGeometry args={[0.062, 0.01, 10, 24]} />
                <meshStandardMaterial color={col} emissive={col} emissiveIntensity={active ? 1.8 : 0.3} />
              </mesh>
            </group>
          </group>
        );
      })}
    </ThreeCanvas>
  );
};
