/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { Camera, RefreshCw, Upload, Sparkles, AlertTriangle, Play, HelpCircle } from 'lucide-react';
import { PrimaryEmotion } from '../types';

interface CameraModuleProps {
  onCapture: (base64Image: string, testEmotion?: PrimaryEmotion) => void;
  isAnalyzing: boolean;
}

export default function CameraModule({ onCapture, isAnalyzing }: CameraModuleProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(-1);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  
  // Simulation presets for users without camera/in restricted frames
  const [useSimulation, setUseSimulation] = useState<boolean>(false);
  const [selectedPreset, setSelectedPreset] = useState<PrimaryEmotion>('calm');

  const emotionalPresets: { label: string; value: PrimaryEmotion; emoji: string; desc: string }[] = [
    { label: 'Serene & Calm', value: 'calm', emoji: '🌲', desc: 'Solfeggio 432Hz - deep healing drone & forest ambiance' },
    { label: 'Radiant Joy', value: 'happy', emoji: '☀️', desc: 'Uptempo 528Hz - bright chords & warm solar pulses' },
    { label: 'Melancholic Reflector', value: 'sad', emoji: '🌧️', desc: 'Minor 396Hz - somber piano chords & soft rain' },
    { label: 'Anxiety Reliever', value: 'anxious', emoji: '🛡️', desc: 'Sub-bass calming frequency to soothe stress' },
    { label: 'High Vigor Energy', value: 'energetic', emoji: '⚡', desc: 'Driving 128BPM synth rhythms & cyber tones' },
    { label: 'Cognitive Focus', value: 'focused', emoji: '🎯', desc: 'Alpha wave binaural beats at 12Hz for deep productivity' },
    { label: 'Ethereal Mystery', value: 'mysterious', emoji: '🌌', desc: 'Experimental space ambient & jazz noir melodies' },
  ];

  // Try to start the camera stream
  const startCamera = async () => {
    setCameraError(null);
    setCapturedImage(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setCameraActive(true);
    } catch (err: any) {
      console.warn('Webcam initialization failed. Switching to manual/simulated modes.', err);
      setCameraError('Camera access denied or unavailable. Please use image upload or the Emotion Simulator below.');
      setUseSimulation(true);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setStream(null);
    setCameraActive(false);
  };

  // Auto clean-up
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  // Handle countdown taking picture
  useEffect(() => {
    if (countdown === 0) {
      setCountdown(-1);
      captureFrame();
    } else if (countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const triggerCapture = () => {
    if (!cameraActive) {
      startCamera().then(() => {
        setCountdown(3);
      });
    } else {
      setCountdown(3);
    }
  };

  const captureFrame = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (context) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        
        // Horizontal flip for mirroring feel
        context.translate(canvas.width, 0);
        context.scale(-1, 1);
        
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Reset scale
        context.setTransform(1, 0, 0, 1, 0, 0);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedImage(dataUrl);
        onCapture(dataUrl);
      }
    }
  };

  // Handle local image file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setCapturedImage(base64String);
        onCapture(base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  // Trigger simulate
  const handleSimulate = () => {
    // Generate a placeholder visual representation for simulated state
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Draw background abstract matching the color
      const gradient = ctx.createRadialGradient(150, 150, 10, 150, 150, 150);
      if (selectedPreset === 'happy') {
        gradient.addColorStop(0, '#fef08a');
        gradient.addColorStop(1, '#ca8a04');
      } else if (selectedPreset === 'sad') {
        gradient.addColorStop(0, '#93c5fd');
        gradient.addColorStop(1, '#1e3a8a');
      } else if (selectedPreset === 'anxious') {
        gradient.addColorStop(0, '#fca5a5');
        gradient.addColorStop(1, '#991b1b');
      } else if (selectedPreset === 'energetic') {
        gradient.addColorStop(0, '#fb923c');
        gradient.addColorStop(1, '#c2410c');
      } else if (selectedPreset === 'focused') {
        gradient.addColorStop(0, '#c084fc');
        gradient.addColorStop(1, '#581c87');
      } else if (selectedPreset === 'mysterious') {
        gradient.addColorStop(0, '#38bdf8');
        gradient.addColorStop(1, '#0f172a');
      } else {
        gradient.addColorStop(0, '#86efac');
        gradient.addColorStop(1, '#166534');
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 300, 300);
      
      // Draw simulated face circle
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(150, 150, 60, 0, Math.PI * 2);
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(130, 135, 6, 0, Math.PI * 2);
      ctx.arc(170, 135, 6, 0, Math.PI * 2);
      ctx.fill();

      // Mouth based on mood
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (selectedPreset === 'happy') {
        ctx.arc(150, 160, 25, 0, Math.PI, false);
      } else if (selectedPreset === 'sad' || selectedPreset === 'anxious') {
        ctx.arc(150, 185, 20, Math.PI, 0, false);
      } else {
        ctx.moveTo(130, 165);
        ctx.lineTo(170, 165);
      }
      ctx.stroke();
    }
    
    const fakeBase64 = canvas.toDataURL('image/jpeg');
    setCapturedImage(fakeBase64);
    onCapture(fakeBase64, selectedPreset);
  };

  return (
    <div id="camera-section-card" className="bg-[#111827] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 bg-[#1f2937] border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Camera className="w-5 h-5 text-emerald-400" />
          <h2 className="text-sm font-semibold text-gray-200 tracking-wide uppercase font-sans">
            Facial Emotion Analyzer
          </h2>
        </div>
        <div className="flex space-x-1.5">
          <button
            onClick={() => setUseSimulation(false)}
            className={`px-3 py-1 text-xs rounded-full transition-all ${
              !useSimulation ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-medium' : 'bg-gray-800 text-gray-400 border border-transparent'
            }`}
          >
            Live Camera
          </button>
          <button
            onClick={() => {
              stopCamera();
              setUseSimulation(true);
            }}
            className={`px-3 py-1 text-xs rounded-full transition-all ${
              useSimulation ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 font-medium' : 'bg-gray-800 text-gray-400 border border-transparent'
            }`}
          >
            Emotion Simulator
          </button>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="relative flex-1 bg-black min-h-[280px] md:min-h-[340px] flex items-center justify-center overflow-hidden">
        
        {/* Scenario 1: LIVE WEBCAM ACTIVE */}
        {!useSimulation && cameraActive && !capturedImage && (
          <div className="relative w-full h-full flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-cover transform -scale-x-100"
            />
            {/* Cyber Scan Box overlay */}
            <div className="absolute inset-0 border-2 border-emerald-500/10 pointer-events-none flex items-center justify-center">
              <div className="w-[200px] h-[200px] md:w-[240px] md:h-[240px] border border-dashed border-emerald-400/50 rounded-3xl relative animate-pulse">
                {/* Crosshairs */}
                <span className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-emerald-400 -mt-1 -ml-1"></span>
                <span className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-emerald-400 -mt-1 -mr-1"></span>
                <span className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-emerald-400 -mb-1 -ml-1"></span>
                <span className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-emerald-400 -mb-1 -mr-1"></span>
                {/* Horizontal scanner bar */}
                <div className="absolute left-0 w-full h-0.5 bg-emerald-400/80 top-0 shadow-[0_0_12px_#34d399] animate-[bounce_3s_infinite]" />
              </div>
            </div>

            {/* Calibration details in margins */}
            <div className="absolute top-4 left-4 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-emerald-400 border border-emerald-500/20 backdrop-blur-md">
              FEED: UP-TO-DATE | 30 FPS
            </div>
            <div className="absolute bottom-4 left-4 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-emerald-400 border border-emerald-500/20 backdrop-blur-md">
              FACIAL DEEP_ENGINE READY
            </div>
          </div>
        )}

        {/* Scenario 2: IMAGE PREVIEW */}
        {(capturedImage || (useSimulation && capturedImage)) && (
          <div className="relative w-full h-full flex items-center justify-center bg-gray-950">
            <img
              src={capturedImage}
              alt="Face Analysis Capture"
              referrerPolicy="no-referrer"
              className="max-h-[340px] max-w-full rounded-lg object-contain shadow-2xl border border-gray-800"
            />
            <div className="absolute inset-0 bg-black/40 pointer-events-none" />
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-emerald-500/90 text-white font-bold px-4 py-2 rounded-full shadow-lg flex items-center space-x-2 border border-emerald-300">
              <Sparkles className="w-4 h-4 animate-spin" />
              <span className="text-xs uppercase font-mono tracking-widest">Target Captured</span>
            </div>
          </div>
        )}

        {/* Scenario 3: CAMERA DISCONNECTED PLACEHOLDER */}
        {!cameraActive && !useSimulation && !capturedImage && (
          <div className="text-center p-8 max-w-sm flex flex-col items-center">
            <div className="w-16 h-16 bg-gray-900 border border-gray-800 rounded-full flex items-center justify-center mb-4 text-emerald-400 shadow-inner">
              <Camera className="w-8 h-8" />
            </div>
            <h3 className="text-gray-200 font-medium text-sm mb-1.5 font-sans">Initialize Live Camera</h3>
            <p className="text-xs text-gray-400 mb-6 font-sans">
              Scan your face with your webcam to analyze facial muscle contractions and compute your resonance state.
            </p>
            <button
              onClick={startCamera}
              className="bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-xs px-5 py-2.5 rounded-xl transition-all shadow-[0_4px_14px_rgba(16,185,129,0.3)] hover:scale-105 active:scale-95 flex items-center space-x-1.5"
            >
              <span>Enable Web Camera</span>
            </button>
            <div className="mt-4 text-[11px] text-gray-500 flex items-center justify-center space-x-1">
              <AlertTriangle className="w-3 h-3 text-amber-500" />
              <span>Or upload file below instead</span>
            </div>
          </div>
        )}

        {/* Scenario 4: EMOTION SIMULATOR VIEWPORT */}
        {useSimulation && !capturedImage && (
          <div className="w-full h-full p-6 flex flex-col justify-between self-stretch bg-gradient-to-b from-gray-950 to-gray-900">
            <div className="text-center max-w-md mx-auto mb-4">
              <div className="inline-block px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-[11px] font-mono mb-2 border border-indigo-500/20">
                PHYSICAL SIMULATION MODE
              </div>
              <h3 className="text-sm font-medium text-gray-200">No Camera Needed</h3>
              <p className="text-xs text-gray-400 mt-1">
                Choose a specific physiological emotional preset to test the soundscape customizer, dynamic synthesizers, and D3 analytics instantly.
              </p>
            </div>

            {/* Presets Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg mx-auto w-full max-h-[180px] overflow-y-auto pr-1">
              {emotionalPresets.map((preset) => (
                <button
                  key={preset.value}
                  onClick={() => setSelectedPreset(preset.value)}
                  className={`p-2.5 rounded-xl border text-left transition-all flex items-center space-x-3 cursor-pointer ${
                    selectedPreset === preset.value
                      ? 'bg-indigo-500/20 border-indigo-500 shadow-md'
                      : 'bg-gray-900/60 border-gray-800 hover:bg-gray-800 hover:border-gray-700'
                  }`}
                >
                  <div className="text-2xl bg-gray-950 p-1.5 rounded-lg border border-gray-800 flex-shrink-0">
                    {preset.emoji}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-200 truncate">{preset.label}</p>
                    <p className="text-[10px] text-gray-400 truncate">{preset.desc}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-4 flex justify-center">
              <button
                onClick={handleSimulate}
                className="bg-indigo-500 hover:bg-indigo-600 text-white font-semibold text-xs px-8 py-3 rounded-xl transition-all shadow-[0_4px_14px_rgba(99,102,241,0.3)] flex items-center space-x-2 hover:scale-105 active:scale-95"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Inject Emotional Energy</span>
              </button>
            </div>
          </div>
        )}

        {/* Floating countdown overlay */}
        {countdown > 0 && (
          <div className="absolute inset-0 bg-black/70 flex items-center justify-center backdrop-blur-sm">
            <div className="text-center">
              <p className="text-emerald-400 font-mono text-[10px] uppercase tracking-widest mb-1">Capture in</p>
              <h1 className="text-7xl font-mono text-emerald-400 font-black animate-ping">
                {countdown}
              </h1>
            </div>
          </div>
        )}

        {/* Loading overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 bg-gray-950/90 flex flex-col items-center justify-center backdrop-blur-md">
            <div className="relative flex items-center justify-center">
              <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-400 rounded-full animate-spin" />
              <Camera className="w-6 h-6 text-indigo-400 absolute animate-pulse" />
            </div>
            <p className="text-sm font-mono text-gray-200 mt-4 tracking-wider animate-pulse">
              ANALYZING EXPRESSIONS...
            </p>
            <p className="text-xs text-gray-400 mt-1 px-8 text-center font-sans">
              Mapping facial coordinate tension, eyeblinks, and micro-postures with deep neural models.
            </p>
          </div>
        )}
      </div>

      {/* Footer controls */}
      <div className="p-4 bg-[#1f2937] border-t border-gray-800 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex space-x-2">
          {!useSimulation && cameraActive && (
            <button
              onClick={triggerCapture}
              disabled={isAnalyzing || countdown >= 0}
              className="bg-emerald-400 hover:bg-emerald-500 text-black font-semibold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center space-x-1.5 active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Snapshot Face</span>
            </button>
          )}

          {capturedImage && (
            <button
              onClick={() => {
                setCapturedImage(null);
                if (!useSimulation) startCamera();
              }}
              className="bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 font-semibold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center space-x-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retake / Clear</span>
            </button>
          )}
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="bg-gray-800/80 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700/80 font-semibold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center space-x-1.5"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Image</span>
        </button>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
