import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CloudUpload,
  Download,
  Images,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PHOTO_BOOTH_POS } from '../config/worldLayout';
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

type FilterPreset = 'moonlit' | 'golden' | 'rose' | 'bw';
type CameraAnglePreset = 'couple' | 'tower' | 'wide';
type StickerPreset = 'none' | 'hearts' | 'newyear' | 'sparkles';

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
  { id: 'golden', label: 'Golden', css: 'sepia(0.24) saturate(1.28) brightness(1.06)' },
  { id: 'rose', label: 'Soft Rose', css: 'sepia(0.14) hue-rotate(-14deg) saturate(1.2) brightness(1.07)' },
  { id: 'bw', label: 'Vintage B&W', css: 'grayscale(0.95) contrast(1.15) brightness(1.05)' },
];

const ANGLE_OPTIONS: ReadonlyArray<{ id: CameraAnglePreset; label: string }> = [
  { id: 'couple', label: 'Couple Close' },
  { id: 'tower', label: 'Clock Tower' },
  { id: 'wide', label: 'Island Wide' },
];

const STICKER_OPTIONS: ReadonlyArray<{ id: StickerPreset; label: string }> = [
  { id: 'none', label: 'Clean' },
  { id: 'hearts', label: '💞 Hearts' },
  { id: 'newyear', label: '🎉 2027' },
  { id: 'sparkles', label: '✨ Glow' },
];

function compositePostcard(
  rawDataUrl: string,
  frame: PhotoFrameStyle,
  filterCss: string,
  sticker: StickerPreset,
  caption: string,
  players: string[],
): Promise<{ dataUrl: string; blob: Blob | null }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const targetW = 1120;
      const aspect = img.height / Math.max(1, img.width);
      const photoW = frame === 'polaroid' ? targetW - 84 : frame === 'film' ? targetW - 96 : targetW - 60;
      const photoH = Math.round(photoW * Math.min(0.75, Math.max(0.52, aspect)));
      const padTop = frame === 'postcard' ? 60 : 44;
      const padBottom = frame === 'polaroid' ? 174 : 144;
      const totalH = padTop + photoH + padBottom;

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, blob: null });
        return;
      }

      // Rich postcard background
      if (frame === 'polaroid') {
        ctx.fillStyle = '#fdf6e9';
      } else if (frame === 'film') {
        ctx.fillStyle = '#141724';
      } else {
        const g = ctx.createLinearGradient(0, 0, targetW, totalH);
        g.addColorStop(0, '#121f42');
        g.addColorStop(0.5, '#251e3f');
        g.addColorStop(1, '#312142');
        ctx.fillStyle = g;
      }
      ctx.fillRect(0, 0, targetW, totalH);

      // Decorative frame details
      if (frame === 'film') {
        ctx.fillStyle = '#e7dcc8';
        for (let y = 26; y < totalH - 20; y += 54) {
          ctx.fillRect(16, y, 18, 28);
          ctx.fillRect(targetW - 34, y, 18, 28);
        }
      } else if (frame === 'postcard') {
        ctx.strokeStyle = 'rgba(255, 224, 152, 0.58)';
        ctx.lineWidth = 3;
        ctx.strokeRect(18, 18, targetW - 36, totalH - 36);
        ctx.fillStyle = '#ffd98e';
        ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦  OUR LITTLE PARADISE  ✦', targetW / 2, 40);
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

      // Subtle vignette for cinematic warmth
      const vig = ctx.createRadialGradient(
        px + photoW / 2,
        py + photoH / 2,
        photoW * 0.25,
        px + photoW / 2,
        py + photoH / 2,
        photoW * 0.68,
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(8,10,24,0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(px, py, photoW, photoH);

      // Optional romantic sticker overlays stamped cleanly onto photo corners
      if (sticker === 'hearts') {
        ctx.font = '44px serif';
        ctx.textAlign = 'left';
        ctx.fillText('💞', px + 26, py + 62);
        ctx.textAlign = 'right';
        ctx.fillText('💗', px + photoW - 26, py + 62);
      } else if (sticker === 'newyear') {
        ctx.fillStyle = 'rgba(13, 21, 46, 0.72)';
        ctx.fillRect(px + photoW - 260, py + 22, 236, 48);
        ctx.strokeStyle = 'rgba(255, 218, 134, 0.78)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + photoW - 260, py + 22, 236, 48);
        ctx.fillStyle = '#ffe296';
        ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦  NEW YEAR 2027  ✦', px + photoW - 142, py + 53);
      } else if (sticker === 'sparkles') {
        ctx.font = '38px serif';
        ctx.textAlign = 'left';
        ctx.fillText('✨', px + 28, py + 58);
        ctx.textAlign = 'right';
        ctx.fillText('🌟', px + photoW - 28, py + photoH - 28);
      }

      // Caption, player names & date stamp
      const darkText = frame === 'polaroid';
      ctx.fillStyle = darkText ? '#272433' : '#fff6e4';
      ctx.font = 'italic 600 44px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        caption.trim() || (players.length > 1 ? `${players.join(' & ')} under the stars` : 'Our Little Paradise'),
        targetW / 2,
        py + photoH + 72,
      );

      const stamp = new Date().toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      ctx.fillStyle = darkText ? 'rgba(54, 48, 68, 0.72)' : 'rgba(255, 224, 158, 0.82)';
      ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
      const namesLine = players.length > 0 ? `${players.join(' & ')}  ·  ${stamp}` : stamp;
      ctx.fillText(namesLine, targetW / 2, py + photoH + 118);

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
  const [angle, setAngle] = useState<CameraAnglePreset>('couple');
  const [sticker, setSticker] = useState<StickerPreset>('hearts');
  const [zoomOffset, setZoomOffset] = useState(0);
  const [caption, setCaption] = useState('');
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob | null } | null>(null);
  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const [flashVisible, setFlashVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [gallery, setGallery] = useState<SavedIslandPhoto[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);

  // Reset stale preview when modal closes so reopening always shows the live viewfinder
  useEffect(() => {
    if (!isOpen) {
      setPreview(null);
      setStatusMsg('');
    }
  }, [isOpen]);

  // Live viewfinder camera framing without obscuring the 3D scene!
  useEffect(() => {
    if (!isOpen || tab !== 'booth' || preview) {
      inputState.photoBoothActive = false;
      inputState.coupleFrameTarget = null;
      return;
    }

    inputState.photoBoothActive = true;
    const partner = mp.remotes[0]?.state;
    const partnerNear =
      partner !== undefined && Math.hypot(playerTransform.x - partner.x, playerTransform.z - partner.z) < 8.5;
    const mx = partnerNear ? (playerTransform.x + partner.x) * 0.5 : playerTransform.x;
    const my = partnerNear ? Math.max(playerTransform.y, partner.y) : playerTransform.y;
    const mz = partnerNear ? (playerTransform.z + partner.z) * 0.5 : playerTransform.z;
    const sep = partnerNear ? Math.hypot(playerTransform.x - partner.x, playerTransform.z - partner.z) : 0;

    // Aim camera straight at the front of the character's face (local +Z -> world (sin(rotY), cos(rotY))).
    // At the Photo Booth kiosk, pose facing outward toward the tripod lens with the backdrop behind.
    const boothDist = Math.hypot(
      playerTransform.x - PHOTO_BOOTH_POS.x,
      playerTransform.z - PHOTO_BOOTH_POS.z,
    );
    let frontYaw = playerTransform.rotY;
    const isAtKiosk = !playerTransform.isSitting && boothDist < 4.5;
    if (isAtKiosk) {
      frontYaw = PHOTO_BOOTH_POS.rotY;
    } else if (partnerNear) {
      const sx = Math.sin(playerTransform.rotY) + Math.sin(partner.rotY);
      const cz = Math.cos(playerTransform.rotY) + Math.cos(partner.rotY);
      if (Math.hypot(sx, cz) > 0.25) {
        frontYaw = Math.atan2(sx, cz);
      }
    }
    const sitDrop = playerTransform.isSitting ? 0.25 : 0;

    if (angle === 'couple') {
      if (isAtKiosk) {
        // Stay inside the red-carpet tripod line so the promenade lamp post stays behind the lens
        inputState.coupleFrameTarget = {
          x: mx,
          y: my,
          z: mz,
          distance: Math.min(8.5, Math.max(1.9, sep * 0.45 + 2.15 + zoomOffset * 0.5)),
          yaw: frontYaw,
          targetOffsetY: 1.48,
          camOffsetY: 1.62,
        };
      } else {
        inputState.coupleFrameTarget = {
          x: mx,
          y: my,
          z: mz,
          distance: Math.min(12.5, Math.max(2.6, sep * 1.25 + 3.15 + zoomOffset)),
          yaw: frontYaw,
          targetOffsetY: 1.26 - sitDrop,
          camOffsetY: 1.68 - sitDrop,
        };
      }
    } else if (angle === 'tower') {
      inputState.coupleFrameTarget = {
        x: mx * 0.65,
        y: my,
        z: mz * 0.65,
        distance: Math.max(8.5, 16.5 + zoomOffset),
        yaw: frontYaw,
        targetOffsetY: 1.85 - sitDrop,
        camOffsetY: 2.35 - sitDrop,
      };
    } else {
      inputState.coupleFrameTarget = {
        x: 2.0,
        y: 3.2,
        z: 3.0,
        distance: Math.max(24, 36 + zoomOffset * 1.8),
        yaw: 0.36,
      };
    }

    return () => {
      inputState.photoBoothActive = false;
      inputState.coupleFrameTarget = null;
    };
  }, [isOpen, tab, preview, angle, zoomOffset, mp.remotes]);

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
    const result = await compositePostcard(raw, frame, activeFilter, sticker, caption, names.slice(0, 4));
    setPreview(result);
    setStatusMsg('');
  }, [caption, filter, frame, sticker, mp.playerName, mp.remotes]);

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

  const showGlobalCountdown = countdownNum !== null;
  if (!isOpen && !showGlobalCountdown && !flashVisible) return null;

  const isLiveViewfinder = isOpen && tab === 'booth' && !preview;

  return (
    <>
      {flashVisible && <div className="photo-flash" aria-hidden="true" />}

      {showGlobalCountdown && (
        <div className="photo-countdown-overlay" role="status" aria-live="assertive">
          <div className="photo-countdown-circle">{countdownNum}</div>
          <p>Smile together!</p>
        </div>
      )}

      {/* Clean full-scene Live Viewfinder Dock so players can SEE themselves while framing! */}
      {isLiveViewfinder && (
        <div className="pb-viewfinder-layer" role="dialog" aria-label="Couple Photo Booth Viewfinder">
          <div className="pb-brackets" aria-hidden="true">
            <span className="pb-bracket tl" />
            <span className="pb-bracket tr" />
            <span className="pb-bracket bl" />
            <span className="pb-bracket br" />
          </div>

          <div className="pb-dock">
            <div className="mp-header">
              <div className="mp-header-title">
                <Camera size={16} />
                <span>Couple Photo Booth</span>
              </div>
              <div className="pb-dock-top-actions">
                <button type="button" className="pb-chip" onClick={() => setTab('gallery')}>
                  <Images size={13} />
                  <span>Gallery</span>
                </button>
                <button type="button" className="mp-close-btn" onClick={onClose} aria-label="Close photo booth">
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="pb-dock-rows">
              <div className="pb-chip-group">
                <span className="pb-mini-label">Angle</span>
                <div className="pb-chip-row">
                  {ANGLE_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`pb-chip ${angle === o.id ? 'is-active' : ''}`}
                      onClick={() => setAngle(o.id)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pb-chip-group">
                <span className="pb-mini-label">Zoom</span>
                <input
                  type="range"
                  min={-2.5}
                  max={6}
                  step={0.2}
                  value={zoomOffset}
                  onChange={(e) => setZoomOffset(Number(e.target.value))}
                  className="pb-zoom-slider"
                  aria-label="Camera zoom"
                />
              </div>

              <div className="pb-chip-group">
                <span className="pb-mini-label">Frame</span>
                <div className="pb-chip-row">
                  {FRAME_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`pb-chip ${frame === o.id ? 'is-active' : ''}`}
                      onClick={() => setFrame(o.id)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pb-chip-group">
                <span className="pb-mini-label">Mood</span>
                <div className="pb-chip-row">
                  {FILTER_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`pb-chip ${filter === o.id ? 'is-active' : ''}`}
                      onClick={() => setFilter(o.id)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pb-chip-group">
                <span className="pb-mini-label">Stamp</span>
                <div className="pb-chip-row">
                  {STICKER_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`pb-chip ${sticker === o.id ? 'is-active' : ''}`}
                      onClick={() => setSticker(o.id)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pb-dock-footer">
              <input
                className="mp-input"
                maxLength={80}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={
                  mp.remotes.length > 0
                    ? `${mp.playerName} & ${mp.remotes[0].state.name} · New Year Night`
                    : 'Write a keepsake caption…'
                }
              />
              <button type="button" className="mp-btn-secondary pb-snap-btn" onClick={() => void snapNow()}>
                <Camera size={15} />
                <span>Snap</span>
              </button>
              <button type="button" className="mp-btn-primary pb-snap-btn" onClick={mp.triggerPhotoCountdown}>
                <Sparkles size={15} />
                <span>{mp.remotes.length > 0 ? '3-2-1 Together!' : '3-2-1'}</span>
              </button>
            </div>
            {statusMsg && <p className="mp-status-note">{statusMsg}</p>}
          </div>
        </div>
      )}

      {/* Centered Postcard Preview or Shared Gallery Modal */}
      {isOpen && !isLiveViewfinder && (
        <div className="pb-overlay" role="dialog" aria-label="Island Photo Booth">
          <div className="pb-modal">
            <div className="mp-header">
              <div className="mp-header-title">
                <Camera size={17} />
                <span>{tab === 'gallery' ? 'Shared Gallery' : 'Your Postcard Keepsake'}</span>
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
                <span>Photo Booth</span>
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

            {tab === 'booth' && preview ? (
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
