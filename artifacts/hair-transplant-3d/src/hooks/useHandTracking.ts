import { useEffect, useRef, useCallback, useState } from "react";
import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import type { HeadPose } from "./useFaceTracking";

const MAX_YAW   = Math.PI * 0.65;
const MAX_PITCH = Math.PI * 0.40;
const MAX_ROLL  = Math.PI * 0.35;

interface UseHandTrackingOptions {
  enabled: boolean;
  onPose: (pose: HeadPose) => void;
}

export function useHandTracking({ enabled, onPose }: UseHandTrackingOptions) {
  const landmarkerRef   = useRef<HandLandmarker | null>(null);
  const processingVideo = useRef<HTMLVideoElement | null>(null);
  const streamRef       = useRef<MediaStream | null>(null);
  const rafRef          = useRef<number>(0);

  const [status,   setStatus]   = useState<"idle" | "loading" | "active" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  // Expose the live stream so UI can attach it to a <video> for preview
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    if (!enabled) { cleanup(); setStatus("idle"); setStream(null); return; }

    let cancelled = false;
    setStatus("loading");

    async function init() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
        );
        if (cancelled) return;

        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 1,
        });
        if (cancelled) { landmarker.close(); return; }
        landmarkerRef.current = landmarker;

        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: "user" },
          audio: false,
        });
        if (cancelled) { mediaStream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = mediaStream;
        setStream(mediaStream); // expose for preview

        // Hidden video for ML processing
        const video = document.createElement("video");
        video.srcObject = mediaStream;
        video.playsInline = true;
        video.muted = true;
        processingVideo.current = video;
        await video.play();

        if (cancelled) return;
        setStatus("active");
        loop(landmarker, video);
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

  function loop(landmarker: HandLandmarker, video: HTMLVideoElement) {
    let lastTime = -1;
    function detect() {
      if (!landmarkerRef.current) return;
      const now = performance.now();
      if (video.currentTime !== lastTime && video.readyState >= 2) {
        lastTime = video.currentTime;
        const result = landmarker.detectForVideo(video, now);

        if (result.landmarks.length > 0) {
          const lm = result.landmarks[0];

          // Stable palm center (landmarks 0,5,9,13,17)
          const palmIdx = [0, 5, 9, 13, 17];
          let cx = 0, cy = 0;
          palmIdx.forEach(i => { cx += lm[i].x; cy += lm[i].y; });
          cx /= palmIdx.length;
          cy /= palmIdx.length;

          // Map position to rotation (camera is mirrored, so negate x)
          const yaw   = (0.5 - cx) * 2 * MAX_YAW;
          const pitch = (cy - 0.5) * 2 * MAX_PITCH;

          // Roll from wrist→middle-MCP angle
          const dx = lm[9].x - lm[0].x;
          const dy = lm[9].y - lm[0].y;
          const roll = Math.atan2(dx, -dy) * (MAX_ROLL / (Math.PI / 2));

          onPose({ pitch, yaw, roll });
        }
      }
      rafRef.current = requestAnimationFrame(detect);
    }
    rafRef.current = requestAnimationFrame(detect);
  }

  function cleanup() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setStream(null);
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    if (processingVideo.current) {
      processingVideo.current.srcObject = null;
      processingVideo.current = null;
    }
  }

  const reset = useCallback(() => { onPose({ pitch: 0, yaw: 0, roll: 0 }); }, [onPose]);

  return { status, errorMsg, stream, reset };
}
