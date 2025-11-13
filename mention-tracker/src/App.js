import React, { useState, useEffect } from 'react';
import { Mic, Type, RefreshCw, Trash2, Settings, TrendingUp } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

export default function MentionTracker() {
  const [totalCount, setTotalCount] = useState(0);
  const [mentions, setMentions] = useState([]);
  const [textInput, setTextInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState({ message: '', type: '' });
  const [config, setConfig] = useState({ target_person: 'Aria', pronouns: [] });
  const [showConfig, setShowConfig] = useState(false);
  const [targetPerson, setTargetPerson] = useState('Aria');
  const [pronouns, setPronouns] = useState('she, her, hers, herself');

  useEffect(() => {
    loadConfig();
    loadStats();
  }, []);

  const loadConfig = async () => {
    try {
      const response = await fetch(`${API_BASE}/config`);
      const data = await response.json();
      setConfig(data);
      setTargetPerson(data.target_person);
      setPronouns(data.pronouns.join(', '));
    } catch (error) {
      console.error('Error loading config:', error);
    }
  };

  const updateConfig = async () => {
    try {
      const response = await fetch(`${API_BASE}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_person: targetPerson,
          pronouns: pronouns.split(',').map(p => p.trim())
        })
      });
      const data = await response.json();
      setConfig(data);
      showStatus('Configuration updated!', 'success');
      setShowConfig(false);
    } catch (error) {
      showStatus('Error updating config', 'error');
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch(`${API_BASE}/stats`);
      const data = await response.json();
      setTotalCount(data.total_mentions);
      
      // Format mentions from recent contexts and timestamps
      const formattedMentions = data.recent_contexts.map((context, idx) => ({
        type: context.toLowerCase().includes(data.target_person.toLowerCase()) ? 'direct' : 'pronoun',
        context,
        timestamp: data.timestamps[idx]
      }));
      setMentions(formattedMentions.reverse());
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const showStatus = (message, type) => {
    setStatus({ message, type });
    setTimeout(() => setStatus({ message: '', type: '' }), 3000);
  };

  const analyzeText = async () => {
    if (!textInput.trim()) {
      showStatus('Please enter some text', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/analyze_text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textInput })
      });

      const data = await response.json();

      if (data.success) {
        setTotalCount(data.total_count);
        if (data.mentions.length > 0) {
          setMentions(prev => [...data.mentions.reverse(), ...prev]);
          showStatus(`Found ${data.mentions.length} mention(s)`, 'success');
        } else {
          showStatus('No mentions found', 'success');
        }
        setTextInput('');
      }
    } catch (error) {
      showStatus('Error analyzing text', 'error');
      console.error(error);
    }
  };

  const startRecording = async () => {
    setIsRecording(true);

    try {
      const response = await fetch(`${API_BASE}/analyze_audio`, { method: 'POST' });
      const data = await response.json();

      if (data.success) {
        setTotalCount(data.total_count);
        if (data.mentions.length > 0) {
          setMentions(prev => [...data.mentions.reverse(), ...prev]);
        }
        showStatus(`Transcribed: "${data.transcription}"`, 'success');
      } else {
        showStatus(data.error || 'Recording failed', 'error');
      }
    } catch (error) {
      showStatus('Error recording audio', 'error');
      console.error(error);
    } finally {
      setIsRecording(false);
    }
  };

  const resetData = async () => {
    if (!window.confirm('Are you sure you want to reset all tracking data?')) return;

    try {
      const response = await fetch(`${API_BASE}/reset`, { method: 'POST' });
      const data = await response.json();

      if (data.success) {
        setTotalCount(0);
        setMentions([]);
        showStatus('Data reset successfully', 'success');
      }
    } catch (error) {
      showStatus('Error resetting data', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 to-indigo-700 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto bg-white rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-8 text-white">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-4xl font-bold">💭 Mention Tracker</h1>
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="p-2 hover:bg-white/20 rounded-lg transition"
            >
              <Settings size={24} />
            </button>
          </div>
          <p className="text-purple-100">Track mentions of {config.target_person}</p>
        </div>

        {/* Configuration Panel */}
        {showConfig && (
          <div className="p-6 bg-purple-50 border-b">
            <h3 className="text-lg font-semibold mb-4">Configuration</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Target Person</label>
                <input
                  type="text"
                  value={targetPerson}
                  onChange={(e) => setTargetPerson(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Pronouns (comma-separated)</label>
                <input
                  type="text"
                  value={pronouns}
                  onChange={(e) => setPronouns(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="she, her, hers, herself"
                />
              </div>
              <button
                onClick={updateConfig}
                className="w-full bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition"
              >
                Save Configuration
              </button>
            </div>
          </div>
        )}

        {/* Stats Dashboard */}
        <div className="p-8">
          <div className="bg-gradient-to-r from-purple-500 to-indigo-500 rounded-2xl p-8 text-white text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-2">
              <TrendingUp size={28} />
              <span className="text-lg">Total Mentions</span>
            </div>
            <div className="text-6xl font-bold mb-2">{totalCount}</div>
            <div className="text-purple-100">mentions detected</div>
          </div>

          {/* Status Message */}
          {status.message && (
            <div
              className={`mb-6 p-4 rounded-lg text-center ${
                status.type === 'success'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              {status.message}
            </div>
          )}

          {/* Text Input Section */}
          <div className="mb-6">
            <label className="block text-sm font-semibold mb-2">Text Input</label>
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type or paste text to analyze..."
              className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition resize-none"
              rows={5}
            />
            <div className="flex gap-3 mt-3">
              <button
                onClick={analyzeText}
                className="flex-1 bg-purple-600 text-white px-6 py-3 rounded-xl hover:bg-purple-700 transition font-semibold flex items-center justify-center gap-2"
              >
                <Type size={20} />
                Analyze Text
              </button>
              <button
                onClick={startRecording}
                disabled={isRecording}
                className={`flex-1 ${
                  isRecording
                    ? 'bg-red-500 animate-pulse'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                } text-white px-6 py-3 rounded-xl transition font-semibold flex items-center justify-center gap-2`}
              >
                <Mic size={20} />
                {isRecording ? 'Recording...' : 'Record Audio'}
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 mb-8">
            <button
              onClick={loadStats}
              className="flex-1 bg-gray-100 text-gray-700 px-6 py-3 rounded-xl hover:bg-gray-200 transition font-semibold flex items-center justify-center gap-2"
            >
              <RefreshCw size={20} />
              Refresh Stats
            </button>
            <button
              onClick={resetData}
              className="flex-1 bg-red-500 text-white px-6 py-3 rounded-xl hover:bg-red-600 transition font-semibold flex items-center justify-center gap-2"
            >
              <Trash2 size={20} />
              Reset Data
            </button>
          </div>

          {/* Mentions List */}
          <div>
            <h3 className="text-xl font-bold mb-4">Recent Mentions</h3>
            {mentions.length === 0 ? (
              <p className="text-center text-gray-400 py-8">No mentions yet. Start analyzing!</p>
            ) : (
              <div className="space-y-3">
                {mentions.map((mention, idx) => (
                  <div
                    key={idx}
                    className="bg-gray-50 rounded-xl p-4 border-l-4 border-purple-500"
                  >
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-2 ${
                        mention.type === 'direct'
                          ? 'bg-purple-500 text-white'
                          : 'bg-yellow-400 text-gray-800'
                      }`}
                    >
                      {mention.type.toUpperCase()}
                    </span>
                    <div className="text-gray-700 italic mb-2">"{mention.context}"</div>
                    <div className="text-xs text-gray-400">
                      {new Date(mention.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}