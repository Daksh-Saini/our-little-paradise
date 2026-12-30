import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Laptop,
  LogOut,
  MapPin,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { MultiplayerController } from '../multiplayer/useMultiplayer';
import { EMOTE_OPTIONS, OUTFIT_COLORS, type TransportMode } from '../multiplayer/types';
import type { BiomeType } from '../types/world';

interface MultiplayerPanelProps {
  mp: MultiplayerController;
  isOpen: boolean;
  onClose: () => void;
}

const ZONE_LABELS: Record<BiomeType, string> = {
  'deep-ocean': 'Open Sea',
  shallow: 'Shoreline',
  sand: 'Sandy Beach',
  grass: 'Meadows',
  rock: 'Lighthouse Cliff',
  path: 'Lantern Path',
  plaza: 'Clock Plaza',
  bridge: 'Arched Bridge',
  pier: 'Starlight Pier',
};

export function MultiplayerPanel({ mp, isOpen, onClose }: MultiplayerPanelProps): React.ReactElement | null {
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [showSupaSetup, setShowSupaSetup] = useState(false);
  const [supaUrl, setSupaUrl] = useState(mp.supabaseCreds?.url ?? '');
  const [supaKey, setSupaKey] = useState(mp.supabaseCreds?.anonKey ?? '');
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [mp.messages, isOpen]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    const ok = await mp.copyInviteLink();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    mp.sendChat(chatInput);
    setChatInput('');
  };

  const handleSaveSupa = () => {
    const url = supaUrl.trim();
    const anonKey = supaKey.trim();
    if (url && anonKey) {
      mp.updateSupabaseCreds({ url, anonKey });
      setShowSupaSetup(false);
    } else {
      mp.updateSupabaseCreds(null);
    }
  };

  const modes: ReadonlyArray<{ id: TransportMode; label: string; desc: string; icon: React.ReactNode }> = [
    {
      id: 'p2p',
      label: 'Instant P2P',
      desc: 'Zero account · Far-away devices via WebRTC',
      icon: <Globe size={14} />,
    },
    {
      id: 'supabase',
      label: 'Cloud Relay',
      desc: mp.supabaseCreds ? 'Supabase Free configured · Best for mobile data' : 'Best for mobile data & strict firewalls (Free setup)',
      icon: <Sparkles size={14} />,
    },
    {
      id: 'local',
      label: 'Local Tabs',
      desc: 'Instant test across open tabs on this device',
      icon: <Laptop size={14} />,
    },
  ];

  const isConnected = mp.status === 'connected';
  const isConnecting = mp.status === 'connecting';

  return (
    <aside className="mp-panel" aria-label="Multiplayer island panel">
      <div className="mp-header">
        <div className="mp-header-title">
          <Users size={16} />
          <span>{isConnected ? `Room · ${mp.roomCode}` : 'Play Together'}</span>
          {isConnected && <span className="mp-live-badge">{mp.remotes.length + 1}</span>}
        </div>
        <button type="button" className="mp-close-btn" onClick={onClose} aria-label="Close multiplayer panel">
          <X size={16} />
        </button>
      </div>

      {/* Character, Name & Outfit Customization */}
      <div className="mp-section">
        <span className="mp-label">Choose Character</span>
        <div className="pb-tabs">
          <button
            type="button"
            className={`pb-tab ${mp.avatarType === 'boy' ? 'is-active' : ''}`}
            onClick={() => mp.setAvatarType('boy')}
          >
            👦 Boy
          </button>
          <button
            type="button"
            className={`pb-tab ${mp.avatarType === 'girl' ? 'is-active' : ''}`}
            onClick={() => mp.setAvatarType('girl')}
          >
            👧 Girl
          </button>
        </div>
        <label className="mp-label" htmlFor="mp-name-input">
          Your Name &amp; Outfit
        </label>
        <input
          id="mp-name-input"
          className="mp-input"
          type="text"
          maxLength={18}
          value={mp.playerName}
          onChange={(e) => mp.setPlayerName(e.target.value)}
          placeholder="Your island name"
        />
        <div className="mp-swatch-row">
          {OUTFIT_COLORS.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              className={`mp-swatch ${mp.playerColor === swatch.color ? 'is-selected' : ''}`}
              style={{ backgroundColor: swatch.color }}
              onClick={() => mp.setPlayerColor(swatch.color)}
              title={swatch.label}
              aria-label={`Jacket color ${swatch.label}`}
            />
          ))}
        </div>
      </div>

      {!isConnected ? (
        <>
          {/* Transport Mode Picker */}
          <div className="mp-section">
            <span className="mp-label">Connection Mode</span>
            <div className="mp-mode-list">
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mp-mode-card ${mp.transportMode === m.id ? 'is-selected' : ''}`}
                  onClick={() => {
                    mp.setTransportMode(m.id);
                    if (m.id === 'supabase' && !mp.supabaseCreds) setShowSupaSetup(true);
                  }}
                >
                  <span className="mp-mode-icon">{m.icon}</span>
                  <span className="mp-mode-text">
                    <strong>{m.label}</strong>
                    <small>{m.desc}</small>
                  </span>
                </button>
              ))}
            </div>

            {mp.transportMode === 'supabase' && (
              <div className="mp-supa-box">
                <button
                  type="button"
                  className="mp-link-btn"
                  onClick={() => setShowSupaSetup((prev) => !prev)}
                >
                  <Settings size={13} />
                  <span>{mp.supabaseCreds ? 'Edit Supabase keys' : 'Configure free Supabase keys'}</span>
                </button>
                {showSupaSetup && (
                  <div className="mp-supa-fields">
                    <p className="mp-helper-note">
                      Create a free project at supabase.com (no tables needed) and paste your Project URL &amp; anon key.
                    </p>
                    <input
                      className="mp-input"
                      type="url"
                      value={supaUrl}
                      onChange={(e) => setSupaUrl(e.target.value)}
                      placeholder="https://your-project.supabase.co"
                    />
                    <input
                      className="mp-input"
                      type="text"
                      value={supaKey}
                      onChange={(e) => setSupaKey(e.target.value)}
                      placeholder="Supabase anon public key"
                    />
                    <button type="button" className="mp-btn-secondary" onClick={handleSaveSupa}>
                      Save Keys Locally
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Room Code & Join / Create */}
          <div className="mp-section">
            <label className="mp-label" htmlFor="mp-room-input">
              Private Room Code
            </label>
            <div className="mp-room-row">
              <input
                id="mp-room-input"
                className="mp-input mp-room-input"
                type="text"
                maxLength={16}
                value={mp.roomCode}
                onChange={(e) => mp.setRoomCode(e.target.value)}
                placeholder="MOON-2026"
              />
              <button
                type="button"
                className="mp-icon-square"
                onClick={mp.generateNewCode}
                title="Generate random room code"
                aria-label="Generate new room code"
              >
                <RefreshCw size={15} />
              </button>
            </div>

            {mp.openedFromInvite && (
              <p className="mp-invite-note">Invite link detected — click Join Room to meet your friend!</p>
            )}

            <div className="mp-cta-row">
              <button
                type="button"
                className="mp-btn-primary"
                disabled={isConnecting || !mp.roomCode}
                onClick={() => void mp.connectToRoom(true)}
              >
                {isConnecting ? 'Connecting…' : 'Create Room'}
              </button>
              <button
                type="button"
                className="mp-btn-secondary"
                disabled={isConnecting || !mp.roomCode}
                onClick={() => void mp.connectToRoom(false)}
              >
                Join Room
              </button>
            </div>

            {mp.statusDetail && (
              <p className={`mp-status-note ${mp.status === 'error' ? 'is-error' : ''}`}>
                {mp.statusDetail}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Share & Leave Row */}
          <div className="mp-section">
            <div className="mp-connected-actions">
              <button type="button" className="mp-btn-primary" onClick={() => void handleCopy()}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Invite Link Copied!' : 'Copy Invite Link'}</span>
              </button>
              <button
                type="button"
                className="mp-icon-square is-danger"
                onClick={mp.disconnect}
                title="Leave room"
                aria-label="Leave room"
              >
                <LogOut size={15} />
              </button>
            </div>
            <input
              className="mp-input mp-invite-url"
              type="text"
              readOnly
              value={mp.inviteLink}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.currentTarget.select()}
              aria-label="Shareable invite link"
            />
          </div>

          <p className="mp-status-note is-ok">{mp.statusDetail}</p>

          {/* Players in Room */}
          <div className="mp-section">
            <span className="mp-label">On the Island ({mp.remotes.length + 1})</span>
            <ul className="mp-player-list">
              <li className="mp-player-item">
                <span className="avatar-dot" style={{ backgroundColor: mp.playerColor }} />
                <span className="mp-player-name">{mp.playerName || 'Traveler'} (You)</span>
              </li>
              {mp.remotes.map((r) => {
                const isHolding = mp.holdingHandsWith === r.state.id;
                return (
                  <li key={r.state.id} className="mp-player-item">
                    <span className="avatar-dot" style={{ backgroundColor: r.state.color }} />
                    <span className="mp-player-name">
                      <span>{r.state.name} {r.state.avatarType === 'girl' ? '👧' : '👦'}</span>
                      <small>{ZONE_LABELS[r.state.biome]}</small>
                    </span>
                    <button
                      type="button"
                      className={`mp-tp-btn ${isHolding ? 'is-holding' : ''}`}
                      onClick={() => (isHolding ? mp.releaseHands() : mp.requestHoldHands(r.state.id))}
                      title={isHolding ? 'Let go of hands' : `Hold hands with ${r.state.name}`}
                      aria-label={isHolding ? `Let go of ${r.state.name}'s hand` : `Hold hands with ${r.state.name}`}
                    >
                      <span>{isHolding ? 'Let Go' : '🤝 Hold'}</span>
                    </button>
                    <button
                      type="button"
                      className="mp-tp-btn"
                      onClick={() => mp.teleportToRemote(r.state.id)}
                      title={`Meet ${r.state.name}`}
                      aria-label={`Teleport near ${r.state.name}`}
                    >
                      <MapPin size={13} />
                      <span>Meet</span>
                    </button>
                  </li>
                );
              })}
              {mp.remotes.length === 0 && (
                <li className="mp-empty-hint">Share your invite link so friends can join from any device.</li>
              )}
            </ul>
          </div>

          {/* Quick Emotes */}
          <div className="mp-section">
            <span className="mp-label">Send Emote</span>
            <div className="mp-emote-row">
              {EMOTE_OPTIONS.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  className="mp-emote-btn"
                  onClick={() => mp.sendEmote(em.id)}
                  title={em.label}
                  aria-label={`Send ${em.label} emote`}
                >
                  <span>{em.emoji}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Compact Chat Feed & Input */}
          <div className="mp-section">
            <span className="mp-label">Island Chat</span>
            <div ref={chatScrollRef} className="mp-chat-log">
              {mp.messages.length === 0 && (
                <p className="mp-empty-hint">Messages appear as bubbles above your character.</p>
              )}
              {mp.messages.map((m) => (
                <p key={m.id} className={`mp-chat-msg ${m.system ? 'is-system' : ''}`}>
                  {!m.system && (
                    <strong style={{ color: m.senderColor }}>{m.senderName}: </strong>
                  )}
                  <span>{m.text}</span>
                </p>
              ))}
            </div>
            <form className="mp-chat-form" onSubmit={handleSendChat}>
              <input
                className="mp-input"
                type="text"
                maxLength={140}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Say hi to everyone…"
              />
              <button type="submit" className="mp-icon-square" aria-label="Send message">
                <Send size={14} />
              </button>
            </form>
          </div>
        </>
      )}
    </aside>
  );
}
