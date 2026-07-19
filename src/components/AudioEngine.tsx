/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Play, Square, Volume2, Music, Waves, ShieldAlert, Sparkles, Sliders, Zap } from 'lucide-react';
import { EmotionAnalysis } from '../types';

interface AudioEngineProps {
  analysis: EmotionAnalysis | null;
}

// Frequency mapping for keys
const KEY_FREQS: Record<string, number> = {
  'C': 130.81, 'C#': 138.59, 'Db': 138.59, 'D': 146.83, 'D#': 155.56, 'Eb': 155.56,
  'E': 164.81, 'F': 174.61, 'F#': 185.00, 'Gb': 185.00, 'G': 196.00, 'G#': 207.65,
  'Ab': 207.65, 'A': 220.00, 'A#': 233.08, 'Bb': 233.08, 'B': 246.94,
  'Cm': 130.81, 'C#m': 138.59, 'Dm': 146.83, 'D#m': 155.56, 'Em': 164.81,
  'Fm': 174.61, 'F#m': 185.00, 'Gm': 196.00, 'G#m': 207.65, 'Am': 220.00, 'Bm': 246.94
};

// Scale frequency multipliers (intervals)
const SCALES: Record<string, number[]> = {
  major: [1, 1.25, 1.5, 1.875, 2],         // Root, Maj 3rd, 5th, Maj 7th, Octave
  minor: [1, 1.2, 1.5, 1.8, 2],            // Root, Min 3rd, 5th, Min 7th, Octave
  pentatonic: [1, 1.125, 1.25, 1.5, 1.667, 2], // Pentatonic Major
  chromatic: [1, 1.06, 1.12, 1.19, 1.26, 1.33, 1.41, 1.5, 1.59, 1.68, 1.78, 1.89, 2],
  ambient: [1, 1.333, 1.5, 1.778, 2, 2.25], // Perfect 4ths and 5ths
};

export default function AudioEngine({ analysis }: AudioEngineProps) {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(50); // 0-100
  const [binauralVolume, setBinauralVolume] = useState<number>(40);
  const [natureVolume, setNatureVolume] = useState<number>(30);
  const [oscType, setOscType] = useState<'sine' | 'triangle' | 'sawtooth' | 'square'>('sine');

  // Web Audio Nodes
  const audioCtxRef = useRef<AudioContext | null>(null);
  
  // Synthesizer voice oscs and gains
  const synthOscsRef = useRef<OscillatorNode[]>([]);
  const synthGainRef = useRef<GainNode | null>(null);

  // Binaural Beat Nodes
  const binOscLRef = useRef<OscillatorNode | null>(null);
  const binOscRRef = useRef<OscillatorNode | null>(null);
  const binGainRef = useRef<GainNode | null>(null);

  // Soundscape Ambient noise generator (Rain / Waves simulator)
  const noiseNodeRef = useRef<AudioWorkletNode | ScriptProcessorNode | null>(null);
  const noiseFilterRef = useRef<BiquadFilterNode | null>(null);
  const noiseGainRef = useRef<GainNode | null>(null);
  const noiseLFORef = useRef<OscillatorNode | null>(null);

  // Master Gain
  const masterGainRef = useRef<GainNode | null>(null);

  // Track state values for active modification
  const currentKeyNote = analysis?.tuning?.keyNote || 'F#';
  const currentScale = analysis?.tuning?.scaleType || 'pentatonic';
  const currentBinauralHz = analysis?.tuning?.binauralBeatHz || 7;
  const currentResonanceHz = analysis?.tuning?.resonanceFrequency || 432;
  const currentPreset = analysis?.tuning?.soundscapePreset || 'forest';

  // Initialize Audio Context on user click to comply with browser autoplay security policies
  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      // Master Gain setup
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(volume / 100, ctx.currentTime);
      masterGain.connect(ctx.destination);
      masterGainRef.current = masterGain;

      // Synth Gain setup
      const synthGain = ctx.createGain();
      synthGain.gain.setValueAtTime(0.15, ctx.currentTime);
      synthGain.connect(masterGain);
      synthGainRef.current = synthGain;

      // Binaural Gain setup
      const binGain = ctx.createGain();
      binGain.gain.setValueAtTime(binauralVolume / 200, ctx.currentTime); // keep binaural subtle
      binGain.connect(masterGain);
      binGainRef.current = binGain;

      // Nature Gain setup
      const natureGain = ctx.createGain();
      natureGain.gain.setValueAtTime(natureVolume / 150, ctx.currentTime);
      natureGain.connect(masterGain);
      noiseGainRef.current = natureGain;
    }
  };

  // Start Playing
  const startPlayback = () => {
    initAudio();
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    setIsPlaying(true);

    // 1. Play Binaural Beat Core
    playBinauralBeat();

    // 2. Play Healing Chord Synthesizer
    playHealingChords();

    // 3. Play Procedural Ambient Nature Noise
    playAmbientNoise();
  };

  // Stop Playing
  const stopPlayback = () => {
    // Stop all oscillators
    synthOscsRef.current.forEach(osc => {
      try { osc.stop(); } catch (e) {}
    });
    synthOscsRef.current = [];

    if (binOscLRef.current) {
      try { binOscLRef.current.stop(); } catch (e) {}
      binOscLRef.current = null;
    }
    if (binOscRRef.current) {
      try { binOscRRef.current.stop(); } catch (e) {}
      binOscRRef.current = null;
    }

    if (noiseNodeRef.current) {
      try { (noiseNodeRef.current as any).disconnect(); } catch (e) {}
      noiseNodeRef.current = null;
    }
    if (noiseLFORef.current) {
      try { noiseLFORef.current.stop(); } catch (e) {}
      noiseLFORef.current = null;
    }

    setIsPlaying(false);
  };

  // Soundscape Generator: Procedural White Noise + LFO filters to emulate wind/rain/ocean waves
  const playAmbientNoise = () => {
    const ctx = audioCtxRef.current;
    const gainNode = noiseGainRef.current;
    if (!ctx || !gainNode) return;

    // Create a procedural White Noise script processor (supported widely)
    const bufferSize = 2 * ctx.sampleRate;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    // Create a resonant low-pass filter
    const biquadFilter = ctx.createBiquadFilter();
    biquadFilter.type = 'lowpass';
    
    // Choose filter cutoff based on preset
    let frequency = 400;
    let Q = 1;
    let lfoRate = 0.1; // slow wave sweep
    let lfoGainVal = 200;

    if (currentPreset === 'ocean') {
      frequency = 450;
      Q = 2;
      lfoRate = 0.08; // slow tide cycles
      lfoGainVal = 250;
    } else if (currentPreset === 'rain') {
      frequency = 800;
      Q = 0.5;
      lfoRate = 1.5; // rapid rain drops
      lfoGainVal = 100;
    } else if (currentPreset === 'space') {
      frequency = 250;
      Q = 5;
      lfoRate = 0.03; // cosmic void swells
      lfoGainVal = 150;
    } else if (currentPreset === 'cyber') {
      frequency = 600;
      Q = 4;
      lfoRate = 0.4;
      lfoGainVal = 300;
    } else {
      // forest wind
      frequency = 350;
      Q = 1.5;
      lfoRate = 0.12;
      lfoGainVal = 180;
    }

    biquadFilter.frequency.setValueAtTime(frequency, ctx.currentTime);
    biquadFilter.Q.setValueAtTime(Q, ctx.currentTime);

    // Modulation of filter with LFO to give motion
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(lfoRate, ctx.currentTime);
    
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(lfoGainVal, ctx.currentTime);

    lfo.connect(lfoGain);
    lfoGain.connect(biquadFilter.frequency);

    whiteNoise.connect(biquadFilter);
    biquadFilter.connect(gainNode);

    whiteNoise.start();
    lfo.start();

    // Hold refs
    noiseNodeRef.current = whiteNoise as any;
    noiseLFORef.current = lfo;
    noiseFilterRef.current = biquadFilter;
  };

  // Plays a rich therapeutic chord in the selected key & scale
  const playHealingChords = () => {
    const ctx = audioCtxRef.current;
    const synthGain = synthGainRef.current;
    if (!ctx || !synthGain) return;

    // Stop active chord voices if any
    synthOscsRef.current.forEach(o => {
      try { o.stop(); } catch (e) {}
    });
    synthOscsRef.current = [];

    // Get key frequency (e.g. 130.81 for C3)
    let rootFreq = KEY_FREQS[currentKeyNote] || 130.81;

    // Scale mapping
    const scaleMultipliers = SCALES[currentScale] || SCALES.pentatonic;

    // Generate up to 4 chord voices (root, third, fifth, octave)
    const voices = [0, 2, 4, scaleMultipliers.length - 1];

    voices.forEach((vIndex, i) => {
      if (vIndex >= scaleMultipliers.length) return;

      const multiplier = scaleMultipliers[vIndex];
      const pitch = rootFreq * multiplier;

      // Create main voice
      const osc = ctx.createOscillator();
      // Set selected waveform type
      osc.type = oscType;
      osc.frequency.setValueAtTime(pitch, ctx.currentTime);

      // Create local gain for each voice for warm envelope
      const voiceGain = ctx.createGain();
      // Lower volume for higher notes to balance tone
      const volumeScale = 1.0 / (i + 1);
      voiceGain.gain.setValueAtTime(volumeScale * 0.15, ctx.currentTime);

      // Apply lowpass filtering to make synthesizers lush and analog-like
      const synthFilter = ctx.createBiquadFilter();
      synthFilter.type = 'lowpass';
      // Low filter frequency keeps it soft and ambient, perfect for relaxing
      synthFilter.frequency.setValueAtTime(600 + (100 * i), ctx.currentTime);

      osc.connect(synthFilter);
      synthFilter.connect(voiceGain);
      voiceGain.connect(synthGain);

      osc.start();
      synthOscsRef.current.push(osc);
    });
  };

  // Binaural Beat: 2 oscillators panned left & right with frequency difference
  const playBinauralBeat = () => {
    const ctx = audioCtxRef.current;
    const binGain = binGainRef.current;
    if (!ctx || !binGain) return;

    if (binOscLRef.current) {
      try { binOscLRef.current.stop(); } catch (e) {}
    }
    if (binOscRRef.current) {
      try { binOscRRef.current.stop(); } catch (e) {}
    }

    const carrierFreq = currentResonanceHz / 2; // e.g. 216Hz for 432Hz base resonance
    const beatFreq = currentBinauralHz; // e.g. 7Hz theta

    // Left Channel Osc
    const oscL = ctx.createOscillator();
    oscL.type = 'sine';
    oscL.frequency.setValueAtTime(carrierFreq, ctx.currentTime);

    // Right Channel Osc (Offset by the binaural target frequency)
    const oscR = ctx.createOscillator();
    oscR.type = 'sine';
    oscR.frequency.setValueAtTime(carrierFreq + beatFreq, ctx.currentTime);

    // Stereo Panners
    const pannerL = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const pannerR = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    if (pannerL && pannerR) {
      pannerL.pan.setValueAtTime(-1, ctx.currentTime);
      pannerR.pan.setValueAtTime(1, ctx.currentTime);

      oscL.connect(pannerL);
      pannerL.connect(binGain);

      oscR.connect(pannerR);
      pannerR.connect(binGain);
    } else {
      // Fallback if Panner API not fully supported
      oscL.connect(binGain);
      oscR.connect(binGain);
    }

    oscL.start();
    oscR.start();

    binOscLRef.current = oscL;
    binOscRRef.current = oscR;
  };

  // Update dynamic master volume
  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setValueAtTime(volume / 100, audioCtxRef.current.currentTime);
    }
  }, [volume]);

  // Update binaural volume
  useEffect(() => {
    if (binGainRef.current && audioCtxRef.current) {
      binGainRef.current.gain.setValueAtTime(binauralVolume / 200, audioCtxRef.current.currentTime);
    }
  }, [binauralVolume]);

  // Update dynamic ambient noise level
  useEffect(() => {
    if (noiseGainRef.current && audioCtxRef.current) {
      noiseGainRef.current.gain.setValueAtTime(natureVolume / 150, audioCtxRef.current.currentTime);
    }
  }, [natureVolume]);

  // Handle active analysis change when playing
  useEffect(() => {
    if (isPlaying) {
      // Re-trigger the active nodes to match the new emotion's characteristics instantly
      playBinauralBeat();
      playHealingChords();
      playAmbientNoise();
    }
  }, [currentKeyNote, currentScale, currentBinauralHz, currentResonanceHz, currentPreset, oscType]);

  // Clean-up on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  return (
    <div id="acoustic-synth-tuning-card" className="bg-[#111827] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 bg-[#1f2937] border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Music className="w-5 h-5 text-indigo-400 animate-pulse" />
          <h2 className="text-sm font-semibold text-gray-200 tracking-wide uppercase font-sans">
            Real-time Neural Synthesizer
          </h2>
        </div>
        {analysis && (
          <div className="flex items-center space-x-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping mr-1" />
            <span className="text-[11px] font-mono text-emerald-400 uppercase bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/20">
              Synced: {analysis.primaryEmotion}
            </span>
          </div>
        )}
      </div>

      {/* Main Body */}
      <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
        
        {/* Playback Controls Hero Panel */}
        <div className="flex flex-col items-center justify-center p-6 bg-gradient-to-br from-gray-950 to-gray-900 border border-gray-800 rounded-xl text-center">
          {isPlaying ? (
            <div className="relative mb-4 flex items-center justify-center">
              <span className="absolute w-24 h-24 rounded-full bg-indigo-500/10 animate-ping" />
              <span className="absolute w-16 h-16 rounded-full bg-indigo-500/20 animate-pulse" />
              <button
                onClick={stopPlayback}
                className="relative bg-red-500 hover:bg-red-600 text-white w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all transform hover:scale-110 active:scale-95 cursor-pointer"
              >
                <Square className="w-5 h-5 fill-current" />
              </button>
            </div>
          ) : (
            <button
              onClick={startPlayback}
              className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white w-16 h-16 rounded-full flex items-center justify-center shadow-[0_4px_20px_rgba(99,102,241,0.4)] mb-4 transition-all transform hover:scale-110 active:scale-95 cursor-pointer"
            >
              <Play className="w-6 h-6 fill-current ml-1" />
            </button>
          )}

          <h3 className="text-sm font-bold text-gray-200 font-sans uppercase tracking-widest">
            {isPlaying ? 'Soundscape Live' : 'Begin Acoustic Alignment'}
          </h3>
          <p className="text-xs text-gray-400 mt-1.5 max-w-xs font-sans">
            {isPlaying 
              ? `Generating structural wave-entrainments in ${currentKeyNote} ${currentScale}.`
              : 'Unlock therapeutic, custom generative synthesis customized directly by your captured facial analysis.'}
          </p>

          {/* Active Preset Metadata */}
          {isPlaying && (
            <div className="mt-4 grid grid-cols-2 gap-3 w-full border-t border-gray-800 pt-4">
              <div className="bg-gray-900/60 p-2 rounded border border-gray-800/80 text-left">
                <span className="text-[9px] text-gray-400 uppercase font-mono block">Resonance Hz</span>
                <span className="text-xs font-mono font-bold text-indigo-400 flex items-center space-x-1">
                  <Sparkles className="w-3 h-3" /> <span>{currentResonanceHz}Hz</span>
                </span>
              </div>
              <div className="bg-gray-900/60 p-2 rounded border border-gray-800/80 text-left">
                <span className="text-[9px] text-gray-400 uppercase font-mono block">Binaural Pulsing</span>
                <span className="text-xs font-mono font-bold text-teal-400 flex items-center space-x-1">
                  <Zap className="w-3 h-3" /> <span>{currentBinauralHz}Hz ({currentBinauralHz < 8 ? 'Theta' : 'Alpha'})</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sliders Panel */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider font-mono">Synthesizer Controls</span>
            <span className="text-[10px] text-gray-500 font-mono">Web Audio API</span>
          </div>

          {/* Waveform Selector */}
          <div className="grid grid-cols-4 gap-1.5 bg-gray-950 p-1 rounded-xl border border-gray-800">
            {(['sine', 'triangle', 'sawtooth', 'square'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setOscType(type)}
                className={`text-[10px] py-1.5 capitalize rounded-lg transition-all font-mono font-bold cursor-pointer ${
                  oscType === type
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-gray-900 border border-transparent'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Master Output Volume */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono text-gray-400">
              <span className="flex items-center space-x-1">
                <Volume2 className="w-3 h-3 text-indigo-400" />
                <span>Synth Master</span>
              </span>
              <span>{volume}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full h-1.5 bg-gray-950 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* Binaural Beat Channel Volume */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono text-gray-400">
              <span className="flex items-center space-x-1">
                <Zap className="w-3 h-3 text-teal-400" />
                <span>Binaural Beats (L/R)</span>
              </span>
              <span>{binauralVolume}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={binauralVolume}
              onChange={(e) => setBinauralVolume(Number(e.target.value))}
              className="w-full h-1.5 bg-gray-950 rounded-lg appearance-none cursor-pointer accent-teal-500"
            />
          </div>

          {/* Nature Background Atmosphere (Ocean, forest wind noise generator) */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono text-gray-400">
              <span className="flex items-center space-x-1">
                <Waves className="w-3 h-3 text-emerald-400" />
                <span className="capitalize">{currentPreset} Atmosphere</span>
              </span>
              <span>{natureVolume}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={natureVolume}
              onChange={(e) => setNatureVolume(Number(e.target.value))}
              className="w-full h-1.5 bg-gray-950 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
          </div>
        </div>

        {/* Informative Help Alert */}
        <div className="bg-gray-950/60 border border-gray-800 rounded-xl p-3 flex space-x-3">
          <Sliders className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-gray-300">Entrainment Tuning</p>
            <p className="text-[9px] text-gray-400 mt-0.5 leading-relaxed">
              Synthesizer parameters automatically shift based on the facial analysis key-scale signatures to stabilize amygdala stress response.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
