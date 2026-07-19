/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Sparkles, Activity, Heart, HeartPulse, ShieldAlert, Eye, Volume2, Info, Compass, Music, Disc, AlertCircle, RefreshCw } from 'lucide-react';
import CameraModule from './components/CameraModule';
import AudioEngine from './components/AudioEngine';
import D3Analytics from './components/D3Analytics';
import SessionHistory from './components/SessionHistory';
import SpotifyPlayer from './components/SpotifyPlayer';
import { EmotionAnalysis, MoodSession, PrimaryEmotion } from './types';

export default function App() {
  const [sessions, setSessions] = useState<MoodSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [activeAnalysis, setActiveAnalysis] = useState<EmotionAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'synth' | 'spotify'>('spotify'); // Default to Spotify as per user request!


  // Load session history on startup
  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await fetch('/api/history');
      if (!response.ok) throw new Error('Failed to fetch cognitive log history.');
      const data = await response.json();
      setSessions(data);
      
      // Auto-select latest session if available to feed the synthesizer and charts
      if (data.length > 0) {
        setSelectedSessionId(data[0].id);
        setActiveAnalysis(data[0].analysis);
      }
    } catch (err: any) {
      console.error(err);
      setApiError('Error connecting to backend database logs. Fallbacks are active.');
    }
  };

  // Handle a new face snapshot analysis
  const handleCapture = async (base64Image: string, testEmotion?: PrimaryEmotion) => {
    setIsAnalyzing(true);
    setApiError(null);
    try {
      const response = await fetch('/api/analyze-mood', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Image, testEmotion }),
      });

      if (!response.ok) {
        throw new Error('Analysis server encountered an error processing biometric parameters.');
      }

      const analysisResult: EmotionAnalysis = await response.json();
      setActiveAnalysis(analysisResult);

      // Save the analysis result to persistent history log
      const saveResponse = await fetch('/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysis: analysisResult, userNotes: testEmotion ? `Simulated ${testEmotion} response` : 'Live Camera snapshot reflection' }),
      });

      if (saveResponse.ok) {
        const newSession = await saveResponse.json();
        setSessions((prev) => [newSession, ...prev]);
        setSelectedSessionId(newSession.id);
      } else {
        console.warn('Failed to save session to persistent logs.');
      }
    } catch (err: any) {
      console.error(err);
      setApiError(err.message || 'Error occurred during cognitive scanning.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Handle session selection from list
  const handleSelectSession = (session: MoodSession) => {
    setSelectedSessionId(session.id);
    setActiveAnalysis(session.analysis);
  };

  // Handle session deletion
  const handleDeleteSession = async (id: string) => {
    try {
      const response = await fetch(`/api/history/${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== id));
        if (selectedSessionId === id) {
          setSelectedSessionId(null);
          setActiveAnalysis(null);
        }
      }
    } catch (err) {
      console.error('Failed to delete session', err);
    }
  };

  // Save customized reflective user notes
  const handleSaveNotes = async (id: string, notes: string) => {
    // Simply update locally in state to ensure high-fidelity react responsiveness
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, userNotes: notes } : s))
    );
    
    // Check if currently selected, update notes
    if (selectedSessionId === id) {
      const current = sessions.find(s => s.id === id);
      if (current) {
        current.userNotes = notes;
      }
    }
  };

  const getIntensityValue = (emotion: string): number => {
    if (!activeAnalysis) return 0;
    const key = emotion.toLowerCase();
    return (activeAnalysis.breakdown as any)[key] || 0;
  };

  return (
    <div id="moodtune-app" className="min-h-screen bg-gray-950 text-gray-100 flex flex-col font-sans selection:bg-indigo-500/30 selection:text-indigo-200">
      
      {/* Decorative Blur Backgrounds */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Top Brand Navbar */}
      <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-gradient-to-tr from-indigo-500 to-emerald-400 p-2 rounded-xl shadow-lg shadow-indigo-500/10">
              <Compass className="w-6 h-6 text-black animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-black tracking-wider text-white uppercase font-mono">
                  MoodTune <span className="bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">AI</span>
                </h1>
                <span className="text-[9px] bg-indigo-500/15 text-indigo-400 px-1.5 py-0.5 rounded-full border border-indigo-500/20 font-mono">v1.2</span>
              </div>
              <p className="text-[11px] text-gray-400">Generative Sound Healing & Facial Affective Analysis</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="text-[11px] font-mono text-gray-400 flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse mr-1" />
              <span>Diagnostic Node: Active</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6 z-10">
        
        {/* Connection Error Banner */}
        {apiError && (
          <div className="bg-red-950/30 border border-red-500/20 p-4 rounded-2xl flex items-start space-x-3 text-red-300">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold uppercase font-mono tracking-wider">Telemetry Connection Error</p>
              <p className="text-xs mt-1 text-red-400">{apiError}</p>
            </div>
            <button 
              onClick={fetchHistory} 
              className="text-xs font-mono font-bold bg-red-500/10 hover:bg-red-500/20 px-3 py-1 rounded-lg border border-red-500/30 transition-all flex items-center space-x-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Master Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Input and Player (Column Span: 7) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Camera Module Capture Card */}
            <CameraModule
              onCapture={handleCapture}
              isAnalyzing={isAnalyzing}
            />

            {/* Player Sound Selection Tabs */}
            <div className="flex bg-gray-900/60 p-1 rounded-xl border border-gray-800 w-full max-w-sm mx-auto sm:mx-0">
              <button
                onClick={() => setActiveTab('spotify')}
                className={`flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  activeTab === 'spotify'
                    ? 'bg-[#1DB954]/15 text-emerald-400 border border-[#1DB954]/25'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5"><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm5.586 14.424c-.18.295-.565.387-.86.207-2.377-1.454-5.37-1.783-8.893-.982-.336.075-.668-.135-.744-.47-.077-.337.135-.668.47-.745 3.856-.88 7.15-.502 9.82 1.13.295.18.387.563.207.86zm1.224-2.72c-.227.367-.707.487-1.074.26-2.72-1.672-6.87-2.157-10.075-1.183-.413.125-.845-.107-.97-.52-.125-.413.107-.847.52-.973 3.665-1.112 8.237-.57 11.34 1.34.366.226.486.706.258 1.074zm.106-2.833C14.382 8.87 8.575 8.68 5.215 9.7c-.514.156-1.053-.133-1.21-.645-.157-.514.133-1.053.647-1.21 3.86-1.172 10.276-.957 14.33 1.45.463.275.613.873.34 1.336-.275.463-.873.613-1.337.34z"/></svg>
                <span>Spotify Healing</span>
              </button>
              <button
                onClick={() => setActiveTab('synth')}
                className={`flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  activeTab === 'synth'
                    ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/25'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>Procedural Synth</span>
              </button>
            </div>

            {/* Soundscape Card Panels */}
            {activeTab === 'spotify' ? (
              <SpotifyPlayer
                analysis={activeAnalysis}
              />
            ) : (
              <AudioEngine
                analysis={activeAnalysis}
              />
            )}

          </div>

          {/* Right Column: Charts & Logs (Column Span: 5) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* D3 Analytics Canvas */}
            <D3Analytics
              analysis={activeAnalysis}
            />

            {/* Session History & Reflection Logs */}
            <SessionHistory
              sessions={sessions}
              selectedSessionId={selectedSessionId}
              onSelectSession={handleSelectSession}
              onDeleteSession={handleDeleteSession}
              onSaveNotes={handleSaveNotes}
            />

          </div>

        </div>

        {/* Diagnostic Insights Panel (Detailed active session metrics) */}
        {activeAnalysis ? (
          <div id="neurological-insights-card" className="bg-[#111827] border border-gray-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
            
            {/* Highlight strip matching emotion */}
            <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-emerald-400`} />

            <div className="flex items-center space-x-2.5 mb-6">
              <Compass className="w-5 h-5 text-indigo-400" />
              <h2 className="text-xs font-bold text-gray-200 uppercase tracking-widest font-mono">
                Refined Resonance Insights
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Box 1: Core Diagnostics */}
              <div className="space-y-4">
                <h3 className="text-[11px] font-mono font-bold text-gray-400 uppercase tracking-wider">Physical Metrics</h3>
                
                <div className="space-y-3">
                  <div className="bg-gray-950 p-3 rounded-xl border border-gray-800/80 flex items-center justify-between">
                    <span className="text-xs text-gray-400 font-sans">Estimated Heart Rate</span>
                    <span className="text-xs font-mono font-bold text-rose-400 flex items-center space-x-1.5">
                      <HeartPulse className="w-3.5 h-3.5 animate-pulse" />
                      <span>{activeAnalysis.metrics.estimatedHeartRate} BPM</span>
                    </span>
                  </div>

                  <div className="bg-gray-950 p-3 rounded-xl border border-gray-800/80 flex items-center justify-between">
                    <span className="text-xs text-gray-400 font-sans">Facial Stress Level</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-16 h-1.5 bg-gray-900 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-indigo-500" 
                          style={{ width: `${activeAnalysis.metrics.stressIndex}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono font-bold text-indigo-400">{activeAnalysis.metrics.stressIndex}/100</span>
                    </div>
                  </div>

                  <div className="bg-gray-950 p-3 rounded-xl border border-gray-800/80 flex items-center justify-between">
                    <span className="text-xs text-gray-400 font-sans">Brow & Facial Tension</span>
                    <span className="text-xs font-mono font-bold capitalize text-teal-400">
                      {activeAnalysis.metrics.browTension}
                    </span>
                  </div>
                </div>
              </div>

              {/* Box 2: Cognitive Telemetry */}
              <div className="space-y-4">
                <h3 className="text-[11px] font-mono font-bold text-gray-400 uppercase tracking-wider">Cognitive Telemetry</h3>
                
                <div className="space-y-3">
                  <div className="bg-gray-950 p-3 rounded-xl border border-gray-800/80 flex items-center justify-between">
                    <span className="text-xs text-gray-400 font-sans">Arousal Coordinate</span>
                    <span className="text-xs font-mono font-bold text-gray-200">
                      {activeAnalysis.arousal > 0 ? '+' : ''}{activeAnalysis.arousal.toFixed(2)}
                    </span>
                  </div>

                  <div className="bg-gray-950 p-3 rounded-xl border border-gray-800/80 flex items-center justify-between">
                    <span className="text-xs text-gray-400 font-sans">Valence (Sentiment)</span>
                    <span className="text-xs font-mono font-bold text-gray-200">
                      {activeAnalysis.valence > 0 ? '+' : ''}{activeAnalysis.valence.toFixed(2)}
                    </span>
                  </div>

                  <div className="bg-gray-950 p-3 rounded-xl border border-gray-800/80 flex items-center justify-between">
                    <span className="text-xs text-gray-400 font-sans">Forehead Wrinkling</span>
                    <span className="text-xs font-mono font-bold text-gray-300">
                      {activeAnalysis.metrics.foreheadWrinkling ? 'Detected' : 'Smooth'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Box 3: Musical Entrainment Recipe */}
              <div className="space-y-4">
                <h3 className="text-[11px] font-mono font-bold text-gray-400 uppercase tracking-wider">Acoustic Recipe</h3>
                
                <div className="bg-gradient-to-br from-indigo-950/20 to-purple-950/10 border border-indigo-500/10 rounded-xl p-4 space-y-3">
                  <div>
                    <span className="text-[10px] text-gray-400 uppercase font-mono block">Harmonic Target</span>
                    <span className="text-xs text-indigo-300 font-bold">{activeAnalysis.tuning.keyNote} {activeAnalysis.tuning.scaleType} scale ({activeAnalysis.tuning.resonanceFrequency}Hz)</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 uppercase font-mono block">Generative Sound Prompt</span>
                    <p className="text-[11px] text-gray-300 italic leading-relaxed mt-0.5">
                      "{activeAnalysis.tuning.promptRefinement}"
                    </p>
                  </div>
                </div>
              </div>

            </div>

            {/* Narrative Explanation banner */}
            <div className="mt-6 pt-6 border-t border-gray-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gray-950/40 p-4 rounded-xl border border-gray-800">
              <div className="flex items-start space-x-3">
                <Info className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-gray-200">Neural Interpretation (Affective State Map)</p>
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                    {activeAnalysis.explanation}
                  </p>
                </div>
              </div>
            </div>

          </div>
        ) : (
          <div className="bg-gray-900/40 border border-gray-800 rounded-2xl p-8 text-center text-gray-500 max-w-xl mx-auto">
            <Compass className="w-10 h-10 text-gray-700 mx-auto mb-3 animate-spin-slow" />
            <h3 className="text-gray-300 font-medium text-sm">No Biometric Data Synced</h3>
            <p className="text-xs mt-1 text-gray-500 leading-relaxed">
              Activate the live camera or choose a physiological simulator preset above. The neural engine will output detailed facial maps and acoustic parameters instantly.
            </p>
          </div>
        )}

      </main>

      {/* Humble Footer */}
      <footer className="border-t border-gray-900 bg-gray-950 py-6 px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <p className="text-xs text-gray-500">&copy; 2026 MoodTune AI. Crafted in Google AI Studio.</p>
          </div>
          <div className="flex space-x-4">
            <span className="text-[10px] text-gray-500 font-mono">Biometrics Secured</span>
            <span className="text-[10px] text-gray-500 font-mono">Web Audio API Synths</span>
            <span className="text-[10px] text-gray-500 font-mono">Gemini Vision Core</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
