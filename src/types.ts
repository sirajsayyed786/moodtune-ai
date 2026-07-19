/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PrimaryEmotion = 'calm' | 'happy' | 'sad' | 'anxious' | 'energetic' | 'focused' | 'mysterious';

export interface EmotionBreakdown {
  calm: number;      // 0 to 100
  happy: number;     // 0 to 100
  sad: number;       // 0 to 100
  anxious: number;   // 0 to 100
  energetic: number; // 0 to 100
  focused: number;   // 0 to 100
}

export interface FacialMetrics {
  eyeContact: string;      // e.g. "direct", "avoiding", "squinted"
  mouthPosture: string;    // e.g. "smiling", "neutral", "frowning", "tight"
  browTension: 'low' | 'medium' | 'high';
  foreheadWrinkling: boolean;
  estimatedHeartRate: number; // BPM estimate
  stressIndex: number;     // 0 to 100
}

export interface MusicTuning {
  tempoBPM: number;
  scaleType: 'major' | 'minor' | 'pentatonic' | 'chromatic' | 'ambient';
  keyNote: string;         // e.g., "C", "Am", "G", "F#m"
  recommendedGenres: string[];
  resonanceFrequency: number; // Hz, e.g. 432, 528
  binauralBeatHz?: number;   // e.g., 4 (delta), 7 (theta), 10 (alpha)
  soundscapePreset: 'ocean' | 'forest' | 'rain' | 'space' | 'cyber';
  promptRefinement: string;  // refined prompt for generative suggestions
}

export interface EmotionAnalysis {
  primaryEmotion: PrimaryEmotion;
  confidence: number; // 0 to 1
  valence: number;    // -1 to 1 (negative to positive feeling)
  arousal: number;    // -1 to 1 (calm to highly stimulated)
  explanation: string;
  breakdown: EmotionBreakdown;
  metrics: FacialMetrics;
  tuning: MusicTuning;
}

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  genre: string;
  moodMatch: string;
  albumArt: string;
  streamUrl?: string;
  synthSettings?: {
    oscillatorType: 'sine' | 'square' | 'sawtooth' | 'triangle';
    filterCutoff: number;
    delayTime: number;
    detune: number;
  };
}

export interface MoodSession {
  id: string;
  timestamp: string;
  analysis: EmotionAnalysis;
  userNotes?: string;
  savedTrackId?: string;
}

export interface SpotifyTrack {
  id: string;
  title: string;
  artist: string;
  albumName: string;
  albumArtUrl: string;
  duration: string;
  externalUrl: string;
  uri?: string;
  source: 'spotify_live' | 'spotify_curated';
}

export interface SpotifyUser {
  display_name: string;
  id: string;
  images?: Array<{ url: string }>;
}

