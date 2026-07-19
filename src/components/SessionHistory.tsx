/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { History, Calendar, Trash2, Search, FileText, ChevronRight, CheckCircle2, Music, Sparkles } from 'lucide-react';
import { MoodSession, PrimaryEmotion } from '../types';

interface SessionHistoryProps {
  sessions: MoodSession[];
  selectedSessionId: string | null;
  onSelectSession: (session: MoodSession) => void;
  onDeleteSession: (id: string) => void;
  onSaveNotes: (id: string, notes: string) => void;
}

export default function SessionHistory({
  sessions,
  selectedSessionId,
  onSelectSession,
  onDeleteSession,
  onSaveNotes,
}: SessionHistoryProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesBuffer, setNotesBuffer] = useState<string>('');

  // Filtering
  const filteredSessions = sessions.filter((s) => {
    const matchesSearch = s.analysis.explanation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.userNotes && s.userNotes.toLowerCase().includes(searchQuery.toLowerCase())) ||
      s.analysis.primaryEmotion.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFilter = selectedFilter === 'all' || s.analysis.primaryEmotion === selectedFilter;

    return matchesSearch && matchesFilter;
  });

  const getEmotionEmoji = (emotion: string): string => {
    const map: Record<string, string> = {
      calm: '🌲', happy: '☀️', sad: '🌧️', anxious: '🛡️', energetic: '⚡', focused: '🎯', mysterious: '🌌'
    };
    return map[emotion.toLowerCase()] || '🔮';
  };

  const getEmotionColorClass = (emotion: string): string => {
    const map: Record<string, string> = {
      calm: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      happy: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      sad: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
      anxious: 'text-red-400 bg-red-500/10 border-red-500/20',
      energetic: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
      focused: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
      mysterious: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    };
    return map[emotion.toLowerCase()] || 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20';
  };

  const startEditingNotes = (session: MoodSession) => {
    setEditingNotesId(session.id);
    setNotesBuffer(session.userNotes || '');
  };

  const saveEditedNotes = (id: string) => {
    onSaveNotes(id, notesBuffer);
    setEditingNotesId(null);
  };

  return (
    <div id="session-history-container-card" className="bg-[#111827] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 bg-[#1f2937] border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <History className="w-5 h-5 text-indigo-400" />
          <h2 className="text-sm font-semibold text-gray-200 tracking-wide uppercase font-sans">
            Cognitive Log & Resonance History
          </h2>
        </div>
        <span className="text-[11px] font-mono text-gray-400 bg-gray-950 px-2 py-0.5 rounded border border-gray-800">
          {sessions.length} recorded
        </span>
      </div>

      {/* Search and Filters */}
      <div className="p-4 bg-[#111827] border-b border-gray-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 transform -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search notes, explanation, emotions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-gray-950 text-xs text-gray-200 pl-9 pr-4 py-2.5 rounded-xl border border-gray-800 focus:outline-none focus:border-indigo-500 font-sans"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-1">
          {['all', 'calm', 'happy', 'sad', 'anxious', 'energetic', 'focused', 'mysterious'].map((filter) => (
            <button
              key={filter}
              onClick={() => setSelectedFilter(filter)}
              className={`px-2.5 py-1 rounded-lg text-[10px] capitalize font-mono border transition-all cursor-pointer ${
                selectedFilter === filter
                  ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 font-bold'
                  : 'bg-gray-950 text-gray-400 border-gray-800/80 hover:bg-gray-900'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions list */}
      <div className="flex-1 overflow-y-auto max-h-[380px] p-4 space-y-3">
        {filteredSessions.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <History className="w-8 h-8 text-gray-700 mx-auto mb-2" />
            <p className="text-xs">No records matching search query found.</p>
            <p className="text-[10px] text-gray-600 mt-1">Snapshot your face or test simulation to create logs.</p>
          </div>
        ) : (
          filteredSessions.map((session) => {
            const isSelected = selectedSessionId === session.id;
            const primaryEmotion = session.analysis.primaryEmotion;
            const dateStr = new Date(session.timestamp).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={session.id}
                className={`p-3.5 rounded-xl border transition-all flex flex-col space-y-3 cursor-pointer ${
                  isSelected
                    ? 'bg-[#1f2937]/50 border-indigo-500/80 shadow-[0_4px_12px_rgba(99,102,241,0.15)]'
                    : 'bg-gray-900/60 border-gray-800/80 hover:bg-gray-900 hover:border-gray-700'
                }`}
                onClick={() => onSelectSession(session)}
              >
                {/* Row 1: Emotion Tag & Date */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-lg leading-none bg-gray-950 p-1 rounded">
                      {getEmotionEmoji(primaryEmotion)}
                    </span>
                    <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border ${getEmotionColorClass(primaryEmotion)}`}>
                      {primaryEmotion}
                    </span>
                    <span className="text-[10px] font-mono text-gray-500">
                      {(session.analysis.confidence * 100).toFixed(0)}% conf
                    </span>
                  </div>
                  
                  <div className="flex items-center space-x-1 text-[10px] font-mono text-gray-400">
                    <Calendar className="w-3 h-3 text-gray-500" />
                    <span>{dateStr}</span>
                  </div>
                </div>

                {/* Row 2: Diagnostic text */}
                <p className="text-[11px] text-gray-300 line-clamp-2 leading-relaxed">
                  {session.analysis.explanation}
                </p>

                {/* Tuning overview shortcut */}
                <div className="flex flex-wrap gap-2 text-[9px] font-mono text-gray-400 bg-gray-950/50 p-2 rounded-lg border border-gray-800/40">
                  <span className="flex items-center space-x-0.5 text-indigo-400">
                    <Music className="w-2.5 h-2.5" />
                    <span>{session.analysis.tuning.keyNote} {session.analysis.tuning.scaleType}</span>
                  </span>
                  <span>•</span>
                  <span>{session.analysis.tuning.tempoBPM} BPM</span>
                  <span>•</span>
                  <span>{session.analysis.tuning.resonanceFrequency}Hz</span>
                </div>

                {/* Notes and Actions */}
                <div className="flex items-center justify-between pt-1 border-t border-gray-800/60" onClick={(e) => e.stopPropagation()}>
                  <div className="flex-1 min-w-0 pr-4">
                    {editingNotesId === session.id ? (
                      <div className="flex items-center space-x-2 mt-1">
                        <input
                          type="text"
                          value={notesBuffer}
                          onChange={(e) => setNotesBuffer(e.target.value)}
                          placeholder="Add reflection..."
                          className="flex-1 bg-black text-[11px] text-gray-200 px-2 py-1 rounded border border-gray-800 focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          onClick={() => saveEditedNotes(session.id)}
                          className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-1 rounded border border-indigo-500/30 hover:bg-indigo-500/30 font-bold"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-1 text-[11px] text-gray-400 truncate mt-1">
                        <FileText className="w-3 h-3 text-gray-500 flex-shrink-0" />
                        {session.userNotes ? (
                          <span className="italic text-gray-300 truncate">{session.userNotes}</span>
                        ) : (
                          <button
                            onClick={() => startEditingNotes(session)}
                            className="text-indigo-400/80 hover:text-indigo-400 hover:underline"
                          >
                            + Write reflection notes
                          </button>
                        )}
                        {session.userNotes && (
                          <button
                            onClick={() => startEditingNotes(session)}
                            className="text-[9px] text-indigo-400 ml-1.5 hover:underline"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => onDeleteSession(session.id)}
                    className="text-gray-500 hover:text-red-400 p-1.5 hover:bg-red-500/10 rounded transition-all cursor-pointer"
                    title="Delete log entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Info Footnote */}
      <div className="p-3 bg-[#111827] border-t border-gray-800 text-[10px] text-gray-500 flex items-center space-x-2">
        <Sparkles className="w-3 h-3 text-indigo-500" />
        <span>All facial snapshots are calculated locally or on secure servers, keeping biometric vectors fully private.</span>
      </div>
    </div>
  );
}
