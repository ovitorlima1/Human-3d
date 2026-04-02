import { useEffect, useRef, useCallback, useState } from "react";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

export interface HeadPose {
  pitch: number; // up/down (x rotation)
  yaw: number;   // left/right (y rotation)
  roll: number;  // tilt (z rotation)
}

interface UseFaceTrackingOptions {
  enabled: boolean;
  onPose: (pose: HeadPose) => void;
}

export function useFaceTracking({ enabled, onPose }: UseFaceTrackingOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const rafRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "active" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  // Build or destroy the face landmarker + webcam stream
  useEffect(() => {
    if (!enabled) {
      cleanup();
      setStatus("idle");
      return;
    }

    let cancelled = false;
    setStatus("loading");

    async function init() {
      try {
        // Load WASM from CDN — avoids bundling the 10 MB binary
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
        );

        if (cancelled) return;

        const landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            delegate: "GPU",
          },
          outputFacialTransformationMatrixes: true,
          outputFaceBlendshapes: false,
          runningMode: "VIDEO",
          numFaces: 1,
        });

        if (cancelled) {
          landmarker.close();
          return;
        }

        landmarkerRef.current = landmarker;

        // Open webcam
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: "user" },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        // Create hidden video element
        const video = document.createElement("video");
        video.srcObject = stream;
        video.playsInline = true;
        video.muted = true;
        videoRef.current = video;
        await video.play();

        if (cancelled) return;

        setStatus("active");
        startDetectionLoop(landmarker, video);
      } catch (e: unknown) {
        if (!cancelled) {
          setStatus("error");
          setErrorMsg(e instanceof Error ? e.message : String(e));
        }
      }
    }

    init();
    return () => { cancelled = true; cleanup(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  function startDetectionLoop(landmarker: FaceLandmarker, video: HTMLVideoElement) {
    let lastTime = -1;

    function detect() {
      if (!landmarkerRef.current) return;
      const now = performance.now();
      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        const result = landmarker.detectForVideo(video, now);
        if (result.facialTransformationMatrixes?.length) {
          const mat = result.facialTransformationMatrixes[0].data;
          // mat is a column-major 4×4 matrix
          // Extract rotation angles using atan2 decomposition (ZYX Euler)
          const pitch = Math.atan2(-mat[9], mat[10]);   // X rotation
          const yaw   = Math.atan2(mat[8],  Math.sqrt(mat[9] ** 2 + mat[10] ** 2)); // Y rotation  
          const roll  = Math.atan2(-mat[4], mat[0]);    // Z rotation
          onPose({ pitch, yaw, roll });
        }
      }
      rafRef.current = requestAnimationFrame(detect);
    }

    rafRef.current = requestAnimationFrame(detect);
  }

  function cleanup() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
  }

  const reset = useCallback(() => {
    onPose({ pitch: 0, yaw: 0, roll: 0 });
  }, [onPose]);

  return { status, errorMsg, reset };
}
