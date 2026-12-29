import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CloudUpload,
  Download,
  Images,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { MultiplayerController } from '../multiplayer/useMultiplayer';
import {
  deleteIslandPhoto,
  listIslandPhotos,
  uploadIslandPhoto,
  type PhotoFrameStyle,
  type SavedIslandPhoto,
} from '../systems/photoGalleryService';
import type { AuthState } from '../systems/useAuth';
import { canvasCaptureBridge, inputState, playerTransform } from './useInputStore';

type FilterPreset = 'moonlit' | 'golden' | 'rose';

interface PhotoBoothModalProps {
  isOpen: boolean;
  onClose: () => void;
  mp: MultiplayerController;
  auth: AuthState;
  onOpenAccount: () => void;
}

const FRAME_OPTIONS: ReadonlyArray<{ id: PhotoFrameStyle; label: string }> = [
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'postcard', label: 'Starlight' },
  { id: 'film', label: 'Film Strip' },
];

const FILTER_OPTIONS: ReadonlyArray<{ id: FilterPreset; label: string; css: string }> = [
  { id: 'moonlit', label: 'Moonlit', css: 'contrast(1.06) saturate(1.1)' },
  { id: 'golden', label: 'Golden Glow', css: 'sepia(0.24) saturate(1.25) brightness(1.05)' },
  { id: 'rose', label: 'Soft Rose', css: 'sepia(0.14) hue-rotate(-14deg) saturate(1.18) brightness(1.06)' },
];

function compositePostcard(
  rawDataUrl: string,
  frame: PhotoFrameStyle,
  filterCss: string,
  caption: string,
  players: string[],
): Promise<{ dataUrl: string; blob: Blob | null }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const targetW = 1080;
      const aspect = img.height / Math.max(1, img.width);
      const photoW = frame === 'polaroid' ? targetW - 84 : frame === 'film' ? targetW - 96 : targetW - 60;
      const photoH = Math.round(photoW * Math.min(0.75, Math.max(0.52, aspect)));
      const padTop = frame === 'postcard' ? 56 : 44;
      const padBottom = frame === 'polaroid' ? 168 : 138;
      const totalH = padTop + photoH + padBottom;

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, blob: null });
        return;
      }

      // Frame background
      if (frame === 'polaroid') {
        ctx.fillStyle = '#fdf6e9';
      } else if (frame === 'film') {
        ctx.fillStyle = '#141724';
      } else {
        const g = ctx.createLinearGradient(0, 0, targetW, totalH);
        g.addColorStop(0, '#132145');
        g.addColorStop(1, '#2a2242');
        ctx.fillStyle = g;
      }
      ctx.fillRect(0, 0, targetW, totalH);

      // Decorative film sprockets or postcard border
      if (frame === 'film') {
        ctx.fillStyle = '#e7dcc8';
        for (let y = 26; y < totalH - 20; y += 54) {
          ctx.fillRect(16, y, 18, 28);
          ctx.fillRect(targetW - 34, y, 18, 28);
        }
      } else if (frame === 'postcard') {
        ctx.strokeStyle = 'rgba(255, 224, 152, 0.55)';
        ctx.lineWidth = 3;
        ctx.strokeRect(18, 18, targetW - 36, totalH - 36);
        ctx.fillStyle = '#ffd98e';
        ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦  OUR LITTLE PARADISE  ✦', targetW / 2, 38);
      }

      // Draw filtered 3D snapshot centered-crop
      const px = (targetW - photoW) / 2;
      const py = padTop;
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, photoW, photoH);
      ctx.clip();
      ctx.filter = filterCss;

      const scale = Math.max(photoW / img.width, photoH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, px + (photoW - dw) / 2, py + (photoH - dh) / 2, dw, dh);
      ctx.restore();

      // Caption, player names & date stamp
      const darkText = frame === 'polaroid';
      ctx.fillStyle = darkText ? '#272433' : '#fff6e4';
      ctx.font = 'italic 600 42px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        caption.trim() || (players.length > 1 ? `${players.join(' & ')} under the stars` : 'Our Little Paradise'),
        targetW / 2,
        py + photoH + 68,
      );

      const stamp = new Date().toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      ctx.fillStyle = darkText ? 'rgba(54, 48, 68, 0.72)' : 'rgba(255, 224, 158, 0.8)';
      ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
      const namesLine = players.length > 0 ? `${players.join(' & ')}  ·  ${stamp}` : stamp;
      ctx.fillText(namesLine, targetW / 2, py + photoH + 114);

      const dataUrl = canvas.toDataURL('image/png');
      canvas.toBlob((blob) => resolve({ dataUrl, blob }), 'image/png');
    };
    img.onerror = () => resolve({ dataUrl: rawDataUrl, blob: null });
    img.src = rawDataUrl;
  });
}

export function PhotoBoothModal({
  isOpen,
  onClose,
  mp,
  auth,
  onOpenAccount,
}: PhotoBoothModalProps): React.ReactElement | null {
  const [tab, setTab] = useState<'booth' | 'gallery'>('booth');
  const [frame, setFrame] = useState<PhotoFrameStyle>('polaroid');
  const [filter, setFilter] = useState<FilterPreset>('moonlit');
  const [caption, setCaption] = useState('');
  const [coupleFraming, setCoupleFraming] = useState(true);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob | null } | null>(null);
  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const [flashVisible, setFlashVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [gallery, setGallery] = useState<SavedIslandPhoto[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);

  // Sync camera framing smoothly toward both avatars when Photo Booth is open
  useEffect(() => {
    if (!isOpen || tab !== 'booth') {
      inputState.photoBoothActive = false;
      inputState.coupleFrameTarget = null;
      return;
    }

    inputState.photoBoothActive = true;
    const partner = mp.remotes[0]?.state;
    if (coupleFraming && partner) {
      const mx = (playerTransform.x + partner.x) * 0.5;
      const my = Math.max(playerTransform.y, partner.y);
      const mz = (playerTransform.z + partner.z) * 0.5;
      const sep = Math.hypot(playerTransform.x - partner.x, playerTransform.z - partner.z);
      inputState.coupleFrameTarget = {
        x: mx,
        y: my,
        z: mz,
        distance: Math.min(11.5, Math.max(5.8, sep * 1.45 + 4.4)),
        yaw: 0.08,
      };
    } else if (coupleFraming) {
      inputState.coupleFrameTarget = {
        x: playerTransform.x,
        y: playerTransform.y,
        z: playerTransform.z,
        distance: 6.4,
        yaw: 0.14,
      };
    } else {
      inputState.coupleFrameTarget = null;
    }

    return () => {
      inputState.photoBoothActive = false;
      inputState.coupleFrameTarget = null;
    };
  }, [isOpen, tab, coupleFraming, mp.remotes]);

  const snapNow = useCallback(async () => {
    const raw = canvasCaptureBridge.captureDataUrl?.();
    if (!raw) {
      setStatusMsg('Could not capture 3D frame — please try again.');
      return;
    }
    setFlashVisible(true);
    window.setTimeout(() => setFlashVisible(false), 260);

    const activeFilter = FILTER_OPTIONS.find((f) => f.id === filter)?.css ?? 'none';
    const names = [mp.playerName || 'Traveler', ...mp.remotes.map((r) => r.state.name)];
    const result = await compositePostcard(raw, frame, activeFilter, caption, names.slice(0, 4));
    setPreview(result);
    setStatusMsg('');
  }, [caption, filter, frame, mp.playerName, mp.remotes]);

  // Listen for synced 3-2-1 countdown triggered by either player!
  useEffect(() => {
    if (!mp.photoCountdownTarget) {
      setCountdownNum(null);
      return;
    }

    const tick = () => {
      const remaining = Math.ceil((mp.photoCountdownTarget! - Date.now()) / 1000);
      if (remaining <= 0) {
        setCountdownNum(null);
        mp.clearPhotoCountdown();
        void snapNow();
        return false;
      }
      setCountdownNum(remaining);
      return true;
    };

    if (!tick()) return;
    const id = window.setInterval(() => {
      if (!tick()) window.clearInterval(id);
    }, 180);
    return () => window.clearInterval(id);
  }, [mp.photoCountdownTarget, mp.clearPhotoCountdown, snapNow]);

  const loadGallery = useCallback(async () => {
    setGalleryLoading(true);
    const res = await listIslandPhotos();
    setGalleryLoading(false);
    if (res.ok) {
      setGallery(res.photos);
      setStatusMsg('');
    } else {
      setStatusMsg(res.error);
    }
  }, []);

  useEffect(() => {
    if (isOpen && tab === 'gallery' && auth.user) {
      void loadGallery();
    }
  }, [isOpen, tab, auth.user, loadGallery]);

  const handleDownload = () => {
    if (!preview) return;
    const a = document.createElement('a');
    a.href = preview.dataUrl;
    a.download = `our-little-paradise-${Date.now()}.png`;
    a.click();
  };

  const handleSaveCloud = async () => {
    if (!preview?.blob) return;
    if (!auth.user) {
      onOpenAccount();
      return;
    }
    setSaving(true);
    setStatusMsg('');
    const players = [mp.playerName || 'Traveler', ...mp.remotes.map((r) => r.state.name)];
    const res = await uploadIslandPhoto({
      blob: preview.blob,
      roomCode: mp.status === 'connected' ? mp.roomCode : 'SOLO',
      caption,
      players,
      frameStyle: frame,
      isShared: true,
    });
    setSaving(false);
    if (res.ok) {
      setStatusMsg('Saved to your shared Supabase gallery!');
      setGallery((prev) => [res.photo, ...prev]);
    } else {
      setStatusMsg(res.error);
    }
  };

  const handleDelete = async (photo: SavedIslandPhoto) => {
    const res = await deleteIslandPhoto(photo);
    if (res.ok) {
      setGallery((prev) => prev.filter((p) => p.id !== photo.id));
    } else {
      setStatusMsg(res.error ?? 'Could not delete photo.');
    }
  };

  // Show synced countdown overlay globally even if partner didn't open the modal yet
  const showGlobalCountdown = countdownNum !== null;
  if (!isOpen && !showGlobalCountdown && !flashVisible) return null;

  return (
    <>
      {flashVisible && <div className="photo-flash" aria-hidden="true" />}

      {showGlobalCountdown && (
        <div className="photo-countdown-overlay" role="status" aria-live="assertive">
          <div className="photo-countdown-circle">{countdownNum}</div>
          <p>Smile together!</p>
        </div>
      )}

      {isOpen && (
        <div className="pb-overlay" role="dialog" aria-label="Island Photo Booth">
          <div className="pb-modal">
            <div className="mp-header">
              <div className="mp-header-title">
                <Camera size={17} />
                <span>Couple Photo Booth</span>
              </div>
              <button type="button" className="mp-close-btn" onClick={onClose} aria-label="Close photo booth">
                <X size={16} />
              </button>
            </div>

            <div className="pb-tabs">
              <button
                type="button"
                className={`pb-tab ${tab === 'booth' ? 'is-active' : ''}`}
                onClick={() => setTab('booth')}
              >
                <Camera size={14} />
                <span>Take Photo</span>
              </button>
              <button
                type="button"
                className={`pb-tab ${tab === 'gallery' ? 'is-active' : ''}`}
                onClick={() => setTab('gallery')}
              >
                <Images size={14} />
                <span>Shared Gallery</span>
              </button>
            </div>

            {tab === 'booth' ? (
              <div className="pb-body">
                {preview ? (
                  <div className="pb-preview-wrap">
                    <img src={preview.dataUrl} alt="Captured postcard preview" className="pb-preview-img" />
                    <div className="pb-action-row">
                      <button type="button" className="mp-btn-secondary" onClick={() => setPreview(null)}>
                        Retake
                      </button>
                      <button type="button" className="mp-btn-primary" onClick={handleDownload}>
                        <Download size={14} />
                        <span>Download PNG</span>
                      </button>
                      <button
                        type="button"
                        className="mp-btn-primary"
                        disabled={saving}
                        onClick={() => void handleSaveCloud()}
                      >
                        <CloudUpload size={14} />
                        <span>{saving ? 'Saving…' : auth.user ? 'Save to Gallery' : 'Sign in to Save'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="pb-controls-grid">
                      <div className="mp-section">
                        <span className="mp-label">Frame Style</span>
                        <div className="pb-chip-row">
                          {FRAME_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`pb-chip ${frame === opt.id ? 'is-active' : ''}`}
                              onClick={() => setFrame(opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mp-section">
                        <span className="mp-label">Mood Filter</span>
                        <div className="pb-chip-row">
                          {FILTER_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`pb-chip ${filter === opt.id ? 'is-active' : ''}`}
                              onClick={() => setFilter(opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="mp-section">
                      <label className="mp-label" htmlFor="pb-caption">
                        Memory Caption
                      </label>
                      <input
                        id="pb-caption"
                        className="mp-input"
                        maxLength={80}
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        placeholder={
                          mp.remotes.length > 0
                            ? `${mp.playerName} & ${mp.remotes[0].state.name} · New Year Night`
                            : 'Under the moonlit palms…'
                        }
                      />
                    </div>

                    <label className="pb-toggle-row">
                      <input
                        type="checkbox"
                        checked={coupleFraming}
                        onChange={(e) => setCoupleFraming(e.target.checked)}
                      />
                      <Users size={14} />
                      <span>Auto-frame {mp.remotes.length > 0 ? 'both players together' : 'portrait view'}</span>
                    </label>

                    <div className="pb-action-row">
                      <button type="button" className="mp-btn-secondary" onClick={() => void snapNow()}>
                        <Camera size={14} />
                        <span>Snap Now</span>
                      </button>
                      <button
                        type="button"
                        className="mp-btn-primary"
                        onClick={mp.triggerPhotoCountdown}
                      >
                        <Sparkles size={14} />
                        <span>{mp.remotes.length > 0 ? '3-2-1 Together!' : '3-2-1 Timer'}</span>
                      </button>
                    </div>
                  </>
                )}

                {statusMsg && <p className="mp-status-note">{statusMsg}</p>}
              </div>
            ) : (
              <div className="pb-gallery-body">
                {!auth.user ? (
                  <div className="pb-empty-state">
                    <p>Sign in with your Supabase account to view and save shared couple photos across devices.</p>
                    <button type="button" className="mp-btn-primary" onClick={onOpenAccount}>
                      Open Account Sign-In
                    </button>
                  </div>
                ) : galleryLoading ? (
                  <p className="mp-empty-hint">Loading island memories…</p>
                ) : gallery.length === 0 ? (
                  <p className="mp-empty-hint">No saved photos yet — snap your first memory together!</p>
                ) : (
                  <div className="pb-gallery-grid">
                    {gallery.map((item) => (
                      <figure key={item.id} className="pb-gallery-card">
                        {item.signedUrl ? (
                          <img src={item.signedUrl} alt={item.caption || 'Island memory'} />
                        ) : (
                          <div className="pb-gallery-placeholder">Loading…</div>
                        )}
                        <figcaption>
                          <span>{item.caption || item.players.join(' & ') || 'Island Snapshot'}</span>
                          <div className="pb-card-actions">
                            {item.signedUrl && (
                              <a
                                href={item.signedUrl}
                                download={`island-${item.id}.png`}
                                target="_blank"
                                rel="noreferrer"
                                aria-label="Download saved photo"
                              >
                                <Download size={13} />
                              </a>
                            )}
                            {auth.user?.id === item.owner_id && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(item)}
                                aria-label="Delete photo"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                )}
                {statusMsg && <p className="mp-status-note is-error">{statusMsg}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
