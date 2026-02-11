{
  "name": "Crypto Price Tracker TG",
  "code": "import React, { useState, useEffect, useCallback, useRef } from 'react';

// Telegram WebApp API
const tg = window.Telegram?.WebApp;

const App = () => {
  const [pairs, setPairs] = useState(() => {
    const saved = localStorage.getItem('cryptoPairs');
    return saved ? JSON.parse(saved) : ['BTC/USDT', 'ETH/USDT'];
  });
  const [prices, setPrices] = useState({});
  const [previousPrices, setPreviousPrices] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [newPair, setNewPair] = useState('');
  const [changeThreshold, setChangeThreshold] = useState(() => {
    const saved = localStorage.getItem('changeThreshold');
    return saved ? parseFloat(saved) : 5;
  });
  const [intervalSeconds, setIntervalSeconds] = useState(() => {
    const saved = localStorage.getItem('intervalSeconds');
    return saved ? parseInt(saved) : 300;
  });
  const [isTracking, setIsTracking] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [countdown, setCountdown] = useState(0);
  const [activeTab, setActiveTab] = useState('prices');
  const [showSettings, setShowSettings] = useState(false);
  
  const intervalRef = useRef(null);
  const countdownRef = useRef(null);
  const thresholdRef = useRef(changeThreshold);
  const previousPricesRef = useRef(previousPrices);

  // Initialize Telegram WebApp
  useEffect(() => {
    if (tg) {
      tg.ready();
      tg.expand();
      tg.enableClosingConfirmation();
      
      // Set header color based on theme
      if (tg.setHeaderColor) {
        tg.setHeaderColor('#1a1a2e');
      }
      if (tg.setBackgroundColor) {
        tg.setBackgroundColor('#1a1a2e');
      }
    }
  }, []);

  // Get Telegram theme
  const isDark = tg?.colorScheme === 'dark' || !tg;
  const themeStyles = {
    bg: isDark ? 'bg-[#1a1a2e]' : 'bg-gray-100',
    card: isDark ? 'bg-[#25253d]' : 'bg-white',
    cardHover: isDark ? 'bg-[#2d2d4a]' : 'bg-gray-50',
    text: isDark ? 'text-white' : 'text-gray-900',
    textSecondary: isDark ? 'text-gray-400' : 'text-gray-600',
    border: isDark ? 'border-[#3d3d5c]' : 'border-gray-200',
    input: isDark ? 'bg-[#1a1a2e] border-[#3d3d5c]' : 'bg-gray-50 border-gray-300',
  };

  useEffect(() => {
    localStorage.setItem('cryptoPairs', JSON.stringify(pairs));
  }, [pairs]);

  useEffect(() => {
    localStorage.setItem('changeThreshold', changeThreshold.toString());
    thresholdRef.current = changeThreshold;
  }, [changeThreshold]);

  useEffect(() => {
    localStorage.setItem('intervalSeconds', intervalSeconds.toString());
  }, [intervalSeconds]);

  useEffect(() => {
    previousPricesRef.current = previousPrices;
  }, [previousPrices]);

  const showNotification = (message) => {
    if (tg?.showAlert) {
      tg.showAlert(message);
    }
    // Haptic feedback
    if (tg?.HapticFeedback) {
      tg.HapticFeedback.notificationOccurred('warning');
    }
  };

  const fetchPrices = useCallback(async () => {
    const newPrices = {};
    const currentPrevPrices = previousPricesRef.current;

    for (const pair of pairs) {
      try {
        const symbol = pair.replace('/', '').toUpperCase();
        const response = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol={symbol}`);
        if (response.ok) {
          const data = await response.json();
          const currentPrice = parseFloat(data.price);
          newPrices[pair] = currentPrice;

          if (currentPrevPrices[pair]) {
            const prevPrice = currentPrevPrices[pair];
            const changePercent = ((currentPrice - prevPrice) / prevPrice) * 100;

            if (Math.abs(changePercent) >= thresholdRef.current) {
              const direction = changePercent > 0 ? '📈 РОСТ' : '📉 ПАДЕНИЕ';
              const alertMessage = `${direction}: ${pair}\
Изменение: ${changePercent.toFixed(2)}%\
$${prevPrice.toFixed(6)} → $${currentPrice.toFixed(6)}`;
              
              const notification = {
                id: Date.now() + Math.random(),
                pair,
                change: changePercent,
                prevPrice,
                currentPrice,
                time: new Date().toLocaleTimeString('ru-RU')
              };
              setNotifications(prev => [notification, ...prev].slice(0, 50));
              
              showNotification(alertMessage);
            }
          }
        }
      } catch (err) {
        console.error(`Error fetching ${pair}:`, err);
      }
    }

    setPreviousPrices(prev => ({ ...prev, ...newPrices }));
    setPrices(newPrices);
    setLastUpdate(new Date());
    
    // Haptic feedback on update
    if (tg?.HapticFeedback) {
      tg.HapticFeedback.impactOccurred('light');
    }
  }, [pairs]);

  const startTracking = () => {
    setIsTracking(true);
    setCountdown(intervalSeconds);
    fetchPrices();
    
    intervalRef.current = setInterval(() => {
      fetchPrices();
      setCountdown(intervalSeconds);
    }, intervalSeconds * 1000);

    countdownRef.current = setInterval(() => {
      setCountdown(prev => prev > 0 ? prev - 1 : intervalSeconds);
    }, 1000);

    if (tg?.HapticFeedback) {
      tg.HapticFeedback.notificationOccurred('success');
    }
  };

  const stopTracking = () => {
    setIsTracking(false);
    setCountdown(0);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    if (tg?.HapticFeedback) {
      tg.HapticFeedback.notificationOccurred('error');
    }
  };

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  const addPair = () => {
    const formatted = newPair.toUpperCase().trim();
    if (formatted && !pairs.includes(formatted) && formatted.includes('/')) {
      setPairs([...pairs, formatted]);
      setNewPair('');
      if (tg?.HapticFeedback) {
        tg.HapticFeedback.impactOccurred('medium');
      }
    }
  };

  const removePair = (pair) => {
    if (tg?.showConfirm) {
      tg.showConfirm(`Удалить ${pair}?`, (confirmed) => {
        if (confirmed) {
          setPairs(pairs.filter(p => p !== pair));
          const newPricesState = { ...prices };
          delete newPricesState[pair];
          setPrices(newPricesState);
        }
      });
    } else {
      setPairs(pairs.filter(p => p !== pair));
      const newPricesState = { ...prices };
      delete newPricesState[pair];
      setPrices(newPricesState);
    }
  };

  const getChangeColor = (change) => {
    if (change > 0) return 'text-green-500';
    if (change < 0) return 'text-red-500';
    return themeStyles.textSecondary;
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatInterval = (seconds) => {
    if (seconds < 60) return `${seconds} сек`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} мин`;
    return `${Math.floor(seconds / 3600)} ч ${Math.floor((seconds % 3600) / 60)} мин`;
  };

  return (
    <div className={`min-h-screen ${themeStyles.bg} ${themeStyles.text} pb-20`}>
      {/* Header */}
      <div className={`${themeStyles.card} p-4 sticky top-0 z-10 border-b ${themeStyles.border}`}>
        <div className=\"flex items-center justify-between\">
          <h1 className=\"text-xl font-bold text-cyan-400\">🪙 Crypto Tracker</h1>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-full ${themeStyles.cardHover}`}
          >
            ⚙️
          </button>
        </div>
        
        {/* Status Bar */}
        {isTracking && (
          <div className=\"mt-3 flex items-center justify-between text-sm\">
            <span className=\"text-green-500\">● Активно</span>
            <span className={themeStyles.textSecondary}>Обновление: {formatTime(countdown)}</span>
          </div>
        )}
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className={`${themeStyles.card} mx-4 mt-4 p-4 rounded-xl border ${themeStyles.border}`}>
          <h3 className=\"font-semibold mb-4 text-yellow-400\">⚙️ Настройки</h3>
          
          <div className=\"mb-4\">
            <label className={`block text-sm ${themeStyles.textSecondary} mb-2`}>
              Порог изменения: {changeThreshold}%
            </label>
            <input
              type=\"range\"
              min=\"0.1\"
              max=\"20\"
              step=\"0.1\"
              value={changeThreshold}
              onChange={(e) => setChangeThreshold(parseFloat(e.target.value))}
              disabled={isTracking}
              className=\"w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50\"
            />
          </div>

          <div className=\"mb-4\">
            <label className={`block text-sm ${themeStyles.textSecondary} mb-2`}>
              Интервал: {formatInterval(intervalSeconds)}
            </label>
            <input
              type=\"range\"
              min=\"10\"
              max=\"3600\"
              step=\"10\"
              value={intervalSeconds}
              onChange={(e) => setIntervalSeconds(parseInt(e.target.value))}
              disabled={isTracking}
              className=\"w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50\"
            />
          </div>

          {isTracking && (
            <p className=\"text-yellow-500 text-xs\">⚠️ Остановите отслеживание для изменения</p>
          )}
        </div>
      )}

      {/* Main Content */}
      <div className=\"p-4\">
        {/* Control Button */}
        <button
          onClick={isTracking ? stopTracking : startTracking}
          className={`w-full py-4 rounded-xl font-bold text-lg mb-4 transition-all active:scale-95 ${
            isTracking 
              ? 'bg-red-500 hover:bg-red-600' 
              : 'bg-green-500 hover:bg-green-600'
          }`}
        >
          {isTracking ? '⏹️ Остановить' : '▶️ Начать отслеживание'}
        </button>

        {/* Add Pair */}
        <div className={`${themeStyles.card} p-4 rounded-xl mb-4 border ${themeStyles.border}`}>
          <div className=\"flex gap-2\">
            <input
              type=\"text\"
              value={newPair}
              onChange={(e) => setNewPair(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addPair()}
              placeholder=\"BTC/USDT\"
              className={`flex-1 ${themeStyles.input} rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-cyan-500 border ${themeStyles.text}`}
            />
            <button
              onClick={addPair}
              className=\"bg-cyan-500 hover:bg-cyan-600 px-5 py-3 rounded-lg font-semibold transition active:scale-95\"
            >
              ➕
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className={`flex gap-2 mb-4 p-1 ${themeStyles.card} rounded-xl`}>
          <button
            onClick={() => setActiveTab('prices')}
            className={`flex-1 py-2 rounded-lg font-medium transition ${
              activeTab === 'prices' ? 'bg-cyan-500 text-white' : themeStyles.textSecondary
            }`}
          >
            💰 Цены
          </button>
          <button
            onClick={() => setActiveTab('alerts')}
            className={`flex-1 py-2 rounded-lg font-medium transition relative ${
              activeTab === 'alerts' ? 'bg-cyan-500 text-white' : themeStyles.textSecondary
            }`}
          >
            🔔 Алерты
            {notifications.length > 0 && (
              <span className=\"absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center\">
                {notifications.length}
              </span>
            )}
          </button>
        </div>

        {/* Prices Tab */}
        {activeTab === 'prices' && (
          <div className=\"space-y-3\">
            {pairs.length === 0 ? (
              <div className={`${themeStyles.card} p-8 rounded-xl text-center ${themeStyles.textSecondary}`}>
                <p className=\"text-4xl mb-2\">📭</p>
                <p>Добавьте криптовалютные пары</p>
              </div>
            ) : (
              pairs.map((pair) => {
                const currentPrice = prices[pair];
                const prevPrice = previousPrices[pair];
                const change = prevPrice && currentPrice ? ((currentPrice - prevPrice) / prevPrice) * 100 : 0;
                
                return (
                  <div
                    key={pair}
                    className={`${themeStyles.card} p-4 rounded-xl border ${themeStyles.border} flex items-center justify-between`}
                  >
                    <div>
                      <div className=\"font-bold text-lg\">{pair}</div>
                      {currentPrice && (
                        <div className=\"text-cyan-400 text-xl font-mono\">
                          ${currentPrice.toFixed(currentPrice < 1 ? 6 : 2)}
                        </div>
                      )}
                      {prevPrice && currentPrice && (
                        <div className={`text-sm ${getChangeColor(change)}`}>
                          {change > 0 ? '↑' : '↓'} {change > 0 ? '+' : ''}{change.toFixed(2)}%
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => removePair(pair)}
                      className=\"text-red-500 text-2xl p-2 hover:bg-red-500/20 rounded-lg transition\"
                    >
                      ×
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Alerts Tab */}
        {activeTab === 'alerts' && (
          <div className=\"space-y-3\">
            {notifications.length === 0 ? (
              <div className={`${themeStyles.card} p-8 rounded-xl text-center ${themeStyles.textSecondary}`}>
                <p className=\"text-4xl mb-2\">🔕</p>
                <p>Нет уведомлений</p>
                <p className=\"text-sm mt-1\">Порог: {changeThreshold}%</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-4 rounded-xl border ${
                    notif.change > 0 
                      ? 'bg-green-500/10 border-green-500/30' 
                      : 'bg-red-500/10 border-red-500/30'
                  }`}
                >
                  <div className=\"flex justify-between items-start\">
                    <div>
                      <span className=\"font-bold\">{notif.pair}</span>
                      <span className={`ml-2 ${getChangeColor(notif.change)}`}>
                        {notif.change > 0 ? '📈' : '📉'} {notif.change > 0 ? '+' : ''}{notif.change.toFixed(2)}%
                      </span>
                    </div>
                    <span className={`text-sm ${themeStyles.textSecondary}`}>{notif.time}</span>
                  </div>
                  <div className={`text-sm ${themeStyles.textSecondary} mt-1 font-mono`}>
                    ${notif.prevPrice.toFixed(6)} → ${notif.currentPrice.toFixed(6)}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Last Update */}
        {lastUpdate && (
          <div className={`text-center ${themeStyles.textSecondary} text-sm mt-4`}>
            Обновлено: {lastUpdate.toLocaleTimeString('ru-RU')}
          </div>
        )}
      </div>

      {/* Quick Refresh FAB */}
      <button
        onClick={fetchPrices}
        disabled={pairs.length === 0}
        className=\"fixed bottom-6 right-6 w-14 h-14 bg-blue-500 hover:bg-blue-600 rounded-full shadow-lg flex items-center justify-center text-2xl transition active:scale-90 disabled:opacity-50\"
      >
        🔄
      </button>
    </div>
  );
};

export default App;",
  "type": "react",
  "dependencies": ""
}
