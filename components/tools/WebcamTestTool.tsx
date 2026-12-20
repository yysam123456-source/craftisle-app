"use client";

/**
 * Webcam Test — check the camera and microphone, switch devices and read the
 * actual capture resolution and frame rate.
 *
 * CaptureShell owns the permission state machine; this component only decides
 * which device to ask for and what to show once the stream is live.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CaptureShell } from "@/components/tools/shells/CaptureShell";
import {
  listCaptureDevices,
  readTrackSettings,
  requestCameraStream,
  type DeviceSummary,
} from "@/lib/tools-kit/media-capture";

/** Mirrors a MediaStream into a <video> element. */
function CameraPreview({ stream }: { stream: MediaStream }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    const play = () => void video.play().catch(() => undefined);
    video.addEventListener("loadedmetadata", play);
    play();
    return () => {
      video.removeEventListener("loadedmetadata", play);
      if (video.srcObject === stream) video.srcObject = null;
    };
  }, [stream]);
  return (
    <video
      ref={videoRef}
      muted
      playsInline
      autoPlay
      className="h-auto w-full"
      aria-label="Live camera preview"
    />
  );
}

/** Live microphone level meter driven by an AnalyserNode. */
function MicMeter({ stream }: { stream: MediaStream }) {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0 || typeof AudioContext === "undefined") return;

    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const buffer = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;

    const tick = () => {
      analyser.getByteTimeDomainData(buffer);
      let sum = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const centred = (buffer[i] - 128) / 128;
        sum += centred * centred;
      }
      const rms = Math.sqrt(sum / buffer.length);
      setLevel(Math.min(1, rms * 4));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      void context.close().catch(() => undefined);
    };
  }, [stream]);

  return (
    <div className="w-full max-w-xs">
      <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
        <span>Microphone level</span>
        <span>{Math.round(level * 100)}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width] duration-75"
          style={{ width: `${Math.round(level * 100)}%` }}
        />
      </div>
    </div>
  );
}

function CameraControls({
  stream,
  restart,
  devices,
  videoId,
  audioId,
  onSelectVideo,
  onSelectAudio,
}: {
  stream: MediaStream;
  restart: () => void;
  devices: DeviceSummary[];
  videoId?: string;
  audioId?: string;
  onSelectVideo: (id: string | undefined) => void;
  onSelectAudio: (id: string | undefined) => void;
}) {
  const settings = useMemo(() => readTrackSettings(stream), [stream]);
  const cameras = devices.filter((device) => device.kind === "videoinput");
  const microphones = devices.filter((device) => device.kind === "audioinput");
  const audioTracks = stream.getAudioTracks();

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="wt-camera" className="block text-sm font-medium">
            Camera
          </label>
          <select
            id="wt-camera"
            value={videoId ?? ""}
            onChange={(event) => {
              onSelectVideo(event.target.value || undefined);
              restart();
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Default camera</option>
            {cameras.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="wt-mic" className="block text-sm font-medium">
            Microphone
          </label>
          <select
            id="wt-mic"
            value={audioId ?? ""}
            onChange={(event) => {
              onSelectAudio(event.target.value || undefined);
              restart();
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Default microphone</option>
            {microphones.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex justify-between rounded-md border px-3 py-2">
          <dt className="text-muted-foreground">Camera resolution</dt>
          <dd className="font-mono">
            {settings.width && settings.height ? `${settings.width} × ${settings.height}` : "—"}
          </dd>
        </div>
        <div className="flex justify-between rounded-md border px-3 py-2">
          <dt className="text-muted-foreground">Frame rate</dt>
          <dd className="font-mono">
            {settings.frameRate ? `${Math.round(settings.frameRate)} fps` : "—"}
          </dd>
        </div>
        <div className="flex justify-between rounded-md border px-3 py-2">
          <dt className="text-muted-foreground">Cameras found</dt>
          <dd className="font-mono">{cameras.length || 1}</dd>
        </div>
        <div className="flex justify-between rounded-md border px-3 py-2">
          <dt className="text-muted-foreground">Microphones found</dt>
          <dd className="font-mono">{microphones.length || (audioTracks.length ? 1 : 0)}</dd>
        </div>
      </dl>

      {audioTracks.length > 0 ? (
        <MicMeter stream={stream} />
      ) : (
        <p className="text-sm text-muted-foreground">
          No microphone track in this stream. Allow microphone access when the browser asks, or check
          the operating system's privacy settings.
        </p>
      )}
    </div>
  );
}

export default function WebcamTestTool() {
  const [devices, setDevices] = useState<DeviceSummary[]>([]);
  const [videoId, setVideoId] = useState<string | undefined>(undefined);
  const [audioId, setAudioId] = useState<string | undefined>(undefined);

  // Refs so that switching a device takes effect immediately even though
  // React state updates asynchronously.
  const videoIdRef = useRef<string | undefined>(undefined);
  const audioIdRef = useRef<string | undefined>(undefined);

  const requestStream = useCallback(
    () =>
      requestCameraStream({
        deviceId: videoIdRef.current,
        audioDeviceId: audioIdRef.current,
        withAudio: true,
      }),
    []
  );

  const handleStreamStart = useCallback(() => {
    void listCaptureDevices().then(setDevices);
  }, []);

  const selectVideo = useCallback((id: string | undefined) => {
    videoIdRef.current = id;
    setVideoId(id);
  }, []);

  const selectAudio = useCallback((id: string | undefined) => {
    audioIdRef.current = id;
    setAudioId(id);
  }, []);

  return (
    <CaptureShell
      purpose="this test needs your camera and microphone so it can show a live preview, the real capture resolution, the frame rate and a microphone level meter."
      privacyNote="The preview never leaves this tab — no frames and no audio are uploaded, recorded or stored. Pressing Stop releases the device immediately."
      startLabel="Allow camera and microphone"
      stopLabel="Stop and release"
      requestStream={requestStream}
      onStreamStart={handleStreamStart}
      renderPreview={(stream) => <CameraPreview stream={stream} />}
      renderControls={({ stream, restart }) => (
        <CameraControls
          stream={stream}
          restart={restart}
          devices={devices}
          videoId={videoId}
          audioId={audioId}
          onSelectVideo={selectVideo}
          onSelectAudio={selectAudio}
        />
      )}
      retryHint="Click the padlock in the address bar, set Camera and Microphone to Allow, then press Try again. On macOS the browser also needs Camera and Microphone permission in System Settings."
    />
  );
}
