import { InventoryPanel } from './components/InventoryPanel';
import { InputAssistant } from './components/InputAssistant';
import { MenuGenerator } from './components/MenuGenerator';
import { ActivityLogPanel } from './components/ActivityLogPanel';
import { useApiKey } from './hooks/useApiKey';
import { Key } from 'lucide-react';
import { useState } from 'react';
import './components/components.css'; // We need to add the specific component styles

function App() {
  const { apiKey, setApiKey, removeApiKey } = useApiKey();
  const [showSettings, setShowSettings] = useState(false);
  const [tempKey, setTempKey] = useState(apiKey);

  const handleSaveKey = () => {
    setApiKey(tempKey);
    setShowSettings(false);
  };

  return (
    <>
      <header className="app-header animate-fade-in" style={{ position: 'relative' }}>
        <button
          className="btn-icon"
          onClick={() => setShowSettings(!showSettings)}
          style={{ position: 'absolute', right: '1rem', top: '1rem', background: 'transparent', border: 'none', cursor: 'pointer' }}
          title="API Key Settings"
        >
          <Key size={24} color={apiKey ? 'var(--color-success)' : 'var(--color-text-muted)'} />
        </button>

        <h1>🍱 家庭<span className="text-gradient">智能厨师</span></h1>
        <p>全家人的智能食材管理与菜单规划专家</p>

        {showSettings && (
          <div className="glass-panel text-center" style={{ maxWidth: '400px', margin: '1rem auto 0 auto', padding: '1rem' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>OpenAI API Key 配置</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
              保存在您的浏览器缓存中，用于智能解析食材和生成菜单。
            </p>
            <div className="flex-row gap-sm justify-center">
              <input
                type="password"
                className="input-field"
                placeholder="sk-..."
                value={tempKey}
                onChange={(e) => setTempKey(e.target.value)}
                style={{ padding: '0.5rem' }}
              />
              <button className="btn btn-primary" onClick={handleSaveKey} style={{ padding: '0.5rem 1rem' }}>保存</button>
              {apiKey && <button className="btn btn-secondary" onClick={() => { removeApiKey(); setTempKey(''); }} style={{ padding: '0.5rem 1rem' }}>清除</button>}
            </div>
          </div>
        )}
      </header>

      <main className="app-grid">
        <div className="left-column flex-col gap-lg">
          <InputAssistant />
          <InventoryPanel />
          <ActivityLogPanel />
        </div>

        <div className="right-column">
          <MenuGenerator />
        </div>
      </main>
    </>
  );
}

export default App;
