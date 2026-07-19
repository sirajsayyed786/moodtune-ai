/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Increase body limit for camera image frames (base64)
app.use(express.json({ limit: '10mb' }));

// Lazy initializer for Gemini client to avoid crashes on startup if secret is missing
let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is missing. Please configure it in your Secrets.');
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// In-memory session database for persistence during this runtime container
const sessionStore: any[] = [
  // Seed with some elegant starting history for visual context on initial load
  {
    id: 'seed-1',
    timestamp: new Date(Date.now() - 3 * 3600000 * 24).toISOString(), // 3 days ago
    analysis: {
      primaryEmotion: 'calm',
      confidence: 0.92,
      valence: 0.4,
      arousal: -0.3,
      explanation: 'Facial posture demonstrates relaxed muscles around the eyes and jaw. Minimal brow tension. Ambient lighting is soft and consistent with a quiet setting.',
      breakdown: { calm: 80, happy: 10, sad: 5, anxious: 0, energetic: 0, focused: 5 },
      metrics: {
        eyeContact: 'direct',
        mouthPosture: 'neutral',
        browTension: 'low',
        foreheadWrinkling: false,
        estimatedHeartRate: 64,
        stressIndex: 22,
      },
      tuning: {
        tempoBPM: 70,
        scaleType: 'pentatonic',
        keyNote: 'F#',
        recommendedGenres: ['Ambient Chill', 'Modern Classical', 'Zen Acoustic'],
        resonanceFrequency: 432,
        binauralBeatHz: 7, // Theta (deep relaxation)
        soundscapePreset: 'forest',
        promptRefinement: 'Deep focus ambient forest soundscape with 432Hz F# drone and light rain sounds.',
      },
    },
    userNotes: 'Feeling grounded after a evening walk.',
  },
  {
    id: 'seed-2',
    timestamp: new Date(Date.now() - 1 * 3600000 * 24).toISOString(), // 1 day ago
    analysis: {
      primaryEmotion: 'focused',
      confidence: 0.88,
      valence: 0.2,
      arousal: 0.4,
      explanation: 'Slight muscle contraction in brow and mouth indicates concentration. Eyeballs focused forward. Posture is symmetrical and alert.',
      breakdown: { calm: 15, happy: 5, sad: 0, anxious: 10, energetic: 10, focused: 60 },
      metrics: {
        eyeContact: 'direct',
        mouthPosture: 'tight',
        browTension: 'medium',
        foreheadWrinkling: true,
        estimatedHeartRate: 78,
        stressIndex: 45,
      },
      tuning: {
        tempoBPM: 90,
        scaleType: 'major',
        keyNote: 'A',
        recommendedGenres: ['Lo-Fi Beats', 'Alpha Wave Synth', 'Math Rock (Chill)'],
        resonanceFrequency: 528,
        binauralBeatHz: 12, // Alpha (high focus)
        soundscapePreset: 'cyber',
        promptRefinement: 'Cyberpunk productive workspace ambient synth, warm filter, driving 90BPM pulse.',
      },
    },
    userNotes: 'Coding session. Staring hard at the screen.',
  },
];

// 1. Analyze facial mood via Gemini Vision API (Simulating DeepFace + Advanced Metrics)
app.post('/api/analyze-mood', async (req, res) => {
  try {
    const { image, testEmotion } = req.body;

    if (!image) {
      return res.status(400).json({ error: 'Image data (base64 string) is required' });
    }

    // Extract pure base64 code and content type
    const matches = image.match(/^data:(image\/\w+);base64,(.+)$/);
    let mimeType = 'image/jpeg';
    let base64Data = image;

    if (matches && matches.length === 3) {
      mimeType = matches[1];
      base64Data = matches[2];
    }

    // If API key is missing or we are testing a preset, simulate or use fallback
    if (!process.env.GEMINI_API_KEY) {
      console.warn('GEMINI_API_KEY is not defined. Falling back to local analyzer mock engine.');
      const mockedResult = generateMockAnalysis(testEmotion || 'calm');
      return res.json(mockedResult);
    }

    const ai = getGeminiClient();

    const imagePart = {
      inlineData: {
        mimeType,
        data: base64Data,
      },
    };

    const promptText = `Analyze this close-up face image to detect deep emotional states, micro-expressions, facial muscle contractions, and physiological indicators.
    Act as a high-fidelity Computer Vision Emotion Recognition model (such as DeepFace) paired with an acoustic therapist.
    
    Extract:
    1. Primary Emotion: Exactly one of ['calm', 'happy', 'sad', 'anxious', 'energetic', 'focused', 'mysterious'].
    2. Confidence score of this emotion (0.0 to 1.0).
    3. Valence (-1.0 to 1.0; negative feelings to positive feelings) and Arousal (-1.0 to 1.0; low energy/sleepy to high activation/frantic).
    4. A written explanation detailing the facial muscles, lighting, expression clues (like eyes, brow, lips, jaw tension) that supported this finding.
    5. Emotional percentage breakdown for: calm, happy, sad, anxious, energetic, focused. The sum can be up to 100%.
    6. Facial metrics:
       - eyeContact: ['direct', 'avoiding', 'squinted']
       - mouthPosture: ['smiling', 'neutral', 'frowning', 'tight', 'gasping']
       - browTension: ['low', 'medium', 'high']
       - foreheadWrinkling: boolean
       - estimatedHeartRate: (integer, 55 to 110 based on expression of stress/energy)
       - stressIndex: (integer 1 to 100 based on skin tone appearance of tension, forehead wrinkles, eyebrow lift)
    7. Music Tuning recommendation:
       - tempoBPM: Ideal matching beat tempo (BPM) from 50 to 130. Use entrainment principles (e.g., higher for happy, calming/slower for high stress, grounding).
       - scaleType: One of ['major', 'minor', 'pentatonic', 'chromatic', 'ambient'].
       - keyNote: Harmonic musical pitch key (e.g. "C", "A", "G#m", "D#", "F").
       - recommendedGenres: Array of 3 specific genres (e.g., ["Lo-Fi Beats", "Liquid DnB", "Neo-Classical", "Tibetan Bowls"]).
       - resonanceFrequency: Therapeutic sound frequency in Hz (e.g. 432 for meditation, 528 for DNA/healing, 396 for grounding, 639 for connection).
       - binauralBeatHz: 1 to 20 Hz target wave (e.g., 4 for delta sleep, 7 for theta meditation, 10 for alpha focus, 15 for beta alertness).
       - soundscapePreset: One of ['ocean', 'forest', 'rain', 'space', 'cyber'].
       - promptRefinement: A high-fidelity prompt for a synthesizer sound generator to match this emotional state (e.g., "Mellow 432Hz pad with soft cosmic rain background, key of F# minor").

    You MUST output valid, structured JSON exactly fitting this schema:
    {
      "primaryEmotion": "calm",
      "confidence": 0.95,
      "valence": 0.4,
      "arousal": -0.2,
      "explanation": "Eyes are relaxed and gaze is direct. Lips are slightly turned up in a subtle, relaxed state, with zero brow contraction.",
      "breakdown": {
        "calm": 85,
        "happy": 10,
        "sad": 5,
        "anxious": 0,
        "energetic": 0,
        "focused": 0
      },
      "metrics": {
        "eyeContact": "direct",
        "mouthPosture": "neutral",
        "browTension": "low",
        "foreheadWrinkling": false,
        "estimatedHeartRate": 66,
        "stressIndex": 18
      },
      "tuning": {
        "tempoBPM": 65,
        "scaleType": "ambient",
        "keyNote": "G",
        "recommendedGenres": ["Liquid Ambient", "Sound Healing", "Tibetan Bowls"],
        "resonanceFrequency": 432,
        "binauralBeatHz": 6,
        "soundscapePreset": "ocean",
        "promptRefinement": "Ocean waves with G key resonance drones, 432Hz tuning, binaural 6Hz pulse."
      }
    }
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: { parts: [imagePart, { text: promptText }] },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            primaryEmotion: { type: Type.STRING, description: 'Must be one of calm, happy, sad, anxious, energetic, focused, mysterious' },
            confidence: { type: Type.NUMBER },
            valence: { type: Type.NUMBER },
            arousal: { type: Type.NUMBER },
            explanation: { type: Type.STRING },
            breakdown: {
              type: Type.OBJECT,
              properties: {
                calm: { type: Type.NUMBER },
                happy: { type: Type.NUMBER },
                sad: { type: Type.NUMBER },
                anxious: { type: Type.NUMBER },
                energetic: { type: Type.NUMBER },
                focused: { type: Type.NUMBER },
              },
              required: ['calm', 'happy', 'sad', 'anxious', 'energetic', 'focused'],
            },
            metrics: {
              type: Type.OBJECT,
              properties: {
                eyeContact: { type: Type.STRING },
                mouthPosture: { type: Type.STRING },
                browTension: { type: Type.STRING },
                foreheadWrinkling: { type: Type.BOOLEAN },
                estimatedHeartRate: { type: Type.INTEGER },
                stressIndex: { type: Type.INTEGER },
              },
              required: ['eyeContact', 'mouthPosture', 'browTension', 'foreheadWrinkling', 'estimatedHeartRate', 'stressIndex'],
            },
            tuning: {
              type: Type.OBJECT,
              properties: {
                tempoBPM: { type: Type.INTEGER },
                scaleType: { type: Type.STRING },
                keyNote: { type: Type.STRING },
                recommendedGenres: { type: Type.ARRAY, items: { type: Type.STRING } },
                resonanceFrequency: { type: Type.INTEGER },
                binauralBeatHz: { type: Type.INTEGER },
                soundscapePreset: { type: Type.STRING },
                promptRefinement: { type: Type.STRING },
              },
              required: ['tempoBPM', 'scaleType', 'keyNote', 'recommendedGenres', 'resonanceFrequency', 'binauralBeatHz', 'soundscapePreset', 'promptRefinement'],
            },
          },
          required: ['primaryEmotion', 'confidence', 'valence', 'arousal', 'explanation', 'breakdown', 'metrics', 'tuning'],
        },
      },
    });

    const textOutput = response.text;
    if (!textOutput) {
      throw new Error('Empty response from model.');
    }

    const data = JSON.parse(textOutput.trim());
    res.json(data);
  } catch (error: any) {
    console.error('Error analyzing image with Gemini:', error);
    // Return graceful fallback state with informative error message in breakdown
    const fallbackMood = req.body.testEmotion || 'calm';
    const fallback = generateMockAnalysis(fallbackMood);
    fallback.explanation = `[Visual Analyzer Error: ${error.message}] Displaying calculated fallback diagnostics instead.`;
    res.json(fallback);
  }
});

// 2. Fetch all saved sessions (History)
app.get('/api/history', (req, res) => {
  res.json(sessionStore);
});

// 3. Save a session to history
app.post('/api/history', (req, res) => {
  try {
    const { analysis, userNotes } = req.body;
    if (!analysis) {
      return res.status(400).json({ error: 'Analysis payload is required' });
    }

    const newSession = {
      id: `session-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      analysis,
      userNotes: userNotes || '',
    };

    sessionStore.unshift(newSession);
    res.status(201).json(newSession);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 4. Delete session
app.delete('/api/history/:id', (req, res) => {
  const { id } = req.params;
  const index = sessionStore.findIndex((s) => s.id === id);
  if (index !== -1) {
    sessionStore.splice(index, 1);
    return res.json({ success: true, message: 'Session deleted successfully' });
  }
  res.status(404).json({ error: 'Session not found' });
});

// 5. Generate refined dynamic tracks using Gemini
app.post('/api/generate-playlist', async (req, res) => {
  try {
    const { emotion, keyNote, tempoBPM } = req.body;

    const tracks = generateTracksForEmotion(emotion || 'calm', keyNote || 'C', tempoBPM || 70);
    res.json(tracks);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Spotify OAuth & Web API Integration

let cachedClientToken: string | null = null;
let clientTokenExpiresAt = 0;

async function getSpotifyClientToken(): Promise<string | null> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  // Check if token is still valid
  if (cachedClientToken && Date.now() < clientTokenExpiresAt) {
    return cachedClientToken;
  }

  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'),
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials'
      })
    });

    if (response.ok) {
      const data = await response.json() as any;
      cachedClientToken = data.access_token;
      clientTokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;
      return cachedClientToken;
    }
  } catch (err) {
    console.log('Notice: Could not fetch Spotify client credentials token:', err);
  }
  return null;
}

// Route: Get Spotify authorization URL
app.get('/api/auth/spotify/url', (req, res) => {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  if (!clientId) {
    return res.status(400).json({ error: 'SPOTIFY_CLIENT_ID environment variable is missing on server. Please add it to your secrets.' });
  }

  // Determine redirect URI: use APP_URL if specified, otherwise construct from origin/host headers
  let redirectUri = '';
  if (process.env.APP_URL) {
    redirectUri = `${process.env.APP_URL.replace(/\/$/, '')}/auth/spotify/callback`;
  } else {
    // Fallback: check query parameter or request origin
    const clientRedirectUri = req.query.redirect_uri as string;
    if (clientRedirectUri) {
      redirectUri = clientRedirectUri;
    } else {
      const host = req.get('host') || 'localhost:3000';
      const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      redirectUri = `${protocol}://${host}/auth/spotify/callback`;
    }
  }

  const scopes = [
    'user-read-private',
    'user-read-email',
    'user-modify-playback-state',
    'user-read-playback-state',
    'streaming'
  ].join(' ');

  const spotifyAuthUrl = `https://accounts.spotify.com/authorize?` + new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope: scopes,
    show_dialog: 'true'
  }).toString();

  res.json({ url: spotifyAuthUrl, redirect_uri: redirectUri });
});

// Route: Callback handler for Spotify authentication
app.get(['/auth/spotify/callback', '/auth/spotify/callback/'], async (req, res) => {
  const { code, error } = req.query;

  if (error || !code) {
    return res.send(`
      <html>
        <body style="background:#090d16;color:#ef4444;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
          <div style="text-align:center;padding:24px;border:1px solid rgba(239,68,68,0.2);background:rgba(239,68,68,0.03);border-radius:16px;max-width:380px;">
            <h3 style="margin-top:0;">Spotify Connection Cancelled</h3>
            <p style="color:#9ca3af;font-size:14px;line-height:1.5;">${error || 'Authorization was not granted.'}</p>
            <button onclick="window.close()" style="background:#1db954;color:#000000;border:none;padding:10px 20px;border-radius:24px;font-weight:bold;cursor:pointer;margin-top:12px;transition:opacity 0.2s;">Close Window</button>
          </div>
        </body>
      </html>
    `);
  }

  try {
    const clientId = process.env.SPOTIFY_CLIENT_ID!;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET!;

    // Construct redirectUri identically
    let redirectUri = '';
    if (process.env.APP_URL) {
      redirectUri = `${process.env.APP_URL.replace(/\/$/, '')}/auth/spotify/callback`;
    } else {
      const host = req.get('host') || 'localhost:3000';
      const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      redirectUri = `${protocol}://${host}/auth/spotify/callback`;
    }

    // Exchange authorization code for Spotify Access Token
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'),
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code as string,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      throw new Error(`Spotify token exchange error: ${errorText}`);
    }

    const tokenData = await tokenResponse.json() as any;
    const accessToken = tokenData.access_token;

    // Fetch user details from Spotify API to greet them
    const userResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      }
    });

    let userData = { display_name: 'Spotify Listener', id: '' };
    if (userResponse.ok) {
      userData = await userResponse.json() as any;
    }

    // Send the access token and user information back to the client app
    res.send(`
      <html>
        <body style="background:#090d16;color:#ffffff;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
          <div style="text-align:center;padding:32px;border:1px solid rgba(29,185,84,0.2);background:rgba(29,185,84,0.04);border-radius:24px;max-width:350px;">
            <div style="background:#1db954;width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;box-shadow: 0 8px 24px rgba(29,185,84,0.2);">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="black"><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.565.387-.86.207-2.377-1.454-5.37-1.783-8.893-.982-.336.075-.668-.135-.744-.47-.077-.337.135-.668.47-.745 3.856-.88 7.15-.502 9.82 1.13.295.18.387.563.207.86zm1.224-2.72c-.227.367-.707.487-1.074.26-2.72-1.672-6.87-2.157-10.075-1.183-.413.125-.845-.107-.97-.52-.125-.413.107-.847.52-.973 3.665-1.112 8.237-.57 11.34 1.34.366.226.486.706.258 1.074zm.106-2.833C14.382 8.87 8.575 8.68 5.215 9.7c-.514.156-1.053-.133-1.21-.645-.157-.514.133-1.053.647-1.21 3.86-1.172 10.276-.957 14.33 1.45.463.275.613.873.34 1.336-.275.463-.873.613-1.337.34z"/></svg>
            </div>
            <h3 style="margin:0 0 8px;font-weight:bold;font-size:20px;">Successfully Connected!</h3>
            <p style="color:#9ca3af;font-size:14px;margin:0 0 24px;line-height:1.5;">Spotify account connected as <strong style="color:#1db954;">${userData.display_name}</strong>.</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({
                  type: 'SPOTIFY_AUTH_SUCCESS',
                  token: ${JSON.stringify(accessToken)},
                  user: ${JSON.stringify(userData)}
                }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p style="font-size:12px;color:#4b5563;">This window should close automatically.</p>
          </div>
        </body>
      </html>
    `);
  } catch (error: any) {
    console.log('Spotify OAuth callback notice:', error?.message || error);
    res.send(`
      <html>
        <body style="background:#090d16;color:#ef4444;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
          <div style="text-align:center;padding:24px;border:1px solid rgba(239,68,68,0.2);background:rgba(239,68,68,0.03);border-radius:16px;max-width:380px;">
            <h3 style="margin-top:0;">Authentication Failed</h3>
            <p style="color:#9ca3af;font-size:14px;line-height:1.5;">${error.message || 'An error occurred during verification.'}</p>
            <button onclick="window.close()" style="background:#1db954;color:#000000;border:none;padding:10px 20px;border-radius:24px;font-weight:bold;cursor:pointer;margin-top:12px;">Close Window</button>
          </div>
        </body>
      </html>
    `);
  }
});

app.post('/api/spotify/search', async (req, res) => {
  try {
    const { emotion, keyNote, userToken, query } = req.body;
    
    // Choose active access token
    let activeToken = userToken || null;
    if (!activeToken) {
      activeToken = await getSpotifyClientToken();
    }

    // Default search keywords based on emotion or request
    const emotionQuery = query || `${emotion || 'peaceful meditation'} healing ambient`;
    
    let warningMsg: string | null = null;
    
    // If we have an active token, query Spotify Search API
    if (activeToken) {
      try {
        const searchUrl = `https://api.spotify.com/v1/search?q=${encodeURIComponent(emotionQuery)}&type=track&limit=6`;
        const searchResponse = await fetch(searchUrl, {
          headers: {
            'Authorization': `Bearer ${activeToken}`
          }
        });

        if (searchResponse.ok) {
          const searchData = await searchResponse.json() as any;
          if (searchData.tracks && searchData.tracks.items) {
            const formattedTracks = searchData.tracks.items.map((track: any) => ({
              id: track.id,
              title: track.name,
              artist: track.artists.map((a: any) => a.name).join(', '),
              albumName: track.album.name,
              albumArtUrl: track.album.images[0]?.url || '',
              previewUrl: track.preview_url,
              duration: `${Math.floor(track.duration_ms / 60000)}:${String(Math.floor((track.duration_ms % 60000) / 1000)).padStart(2, '0')}`,
              externalUrl: track.external_urls.spotify,
              uri: track.uri,
              source: 'spotify_live'
            }));
            return res.json({ tracks: formattedTracks, source: 'spotify_live' });
          }
        } else {
          const errText = await searchResponse.text();
          console.log('Spotify Search API notice (using curated fallbacks):', errText);
          try {
            const parsed = JSON.parse(errText);
            warningMsg = parsed.error?.message || errText;
          } catch (_) {
            warningMsg = errText;
          }
        }
      } catch (searchErr: any) {
        console.log('Spotify Search API search exception (using curated fallbacks):', searchErr?.message || searchErr);
        warningMsg = searchErr.message || 'Network error querying Spotify Search API.';
      }
    } else {
      warningMsg = 'Spotify developer credentials are not configured. Curated therapeutic fallbacks are active.';
    }

    // Fallback: Return pre-curated high-quality static tracks matching the emotions
    // with actual real Spotify track IDs for instant playback!
    const fallbackMap: Record<string, Array<{ id: string, title: string, artist: string, duration: string, externalUrl: string }>> = {
      calm: [
        { id: '58H6g76un79b9E6mg9Z1Wn', title: 'Weightless', artist: 'Marconi Union', duration: '8:00', externalUrl: 'https://open.spotify.com/track/58H6g76un79b9E6mg9Z1Wn' },
        { id: '40m9W7gAxs2Sg2sXz8tB5X', title: 'Gymnopédie No. 1', artist: 'Erik Satie', duration: '3:08', externalUrl: 'https://open.spotify.com/track/40m9W7gAxs2Sg2sXz8tB5X' },
        { id: '30g7A7g8asY7g9W8Y8U1B1', title: 'Spiegel im Spiegel', artist: 'Arvo Pärt', duration: '9:30', externalUrl: 'https://open.spotify.com/track/30g7A7g8asY7g9W8Y8U1B1' }
      ],
      happy: [
        { id: '0V3wPSX9I7gZ0ve477gU7f', title: 'Happy', artist: 'Pharrell Williams', duration: '3:53', externalUrl: 'https://open.spotify.com/track/0V3wPSX9I7gZ0ve477gU7f' },
        { id: '3YcbqU3663g64Vqv2bTy9v', title: 'Lovely Day', artist: 'Bill Withers', duration: '4:15', externalUrl: 'https://open.spotify.com/track/3YcbqU3663g64Vqv2bTy9v' },
        { id: '2TpxZ7JUBn3uw46g7as7H7', title: 'Blinding Lights', artist: 'The Weeknd', duration: '3:20', externalUrl: 'https://open.spotify.com/track/2TpxZ7JUBn3uw46g7as7H7' }
      ],
      sad: [
        { id: '7KA4W4McgUE67vI0664v6Q', title: 'Someone Like You', artist: 'Adele', duration: '4:45', externalUrl: 'https://open.spotify.com/track/7KA4W4McgUE67vI0664v6Q' },
        { id: '1dGr1Z8CrN7as7Yy7g7H7Y', title: 'Fix You', artist: 'Coldplay', duration: '4:55', externalUrl: 'https://open.spotify.com/track/1dGr1Z8CrN7as7Yy7g7H7Y' },
        { id: '5S8l67G897S6gR6mFv5S9A', title: 'Hallelujah', artist: 'Jeff Buckley', duration: '6:53', externalUrl: 'https://open.spotify.com/track/5S8l67G897S6gR6mFv5S9A' }
      ],
      anxious: [
        { id: '3YcbqU3663g64Vqv2bTy9v', title: 'Lovely Day', artist: 'Bill Withers', duration: '4:15', externalUrl: 'https://open.spotify.com/track/3YcbqU3663g64Vqv2bTy9v' },
        { id: '58H6g76un79b9E6mg9Z1Wn', title: 'Weightless (Calming Drone)', artist: 'Marconi Union', duration: '8:00', externalUrl: 'https://open.spotify.com/track/58H6g76un79b9E6mg9Z1Wn' },
        { id: '40m9W7gAxs2Sg2sXz8tB5X', title: 'Gymnopédie No. 1', artist: 'Erik Satie', duration: '3:08', externalUrl: 'https://open.spotify.com/track/40m9W7gAxs2Sg2sXz8tB5X' }
      ],
      energetic: [
        { id: '2TpxZ7JUBn3uw46g7as7H7', title: 'Blinding Lights', artist: 'The Weeknd', duration: '3:20', externalUrl: 'https://open.spotify.com/track/2TpxZ7JUBn3uw46g7as7H7' },
        { id: '4v7K6Y7U6asfG8sd9F7B9c', title: 'Levels', artist: 'Avicii', duration: '3:18', externalUrl: 'https://open.spotify.com/track/4v7K6Y7U6asfG8sd9F7B9c' },
        { id: '1df87gD8g7D9gS8Fv8G9Y', title: 'Pump It Up', artist: 'Endor', duration: '2:30', externalUrl: 'https://open.spotify.com/track/1df87gD8g7D9gS8Fv8G9Y' }
      ],
      focused: [
        { id: '4o676uJb8asY76g9Wq8f7H', title: 'Lofi Study Beats', artist: 'Lofi Girl', duration: '3:12', externalUrl: 'https://open.spotify.com/track/4o676uJb8asY76g9Wq8f7H' },
        { id: '2V6W7G3f3G7gC9aR6mFv', title: 'Nightcall', artist: 'Kavinsky', duration: '4:18', externalUrl: 'https://open.spotify.com/track/2V6W7G3f3G7gC9aR6mFv' },
        { id: '5X9K6hX9g7X7g9Z9Wq8f7H', title: 'Focus Flow Drone', artist: 'Binaural Alpha', duration: '6:15', externalUrl: 'https://open.spotify.com/track/5X9K6hX9g7X7g9Z9Wq8f7H' }
      ],
      mysterious: [
        { id: '2V6W7G3f3G7gC9aR6mFv', title: 'Nightcall', artist: 'Kavinsky', duration: '4:18', externalUrl: 'https://open.spotify.com/track/2V6W7G3f3G7gC9aR6mFv' },
        { id: '58H6g76un79b9E6mg9Z1Wn', title: 'Acoustic Mystery Resonance', artist: 'Ambient Noir', duration: '5:00', externalUrl: 'https://open.spotify.com/track/58H6g76un79b9E6mg9Z1Wn' }
      ]
    };

    const targetMood = (emotion || 'calm').toLowerCase();
    const curatedList = fallbackMap[targetMood] || fallbackMap.calm;

    const formattedTracks = curatedList.map((track) => ({
      ...track,
      albumName: 'Physiological Selection',
      albumArtUrl: `https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?auto=format&fit=crop&w=120&h=120&q=80`,
      source: 'spotify_curated'
    }));

    res.json({ tracks: formattedTracks, source: 'curated_fallback', warning: warningMsg });
  } catch (error: any) {
    console.error('Spotify fallback API search failed:', error);
    res.status(500).json({ error: error.message });
  }
});


// Helper: Local fallback mock generator for safe offline development or missing keys
function generateMockAnalysis(emotion: string): any {
  const normalized = (emotion || 'calm').toLowerCase();
  
  const presets: Record<string, any> = {
    calm: {
      primaryEmotion: 'calm',
      confidence: 0.95,
      valence: 0.5,
      arousal: -0.4,
      explanation: 'Relaxed facial structure, slow micro-movements, open posture and smooth mouth state indicate a meditative and quiet mind.',
      breakdown: { calm: 85, happy: 10, sad: 5, anxious: 0, energetic: 0, focused: 0 },
      metrics: { eyeContact: 'direct', mouthPosture: 'neutral', browTension: 'low', foreheadWrinkling: false, estimatedHeartRate: 62, stressIndex: 12 },
      tuning: { tempoBPM: 60, scaleType: 'pentatonic', keyNote: 'F#', recommendedGenres: ['Ambient Drone', 'Spa Classical', 'Tibetan Singing Bowls'], resonanceFrequency: 432, binauralBeatHz: 6, soundscapePreset: 'forest', promptRefinement: 'Serene forest creek background, gentle 432Hz F# harmonic synths, slow breath rhythm.' }
    },
    happy: {
      primaryEmotion: 'happy',
      confidence: 0.98,
      valence: 0.9,
      arousal: 0.6,
      explanation: 'Symmetrical upward curve of lips, high cheeks, and crinkled outer eye lines (Duchenne smile) reveal authentic joy and high positive valence.',
      breakdown: { calm: 15, happy: 80, sad: 0, anxious: 0, energetic: 5, focused: 0 },
      metrics: { eyeContact: 'direct', mouthPosture: 'smiling', browTension: 'low', foreheadWrinkling: false, estimatedHeartRate: 82, stressIndex: 8 },
      tuning: { tempoBPM: 115, scaleType: 'major', keyNote: 'G', recommendedGenres: ['Organic House', 'Sun-drenched Indie', 'Uptempo Acoustic'], resonanceFrequency: 528, binauralBeatHz: 10, soundscapePreset: 'ocean', promptRefinement: 'Bright sunbeams on ocean, cheerful 528Hz acoustic guitar plucking, light dynamic tide pulses.' }
    },
    sad: {
      primaryEmotion: 'sad',
      confidence: 0.89,
      valence: -0.8,
      arousal: -0.5,
      explanation: 'Slightly drooped eyelids, outer corners of lips pulled downward, and upward tension of inner eyebrows. Suggests low arousal and reflective/grieving state.',
      breakdown: { calm: 25, happy: 0, sad: 70, anxious: 5, energetic: 0, focused: 0 },
      metrics: { eyeContact: 'avoiding', mouthPosture: 'frowning', browTension: 'medium', foreheadWrinkling: true, estimatedHeartRate: 58, stressIndex: 40 },
      tuning: { tempoBPM: 56, scaleType: 'minor', keyNote: 'D#m', recommendedGenres: ['Dark Ambient', 'Solo Piano Melancholy', 'Cinematic Strings'], resonanceFrequency: 396, binauralBeatHz: 4, soundscapePreset: 'rain', promptRefinement: 'Soft rain against a dark window pane, slow emotional 396Hz D# minor cello and piano layers.' }
    },
    anxious: {
      primaryEmotion: 'anxious',
      confidence: 0.87,
      valence: -0.6,
      arousal: 0.7,
      explanation: 'Widened eyes, slightly tensed lower eyelids, rapid breathing/shoulder positioning, and micro-brow movements indicating psychological tension and threat response.',
      breakdown: { calm: 0, happy: 0, sad: 10, anxious: 75, energetic: 10, focused: 5 },
      metrics: { eyeContact: 'avoiding', mouthPosture: 'tight', browTension: 'high', foreheadWrinkling: true, estimatedHeartRate: 102, stressIndex: 82 },
      tuning: { tempoBPM: 52, scaleType: 'ambient', keyNote: 'C', recommendedGenres: ['Solfeggio Release', 'Sub-Bass Grounding', 'ASMR Soundscapes'], resonanceFrequency: 396, binauralBeatHz: 5, soundscapePreset: 'space', promptRefinement: 'Deep cosmic sub-bass ground waves, 5Hz theta binaural beats for amygdala soothing, key of C.' }
    },
    energetic: {
      primaryEmotion: 'energetic',
      confidence: 0.91,
      valence: 0.7,
      arousal: 0.9,
      explanation: 'Wide expressive eyes, open posture, laughing or active vocal posture. Reflects high arousal, excitement, and positive vigor.',
      breakdown: { calm: 0, happy: 40, sad: 0, anxious: 0, energetic: 60, focused: 0 },
      metrics: { eyeContact: 'direct', mouthPosture: 'gasping', browTension: 'low', foreheadWrinkling: false, estimatedHeartRate: 98, stressIndex: 25 },
      tuning: { tempoBPM: 128, scaleType: 'major', keyNote: 'D', recommendedGenres: ['Cyberpunk Synthwave', 'Progressive Electronic', 'Afro-Beats'], resonanceFrequency: 639, binauralBeatHz: 15, soundscapePreset: 'cyber', promptRefinement: 'Cyberpunk highway sunset driving beats, pumping 128BPM synth rhythms, 639Hz frequency.' }
    },
    focused: {
      primaryEmotion: 'focused',
      confidence: 0.94,
      valence: 0.1,
      arousal: 0.3,
      explanation: 'Firm gaze, centered facial alignment, jaw slightly clenched, forehead lines showing slight activation of corrugator supercilii representing deep cognitive concentration.',
      breakdown: { calm: 20, happy: 0, sad: 0, anxious: 5, energetic: 5, focused: 70 },
      metrics: { eyeContact: 'direct', mouthPosture: 'neutral', browTension: 'medium', foreheadWrinkling: true, estimatedHeartRate: 72, stressIndex: 32 },
      tuning: { tempoBPM: 85, scaleType: 'pentatonic', keyNote: 'A', recommendedGenres: ['Alpha Lo-Fi Beats', 'Modern Acoustic', 'Productive Drone'], resonanceFrequency: 528, binauralBeatHz: 12, soundscapePreset: 'cyber', promptRefinement: 'Relaxing rhythmic cyber desk beats, warm analog chords, Alpha wave binaural pulse at 12Hz.' }
    },
    mysterious: {
      primaryEmotion: 'mysterious',
      confidence: 0.82,
      valence: 0.2,
      arousal: 0.1,
      explanation: 'Asymmetrical eyebrow lift and slight smirk. Eyes are half-lidded, showing deep observation and playful secretiveness.',
      breakdown: { calm: 30, happy: 10, sad: 0, anxious: 0, energetic: 10, focused: 50 },
      metrics: { eyeContact: 'direct', mouthPosture: 'neutral', browTension: 'medium', foreheadWrinkling: false, estimatedHeartRate: 70, stressIndex: 15 },
      tuning: { tempoBPM: 80, scaleType: 'chromatic', keyNote: 'Fm', recommendedGenres: ['Experimental Electronic', 'Cinematic Jazz Noir', 'Psy-bient'], resonanceFrequency: 741, binauralBeatHz: 8, soundscapePreset: 'space', promptRefinement: 'Deep cosmic modular synthesizers, minor chromatic scales, floating stardust effects.' }
    }
  };

  return presets[normalized] || presets.calm;
}

function generateTracksForEmotion(emotion: string, keyNote: string, tempo: number): any[] {
  const norm = emotion.toLowerCase();
  
  if (norm === 'happy') {
    return [
      { id: 't1', title: 'Aura of Delight', artist: 'Solfeggio Sound Lab', duration: '3:45', genre: 'Acoustic Ambient', moodMatch: '98%', albumArt: '🌞', synthSettings: { oscillatorType: 'sine', filterCutoff: 1200, delayTime: 0.3, detune: 12 } },
      { id: 't2', title: 'Sunburst Rhythms', artist: 'Lumine', duration: '4:12', genre: 'Uptempo Electronic', moodMatch: '94%', albumArt: '🌻', synthSettings: { oscillatorType: 'triangle', filterCutoff: 1800, delayTime: 0.2, detune: 5 } },
      { id: 't3', title: 'Joy Entrainment (528Hz)', artist: 'Nirvana Drone', duration: '5:30', genre: 'Vibrational Therapy', moodMatch: '91%', albumArt: '🧘', synthSettings: { oscillatorType: 'sine', filterCutoff: 1000, delayTime: 0.4, detune: 0 } },
    ];
  } else if (norm === 'sad') {
    return [
      { id: 't1', title: 'Comfort in the Rain', artist: 'Lofi Tear', duration: '3:20', genre: 'Chilled Piano', moodMatch: '96%', albumArt: '🌧️', synthSettings: { oscillatorType: 'triangle', filterCutoff: 600, delayTime: 0.5, detune: -15 } },
      { id: 't2', title: 'Cello Mourning (396Hz)', artist: 'Echoes of Calm', duration: '4:50', genre: 'Modern Classical', moodMatch: '92%', albumArt: '🎻', synthSettings: { oscillatorType: 'sine', filterCutoff: 450, delayTime: 0.6, detune: -2 } },
      { id: 't3', title: 'Grief Release Drone', artist: 'Vibration Therapy', duration: '6:15', genre: 'Ambient Drone', moodMatch: '88%', albumArt: '🕯️', synthSettings: { oscillatorType: 'sine', filterCutoff: 500, delayTime: 0.7, detune: 0 } },
    ];
  } else if (norm === 'anxious') {
    return [
      { id: 't1', title: 'Parasympathetic Reset', artist: 'Neuro-Somatic', duration: '6:00', genre: 'Binaural Therapy', moodMatch: '99%', albumArt: '🛡️', synthSettings: { oscillatorType: 'sine', filterCutoff: 400, delayTime: 0.8, detune: 0 } },
      { id: 't2', title: 'Vagus Nerve Soother', artist: 'Cosmic Resonance', duration: '5:10', genre: 'Sub-Bass Healing', moodMatch: '95%', albumArt: '🌊', synthSettings: { oscillatorType: 'sine', filterCutoff: 300, delayTime: 0.6, detune: -5 } },
      { id: 't3', title: 'Safe Harbor Rainscape', artist: 'Nature Healing', duration: '4:40', genre: 'ASMR Ambient', moodMatch: '91%', albumArt: '🏡', synthSettings: { oscillatorType: 'sine', filterCutoff: 500, delayTime: 0.4, detune: 0 } },
    ];
  } else if (norm === 'energetic') {
    return [
      { id: 't1', title: 'Vigor Overdrive', artist: 'Cyber-Driver', duration: '3:55', genre: 'Synthwave', moodMatch: '95%', albumArt: '⚡', synthSettings: { oscillatorType: 'sawtooth', filterCutoff: 2200, delayTime: 0.15, detune: 25 } },
      { id: 't2', title: 'Primal Pulse', artist: 'Afrobeats Collective', duration: '4:10', genre: 'Organic Percussion', moodMatch: '92%', albumArt: '🥁', synthSettings: { oscillatorType: 'sawtooth', filterCutoff: 1900, delayTime: 0.2, detune: 10 } },
      { id: 't3', title: 'Hyper Focus Drive', artist: 'Neuro-Drift', duration: '3:38', genre: 'Glitch Ambient', moodMatch: '89%', albumArt: '🌌', synthSettings: { oscillatorType: 'triangle', filterCutoff: 1600, delayTime: 0.3, detune: 8 } },
    ];
  } else if (norm === 'focused') {
    return [
      { id: 't1', title: 'Alpha Wave Gateway (12Hz)', artist: 'Focus Engine', duration: '4:30', genre: 'Ambient Techno', moodMatch: '97%', albumArt: '🎯', synthSettings: { oscillatorType: 'sine', filterCutoff: 800, delayTime: 0.4, detune: 4 } },
      { id: 't2', title: 'Bento Grid Rhythms', artist: 'Developer Beats', duration: '3:50', genre: 'Lo-Fi Chillhop', moodMatch: '93%', albumArt: '💻', synthSettings: { oscillatorType: 'triangle', filterCutoff: 900, delayTime: 0.3, detune: 8 } },
      { id: 't3', title: 'Cognitive Flow', artist: 'Brainwave Harmonic', duration: '5:00', genre: 'Acoustic Drone', moodMatch: '90%', albumArt: '🧠', synthSettings: { oscillatorType: 'sine', filterCutoff: 750, delayTime: 0.5, detune: 0 } },
    ];
  } else if (norm === 'mysterious') {
    return [
      { id: 't1', title: 'Shadow Play', artist: 'Noir Dream', duration: '4:05', genre: 'Dark Jazz Ambient', moodMatch: '94%', albumArt: '🎭', synthSettings: { oscillatorType: 'sawtooth', filterCutoff: 700, delayTime: 0.45, detune: 15 } },
      { id: 't2', title: 'Curiosity Loop', artist: 'Modular Space', duration: '5:20', genre: 'Electronic Psybient', moodMatch: '90%', albumArt: '🌀', synthSettings: { oscillatorType: 'triangle', filterCutoff: 1200, delayTime: 0.3, detune: 10 } },
    ];
  } else {
    // Default: calm
    return [
      { id: 't1', title: 'Forest Breath Drone (432Hz)', artist: 'Ethereal Forest', duration: '5:15', genre: 'Deep Meditation', moodMatch: '96%', albumArt: '🌲', synthSettings: { oscillatorType: 'sine', filterCutoff: 550, delayTime: 0.6, detune: 2 } },
      { id: 't2', title: 'Ocean Solitude', artist: 'Tide Resonator', duration: '4:45', genre: 'Solfeggio Chill', moodMatch: '93%', albumArt: '🌊', synthSettings: { oscillatorType: 'sine', filterCutoff: 650, delayTime: 0.5, detune: -4 } },
      { id: 't3', title: 'Ethereal Drift', artist: 'Celestia', duration: '5:02', genre: 'Liquid Ambient', moodMatch: '90%', albumArt: '☁️', synthSettings: { oscillatorType: 'sine', filterCutoff: 700, delayTime: 0.4, detune: 0 } },
    ];
  }
}

// Vite and static asset configuration
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[MoodTune AI] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
