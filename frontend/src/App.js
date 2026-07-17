import React, { useState, useEffect } from 'react';
import { Calendar, Settings, RefreshCw, Plus, Check, X, AlertCircle, LogIn, LogOut } from 'lucide-react';

const RefereeCalendarSync = () => {
  const [view, setView] = useState('calendar');
  const [events, setEvents] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [calendarProvider, setCalendarProvider] = useState(null); // 'google' or 'apple'
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [config, setConfig] = useState({
    assignrToken: '',
    assignrUserId: '',
    assignrSites: [{ id: '', name: '' }]
  });
  const [showAddBlock, setShowAddBlock] = useState(false);
  const [newBlock, setNewBlock] = useState({
    title: 'Unavailable',
    startDate: '',
    endDate: '',
    startTime: '09:00',
    endTime: '17:00',
    allDay: false
  });

  // Sample events for demo
  useEffect(() => {
    setEvents([
      {
        id: '1',
        title: 'Unavailable - Vacation',
        start: '2024-12-28T09:00:00',
        end: '2024-12-28T17:00:00',
        synced: true
      },
      {
        id: '2',
        title: 'Unavailable - Family Event',
        start: '2024-12-30T14:00:00',
        end: '2024-12-30T18:00:00',
        synced: true
      }
    ]);
  }, []);

  const getCurrentWeek = () => {
    const today = new Date();
    const week = [];
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    
    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      week.push(day);
    }
    return week;
  };

  const handleOAuthLogin = async (provider) => {
    // In production, this would redirect to OAuth flow
    // For demo, we'll simulate it
    if (provider === 'google') {
      // window.location.href = '/api/auth/google';
      alert('In production, this would redirect to Google OAuth login');
    } else if (provider === 'apple') {
      // window.location.href = '/api/auth/apple';
      alert('In production, this would redirect to Apple Sign In');
    }
    
    // Simulate successful auth for demo
    setCalendarProvider(provider);
    setIsAuthenticated(true);
  };

  const handleOAuthLogout = async () => {
    // In production: await fetch('/api/auth/logout', { method: 'POST' });
    setCalendarProvider(null);
    setIsAuthenticated(false);
  };

  const handleSync = async () => {
    if (!isAuthenticated) {
      alert('Please connect a calendar provider first');
      return;
    }
    
    setSyncing(true);
    // In production, this would call the backend sync API
    await new Promise(resolve => setTimeout(resolve, 2000));
    setLastSync(new Date());
    setSyncing(false);
  };

  const addSite = () => {
    setConfig({
      ...config,
      assignrSites: [...config.assignrSites, { id: '', name: '' }]
    });
  };

  const removeSite = (index) => {
    const sites = config.assignrSites.filter((_, i) => i !== index);
    setConfig({ ...config, assignrSites: sites });
  };

  const updateSite = (index, field, value) => {
    const sites = [...config.assignrSites];
    sites[index][field] = value;
    setConfig({ ...config, assignrSites: sites });
  };

  const handleAddBlock = () => {
    if (!isAuthenticated) {
      alert('Please connect a calendar provider first');
      return;
    }
    
    const newEvent = {
      id: Date.now().toString(),
      title: newBlock.title,
      start: `${newBlock.startDate}T${newBlock.startTime}:00`,
      end: `${newBlock.endDate}T${newBlock.endTime}:00`,
      synced: false
    };
    setEvents([...events, newEvent]);
    setShowAddBlock(false);
    setNewBlock({
      title: 'Unavailable',
      startDate: '',
      endDate: '',
      startTime: '09:00',
      endTime: '17:00',
      allDay: false
    });
  };

  const CalendarView = () => {
    const week = getCurrentWeek();
    
    if (!isAuthenticated) {
      return (
        <div className="text-center py-12">
          <Calendar className="mx-auto text-gray-400 mb-4" size={64} />
          <h3 className="text-xl font-semibold mb-2">No Calendar Connected</h3>
          <p className="text-gray-600 mb-6">Connect a calendar to start managing your availability</p>
          <button
            onClick={() => setView('settings')}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Connect Calendar
          </button>
        </div>
      );
    }
    
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold">Calendar</h2>
            <p className="text-sm text-gray-600 flex items-center gap-2 mt-1">
              <Check size={16} className="text-green-600" />
              Connected to {calendarProvider === 'google' ? 'Google Calendar' : 'iCloud Calendar'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowAddBlock(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus size={20} />
              Add Block
            </button>
            <button
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              <RefreshCw size={20} className={syncing ? 'animate-spin' : ''} />
              Sync Now
            </button>
          </div>
        </div>

        {lastSync && (
          <div className="text-sm text-gray-600">
            Last synced: {lastSync.toLocaleTimeString()}
          </div>
        )}

        <div className="grid grid-cols-7 gap-2">
          {week.map((day, i) => (
            <div key={i} className="border rounded-lg p-3 min-h-32">
              <div className="font-semibold text-center mb-2">
                {day.toLocaleDateString('en-US', { weekday: 'short' })}
                <div className="text-2xl">{day.getDate()}</div>
              </div>
              <div className="space-y-1">
                {events.filter(e => {
                  const eventDate = new Date(e.start);
                  return eventDate.toDateString() === day.toDateString();
                }).map(event => (
                  <div
                    key={event.id}
                    className="text-xs p-2 bg-red-100 border border-red-300 rounded"
                  >
                    <div className="font-semibold">{event.title}</div>
                    <div className="text-gray-600">
                      {new Date(event.start).toLocaleTimeString('en-US', { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </div>
                    {event.synced && (
                      <div className="flex items-center gap-1 text-green-600 mt-1">
                        <Check size={12} />
                        <span>Synced</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const SettingsView = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Settings</h2>
      
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex gap-3">
        <AlertCircle className="text-blue-600 flex-shrink-0" size={24} />
        <div className="text-sm text-blue-800">
          <strong>Demo Mode:</strong> This is a frontend demo. OAuth authentication requires backend implementation. The buttons below simulate the OAuth flow.
        </div>
      </div>

      {/* Calendar Provider Selection */}
      <div className="bg-white border rounded-lg p-6 space-y-4">
        <h3 className="text-xl font-semibold">Calendar Provider</h3>
        
        {!isAuthenticated ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">Choose your calendar provider to get started</p>
            
            {/* Google Calendar */}
            <button
              onClick={() => handleOAuthLogin('google')}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 border-2 border-gray-300 rounded-lg hover:bg-gray-50 transition"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span className="font-semibold">Continue with Google Calendar</span>
            </button>

            {/* Apple Calendar */}
            <button
              onClick={() => handleOAuthLogin('apple')}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 border-2 border-gray-300 rounded-lg hover:bg-gray-50 transition"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
              </svg>
              <span className="font-semibold">Sign in with Apple</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center gap-3">
                <Check className="text-green-600" size={24} />
                <div>
                  <div className="font-semibold">
                    Connected to {calendarProvider === 'google' ? 'Google Calendar' : 'iCloud Calendar'}
                  </div>
                  <div className="text-sm text-gray-600">
                    Your calendar is syncing automatically
                  </div>
                </div>
              </div>
              <button
                onClick={handleOAuthLogout}
                className="flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg"
              >
                <LogOut size={20} />
                Disconnect
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Assignr Configuration */}
      <div className="bg-white border rounded-lg p-6 space-y-4">
        <h3 className="text-xl font-semibold">Assignr API</h3>
        <div>
          <label className="block text-sm font-medium mb-2">API Token</label>
          <input
            type="password"
            value={config.assignrToken}
            onChange={(e) => setConfig({ ...config, assignrToken: e.target.value })}
            placeholder="Your Assignr API token"
            className="w-full px-3 py-2 border rounded-lg"
          />
          <p className="text-xs text-gray-500 mt-1">
            Get this from your Assignr account settings
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Your User ID</label>
          <input
            type="text"
            value={config.assignrUserId}
            onChange={(e) => setConfig({ ...config, assignrUserId: e.target.value })}
            placeholder="Your Assignr user ID"
            className="w-full px-3 py-2 border rounded-lg"
          />
        </div>
        
        <div>
          <div className="flex justify-between items-center mb-3">
            <label className="block text-sm font-medium">Referee Sites</label>
            <button
              onClick={addSite}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              + Add Site
            </button>
          </div>
          {config.assignrSites.map((site, index) => (
            <div key={index} className="flex gap-2 mb-2">
              <input
                type="text"
                value={site.name}
                onChange={(e) => updateSite(index, 'name', e.target.value)}
                placeholder="Site Name (e.g., Youth Soccer League)"
                className="flex-1 px-3 py-2 border rounded-lg"
              />
              <input
                type="text"
                value={site.id}
                onChange={(e) => updateSite(index, 'id', e.target.value)}
                placeholder="Site ID"
                className="w-32 px-3 py-2 border rounded-lg"
              />
              {config.assignrSites.length > 1 && (
                <button
                  onClick={() => removeSite(index)}
                  className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <X size={20} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <button 
        className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
        onClick={() => alert('Settings saved! (In production, this would save to backend)')}
      >
        Save Settings
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <Calendar className="text-blue-600" size={32} />
              <h1 className="text-2xl font-bold">Referee Calendar Sync</h1>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setView('calendar')}
                className={`px-4 py-2 rounded-lg ${
                  view === 'calendar' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Calendar
              </button>
              <button
                onClick={() => setView('settings')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
                  view === 'settings' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Settings size={20} />
                Settings
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {view === 'calendar' ? <CalendarView /> : <SettingsView />}
      </div>

      {/* Add Block Modal */}
      {showAddBlock && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold">Add Availability Block</h3>
            
            <div>
              <label className="block text-sm font-medium mb-2">Title</label>
              <input
                type="text"
                value={newBlock.title}
                onChange={(e) => setNewBlock({ ...newBlock, title: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                placeholder="e.g., Unavailable, Vacation, etc."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Start Date</label>
                <input
                  type="date"
                  value={newBlock.startDate}
                  onChange={(e) => setNewBlock({ ...newBlock, startDate: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">End Date</label>
                <input
                  type="date"
                  value={newBlock.endDate}
                  onChange={(e) => setNewBlock({ ...newBlock, endDate: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
            </div>

            {!newBlock.allDay && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Start Time</label>
                  <input
                    type="time"
                    value={newBlock.startTime}
                    onChange={(e) => setNewBlock({ ...newBlock, startTime: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">End Time</label>
                  <input
                    type="time"
                    value={newBlock.endTime}
                    onChange={(e) => setNewBlock({ ...newBlock, endTime: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={newBlock.allDay}
                onChange={(e) => setNewBlock({ ...newBlock, allDay: e.target.checked })}
                className="w-4 h-4"
              />
              <span className="text-sm">All Day</span>
            </label>

            <div className="flex gap-2 pt-4">
              <button
                onClick={handleAddBlock}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Add Block
              </button>
              <button
                onClick={() => setShowAddBlock(false)}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RefereeCalendarSync;