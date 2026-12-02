"use client";

import React, {
  Component,
  useCallback,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import type { CharacterStageProps, Expression } from "./Character";

export type { CharacterStageProps, Expression };

type DynamicCharacterProps = CharacterStageProps & {
  onReady?: () => void;
};

const CharacterStageDynamic = dynamic<DynamicCharacterProps>(
  () => import("./Character"),
  { ssr: false },
);

type ErrorBoundaryProps = {
  fallback: ReactNode;
  onError?: () => void;
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

class WebGLErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

let cachedWebGLSupport: boolean | null = null;
function getWebGLSnapshot(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    cachedWebGLSupport = Boolean(gl);
  } catch {
    cachedWebGLSupport = false;
  }
  return cachedWebGLSupport;
}

const emptySubscribe = () => () => {};

function PortraitFallback({
  framing,
  pulsing,
}: {
  framing: "hero" | "about";
  pulsing: boolean;
}) {
  return (
    <Image
      src="/images/lucky-portrait.png"
      alt="Lucky Sain portrait"
      fill
      priority={framing === "hero"}
      sizes="(max-width: 768px) 85vw, 520px"
      draggable={false}
      className={`pointer-events-none select-none object-contain object-bottom ${
        pulsing ? "animate-pulse" : ""
      }`}
    />
  );
}

export default function CharacterLazy(props: CharacterStageProps) {
  const { className = "", framing = "hero" } = props;
  const webglSupported = useSyncExternalStore(
    emptySubscribe,
    getWebGLSnapshot,
    () => true,
  );
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const webglAvailable = webglSupported && !failed;

  const handleReady = useCallback(() => {
    setReady(true);
  }, []);

  const handleBoundaryError = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  const staticFallback = (
    <div className="absolute inset-0">
      <PortraitFallback framing={framing} pulsing={false} />
    </div>
  );

  return (
    <div className={`relative h-full w-full overflow-hidden ${className}`}>
      {/* 2D portrait placeholder / fallback — crossfades out once 3D canvas is ready */}
      <div
        aria-hidden={ready && webglAvailable}
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out ${
          ready && webglAvailable ? "opacity-0" : "opacity-100"
        }`}
      >
        <PortraitFallback
          framing={framing}
          pulsing={webglAvailable && !ready}
        />
      </div>

      {/* Interactive 3D Character Stage with graceful WebGL fallback */}
      {webglAvailable && (
        <WebGLErrorBoundary
          fallback={staticFallback}
          onError={handleBoundaryError}
        >
          <div
            className={`absolute inset-0 transition-opacity duration-500 ease-out ${
              ready ? "opacity-100" : "opacity-0"
            }`}
          >
            <CharacterStageDynamic {...props} className="" onReady={handleReady} />
          </div>
        </WebGLErrorBoundary>
      )}
    </div>
  );
}
