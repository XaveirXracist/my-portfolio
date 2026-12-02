"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  PerspectiveCamera,
  useGLTF,
} from "@react-three/drei";
import {
  bindPointer,
  clamp,
  pointer,
  useIsTouch,
  usePrefersReducedMotion,
} from "@/lib/pointer";

export type Expression =
  | "idle"
  | "smile"
  | "surprised"
  | "curious"
  | "playful";

export type CharacterStageProps = {
  className?: string;
  framing?: "hero" | "about";
  expression?: Expression | null;
  onExpressionChange?: (e: Expression) => void;
  interactive?: boolean;
};

type InternalCharacterStageProps = CharacterStageProps & {
  onReady?: () => void;
};

const MODEL_PATH = "/models/lucky.glb";
const ACTIVE_EXPRESSIONS: readonly Exclude<Expression, "idle">[] = [
  "smile",
  "surprised",
  "curious",
  "playful",
];

useGLTF.preload(MODEL_PATH);

type ExpressionPose = {
  smile: number;
  open: number;
  smirk: number;
  pout: number;
  browLY: number;
  browRY: number;
  browLZ: number;
  browRZ: number;
  lidL: number;
  lidR: number;
  lowerLidL: number;
  lowerLidR: number;
  blush: number;
  headTiltZ: number;
  headPullZ: number;
  headPitchBias: number;
};

const EXPRESSION_POSES: Record<Expression, ExpressionPose> = {
  idle: {
    smile: 0,
    open: 0,
    smirk: 0,
    pout: 0,
    browLY: 0,
    browRY: 0,
    browLZ: 0,
    browRZ: 0,
    lidL: 0,
    lidR: 0,
    lowerLidL: 0,
    lowerLidR: 0,
    blush: 0,
    headTiltZ: 0,
    headPullZ: 0,
    headPitchBias: 0,
  },
  smile: {
    smile: 0.95,
    open: 0,
    smirk: 0,
    pout: 0,
    browLY: 0.012,
    browRY: 0.012,
    browLZ: 0.04,
    browRZ: -0.04,
    lidL: 0.05,
    lidR: 0.05,
    lowerLidL: -0.24,
    lowerLidR: -0.24,
    blush: 0.58,
    headTiltZ: 0.075,
    headPullZ: 0.01,
    headPitchBias: -0.03,
  },
  surprised: {
    smile: 0,
    open: 0.85,
    smirk: 0,
    pout: 0,
    browLY: 0.038,
    browRY: 0.038,
    browLZ: 0.08,
    browRZ: -0.08,
    lidL: -0.34,
    lidR: -0.34,
    lowerLidL: 0.06,
    lowerLidR: 0.06,
    blush: 0.14,
    headTiltZ: 0,
    headPullZ: -0.055,
    headPitchBias: -0.05,
  },
  curious: {
    smile: 0,
    open: 0.2,
    smirk: 0,
    pout: 0.45,
    browLY: 0.034,
    browRY: -0.014,
    browLZ: 0.11,
    browRZ: 0.08,
    lidL: -0.14,
    lidR: 0.1,
    lowerLidL: -0.04,
    lowerLidR: -0.08,
    blush: 0.12,
    headTiltZ: 0.16,
    headPullZ: 0.015,
    headPitchBias: 0.02,
  },
  playful: {
    smile: 0.25,
    open: 0,
    smirk: 0.95,
    pout: 0,
    browLY: 0.022,
    browRY: -0.012,
    browLZ: 0.09,
    browRZ: -0.11,
    lidL: -0.05,
    lidR: 0.68,
    lowerLidL: -0.12,
    lowerLidR: -0.2,
    blush: 0.52,
    headTiltZ: -0.12,
    headPullZ: 0.01,
    headPitchBias: -0.02,
  },
};

function pickNextExpression(
  prev: Expression,
): Exclude<Expression, "idle"> {
  const candidates = ACTIVE_EXPRESSIONS.filter((e) => e !== prev);
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx] ?? "smile";
}

function CameraRig({ framing }: { framing: "hero" | "about" }) {
  const camRef = useRef<THREE.PerspectiveCamera>(null);
  const { size } = useThree();
  const aspect = size.height > 0 ? size.width / size.height : 1;

  // Keep full shoulders + curly hair comfortably unclipped on narrow/portrait canvases
  const heroZ = aspect < 0.96 ? clamp(3.45 / Math.max(aspect, 0.58), 3.65, 5.3) : 3.65;
  const aboutZ = aspect < 0.85 ? clamp(2.55 / Math.max(aspect, 0.6), 2.8, 3.8) : 2.85;
  const camX = framing === "about" ? 0.34 : 0;
  const camY = framing === "about" ? 1.24 : 1.02;
  const camZ = framing === "about" ? aboutZ : heroZ;

  useEffect(() => {
    const cam = camRef.current;
    if (!cam) return;
    cam.position.set(camX, camY, camZ);
    if (framing === "about") {
      cam.lookAt(0.0, 1.22, 0.0);
    } else {
      cam.lookAt(0, 1.0, 0);
    }
    cam.updateProjectionMatrix();
  }, [framing, camX, camY, camZ]);

  return (
    <PerspectiveCamera
      ref={camRef}
      makeDefault
      position={[camX, camY, camZ]}
      fov={framing === "about" ? 32 : 34}
      near={0.1}
      far={30}
    />
  );
}

type RigHandles = {
  root: THREE.Object3D | null;
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  eyeL: THREE.Object3D | null;
  eyeR: THREE.Object3D | null;
  lidL: THREE.Object3D | null;
  lidR: THREE.Object3D | null;
  lowerLidL: THREE.Object3D | null;
  lowerLidR: THREE.Object3D | null;
  browL: THREE.Object3D | null;
  browR: THREE.Object3D | null;
  mouth: THREE.Mesh | null;
  blushMat: THREE.MeshStandardMaterial | null;
  baseHeadPos: THREE.Vector3;
  baseBrowLY: number;
  baseBrowRY: number;
};

type CharacterModelProps = {
  framing: "hero" | "about";
  activeExpression: Expression;
  interactive: boolean;
  reducedMotion: boolean;
  onFaceEnter: () => void;
  onFaceLeave: () => void;
  onFaceTap: () => void;
  onModelReady: () => void;
};

function CharacterModel({
  framing,
  activeExpression,
  interactive,
  reducedMotion,
  onFaceEnter,
  onFaceLeave,
  onFaceTap,
  onModelReady,
}: CharacterModelProps) {
  const gltf = useGLTF(MODEL_PATH);
  const isTouch = useIsTouch();

  // Clone scene & mutated materials per instance so Hero + About never share state
  const { clonedScene, rig, ownedMaterials } = useMemo(() => {
    const root = gltf.scene.clone(true);
    const owned: THREE.Material[] = [];
    let blushMat: THREE.MeshStandardMaterial | null = null;

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;

      // Ensure each instance gets its own morphTargetInfluences array
      if (obj.morphTargetInfluences) {
        obj.morphTargetInfluences = [...obj.morphTargetInfluences];
      }

      // Clone the Blush material once per instance so opacity animates independently
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((m) => {
        if (!m) return m;
        if (m.name === "Blush") {
          if (!blushMat) {
            const cloned = m.clone() as THREE.MeshStandardMaterial;
            cloned.transparent = true;
            cloned.depthWrite = false;
            cloned.opacity = 0;
            blushMat = cloned;
            owned.push(cloned);
          }
          return blushMat;
        }
        // Keep transparent sticker/bandage decals crisp without z-fighting
        if (m.transparent && m.name !== "Blush") {
          const cloned = m.clone() as THREE.MeshStandardMaterial;
          cloned.depthWrite = false;
          cloned.polygonOffset = true;
          cloned.polygonOffsetFactor = -1;
          owned.push(cloned);
          return cloned;
        }
        return m;
      });

      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    const head = root.getObjectByName("Head") ?? null;
    const browL = root.getObjectByName("Brow_L") ?? null;
    const browR = root.getObjectByName("Brow_R") ?? null;
    const mouthObj = root.getObjectByName("Mouth");
    const mouth = mouthObj instanceof THREE.Mesh ? mouthObj : null;

    const handles: RigHandles = {
      root: root.getObjectByName("Character") ?? root,
      torso: root.getObjectByName("Torso") ?? null,
      head,
      eyeL: root.getObjectByName("Eye_L") ?? null,
      eyeR: root.getObjectByName("Eye_R") ?? null,
      lidL: root.getObjectByName("Lid_L") ?? null,
      lidR: root.getObjectByName("Lid_R") ?? null,
      lowerLidL: root.getObjectByName("LowerLid_L") ?? null,
      lowerLidR: root.getObjectByName("LowerLid_R") ?? null,
      browL,
      browR,
      mouth,
      blushMat,
      baseHeadPos: head ? head.position.clone() : new THREE.Vector3(0, 0.9, -0.01),
      baseBrowLY: browL ? browL.position.y : 0.436,
      baseBrowRY: browR ? browR.position.y : 0.436,
    };

    return { clonedScene: root, rig: handles, ownedMaterials: owned };
  }, [gltf.scene]);

  const rigRef = useRef<RigHandles | null>(null);
  const hitboxPos = useMemo(
    () =>
      [
        rig.baseHeadPos.x,
        rig.baseHeadPos.y + 0.36,
        rig.baseHeadPos.z + 0.06,
      ] as [number, number, number],
    [rig.baseHeadPos],
  );

  // Sync rig handles into ref & dispose per-instance cloned materials on unmount
  useEffect(() => {
    rigRef.current = rig;
    return () => {
      rigRef.current = null;
      for (const m of ownedMaterials) {
        m.dispose();
      }
    };
  }, [rig, ownedMaterials]);

  // Notify parent when model is mounted
  useEffect(() => {
    onModelReady();
  }, [onModelReady]);

  // Animation state refs (zero React re-renders per frame)
  const anim = useRef({
    eyeYaw: 0,
    eyePitch: 0,
    headYaw: framing === "about" ? -0.22 : 0,
    headPitch: 0,
    headRoll: 0,
    headPullZ: 0,
    torsoYaw: 0,
    // Blink scheduler (deterministic initial value; randomized inside useFrame)
    blinkTimer: 2.6,
    blinkPhase: -1, // >= 0 while blinking (0..1 over ~0.125s)
    pendingDoubleBlink: false,
    doubleBlinkGap: 0,
    // Micro-saccades & idle gaze wander
    saccadeTimer: 1.4,
    saccadeX: 0,
    saccadeY: 0,
    idleTimer: 2.4,
    idleTargetX: 0,
    idleTargetY: 0,
    // Damped expression values
    smile: 0,
    open: 0,
    smirk: 0,
    pout: 0,
    browLY: 0,
    browRY: 0,
    browLZ: 0,
    browRZ: 0,
    lidL: 0,
    lidR: 0,
    lowerLidL: 0,
    lowerLidR: 0,
    blush: 0,
  });

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const a = anim.current;
    const pose = EXPRESSION_POSES[activeExpression];
    const baseYaw = framing === "about" ? -0.24 : 0;

    // 1. Determine gaze input (live pointer vs calm idle wandering)
    let lookX = 0;
    let lookY = 0;

    if (pointer.active) {
      lookX = clamp(pointer.nx, -1, 1);
      lookY = clamp(pointer.ny, -1, 1);
    } else if (!reducedMotion) {
      a.idleTimer -= dt;
      if (a.idleTimer <= 0) {
        a.idleTimer = 2.0 + Math.random() * 2.6;
        a.idleTargetX = (Math.random() - 0.5) * 0.65;
        a.idleTargetY = (Math.random() - 0.5) * 0.4;
      }
      lookX = a.idleTargetX;
      lookY = a.idleTargetY;
    }

    // 2. Micro-saccades (disabled when prefers-reduced-motion)
    if (!reducedMotion) {
      a.saccadeTimer -= dt;
      if (a.saccadeTimer <= 0) {
        a.saccadeTimer = 1.1 + Math.random() * 1.9;
        a.saccadeX = (Math.random() - 0.5) * 0.052;
        a.saccadeY = (Math.random() - 0.5) * 0.036;
      }
    } else {
      a.saccadeX = 0;
      a.saccadeY = 0;
    }

    // 3. Smoothly damped eyes, head, and slight torso counter-rotation
    const targetEyeYaw = clamp(lookX * 0.34 + a.saccadeX, -0.36, 0.36);
    const targetEyePitch = clamp(lookY * 0.24 + a.saccadeY, -0.24, 0.26);

    const idleSwayYaw = reducedMotion ? 0 : Math.sin(t * 0.68) * 0.022;
    const idleSwayRoll = reducedMotion ? 0 : Math.cos(t * 0.54) * 0.014;

    const headTrackYaw = clamp(lookX * 0.22, -0.24, 0.24);
    const targetHeadYaw = baseYaw + headTrackYaw + idleSwayYaw;
    const targetHeadPitch = clamp(lookY * 0.14 + pose.headPitchBias, -0.2, 0.2);
    const targetHeadRoll = pose.headTiltZ + idleSwayRoll;
    const targetTorsoYaw = baseYaw * 0.45 - headTrackYaw * 0.18;

    a.eyeYaw = THREE.MathUtils.damp(a.eyeYaw, targetEyeYaw, 11, dt);
    a.eyePitch = THREE.MathUtils.damp(a.eyePitch, targetEyePitch, 11, dt);
    a.headYaw = THREE.MathUtils.damp(a.headYaw, targetHeadYaw, 5.2, dt);
    a.headPitch = THREE.MathUtils.damp(a.headPitch, targetHeadPitch, 5.2, dt);
    a.headRoll = THREE.MathUtils.damp(a.headRoll, targetHeadRoll, 6.0, dt);
    a.headPullZ = THREE.MathUtils.damp(a.headPullZ, pose.headPullZ, 6.5, dt);
    a.torsoYaw = THREE.MathUtils.damp(a.torsoYaw, targetTorsoYaw, 3.8, dt);

    // 4. Blinking (2.2-5.0s random intervals, occasional double blink, ~120ms duration)
    let blinkAmount = 0;
    if (a.blinkPhase >= 0) {
      a.blinkPhase += dt / 0.125;
      if (a.blinkPhase >= 1) {
        a.blinkPhase = -1;
        if (a.pendingDoubleBlink) {
          a.pendingDoubleBlink = false;
          a.doubleBlinkGap = 0.14;
        }
      } else {
        // Smooth bell curve: quick snap shut & crisp open
        blinkAmount = Math.sin(a.blinkPhase * Math.PI);
      }
    } else if (a.doubleBlinkGap > 0) {
      a.doubleBlinkGap -= dt;
      if (a.doubleBlinkGap <= 0) {
        a.blinkPhase = 0;
      }
    } else {
      a.blinkTimer -= dt;
      if (a.blinkTimer <= 0) {
        a.blinkPhase = 0;
        a.pendingDoubleBlink = Math.random() < 0.22;
        a.blinkTimer = 2.2 + Math.random() * 2.8;
      }
    }

    // 5. Damped expression weights
    const exprSpeed = 8.2;
    a.smile = THREE.MathUtils.damp(a.smile, pose.smile, exprSpeed, dt);
    a.open = THREE.MathUtils.damp(a.open, pose.open, exprSpeed, dt);
    a.smirk = THREE.MathUtils.damp(a.smirk, pose.smirk, exprSpeed, dt);
    a.pout = THREE.MathUtils.damp(a.pout, pose.pout, exprSpeed, dt);

    a.browLY = THREE.MathUtils.damp(a.browLY, pose.browLY, exprSpeed, dt);
    a.browRY = THREE.MathUtils.damp(a.browRY, pose.browRY, exprSpeed, dt);
    a.browLZ = THREE.MathUtils.damp(a.browLZ, pose.browLZ, exprSpeed, dt);
    a.browRZ = THREE.MathUtils.damp(a.browRZ, pose.browRZ, exprSpeed, dt);

    a.lidL = THREE.MathUtils.damp(a.lidL, pose.lidL, 10, dt);
    a.lidR = THREE.MathUtils.damp(a.lidR, pose.lidR, 10, dt);
    a.lowerLidL = THREE.MathUtils.damp(a.lowerLidL, pose.lowerLidL, 9, dt);
    a.lowerLidR = THREE.MathUtils.damp(a.lowerLidR, pose.lowerLidR, 9, dt);
    a.blush = THREE.MathUtils.damp(a.blush, pose.blush, 6.2, dt);

    // 6. Breathing (subtle torso Y-scale & vertical rise + gentle head bob)
    const breathWave = reducedMotion ? 0 : Math.sin(t * 1.55);
    const headBob = reducedMotion ? 0 : Math.sin(t * 1.55 - 0.45) * 0.006;

    const currentRig = rigRef.current;
    if (!currentRig) return;

    if (currentRig.torso) {
      currentRig.torso.rotation.y = a.torsoYaw;
      currentRig.torso.scale.set(
        1 - breathWave * 0.004,
        1 + breathWave * 0.011,
        1 + breathWave * 0.006,
      );
      currentRig.torso.position.y = Math.max(0, breathWave * 0.008);
    }

    if (currentRig.head) {
      currentRig.head.rotation.set(a.headPitch, a.headYaw, a.headRoll);
      currentRig.head.position.set(
        currentRig.baseHeadPos.x,
        currentRig.baseHeadPos.y + breathWave * 0.009 + headBob,
        currentRig.baseHeadPos.z + a.headPullZ,
      );
    }

    // Apply eyeball tracking
    if (currentRig.eyeL) {
      currentRig.eyeL.rotation.set(a.eyePitch, a.eyeYaw, 0);
    }
    if (currentRig.eyeR) {
      currentRig.eyeR.rotation.set(a.eyePitch, a.eyeYaw, 0);
    }

    // Apply eyelids (upper lids also subtly follow vertical gaze + blink override)
    const gazeLidFollow = a.eyePitch * 0.35;
    const blinkCloseRad = 0.68;
    if (currentRig.lidL) {
      const openRot = a.lidL + gazeLidFollow;
      currentRig.lidL.rotation.x = THREE.MathUtils.lerp(
        openRot,
        blinkCloseRad,
        blinkAmount,
      );
    }
    if (currentRig.lidR) {
      const openRot = a.lidR + gazeLidFollow;
      currentRig.lidR.rotation.x = THREE.MathUtils.lerp(
        openRot,
        blinkCloseRad,
        blinkAmount,
      );
    }
    if (currentRig.lowerLidL) {
      currentRig.lowerLidL.rotation.x = a.lowerLidL + gazeLidFollow * 0.25;
    }
    if (currentRig.lowerLidR) {
      currentRig.lowerLidR.rotation.x = a.lowerLidR + gazeLidFollow * 0.25;
    }

    // Apply eyebrows
    if (currentRig.browL) {
      currentRig.browL.position.y = currentRig.baseBrowLY + a.browLY;
      currentRig.browL.rotation.z = a.browLZ;
    }
    if (currentRig.browR) {
      currentRig.browR.position.y = currentRig.baseBrowRY + a.browRY;
      currentRig.browR.rotation.z = a.browRZ;
    }

    // Apply mouth morph target influences cleanly via morphTargetDictionary
    if (
      currentRig.mouth?.morphTargetDictionary &&
      currentRig.mouth.morphTargetInfluences
    ) {
      const dict = currentRig.mouth.morphTargetDictionary;
      const infl = currentRig.mouth.morphTargetInfluences;
      if (dict.smile !== undefined) infl[dict.smile] = a.smile;
      if (dict.open !== undefined) infl[dict.open] = a.open;
      if (dict.smirk !== undefined) infl[dict.smirk] = a.smirk;
      if (dict.pout !== undefined) infl[dict.pout] = a.pout;
    }

    // Apply blush opacity
    if (currentRig.blushMat) {
      currentRig.blushMat.opacity = a.blush;
    }
  });

  const handlePointerOver = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!interactive || isTouch || e.pointerType === "touch") return;
      e.stopPropagation();
      onFaceEnter();
    },
    [interactive, isTouch, onFaceEnter],
  );

  const handlePointerOut = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!interactive || isTouch || e.pointerType === "touch") return;
      e.stopPropagation();
      onFaceLeave();
    },
    [interactive, isTouch, onFaceLeave],
  );

  const handlePointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!interactive) return;
      if (isTouch || e.pointerType === "touch") {
        e.stopPropagation();
        onFaceTap();
      }
    },
    [interactive, isTouch, onFaceTap],
  );

  return (
    <group>
      <primitive object={clonedScene} />
      {interactive && (
        <mesh
          position={hitboxPos}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onPointerDown={handlePointerDown}
        >
          <sphereGeometry args={[0.48, 16, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function StudioLighting() {
  return (
    <>
      {/* Local procedural IBL — zero external HDR network fetches */}
      <Environment resolution={256} frames={1}>
        {/* Warm studio key softbox */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#fff1e2"
          position={[3.5, 3.2, 4.0]}
          scale={[4.5, 3.5, 1]}
          target={[0, 1.1, 0]}
        />
        {/* Soft cool-lavender fill */}
        <Lightformer
          form="rect"
          intensity={1.3}
          color="#d7c9ff"
          position={[-4.0, 1.8, 2.8]}
          scale={[4.5, 4.0, 1]}
          target={[0, 1.1, 0]}
        />
        {/* Vivid lilac back-left rim panel for curly hair halo */}
        <Lightformer
          form="ring"
          intensity={3.6}
          color="#a274f2"
          position={[-2.8, 2.4, -3.5]}
          scale={[3.2, 3.2, 1]}
          target={[0, 1.25, 0]}
        />
        {/* Electric violet back-right rim panel */}
        <Lightformer
          form="rect"
          intensity={3.8}
          color="#5e00ff"
          position={[3.2, 1.8, -3.2]}
          scale={[3.5, 4.2, 1]}
          target={[0, 1.1, 0]}
        />
        {/* Subtle warm lower bounce */}
        <Lightformer
          form="rect"
          intensity={0.75}
          color="#d9b4a0"
          position={[0, -2.5, 1.5]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[5, 5, 1]}
        />
      </Environment>

      <hemisphereLight args={["#efe6ff", "#211530", 0.55]} />

      {/* Warm studio key light */}
      <directionalLight
        position={[2.2, 2.8, 3.2]}
        intensity={1.85}
        color="#fff2e4"
      />

      {/* Soft cool-lavender fill */}
      <directionalLight
        position={[-2.6, 1.6, 2.0]}
        intensity={0.78}
        color="#d6c8ff"
      />

      {/* Vivid lilac rim catching left hair curls & shoulder */}
      <directionalLight
        position={[-2.4, 2.5, -2.4]}
        intensity={2.25}
        color="#a274f2"
      />

      {/* Deep electric violet rim catching right hair curls & shoulder */}
      <pointLight
        position={[2.2, 1.9, -2.1]}
        intensity={6.0}
        distance={7.5}
        decay={2}
        color="#5e00ff"
      />

      {/* Gentle face catchlight */}
      <pointLight
        position={[0.35, 1.45, 2.1]}
        intensity={0.65}
        distance={5.0}
        decay={2}
        color="#fff6ee"
      />
    </>
  );
}

export default function CharacterStage({
  className = "",
  framing = "hero",
  expression = null,
  onExpressionChange,
  interactive = true,
  onReady,
}: InternalCharacterStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [hoveringFace, setHoveringFace] = useState(false);
  const [internalExpr, setInternalExpr] = useState<Expression>("idle");

  const cycleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readyFiredRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (cycleTimerRef.current) {
      clearInterval(cycleTimerRef.current);
      cycleTimerRef.current = null;
    }
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  }, []);

  // Bind global pointer tracker once
  useEffect(() => {
    bindPointer();
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  // Pause rendering when offscreen (IntersectionObserver)
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Pause rendering when browser tab is hidden
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Resolved active expression (external prop takes priority when not null)
  const resolvedExpression: Expression =
    expression !== null && expression !== undefined ? expression : internalExpr;

  // Notify caller whenever resolved expression changes
  const prevExprRef = useRef<Expression>(resolvedExpression);
  useEffect(() => {
    if (prevExprRef.current !== resolvedExpression) {
      prevExprRef.current = resolvedExpression;
      onExpressionChange?.(resolvedExpression);
    }
  }, [resolvedExpression, onExpressionChange]);

  const handleFaceEnter = useCallback(() => {
    setHoveringFace(true);
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (cycleTimerRef.current) {
      clearInterval(cycleTimerRef.current);
      cycleTimerRef.current = null;
    }

    setInternalExpr((prev) => pickNextExpression(prev));
    cycleTimerRef.current = setInterval(() => {
      setInternalExpr((prev) => pickNextExpression(prev));
    }, 1800);
  }, []);

  const handleFaceLeave = useCallback(() => {
    setHoveringFace(false);
    if (cycleTimerRef.current) {
      clearInterval(cycleTimerRef.current);
      cycleTimerRef.current = null;
    }
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
    }
    leaveTimerRef.current = setTimeout(() => {
      setInternalExpr("idle");
      leaveTimerRef.current = null;
    }, 350);
  }, []);

  const handleFaceTap = useCallback(() => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
    }
    setInternalExpr((prev) => pickNextExpression(prev));
    touchTimerRef.current = setTimeout(() => {
      setInternalExpr("idle");
      touchTimerRef.current = null;
    }, 2500);
  }, []);

  const handleModelReady = useCallback(() => {
    if (readyFiredRef.current) return;
    readyFiredRef.current = true;
    onReady?.();
  }, [onReady]);

  const activeRender = inView && tabVisible;

  return (
    <div
      ref={wrapperRef}
      className={`relative h-full w-full select-none ${className}`}
      data-cursor={interactive && hoveringFace ? "view" : undefined}
      data-cursor-label={interactive && hoveringFace ? "hi!" : undefined}
    >
      <Canvas
        frameloop={activeRender ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={
          framing === "about"
            ? { position: [0.32, 1.24, 2.74], fov: 32, near: 0.1, far: 30 }
            : { position: [0, 1.05, 3.45], fov: 34, near: 0.1, far: 30 }
        }
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        style={{ background: "transparent" }}
      >
        <CameraRig framing={framing} />
        <StudioLighting />
        <Suspense fallback={null}>
          <CharacterModel
            framing={framing}
            activeExpression={resolvedExpression}
            interactive={interactive}
            reducedMotion={reducedMotion}
            onFaceEnter={handleFaceEnter}
            onFaceLeave={handleFaceLeave}
            onFaceTap={handleFaceTap}
            onModelReady={handleModelReady}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
