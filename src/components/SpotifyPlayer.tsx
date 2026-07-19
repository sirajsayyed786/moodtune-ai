/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Music, Search, LogOut, Disc, Play, ExternalLink, Lock, Settings, AlertCircle, RefreshCw, Compass, Info } from 'lucide-react';
import { EmotionAnalysis, SpotifyTrack, SpotifyUser } from '../types';

interface SpotifyPlayerProps {
  analysis: EmotionAnalysis | null;
}

export default function SpotifyPlayer({ analysis }: SpotifyPlayerProps) {
  const [tracks, setTracks] = useState<SpotifyTrack[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<SpotifyTrack | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [user, setUser] = useState<SpotifyUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isConfigError, setIsConfigError] = useState<boolean>(false);
  const [searchSource, setSearchSource] = useState<string>('curated');
  const [apiWarning, setApiWarning] = useState<string | null>(null);

  // Load saved Spotify credentials from localStorage on mount
  useEffect(() => {
    const savedToken = localStorage.getItem('spotify_access_token');
    const savedUser = localStorage.getItem('spotify_user');
    if (savedToken) {
      setAccessToken(savedToken);
    }
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error('Failed to parse saved Spotify user', e);
      }
    }
  }, []);

  // Sync with parental postMessage callback for popup OAuth completion
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      // Security: Validate origin is related to this container or localhost
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }

      if (event.data?.type === 'SPOTIFY_AUTH_SUCCESS') {
        const token = event.data.token;
        const userData = event.data.user;

        setAccessToken(token);
        setUser(userData);

        localStorage.setItem('spotify_access_token', token);
        localStorage.setItem('spotify_user', JSON.stringify(userData));
        
        // Re-trigger search with the user's fresh token
        fetchMoodTracks(token);
      }
    };

    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, [analysis]);

  // Trigger search whenever a new biometric analysis completes
  useEffect(() => {
    fetchMoodTracks();
  }, [analysis]);

  // Fetch recommended mood tracks
  const fetchMoodTracks = async (tokenOverride?: string) => {
    if (!analysis) return;
    setIsSearching(true);
    setIsConfigError(false);
    
    const activeToken = tokenOverride || accessToken;
    const emotionName = analysis.primaryEmotion;
    const recommendedGenre = analysis.tuning.recommendedGenres?.[0] || 'ambient';
    
    try {
      // Craft query combining emotion and therapeutic genre
      const defaultQuery = `${emotionName} ${recommendedGenre} healing`;
      
      const response = await fetch('/api/spotify/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emotion: emotionName,
          keyNote: analysis.tuning.keyNote,
          userToken: activeToken,
          query: searchQuery ? searchQuery : defaultQuery
        })
      });

      if (!response.ok) {
        throw new Error('Spotify endpoint failed');
      }

      const data = await response.json();
      setTracks(data.tracks || []);
      setSearchSource(data.source);
      setApiWarning(data.warning || null);
      
      // Auto-select first track of the list if nothing is selected or if mood changed
      if (data.tracks && data.tracks.length > 0) {
        setSelectedTrack(data.tracks[0]);
      }
    } catch (err) {
      console.error('Error searching Spotify tracks:', err);
    } finally {
      setIsSearching(false);
    }
  };

  // Triggers the OAuth popup flow
  const handleConnectSpotify = async () => {
    setIsConfigError(false);
    try {
      // 1. Ask server for authorize URL (passing client-side redirect uri helper)
      const redirectUri = `${window.location.origin}/auth/spotify/callback`;
      const response = await fetch(`/api/auth/spotify/url?redirect_uri=${encodeURIComponent(redirectUri)}`);
      
      if (!response.ok) {
        const errData = await response.json();
        if (errData.error?.includes('SPOTIFY_CLIENT_ID')) {
          setIsConfigError(true);
        }
        throw new Error(errData.error || 'Server rejected authorization URL retrieval.');
      }

      const { url } = await response.json();

      // 2. Open Spotify directly in OAuth popup window
      const width = 500;
      const height = 660;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;

      const authWindow = window.open(
        url,
        'spotify_oauth_popup',
        `width=${width},height=${height},top=${top},left=${left},resizable=yes,scrollbars=yes`
      );

      if (!authWindow) {
        alert('Popup was blocked! Please allow popups to connect Spotify.');
      }
    } catch (error: any) {
      console.error('Error initiating Spotify OAuth popup:', error);
      setIsConfigError(true);
    }
  };

  // Disconnect / Clear User local sessions
  const handleDisconnect = () => {
    setUser(null);
    setAccessToken(null);
    localStorage.removeItem('spotify_access_token');
    localStorage.removeItem('spotify_user');
    // Fetch generic tracks again
    setSearchQuery('');
    setTimeout(() => fetchMoodTracks(), 100);
  };

  // Custom manual search trigger
  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    fetchMoodTracks();
  };

  return (
    <div id="spotify-healer-card" className="bg-[#111827] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-full relative">
      
      {/* Decorative Brand Accent Grid */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-[#1DB954]/5 rounded-full blur-2xl pointer-events-none" />

      {/* Header */}
      <div className="px-6 py-4 bg-[#1f2937] border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="bg-[#1DB954] p-1.5 rounded-full">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="black"><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.565.387-.86.207-2.377-1.454-5.37-1.783-8.893-.982-.336.075-.668-.135-.744-.47-.077-.337.135-.668.47-.745 3.856-.88 7.15-.502 9.82 1.13.295.18.387.563.207.86zm1.224-2.72c-.227.367-.707.487-1.074.26-2.72-1.672-6.87-2.157-10.075-1.183-.413.125-.845-.107-.97-.52-.125-.413.107-.847.52-.973 3.665-1.112 8.237-.57 11.34 1.34.366.226.486.706.258 1.074zm.106-2.833C14.382 8.87 8.575 8.68 5.215 9.7c-.514.156-1.053-.133-1.21-.645-.157-.514.133-1.053.647-1.21 3.86-1.172 10.276-.957 14.33 1.45.463.275.613.873.34 1.336-.275.463-.873.613-1.337.34z"/></svg>
          </div>
          <h2 className="text-sm font-bold text-gray-200 tracking-wide uppercase font-sans">
            Spotify Sound Healing
          </h2>
        </div>
        
        {/* User Account State */}
        <div className="flex items-center space-x-2">
          {user ? (
            <div className="flex items-center space-x-2 bg-gray-900 border border-gray-800 rounded-full py-1 pl-1.5 pr-2.5 text-[10px] font-mono text-gray-300">
              {user.images?.[0]?.url ? (
                <img src={user.images[0].url} className="w-4.5 h-4.5 rounded-full referrerPolicy='no-referrer'" alt="User" />
              ) : (
                <span className="w-4 h-4 bg-emerald-500 rounded-full block" />
              )}
              <span className="font-semibold text-emerald-400">{user.display_name}</span>
              <button 
                onClick={handleDisconnect} 
                className="text-gray-500 hover:text-red-400 transition-colors ml-1 cursor-pointer"
                title="Disconnect Spotify"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleConnectSpotify}
              className="bg-[#1DB954] hover:bg-[#1ed760] text-black font-semibold text-[10px] uppercase font-sans px-3 py-1.5 rounded-full transition-all flex items-center space-x-1 shadow-lg shadow-[#1DB954]/10 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Connect Account</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Body */}
      <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
        
        {/* API Credentials Configuration Help Banner (only if Oauth/Client credentials failed) */}
        {isConfigError && (
          <div className="bg-amber-950/20 border border-amber-500/20 p-4 rounded-xl flex items-start space-x-3 text-amber-300 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
            <div className="space-y-1">
              <p className="font-semibold uppercase tracking-wider font-mono text-[10px]">Setup Spotify Developer Secrets</p>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                Provide server credentials inside the <strong>Secrets panel</strong> to unlock full-scale, live Spotify searches matching your facial parameters.
              </p>
              <div className="bg-gray-950/80 p-2 rounded border border-gray-900 font-mono text-[9px] text-emerald-400 space-y-1 select-all mt-1">
                <div>Callback URI:</div>
                <div className="truncate text-gray-300">{window.location.origin}/auth/spotify/callback</div>
              </div>
            </div>
          </div>
        )}

        {/* Informative fallback message for premium status / API restriction */}
        {apiWarning && (
          <div className="bg-[#101b12] border border-emerald-500/10 p-4 rounded-xl flex items-start space-x-3 text-emerald-300 text-xs">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#1DB954]" />
            <div className="space-y-1">
              <p className="font-semibold uppercase tracking-wider font-mono text-[10px] text-[#1DB954]">
                Sound Healing Resonance Loaded
              </p>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                Your face matches the <span className="text-emerald-400 font-semibold capitalize">{analysis?.primaryEmotion || 'calm'}</span> mood! We've loaded the high-fidelity curated soundtrack. Go ahead and play it instantly below!
              </p>
            </div>
          </div>
        )}

        {/* Embedded Iframe Player widget */}
        {selectedTrack ? (
          <div className="bg-gray-950 p-4 rounded-xl border border-gray-800">
            <span className="text-[9px] uppercase font-mono tracking-wider text-gray-500 block mb-2 flex items-center space-x-1">
              <Compass className="w-3 h-3 text-[#1DB954] animate-spin-slow" />
              <span>Playing from Spotify Resonance</span>
            </span>
            <div className="w-full h-[152px] bg-gray-900 rounded-lg overflow-hidden flex items-center justify-center">
              <iframe 
                id="spotify-embed-iframe"
                src={`https://open.spotify.com/embed/track/${selectedTrack.id}?utm_source=generator&theme=0`} 
                width="100%" 
                height="152" 
                frameBorder="0" 
                allowFullScreen={true} 
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
                loading="lazy" 
                style={{ borderRadius: '8px' }}
              />
            </div>
          </div>
        ) : (
          <div className="bg-gray-950/50 rounded-xl border border-gray-800 py-10 text-center text-gray-500 flex flex-col items-center justify-center">
            <Disc className="w-8 h-8 text-gray-700 animate-spin-slow mb-2" />
            <p className="text-xs">No active track playing from Spotify.</p>
          </div>
        )}

        {/* Search Panel */}
        <div className="space-y-4">
          <form onSubmit={handleManualSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Search songs, playlists, or healing artists..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-gray-950 border border-gray-800 focus:border-[#1DB954] text-xs py-2.5 pl-10 pr-4 rounded-xl text-gray-200 placeholder-gray-500 outline-none transition-colors"
              />
            </div>
            <button
              type="submit"
              className="bg-[#1DB954]/10 border border-[#1DB954]/30 hover:bg-[#1DB954]/20 text-[#1DB954] text-xs font-semibold px-4 rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              {isSearching ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <span>Search</span>
              )}
            </button>
          </form>

          {/* List of recommended Tracks matching affective states */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest font-mono">
                {searchQuery ? 'Search Results' : 'Affective Matching Suggestions'}
              </span>
              <span className="text-[9px] text-gray-500 font-mono bg-gray-900 px-1.5 py-0.5 rounded border border-gray-800">
                Source: {searchSource === 'spotify_live' ? 'Spotify API' : 'Preset Curations'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 max-h-[170px] overflow-y-auto pr-1">
              {isSearching ? (
                <div className="text-center py-6">
                  <RefreshCw className="w-5 h-5 text-[#1DB954] animate-spin mx-auto mb-2" />
                  <p className="text-[11px] text-gray-500 font-mono">Scanning Spotify resonance channels...</p>
                </div>
              ) : tracks.length > 0 ? (
                tracks.map((track) => (
                  <div
                    key={track.id}
                    onClick={() => setSelectedTrack(track)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer ${
                      selectedTrack?.id === track.id
                        ? 'bg-[#1DB954]/5 border-[#1DB954]/30 text-white'
                        : 'bg-gray-950/50 border-gray-800/80 hover:bg-gray-900/60 hover:border-gray-700 text-gray-300'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      {track.albumArtUrl ? (
                        <img 
                          src={track.albumArtUrl} 
                          className="w-10 h-10 rounded-lg object-cover flex-shrink-0 referrerPolicy='no-referrer'" 
                          alt="Album" 
                        />
                      ) : (
                        <div className="w-10 h-10 bg-gray-900 border border-gray-800 rounded-lg flex items-center justify-center flex-shrink-0">
                          <Music className="w-4 h-4 text-gray-500" />
                        </div>
                      )}
                      <div className="min-w-0 text-left">
                        <p className="text-[11px] font-semibold truncate leading-tight">{track.title}</p>
                        <p className="text-[10px] text-gray-400 truncate mt-0.5">{track.artist}</p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-mono text-gray-500">{track.duration}</span>
                      <button
                        className={`p-1.5 rounded-full transition-all ${
                          selectedTrack?.id === track.id
                            ? 'bg-[#1DB954] text-black'
                            : 'bg-gray-900 text-[#1DB954] border border-emerald-500/10'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-gray-500 text-[11px]">
                  No songs matching the mood suggestions found.
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
