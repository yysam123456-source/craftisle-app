/**
 * Media capture helpers shared by the screen recorder and the webcam test.
 *
 * Everything here is a thin, testable wrapper around getDisplayMedia /
 * getUserMedia / MediaRecorder / enumerateDevices. The permission state machine
 * itself lives in CaptureShell — this module only knows about streams.
 *
 * Honest boundary on recording formats: the browser's MediaRecorder decides
 * what it can encode. Safari records MP4 (H.264), Chrome and Firefox record
 * WebM. We probe with `isTypeSupported` and use whatever the browser actually
 * offers; there is no transcoding step and no ffmpeg.wasm (31 MB) involved.
 */

/** Preferred container/codec order. MP4 first for Safari, WebM for Chrome. */
export const RECORDER_CANDIDATES = [
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
] as const;

/** Pick the first MIME type this browser can actually record. */
export function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const candidate of RECORDER_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      // Some engines throw on malformed codec strings — keep probing.
    }
  }
  return "";
}

/** True when this browser can record at all. */
export function canRecord(): boolean {
  return typeof MediaRecorder !== "undefined";
}

/** File extension for a recorder MIME type ("video/mp4;codecs=avc1" → "mp4"). */
export function extensionForMime(mimeType: string): string {
  if (/mp4/i.test(mimeType)) return "mp4";
  if (/webm/i.test(mimeType)) return "webm";
  return "webm";
}

/** Ask for a screen or tab. Must be called from a user gesture. */
export async function requestDisplayStream(): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
    throw new DOMException("Screen capture is not available in this browser.", "NotSupportedError");
  }
  return navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: 30 },
    audio: true,
  });
}

export interface CameraRequest {
  deviceId?: string;
  audioDeviceId?: string;
  withAudio?: boolean;
  width?: number;
  height?: number;
}

/** Ask for a camera (and optionally a microphone). Must be called from a gesture. */
export async function requestCameraStream(request: CameraRequest = {}): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new DOMException("Camera access is not available in this browser.", "NotSupportedError");
  }
  const constraints: MediaStreamConstraints = {
    video: request.deviceId
      ? { deviceId: { exact: request.deviceId } }
      : { width: request.width ?? 1280, height: request.height ?? 720 },
    audio: request.withAudio
      ? request.audioDeviceId
        ? { deviceId: { exact: request.audioDeviceId } }
        : true
      : false,
  };
  return navigator.mediaDevices.getUserMedia(constraints);
}

/** Stop every track on a stream. Safe to call twice, or with null. */
export function stopStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Already ended — some browsers throw, nothing to do.
    }
  }
}

export interface DeviceSummary {
  deviceId: string;
  label: string;
  kind: "videoinput" | "audioinput";
}

/** List cameras and microphones. Labels are only populated after permission. */
export async function listCaptureDevices(): Promise<DeviceSummary[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === "videoinput" || device.kind === "audioinput")
      .map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || `${device.kind === "videoinput" ? "Camera" : "Microphone"} ${index + 1}`,
        kind: device.kind as "videoinput" | "audioinput",
      }));
  } catch {
    return [];
  }
}

export interface TrackSettings {
  width?: number;
  height?: number;
  frameRate?: number;
  deviceId?: string;
}

/** Readable resolution/frame-rate summary from a video track. */
export function readTrackSettings(stream: MediaStream | null): TrackSettings {
  const track = stream?.getVideoTracks()[0];
  if (!track || typeof track.getSettings !== "function") return {};
  const settings = track.getSettings() as { width?: number; height?: number; frameRate?: number; deviceId?: string };
  return {
    width: settings.width,
    height: settings.height,
    frameRate: settings.frameRate,
    deviceId: settings.deviceId,
  };
}

/** Format seconds as mm:ss. */
export function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
