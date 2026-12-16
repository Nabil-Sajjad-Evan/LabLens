// app/upload/UploadOption.tsx
"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { DRAFT_KEY } from "@/lib/types";
import { setPendingFile } from "@/lib/pending-upload";

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

// One of the three big choices on the Upload screen.
export default function UploadOption({
  icon,
  title,
  sub,
  primary = false,
  accept,
  capture,
}: {
  icon: string; // SVG path data
  title: string;
  sub: string;
  primary?: boolean;
  accept: string;
  capture?: "environment" | "user";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCapturing(false);
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen]);

  function proceedWithFile(file: File) {
    if (file.size > MAX_BYTES) {
      setError("That file is over 4 MB. Please choose a smaller photo or PDF.");
      return;
    }

    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore storage errors in restricted modes
    }

    setPendingFile(file);
    router.push("/reading");
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    // Reset input so selecting the same file again still triggers onChange
    e.target.value = "";
    if (!file) return;

    proceedWithFile(file);
  }

  async function handleButtonClick() {
    setError(null);

    if (
      capture &&
      typeof navigator !== "undefined" &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: capture },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraOpen(true);
        return;
      } catch {
        // Camera unavailable or permission denied — fall back to file picker
      }
    }

    inputRef.current?.click();
  }

  function handleCapturePhoto() {
    const video = videoRef.current;
    if (!video || capturing) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    setCapturing(true);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      stopCamera();
      setError("Could not capture photo from camera. Please try choosing a file.");
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        stopCamera();
        if (!blob) {
          setError("Could not save captured photo. Please try again.");
          return;
        }
        const photoFile = new File([blob], `lab-report-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        proceedWithFile(photoFile);
      },
      "image/jpeg",
      0.88
    );
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        capture={capture}
        onChange={handleChange}
        className="hidden"
        aria-label={title}
      />
      <button
        type="button"
        onClick={handleButtonClick}
        className={`mt-3 flex min-h-20 w-full items-center gap-4 rounded-md border-2 border-brand px-[1.125rem] py-3 text-left ${
          primary ? "bg-brand text-white" : "bg-white text-brand"
        }`}
      >
        <svg
          width="30"
          height="30"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="flex-none"
        >
          <path d={icon} />
        </svg>
        <span>
          <span className="block text-[1.1875rem] font-bold">{title}</span>
          <span
            className={`mt-0.5 block text-[0.9375rem] ${
              primary ? "text-[#e3e1f8]" : "text-muted"
            }`}
          >
            {sub}
          </span>
        </span>
      </button>
      {error && (
        <p role="alert" className="mt-1.5 text-[0.9375rem] font-bold text-warn">
          {error}
        </p>
      )}

      {cameraOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Take a photo of your lab report"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-[1.125rem] font-bold text-ink">
                Position your lab report
              </h2>
              <button
                type="button"
                onClick={stopCamera}
                className="rounded px-2.5 py-1 text-[0.9375rem] font-semibold text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>

            <div className="mt-3 overflow-hidden rounded-md bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="max-h-[65vh] w-full object-contain"
              />
            </div>

            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={handleCapturePhoto}
                disabled={capturing}
                className="min-h-12 flex-1 rounded-md bg-brand px-4 py-2.5 text-[1rem] font-bold text-white hover:opacity-95 disabled:opacity-60"
              >
                {capturing ? "Capturing..." : "Capture Photo"}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  inputRef.current?.click();
                }}
                className="min-h-12 rounded-md border-2 border-brand bg-white px-4 py-2.5 text-[0.9375rem] font-bold text-brand hover:bg-brand/5"
              >
                Choose file instead
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}