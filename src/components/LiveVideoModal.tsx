import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Bell,
  BellRing,
  Calendar,
  Camera,
  CameraOff,
  CheckCheck,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Edit3,
  Flag,
  Heart,
  History,
  ImagePlus,
  ListMusic,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Music,
  Pause,
  Pin,
  PinOff,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  SwitchCamera,
  Tag,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X
} from 'lucide-react';
import { SellerInfo } from '../types/gecko';
import {
  BreederLivePlaylist,
  LiveActivityLog,
  LiveAudioPresetId,
  LiveAudioQualityTier,
  LiveAudioSettings,
  LiveFaceFilterId,
  LiveGuestParticipant,
  LiveGuestRequest,
  LiveLifecycleStatus,
  LiveMusicTrack,
  LivePerformanceTier,
  LiveRecording,
  LiveScheduleViewItem,
  LiveScheduledGuestInvite,
  LiveStreamComment,
  LiveStreamSession,
  LiveUserBlock,
  LiveUserNotification
} from '../types/live';
import { AppLanguage, getSavedLanguage } from '../utils/autoTranslate';
import {
  LIVE_FACE_FILTER_PRESETS,
  LiveFaceFilterProcessor
} from '../utils/liveFaceFilter';
import {
  DEFAULT_LIVE_AUDIO_SETTINGS,
  LIVE_AUDIO_PRESETS,
  LiveAudioMixer
} from '../utils/liveAudioMixer';
import {
  detectDevicePerformanceProfile,
  LivePerformanceMonitor,
  PerformanceTelemetry
} from '../utils/livePerformanceMonitor';

interface LiveVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentBreeder?: SellerInfo | null;
  appLanguage?: AppLanguage;
  externalAdminToken?: string | null;
}

interface FloatingHeart {
  id: string;
  offsetX: number;
}

type ModalViewMode = 'lobby' | 'setup' | 'broadcast' | 'watch';
type TransportStatus = 'idle' | 'connecting' | 'webrtc' | 'relay' | 'reconnecting' | 'failed';

const RTC_CONFIGURATION: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ],
  iceCandidatePoolSize: 4
};

function createViewerSessionId(): string {
  const key = 'geckohub_live_viewer_sid_v1';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && existing.trim()) return existing;
    const next = `vs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(key, next);
    return next;
  } catch {
    return `vs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Gagal membaca buffer video.'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedRecorderMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8',
    'video/webm'
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {}
  }
  return null;
}

interface LiveRecordingViewItem extends LiveRecording {
  isOwner?: boolean;
  canDownload?: boolean;
}

const LIVE_OWNER_TOKENS_STORAGE_KEY = 'geckohub_live_owner_tokens_v1';
const LIVE_SUBSCRIBER_ID_STORAGE_KEY = 'geckohub_live_subscriber_id_v1';
const LIVE_SCHEDULE_TOKENS_STORAGE_KEY = 'geckohub_live_schedule_owner_tokens_v1';
const LIVE_ACTIVE_HOST_SESSION_KEY = 'geckohub_active_live_host_session_v1';
const LIVE_AUDIO_SETTINGS_STORAGE_KEY = 'geckohub_live_audio_settings_v1';

function loadSavedLiveAudioSettings(): LiveAudioSettings {
  try {
    const raw = localStorage.getItem(LIVE_AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LIVE_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_LIVE_AUDIO_SETTINGS };
    const merged: LiveAudioSettings = {
      ...DEFAULT_LIVE_AUDIO_SETTINGS,
      ...parsed
    };
    if (merged.preset === 'balanced') {
      merged.preset = 'normal';
    }
    merged.micVolumePercent = Math.max(0, Math.min(200, Number(merged.micVolumePercent) || 0));
    merged.musicVolumePercent = Math.max(0, Math.min(200, Number(merged.musicVolumePercent) || 0));
    return merged;
  } catch {
    return { ...DEFAULT_LIVE_AUDIO_SETTINGS };
  }
}

function saveLiveAudioSettings(settings: LiveAudioSettings): void {
  try {
    localStorage.setItem(LIVE_AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

const SHOW_LIVE_SCHEDULE_TAB = false;
const SHOW_LIVE_BROADCAST_BUTTON = false;
const SHOW_CREATE_SCHEDULE_BUTTON = false;

const EXCLUDED_LIVE_BREEDER_NAMES = new Set([
  'hq geckohub indonesia',
  'java morph breeder',
  'bandung gecko hub',
  'bali fattail lab',
  'nusantara cresties studio',
  'geckomania_surabaya',
  'reptile_kediri',
  'breeder_jogja',
  'kolektor_gecko',
  'jamet reptile',
  'ss',
  'epimorphs cg',
  'epimorphs',
  'xenix gecko',
  'xenix',
  'shinta.',
  'shinta',
  'geckohub.id',
  'geckohubid',
  'brandon gecko',
  'ceno gecko',
  'ryan gecko',
  'tester',
  'ulbam gecko',
  'xero gecko'
]);

interface BreederDirectoryEntry {
  id: string;
  name: string;
  farmName: string;
  uniqueCode?: string;
  avatar?: string;
}

interface StoredActiveHostSession {
  streamId: string;
  hostSecret: string;
  title: string;
  startedAt: string;
  scheduleId?: string;
  savedAt: string;
}

function getOrCreateSubscriberId(): string {
  try {
    const existing = localStorage.getItem(LIVE_SUBSCRIBER_ID_STORAGE_KEY);
    if (existing && existing.trim()) return existing.trim();
    const next = `lsub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LIVE_SUBSCRIBER_ID_STORAGE_KEY, next);
    return next;
  } catch {
    return `lsub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function loadSavedOwnerTokens(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LIVE_OWNER_TOKENS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

function saveLiveOwnerToken(streamId: string, token: string): void {
  if (!streamId || !token) return;
  try {
    const current = loadSavedOwnerTokens();
    current[streamId] = token;
    const entries = Object.entries(current).slice(-25);
    localStorage.setItem(LIVE_OWNER_TOKENS_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {}
}

function loadSavedScheduleOwnerTokens(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LIVE_SCHEDULE_TOKENS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

function saveScheduleOwnerToken(scheduleId: string, token: string): void {
  if (!scheduleId || !token) return;
  try {
    const current = loadSavedScheduleOwnerTokens();
    current[scheduleId] = token;
    const entries = Object.entries(current).slice(-35);
    localStorage.setItem(
      LIVE_SCHEDULE_TOKENS_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {}
}

function saveActiveHostSessionToStorage(session: StoredActiveHostSession): void {
  try {
    localStorage.setItem(LIVE_ACTIVE_HOST_SESSION_KEY, JSON.stringify(session));
  } catch {}
}

function loadActiveHostSessionFromStorage(): StoredActiveHostSession | null {
  try {
    const raw = localStorage.getItem(LIVE_ACTIVE_HOST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredActiveHostSession;
    if (!parsed?.streamId || !parsed?.hostSecret) return null;
    return parsed;
  } catch {
    return null;
  }
}

function clearActiveHostSessionStorage(): void {
  try {
    localStorage.removeItem(LIVE_ACTIVE_HOST_SESSION_KEY);
  } catch {}
}

function getDefaultWibScheduleInputs(minutesAhead = 60): { dateWib: string; timeWib: string } {
  const target = new Date(Date.now() + minutesAhead * 60 * 1000);
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(target);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    return {
      dateWib: `${get('year')}-${get('month')}-${get('day')}`,
      timeWib: `${get('hour')}:${get('minute')}`
    };
  } catch {
    return { dateWib: target.toISOString().slice(0, 10), timeWib: '20:00' };
  }
}

function formatWibDateTimeDisplay(iso: string, isEn: boolean): string {
  try {
    const formatted = new Intl.DateTimeFormat(isEn ? 'en-US' : 'id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date(iso));
    return `${formatted} WIB`;
  } catch {
    return iso;
  }
}

function formatCountdownToWib(iso: string, isEn: boolean): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs)) return '';
  if (diffMs <= 0) return isEn ? 'Schedule time reached' : 'Waktu jadwal tiba';
  const totalMins = Math.ceil(diffMs / 60000);
  if (totalMins < 60) {
    return isEn ? `Starts in ${totalMins}m` : `Mulai ${totalMins} menit lagi`;
  }
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs < 24) {
    return isEn
      ? `Starts in ${hrs}h ${mins}m`
      : `Mulai ${hrs} jam ${mins > 0 ? `${mins} mnt ` : ''}lagi`;
  }
  const days = Math.floor(hrs / 24);
  return isEn ? `Starts in ${days}d` : `Mulai ${days} hari lagi`;
}

const LIVE_STATUS_META: Record<
  LiveLifecycleStatus,
  { labelId: string; labelEn: string; badgeClass: string; dotClass: string }
> = {
  terjadwal: {
    labelId: 'Terjadwal',
    labelEn: 'Scheduled',
    badgeClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
    dotClass: 'bg-emerald-400'
  },
  menunggu_host: {
    labelId: 'Menunggu Host',
    labelEn: 'Waiting Host',
    badgeClass: 'bg-amber-500/15 border-amber-500/45 text-amber-300',
    dotClass: 'bg-amber-400 animate-pulse'
  },
  sedang_berlangsung: {
    labelId: 'Sedang Berlangsung',
    labelEn: 'Live Now',
    badgeClass: 'bg-rose-500/20 border-rose-500/45 text-rose-300',
    dotClass: 'bg-rose-500 animate-pulse'
  },
  dijeda: {
    labelId: 'Dijeda',
    labelEn: 'Paused',
    badgeClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
    dotClass: 'bg-amber-400'
  },
  dilanjutkan: {
    labelId: 'Dilanjutkan',
    labelEn: 'Resumed',
    badgeClass: 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300',
    dotClass: 'bg-emerald-400 animate-pulse'
  },
  selesai: {
    labelId: 'Selesai',
    labelEn: 'Ended',
    badgeClass: 'bg-neutral-800 border-neutral-700 text-neutral-300',
    dotClass: 'bg-neutral-400'
  },
  dibatalkan: {
    labelId: 'Dibatalkan',
    labelEn: 'Cancelled',
    badgeClass: 'bg-rose-950/60 border-rose-700/50 text-rose-400',
    dotClass: 'bg-rose-500'
  }
};

function pickArchiveRecorderMimeType(): { mimeType: string; ext: 'webm' | 'mp4' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: Array<{ mimeType: string; ext: 'webm' | 'mp4' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' }
  ];
  for (const item of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(item.mimeType)) return item;
    } catch {}
  }
  return null;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatRecordingTimestamp(iso: string, isEn: boolean): string {
  try {
    return new Intl.DateTimeFormat(isEn ? 'en-US' : 'id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDuration(secondsTotal: number): string {
  const mins = Math.floor(secondsTotal / 60);
  const secs = secondsTotal % 60;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

async function applyVideoSenderBitrateLimit(
  pc: RTCPeerConnection,
  isLowEnd: boolean
): Promise<void> {
  const maxBitrate = isLowEnd ? 450_000 : 750_000;
  const maxFramerate = isLowEnd ? 20 : 24;
  for (const sender of pc.getSenders()) {
    if (sender.track?.kind !== 'video' || typeof sender.getParameters !== 'function') continue;
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate = maxBitrate;
      params.encodings[0].maxFramerate = maxFramerate;
      if ('degradationPreference' in params) {
        (params as any).degradationPreference = 'maintain-framerate';
      }
      await sender.setParameters(params);
    } catch {
      // Ignore browsers that restrict sender parameter overrides
    }
  }
}

interface GuestVideoTileProps {
  guest: LiveGuestParticipant;
  stream: MediaStream | null;
  muted: boolean;
  mirror?: boolean;
  isLocalSelf: boolean;
  canHostRemove: boolean;
  onRemove?: () => void;
  isEn: boolean;
}

const GuestVideoTile: React.FC<GuestVideoTileProps> = ({
  guest,
  stream,
  muted,
  mirror,
  isLocalSelf,
  canHostRemove,
  onRemove,
  isEn
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = muted;
    if (stream) {
      void el.play().catch(() => {});
    }
  }, [stream, muted, guest.cameraEnabled]);

  const displayName = guest.farmName || guest.userName;

  return (
    <div className="relative w-full h-full min-h-[170px] sm:min-h-[205px] rounded-xl bg-neutral-950 border border-neutral-800 overflow-hidden flex items-center justify-center">
      <video
        ref={videoRef}
        playsInline
        autoPlay
        muted={muted}
        onLoadedMetadata={() => {
          void videoRef.current?.play().catch(() => {});
        }}
        className={`w-full h-full object-cover ${mirror ? 'scale-x-[-1]' : ''} ${
          !stream || !guest.cameraEnabled ? 'hidden' : ''
        }`}
      />
      {(!stream || !guest.cameraEnabled) && (
        <div className="text-center space-y-1.5 p-3">
          <CameraOff className="w-6 h-6 text-neutral-500 mx-auto" />
          <p className="text-[11px] text-neutral-400">
            {!guest.cameraEnabled
              ? isEn
                ? 'Camera is turned off'
                : 'Kamera dimatikan'
              : isEn
              ? 'Connecting guest video...'
              : 'Menghubungkan kamera tamu...'}
          </p>
        </div>
      )}

      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5 pointer-events-none z-10">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/80 border border-white/15 text-[10px] font-bold text-white max-w-[78%] truncate">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span className="truncate">
            Guest - {displayName}
            {isLocalSelf ? (isEn ? ' (You)' : ' (Anda)') : ''}
          </span>
          {!guest.micEnabled && <MicOff className="w-3 h-3 text-rose-400 shrink-0" />}
        </span>

        {canHostRemove && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="pointer-events-auto px-2 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-[10px] font-extrabold cursor-pointer shrink-0"
          >
            {isEn ? 'Remove' : 'Turunkan'}
          </button>
        )}
      </div>
    </div>
  );
};

export const LiveVideoModal: React.FC<LiveVideoModalProps> = ({
  isOpen,
  onClose,
  currentBreeder,
  appLanguage,
  externalAdminToken = null
}) => {
  const lang: AppLanguage = appLanguage ?? getSavedLanguage();
  const isEn = lang === 'en';

  const viewerSessionId = useMemo(() => createViewerSessionId(), []);
  const liveSubscriberId = useMemo(() => getOrCreateSubscriberId(), []);
  const breederIdentity = useMemo(
    () =>
      currentBreeder?.uniqueCode ||
      currentBreeder?.phone ||
      currentBreeder?.farmName ||
      currentBreeder?.name ||
      '',
    [currentBreeder?.farmName, currentBreeder?.name, currentBreeder?.phone, currentBreeder?.uniqueCode]
  );
  const [viewMode, setViewMode] = useState<ModalViewMode>('lobby');
  const [wsConnected, setWsConnected] = useState(false);
  const [signalSpeedKbps, setSignalSpeedKbps] = useState(0);

  // Lobby state
  const [lobbyTab, setLobbyTab] = useState<'active' | 'schedules' | 'history'>('active');
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [isLoadingLobby, setIsLoadingLobby] = useState(false);

  // Live Schedules, Reminders, Notifications & Activity Logs state
  const [schedules, setSchedules] = useState<LiveScheduleViewItem[]>([]);
  const [liveActivityLogs, setLiveActivityLogs] = useState<LiveActivityLog[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false);
  const [breedersDirectory, setBreedersDirectory] = useState<BreederDirectoryEntry[]>([]);
  const [notifications, setNotifications] = useState<LiveUserNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotificationsPanel, setShowNotificationsPanel] = useState(false);
  const [toastNotification, setToastNotification] = useState<LiveUserNotification | null>(null);
  const [showActivityLogs, setShowActivityLogs] = useState(false);
  const [scheduleNotice, setScheduleNotice] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  // Schedule Create/Edit Form state
  const defaultSchedDt = useMemo(() => getDefaultWibScheduleInputs(60), []);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [schedTitle, setSchedTitle] = useState('');
  const [schedDesc, setSchedDesc] = useState('');
  const [schedDateWib, setSchedDateWib] = useState(defaultSchedDt.dateWib);
  const [schedTimeWib, setSchedTimeWib] = useState(defaultSchedDt.timeWib);
  const [schedThumbnail, setSchedThumbnail] = useState('');
  const [schedInvitedGuests, setSchedInvitedGuests] = useState<LiveScheduledGuestInvite[]>([]);
  const [schedSaveRecording, setSchedSaveRecording] = useState(true);
  const [guestDirectorySearch, setGuestDirectorySearch] = useState('');
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [confirmCancelSchedId, setConfirmCancelSchedId] = useState<string | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [pendingStartScheduleId, setPendingStartScheduleId] = useState<string | null>(null);
  const schedThumbInputRef = useRef<HTMLInputElement | null>(null);
  const setupThumbInputRef = useRef<HTMLInputElement | null>(null);

  // Pause / Resume & Mobile Room Tabs & Host Recovery state
  const [allowChatWhenPaused, setAllowChatWhenPaused] = useState(true);
  const [isTogglingPause, setIsTogglingPause] = useState(false);
  const [mobileRoomTab, setMobileRoomTab] = useState<'video' | 'chat'>('video');
  const [unreadMobileChatCount, setUnreadMobileChatCount] = useState(0);
  const [recoverableHostSession, setRecoverableHostSession] =
    useState<StoredActiveHostSession | null>(null);
  const [isRecoveringHost, setIsRecoveringHost] = useState(false);
  const mobileRoomTabRef = useRef<'video' | 'chat'>('video');
  const prePauseStatesRef = useRef<{
    cam: boolean;
    mic: boolean;
    musicPlaying: boolean;
  }>({ cam: true, mic: true, musicPlaying: false });
  const prePauseGuestRef = useRef<{ cam: boolean; mic: boolean }>({ cam: true, mic: true });

  // Live Recordings History state
  const [recordings, setRecordings] = useState<LiveRecordingViewItem[]>([]);
  const [isLoadingRecordings, setIsLoadingRecordings] = useState(false);
  const [replayingRecording, setReplayingRecording] = useState<LiveRecordingViewItem | null>(null);
  const [downloadingRecordingId, setDownloadingRecordingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingRecordingId, setDeletingRecordingId] = useState<string | null>(null);
  const [recordingNotice, setRecordingNotice] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  // Setup & Host Broadcast state
  const [streamTitleInput, setStreamTitleInput] = useState('');
  const [scheduleTextInput, setScheduleTextInput] = useState('');
  const [streamDescriptionInput, setStreamDescriptionInput] = useState('');
  const [streamThumbnailInput, setStreamThumbnailInput] = useState('');
  const [setupInvitedGuests, setSetupInvitedGuests] = useState<LiveScheduledGuestInvite[]>([]);
  const [guestHostNameInput, setGuestHostNameInput] = useState(
    currentBreeder?.farmName || currentBreeder?.name || ''
  );
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenShareMode, setScreenShareMode] = useState<'none' | 'display' | 'in_app'>('none');
  const [isMinimizedForScreenShare, setIsMinimizedForScreenShare] = useState(false);
  const [saveRecordingEnabled, setSaveRecordingEnabled] = useState(true);
  const [isRecordingCaptureActive, setIsRecordingCaptureActive] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isRequestingMedia, setIsRequestingMedia] = useState(false);
  const [isStartingLive, setIsStartingLive] = useState(false);
  const [connectedPeerCount, setConnectedPeerCount] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Active Room (Host or Viewer) state
  const [activeStream, setActiveStream] = useState<LiveStreamSession | null>(null);
  const [comments, setComments] = useState<LiveStreamComment[]>([]);
  const [pinnedComment, setPinnedComment] = useState<LiveStreamComment | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [guestViewerName, setGuestViewerName] = useState(
    currentBreeder?.farmName || currentBreeder?.name || ''
  );
  const [viewerCount, setViewerCount] = useState(0);
  const [likesCount, setLikesCount] = useState(0);
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [streamEndedNotice, setStreamEndedNotice] = useState<string | null>(null);
  const [transportStatus, setTransportStatus] = useState<TransportStatus>('idle');
  const [isRemoteMuted, setIsRemoteMuted] = useState(false);
  const [needsUnmuteTap, setNeedsUnmuteTap] = useState(false);
  const [remoteHasVideoFrame, setRemoteHasVideoFrame] = useState(false);

  // Moderation (Block & Report) state
  const [blockedUsers, setBlockedUsers] = useState<LiveUserBlock[]>([]);
  const [showBlockedPanel, setShowBlockedPanel] = useState(false);
  const [blockConfirmTarget, setBlockConfirmTarget] = useState<{
    targetSessionId?: string;
    targetUserId: string;
    targetUserName: string;
  } | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');
  const [reportTarget, setReportTarget] = useState<{
    reportedUserId: string;
    reportedSessionId?: string;
    reportedUserName: string;
    commentId?: string;
    commentText?: string;
  } | null>(null);
  const [reportReasonInput, setReportReasonInput] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportNotice, setReportNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Multi-Guest (Real WebRTC) state
  const [multiGuestOpen, setMultiGuestOpen] = useState(true);
  const [guests, setGuests] = useState<LiveGuestParticipant[]>([]);
  const [guestRequests, setGuestRequests] = useState<LiveGuestRequest[]>([]);
  const [guestRequestStatus, setGuestRequestStatus] = useState<
    'idle' | 'pending' | 'joining' | 'active'
  >('idle');
  const [guestCameraEnabled, setGuestCameraEnabled] = useState(true);
  const [guestMicEnabled, setGuestMicEnabled] = useState(true);
  const [guestFacingMode, setGuestFacingMode] = useState<'user' | 'environment'>('user');
  const [guestLocalStream, setGuestLocalStream] = useState<MediaStream | null>(null);
  const [remoteGuestStreams, setRemoteGuestStreams] = useState<Record<string, MediaStream>>({});

  // Face Filter, Licensed Music, Breeder Personal Playlist & Adaptive Performance state
  const deviceProfile = useMemo(() => detectDevicePerformanceProfile(), []);
  const initialSavedAudio = useMemo(() => loadSavedLiveAudioSettings(), []);
  const [activeToolDrawer, setActiveToolDrawer] = useState<'none' | 'filter' | 'music' | 'audio'>(
    'none'
  );
  const [activeFilterId, setActiveFilterId] = useState<LiveFaceFilterId>('none');
  const [perfTier, setPerfTier] = useState<LivePerformanceTier>(deviceProfile.initialTier);
  const [perfTelemetry, setPerfTelemetry] = useState<PerformanceTelemetry | null>(null);
  const [adaptiveNotice, setAdaptiveNotice] = useState<string | null>(null);
  const [viewerEffectsBadge, setViewerEffectsBadge] = useState<{
    filterLabel?: string;
    musicTitle?: string;
    musicPlaying?: boolean;
  } | null>(null);

  const [appliedAudioSettings, setAppliedAudioSettings] =
    useState<LiveAudioSettings>(initialSavedAudio);
  const [draftAudioSettings, setDraftAudioSettings] =
    useState<LiveAudioSettings>(initialSavedAudio);
  const [audioQualityTier, setAudioQualityTier] = useState<LiveAudioQualityTier>(
    deviceProfile.initialTier
  );
  const [isAudioPreviewPlaying, setIsAudioPreviewPlaying] = useState(false);
  const [audioApplyNotice, setAudioApplyNotice] = useState<string | null>(null);

  const [musicCatalog, setMusicCatalog] = useState<LiveMusicTrack[]>([]);
  const [breederPlaylists, setBreederPlaylists] = useState<BreederLivePlaylist[]>([]);
  const [playlistAuthOk, setPlaylistAuthOk] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [musicDrawerTab, setMusicDrawerTab] = useState<'catalog' | 'playlist'>('catalog');
  const [currentMusicTrack, setCurrentMusicTrack] = useState<LiveMusicTrack | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [micVolumePercent, setMicVolumePercent] = useState(initialSavedAudio.micVolumePercent);
  const [musicVolumePercent, setMusicVolumePercent] = useState(initialSavedAudio.musicVolumePercent);
  const [musicError, setMusicError] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isSavingPlaylist, setIsSavingPlaylist] = useState(false);
  const [showCustomTrackForm, setShowCustomTrackForm] = useState(false);
  const [customTrackTitle, setCustomTrackTitle] = useState('');
  const [selectedMp3File, setSelectedMp3File] = useState<File | null>(null);
  const [isUploadingMp3, setIsUploadingMp3] = useState(false);
  const mp3FileInputRef = useRef<HTMLInputElement | null>(null);

  // Refs for WebSocket, WebRTC, MediaStream, MediaRecorder & MSE Relay
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const rawCameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const appScreenCapturerRef = useRef<{ stop: () => void } | null>(null);
  const isScreenSharingRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const faceFilterRef = useRef<LiveFaceFilterProcessor | null>(null);
  const audioMixerRef = useRef<LiveAudioMixer | null>(null);
  const perfMonitorRef = useRef<LivePerformanceMonitor | null>(null);
  const activeFilterRef = useRef<LiveFaceFilterId>('none');
  const perfTierRef = useRef<LivePerformanceTier>(deviceProfile.initialTier);
  const appliedAudioSettingsRef = useRef<LiveAudioSettings>(initialSavedAudio);
  const audioQualityTierRef = useRef<LiveAudioQualityTier>(deviceProfile.initialTier);
  const micVolumeRef = useRef<number>(initialSavedAudio.micVolumePercent);
  const musicVolumeRef = useRef<number>(initialSavedAudio.musicVolumePercent);
  const currentMusicTrackRef = useRef<LiveMusicTrack | null>(null);
  const isMusicPlayingRef = useRef<boolean>(false);
  const cameraEnabledRef = useRef<boolean>(true);
  const micEnabledRef = useRef<boolean>(true);
  const timerStreamIdRef = useRef<string | null>(null);
  const timerPausedAtMsRef = useRef<number | null>(null);
  const timerAccumulatedPausedMsRef = useRef<number>(0);

  const hostSecretRef = useRef<string | null>(null);
  const activeStreamRef = useRef<LiveStreamSession | null>(null);
  const viewModeRef = useRef<ModalViewMode>('lobby');

  // Host per-viewer PeerConnections
  const hostPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const hostPendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  // Viewer PeerConnection
  const viewerPeerRef = useRef<RTCPeerConnection | null>(null);
  const viewerPendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const viewerWatchdogTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Host MediaRecorder relay fallback
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const relayNeededRef = useRef(false);
  const sentInitChunkRef = useRef(false);

  // Viewer MSE relay fallback
  const mediaSourceRef = useRef<MediaSource | null>(null);
  const sourceBufferRef = useRef<SourceBuffer | null>(null);
  const relayQueueRef = useRef<Uint8Array[]>([]);
  const relayObjectUrlRef = useRef<string | null>(null);
  const relayActiveRef = useRef(false);

  // Multi-Guest real WebRTC refs
  const guestLocalStreamRef = useRef<MediaStream | null>(null);
  const primedGuestStreamRef = useRef<MediaStream | null>(null);
  const primedGuestPromiseRef = useRef<Promise<MediaStream | null> | null>(null);
  const isGuestLiveRef = useRef(false);
  const mgOutboundPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const mgOutboundPendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const mgInboundPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const mgInboundPendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const commentsEndRef = useRef<HTMLDivElement | null>(null);
  const trafficBytesRef = useRef(0);
  const lastRtcBytesRef = useRef(0);
  const lastTrafficTickRef = useRef(Date.now());

  // Isolated MP4 recording capture refs (never collides with MSE relay or WebRTC)
  const recordingRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingSessionActiveRef = useRef(false);
  const recordingUploadTokenRef = useRef<string | null>(null);
  const recordingPartRef = useRef(0);
  const recordingExtRef = useRef<'webm' | 'mp4'>('webm');
  const recordingUploadChainRef = useRef<Promise<void>>(Promise.resolve());
  const recordingStatsRef = useRef<{
    viewerPeakCount: number;
    likesCount: number;
    startedAt: string;
    title: string;
    scheduleText?: string;
    hostName: string;
    hostFarmName: string;
    hostUniqueCode?: string;
    hostPhone?: string;
    hostAvatar?: string;
  } | null>(null);

  useEffect(() => {
    activeStreamRef.current = activeStream;
  }, [activeStream]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    cameraEnabledRef.current = cameraEnabled;
  }, [cameraEnabled]);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    currentMusicTrackRef.current = currentMusicTrack;
  }, [currentMusicTrack]);

  useEffect(() => {
    isMusicPlayingRef.current = isMusicPlaying;
  }, [isMusicPlaying]);

  useEffect(() => {
    mobileRoomTabRef.current = mobileRoomTab;
    if (mobileRoomTab === 'chat') {
      setUnreadMobileChatCount(0);
    }
  }, [mobileRoomTab]);

  useEffect(() => {
    if (currentBreeder?.farmName || currentBreeder?.name) {
      const label = currentBreeder.farmName || currentBreeder.name;
      setGuestHostNameInput((prev) => prev || label);
      setGuestViewerName((prev) => prev || label);
    }
  }, [currentBreeder]);

  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const spawnFloatingHeart = useCallback(() => {
    const id = `hrt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offsetX = Math.floor(Math.random() * 44) - 22;
    setFloatingHearts((prev) => [...prev.slice(-14), { id, offsetX }]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1100);
  }, []);

  const sendWsPayload = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        const raw = JSON.stringify(payload);
        trafficBytesRef.current += raw.length;
        ws.send(raw);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }, []);

  const stopHostMediaRecorder = useCallback(() => {
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      mediaRecorderRef.current = null;
    }
    sentInitChunkRef.current = false;
  }, []);

  const buildRecordingAuthHeaders = useCallback(
    (specificStreamId?: string): Record<string, string> => {
      const headers: Record<string, string> = {};
      if (externalAdminToken) {
        headers['x-admin-token'] = externalAdminToken;
      }

      if (currentBreeder?.uniqueCode) {
        headers['x-breeder-code'] = currentBreeder.uniqueCode;
      }
      if (currentBreeder?.phone) {
        headers['x-breeder-phone'] = currentBreeder.phone;
      }
      if (breederIdentity) {
        headers['x-breeder-id'] = breederIdentity;
      }

      const savedTokens = loadSavedOwnerTokens();
      if (specificStreamId && savedTokens[specificStreamId]) {
        headers['x-live-owner-token'] = savedTokens[specificStreamId];
      }
      const tokenValues = Object.values(savedTokens).slice(-20);
      if (tokenValues.length > 0) {
        headers['x-live-owner-tokens'] = JSON.stringify(tokenValues);
      }
      return headers;
    },
    [breederIdentity, currentBreeder?.phone, currentBreeder?.uniqueCode, externalAdminToken]
  );

  const buildScheduleHeaders = useCallback(
    (specificScheduleId?: string): Record<string, string> => {
      const headers = buildRecordingAuthHeaders();
      headers['x-live-subscriber-id'] = liveSubscriberId;
      const schedTokens = loadSavedScheduleOwnerTokens();
      if (specificScheduleId && schedTokens[specificScheduleId]) {
        headers['x-schedule-owner-token'] = schedTokens[specificScheduleId];
      }
      const tokenValues = Object.values(schedTokens).slice(-35);
      if (tokenValues.length > 0) {
        headers['x-schedule-owner-tokens'] = JSON.stringify(tokenValues);
      }
      return headers;
    },
    [buildRecordingAuthHeaders, liveSubscriberId]
  );

  const enqueueRecordingChunkUpload = useCallback(
    (streamId: string, blob: Blob, partIdx: number, ext: 'webm' | 'mp4') => {
      const token = recordingUploadTokenRef.current;
      if (!token || !blob || blob.size === 0) return;
      recordingUploadChainRef.current = recordingUploadChainRef.current
        .then(async () => {
          await fetch(`/api/live/recordings/${encodeURIComponent(streamId)}/chunk`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/octet-stream',
              'x-recording-upload-token': token,
              'x-recording-part': String(partIdx),
              'x-recording-ext': ext
            },
            body: blob
          });
        })
        .catch(() => {
          // Non-fatal; finalize reports if chunks are insufficient
        });
    },
    []
  );

  const startRecordingSegment = useCallback(
    (streamId: string, mediaStream: MediaStream) => {
      if (!recordingSessionActiveRef.current || !recordingUploadTokenRef.current) return;
      const picked = pickArchiveRecorderMimeType();
      if (!picked) {
        recordingSessionActiveRef.current = false;
        setIsRecordingCaptureActive(false);
        return;
      }
      const partIdx = recordingPartRef.current;
      recordingExtRef.current = picked.ext;
      try {
        const recorder = new MediaRecorder(mediaStream, {
          mimeType: picked.mimeType,
          videoBitsPerSecond: deviceProfile.isLowEnd ? 550_000 : 750_000,
          audioBitsPerSecond: 64_000
        });
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            enqueueRecordingChunkUpload(streamId, ev.data, partIdx, picked.ext);
          }
        };
        recorder.start(3500);
        recordingRecorderRef.current = recorder;
        setIsRecordingCaptureActive(true);
      } catch {
        recordingSessionActiveRef.current = false;
        setIsRecordingCaptureActive(false);
      }
    },
    [deviceProfile.isLowEnd, enqueueRecordingChunkUpload]
  );

  const stopCurrentRecordingSegment = useCallback(async () => {
    const recorder = recordingRecorderRef.current;
    recordingRecorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const timer = setTimeout(finish, 3500);
        const prevOnStop = recorder.onstop;
        recorder.onstop = (ev) => {
          if (typeof prevOnStop === 'function') {
            try {
              prevOnStop.call(recorder, ev);
            } catch {}
          }
          clearTimeout(timer);
          finish();
        };
        try {
          if (typeof recorder.requestData === 'function') {
            try {
              recorder.requestData();
            } catch {}
          }
          recorder.stop();
        } catch {
          clearTimeout(timer);
          finish();
        }
      });
    }
    await Promise.race([
      recordingUploadChainRef.current,
      new Promise<void>((resolve) => setTimeout(resolve, 4500))
    ]);
  }, []);

  const startHostMediaRecorderIfNeeded = useCallback(
    (streamId: string) => {
      if (!relayNeededRef.current || mediaRecorderRef.current || !localStreamRef.current) return;
      const mimeType = pickSupportedRecorderMimeType();
      if (!mimeType) return;
      try {
        const recorder = new MediaRecorder(localStreamRef.current, {
          mimeType,
          videoBitsPerSecond: 420_000,
          audioBitsPerSecond: 64_000
        });
        sentInitChunkRef.current = false;
        recorder.ondataavailable = async (ev) => {
          if (!ev.data || ev.data.size === 0 || !relayNeededRef.current) return;
          try {
            const chunkBase64 = await blobToBase64(ev.data);
            const secret = hostSecretRef.current;
            if (!secret) return;
            if (!sentInitChunkRef.current) {
              sentInitChunkRef.current = true;
              sendWsPayload({
                type: 'live:relay-init',
                streamId,
                hostSecret: secret,
                mimeType,
                chunkBase64
              });
            } else {
              sendWsPayload({
                type: 'live:relay-chunk',
                streamId,
                hostSecret: secret,
                chunkBase64
              });
            }
          } catch {}
        };
        recorder.start(750);
        mediaRecorderRef.current = recorder;
      } catch {
        // Ignore unsupported recorder errors
      }
    },
    [sendWsPayload]
  );

  const cleanupViewerMediaSource = useCallback(() => {
    relayActiveRef.current = false;
    relayQueueRef.current = [];
    if (sourceBufferRef.current) {
      try {
        if (mediaSourceRef.current?.readyState === 'open' && !sourceBufferRef.current.updating) {
          mediaSourceRef.current.endOfStream();
        }
      } catch {}
      sourceBufferRef.current = null;
    }
    mediaSourceRef.current = null;
    if (relayObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(relayObjectUrlRef.current);
      } catch {}
      relayObjectUrlRef.current = null;
    }
  }, []);

  const cleanupViewerRtc = useCallback(() => {
    if (viewerWatchdogTimerRef.current) {
      clearTimeout(viewerWatchdogTimerRef.current);
      viewerWatchdogTimerRef.current = null;
    }
    if (viewerPeerRef.current) {
      try {
        viewerPeerRef.current.ontrack = null;
        viewerPeerRef.current.onicecandidate = null;
        viewerPeerRef.current.oniceconnectionstatechange = null;
        viewerPeerRef.current.close();
      } catch {}
      viewerPeerRef.current = null;
    }
    viewerPendingIceRef.current = [];
    remoteStreamRef.current = null;
    cleanupViewerMediaSource();
    setRemoteHasVideoFrame(false);
    setTransportStatus('idle');
  }, [cleanupViewerMediaSource]);

  const cleanupAllHostPeers = useCallback(() => {
    for (const [, pc] of hostPeersRef.current.entries()) {
      try {
        pc.onicecandidate = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
      } catch {}
    }
    hostPeersRef.current.clear();
    hostPendingIceRef.current.clear();
    relayNeededRef.current = false;
    stopHostMediaRecorder();
    setConnectedPeerCount(0);
  }, [stopHostMediaRecorder]);

  const stopLocalCameraAndMic = useCallback(() => {
    if (faceFilterRef.current) {
      faceFilterRef.current.stop();
      faceFilterRef.current = null;
    }
    if (audioMixerRef.current) {
      audioMixerRef.current.dispose();
      audioMixerRef.current = null;
    }
    setIsAudioPreviewPlaying(false);
    if (perfMonitorRef.current) {
      perfMonitorRef.current = null;
    }
    if (appScreenCapturerRef.current) {
      appScreenCapturerRef.current.stop();
      appScreenCapturerRef.current = null;
    }
    if (screenStreamRef.current) {
      for (const track of screenStreamRef.current.getTracks()) {
        try {
          track.onended = null;
          track.stop();
        } catch {}
      }
      screenStreamRef.current = null;
    }
    isScreenSharingRef.current = false;
    setIsScreenSharing(false);
    setScreenShareMode('none');
    setIsMinimizedForScreenShare(false);
    if (rawCameraStreamRef.current) {
      for (const track of rawCameraStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      rawCameraStreamRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      localStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    setActiveFilterId('none');
    activeFilterRef.current = 'none';
    setCurrentMusicTrack(null);
    setIsMusicPlaying(false);
    setActiveToolDrawer('none');
    setAdaptiveNotice(null);
  }, []);

  const releasePrimedGuestStream = useCallback(() => {
    if (primedGuestStreamRef.current) {
      for (const track of primedGuestStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      primedGuestStreamRef.current = null;
    }
  }, []);

  const stopGuestOutboundOnly = useCallback(() => {
    isGuestLiveRef.current = false;
    releasePrimedGuestStream();
    for (const pc of mgOutboundPeersRef.current.values()) {
      try {
        pc.onicecandidate = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
      } catch {}
    }
    mgOutboundPeersRef.current.clear();
    mgOutboundPendingIceRef.current.clear();
    if (guestLocalStreamRef.current) {
      for (const track of guestLocalStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      guestLocalStreamRef.current = null;
    }
    setGuestLocalStream(null);
    setGuestRequestStatus('idle');
  }, [releasePrimedGuestStream]);

  const cleanupMultiGuestAll = useCallback(() => {
    stopGuestOutboundOnly();
    for (const pc of mgInboundPeersRef.current.values()) {
      try {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
      } catch {}
    }
    mgInboundPeersRef.current.clear();
    mgInboundPendingIceRef.current.clear();
    setRemoteGuestStreams({});
    setGuests([]);
    setGuestRequests([]);
    setMultiGuestOpen(true);
    setBlockedUsers([]);
    setPinnedComment(null);
    setBlockConfirmTarget(null);
    setShowBlockedPanel(false);
    setReportTarget(null);
  }, [stopGuestOutboundOnly]);

  const createMultiGuestOutboundOffer = useCallback(
    async (streamId: string, targetSessionId: string) => {
      if (!guestLocalStreamRef.current || !isGuestLiveRef.current) return;
      const existing = mgOutboundPeersRef.current.get(targetSessionId);
      if (existing) {
        try {
          existing.close();
        } catch {}
        mgOutboundPeersRef.current.delete(targetSessionId);
      }

      const pc = new RTCPeerConnection(RTC_CONFIGURATION);
      mgOutboundPeersRef.current.set(targetSessionId, pc);
      mgOutboundPendingIceRef.current.set(targetSessionId, []);

      for (const track of guestLocalStreamRef.current.getTracks()) {
        pc.addTrack(track, guestLocalStreamRef.current);
      }
      void applyVideoSenderBitrateLimit(pc, deviceProfile.isLowEnd);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsPayload({
            type: 'live:mg-ice',
            streamId,
            targetSessionId,
            direction: 'pub',
            candidate: event.candidate.toJSON()
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed') {
          try {
            pc.restartIce();
          } catch {}
        }
      };

      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: false,
          offerToReceiveVideo: false
        });
        await pc.setLocalDescription(offer);
        sendWsPayload({
          type: 'live:mg-offer',
          streamId,
          targetSessionId,
          sdp: pc.localDescription
        });
      } catch {
        // Ignore offer failure for disconnected peer
      }
    },
    [deviceProfile.isLowEnd, sendWsPayload]
  );

  const handleReceivedMultiGuestOffer = useCallback(
    async (streamId: string, fromSessionId: string, sdp: RTCSessionDescriptionInit) => {
      const existing = mgInboundPeersRef.current.get(fromSessionId);
      if (existing) {
        try {
          existing.ontrack = null;
          existing.onicecandidate = null;
          existing.close();
        } catch {}
        mgInboundPeersRef.current.delete(fromSessionId);
      }

      const pc = new RTCPeerConnection(RTC_CONFIGURATION);
      mgInboundPeersRef.current.set(fromSessionId, pc);
      const assembledStream = new MediaStream();

      pc.ontrack = (event) => {
        const incoming = event.streams?.[0];
        if (incoming) {
          setRemoteGuestStreams((prev) => ({
            ...prev,
            [fromSessionId]: new MediaStream(incoming.getTracks())
          }));
        } else {
          assembledStream.addTrack(event.track);
          setRemoteGuestStreams((prev) => ({
            ...prev,
            [fromSessionId]: new MediaStream(assembledStream.getTracks())
          }));
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsPayload({
            type: 'live:mg-ice',
            streamId,
            targetSessionId: fromSessionId,
            direction: 'sub',
            candidate: event.candidate.toJSON()
          });
        }
      };

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const queued = mgInboundPendingIceRef.current.get(fromSessionId) || [];
        mgInboundPendingIceRef.current.set(fromSessionId, []);
        for (const cand of queued) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendWsPayload({
          type: 'live:mg-answer',
          streamId,
          targetSessionId: fromSessionId,
          sdp: pc.localDescription
        });
      } catch {
        // Ignore transient handshake failure
      }
    },
    [sendWsPayload]
  );

  const acquireGuestMediaStream = useCallback(
    async (requestedFacing: 'user' | 'environment'): Promise<MediaStream | null> => {
      if (!navigator.mediaDevices?.getUserMedia) return null;
      const attempts: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: deviceProfile.isLowEnd ? 480 : 640, max: 960 },
            height: { ideal: deviceProfile.isLowEnd ? 360 : 480, max: 720 },
            frameRate: { ideal: deviceProfile.isLowEnd ? 18 : 24, max: 24 }
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        },
        { video: { facingMode: { ideal: requestedFacing } }, audio: true },
        { video: true, audio: true },
        { video: true, audio: false }
      ];
      for (const constraints of attempts) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          return stream;
        } catch {}
      }
      return null;
    },
    [deviceProfile.isLowEnd]
  );

  const refreshHostConnectedCount = useCallback(() => {
    let count = 0;
    for (const pc of hostPeersRef.current.values()) {
      if (
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed' ||
        pc.connectionState === 'connected'
      ) {
        count += 1;
      }
    }
    setConnectedPeerCount(count);
  }, []);

  const createOfferForViewer = useCallback(
    async (streamId: string, targetViewerSessionId: string) => {
      if (!localStreamRef.current) return;

      const existing = hostPeersRef.current.get(targetViewerSessionId);
      if (existing) {
        try {
          existing.close();
        } catch {}
        hostPeersRef.current.delete(targetViewerSessionId);
      }

      const pc = new RTCPeerConnection(RTC_CONFIGURATION);
      hostPeersRef.current.set(targetViewerSessionId, pc);
      hostPendingIceRef.current.set(targetViewerSessionId, []);

      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
      void applyVideoSenderBitrateLimit(pc, deviceProfile.isLowEnd);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsPayload({
            type: 'live:rtc-ice',
            streamId,
            targetViewerSessionId,
            candidate: event.candidate.toJSON()
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        refreshHostConnectedCount();
        if (pc.iceConnectionState === 'failed') {
          try {
            pc.restartIce();
          } catch {}
        }
      };

      pc.onconnectionstatechange = () => {
        refreshHostConnectedCount();
      };

      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: false,
          offerToReceiveVideo: false
        });
        await pc.setLocalDescription(offer);
        sendWsPayload({
          type: 'live:rtc-offer',
          streamId,
          targetViewerSessionId,
          sdp: pc.localDescription
        });
      } catch {
        // Ignore failed offer for disconnected peer
      }
    },
    [deviceProfile.isLowEnd, refreshHostConnectedCount, sendWsPayload]
  );

  const flushRelayQueue = useCallback(() => {
    const sb = sourceBufferRef.current;
    const ms = mediaSourceRef.current;
    if (!sb || !ms || ms.readyState !== 'open' || sb.updating) return;
    const next = relayQueueRef.current.shift();
    if (!next) return;
    try {
      sb.appendBuffer(next.buffer.slice(next.byteOffset, next.byteOffset + next.byteLength) as ArrayBuffer);
    } catch {
      relayQueueRef.current = [];
    }
  }, []);

  const attachRelayInitSegment = useCallback(
    (mimeType: string, chunkBase64: string) => {
      if (typeof MediaSource === 'undefined' || !MediaSource.isTypeSupported(mimeType)) {
        setTransportStatus('failed');
        setRoomError(
          isEn
            ? 'Direct streaming connection failed and browser does not support relay fallback.'
            : 'Koneksi streaming langsung gagal dan browser tidak mendukung pemutaran cadangan.'
        );
        return;
      }

      cleanupViewerMediaSource();
      relayActiveRef.current = true;
      setTransportStatus('relay');

      const ms = new MediaSource();
      mediaSourceRef.current = ms;
      const objUrl = URL.createObjectURL(ms);
      relayObjectUrlRef.current = objUrl;

      const bytes = base64ToUint8Array(chunkBase64);
      relayQueueRef.current = [bytes];

      ms.addEventListener(
        'sourceopen',
        () => {
          try {
            const sb = ms.addSourceBuffer(mimeType);
            sb.mode = 'sequence';
            sourceBufferRef.current = sb;
            sb.addEventListener('updateend', () => {
              flushRelayQueue();
            });
            flushRelayQueue();
          } catch {
            setTransportStatus('failed');
          }
        },
        { once: true }
      );

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null;
        remoteVideoRef.current.src = objUrl;
        remoteVideoRef.current.muted = isRemoteMuted;
        void remoteVideoRef.current.play().catch(() => {
          if (remoteVideoRef.current) {
            remoteVideoRef.current.muted = true;
            setIsRemoteMuted(true);
            setNeedsUnmuteTap(true);
            void remoteVideoRef.current.play().catch(() => {});
          }
        });
      }
      setRemoteHasVideoFrame(true);
    },
    [cleanupViewerMediaSource, flushRelayQueue, isEn, isRemoteMuted]
  );

  const handleViewerReceivedOffer = useCallback(
    async (streamId: string, sdp: RTCSessionDescriptionInit) => {
      cleanupViewerRtc();
      setTransportStatus('connecting');

      const pc = new RTCPeerConnection(RTC_CONFIGURATION);
      viewerPeerRef.current = pc;
      viewerPendingIceRef.current = [];

      // Watchdog: if WebRTC ICE fails or stalls > 7s (e.g. symmetric cellular NAT), request server MediaRecorder relay
      viewerWatchdogTimerRef.current = setTimeout(() => {
        if (
          viewerPeerRef.current === pc &&
          pc.iceConnectionState !== 'connected' &&
          pc.iceConnectionState !== 'completed' &&
          !relayActiveRef.current
        ) {
          sendWsPayload({ type: 'live:request-relay', streamId });
        }
      }, 7000);

      pc.ontrack = (event) => {
        const incomingStream = event.streams?.[0] || remoteStreamRef.current || new MediaStream();
        if (!event.streams?.[0]) {
          incomingStream.addTrack(event.track);
        }
        remoteStreamRef.current = incomingStream;

        if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== incomingStream) {
          remoteVideoRef.current.src = '';
          remoteVideoRef.current.srcObject = incomingStream;
          remoteVideoRef.current.muted = isRemoteMuted;
          void remoteVideoRef.current.play().catch(() => {
            if (remoteVideoRef.current) {
              remoteVideoRef.current.muted = true;
              setIsRemoteMuted(true);
              setNeedsUnmuteTap(true);
              void remoteVideoRef.current.play().catch(() => {});
            }
          });
        }
        setRemoteHasVideoFrame(true);
        setTransportStatus('webrtc');
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsPayload({
            type: 'live:rtc-ice',
            streamId,
            candidate: event.candidate.toJSON()
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        if (state === 'connected' || state === 'completed') {
          if (viewerWatchdogTimerRef.current) {
            clearTimeout(viewerWatchdogTimerRef.current);
            viewerWatchdogTimerRef.current = null;
          }
          setTransportStatus('webrtc');
        } else if (state === 'disconnected') {
          setTransportStatus((prev) => (prev === 'relay' ? 'relay' : 'reconnecting'));
        } else if (state === 'failed') {
          if (!relayActiveRef.current) {
            sendWsPayload({ type: 'live:request-relay', streamId });
          }
        }
      };

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const queued = viewerPendingIceRef.current.splice(0);
        for (const cand of queued) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendWsPayload({
          type: 'live:rtc-answer',
          streamId,
          sessionId: viewerSessionId,
          sdp: pc.localDescription
        });
      } catch {
        sendWsPayload({ type: 'live:request-relay', streamId });
      }
    },
    [cleanupViewerRtc, isRemoteMuted, sendWsPayload, viewerSessionId]
  );

  // Live broadcast duration timer (freezes while paused, resumes from frozen second)
  useEffect(() => {
    if (viewMode !== 'broadcast' || !activeStream) {
      timerStreamIdRef.current = null;
      timerPausedAtMsRef.current = null;
      timerAccumulatedPausedMsRef.current = 0;
      setElapsedSeconds(0);
      return;
    }

    const startMs = new Date(activeStream.startedAt).getTime();
    const isPausedNow = Boolean(
      activeStream.isPaused || activeStream.lifecycleStatus === 'dijeda'
    );

    if (timerStreamIdRef.current !== activeStream.id) {
      timerStreamIdRef.current = activeStream.id;
      timerAccumulatedPausedMsRef.current = Number(activeStream.totalPausedMs || 0);
      if (isPausedNow) {
        const pausedMs = activeStream.pausedAt
          ? new Date(activeStream.pausedAt).getTime()
          : Date.now();
        timerPausedAtMsRef.current = Number.isFinite(pausedMs) ? pausedMs : Date.now();
        setElapsedSeconds(
          Math.max(
            0,
            Math.floor(
              (timerPausedAtMsRef.current - startMs - timerAccumulatedPausedMsRef.current) / 1000
            )
          )
        );
        return;
      }
      timerPausedAtMsRef.current = null;
    } else if (isPausedNow) {
      if (timerPausedAtMsRef.current === null) {
        timerPausedAtMsRef.current = Date.now();
      }
      return;
    } else if (timerPausedAtMsRef.current !== null) {
      timerAccumulatedPausedMsRef.current += Math.max(
        0,
        Date.now() - timerPausedAtMsRef.current
      );
      timerPausedAtMsRef.current = null;
    }

    const tick = () => {
      setElapsedSeconds(
        Math.max(
          0,
          Math.floor((Date.now() - startMs - timerAccumulatedPausedMsRef.current) / 1000)
        )
      );
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [
    viewMode,
    activeStream?.id,
    activeStream?.startedAt,
    activeStream?.isPaused,
    activeStream?.lifecycleStatus,
    activeStream?.pausedAt,
    activeStream?.totalPausedMs
  ]);

  // Measure real-time signal speed (KB/s) from WebRTC RTP stats + live WebSocket bytes
  useEffect(() => {
    if (!isOpen || !wsConnected) {
      setSignalSpeedKbps(0);
      lastRtcBytesRef.current = 0;
      trafficBytesRef.current = 0;
      lastTrafficTickRef.current = Date.now();
      return;
    }

    lastTrafficTickRef.current = Date.now();
    let pingTick = 0;

    const timer = setInterval(async () => {
      const now = Date.now();
      const elapsedSec = Math.max(0.25, (now - lastTrafficTickRef.current) / 1000);
      lastTrafficTickRef.current = now;

      let currentRtcBytes = 0;
      if (viewModeRef.current === 'broadcast') {
        for (const pc of hostPeersRef.current.values()) {
          try {
            const stats = await pc.getStats();
            stats.forEach((report) => {
              if (report.type === 'outbound-rtp' && typeof report.bytesSent === 'number') {
                currentRtcBytes += report.bytesSent;
              }
            });
          } catch {}
        }
      } else if (viewModeRef.current === 'watch' && viewerPeerRef.current) {
        try {
          const stats = await viewerPeerRef.current.getStats();
          stats.forEach((report) => {
            if (report.type === 'inbound-rtp' && typeof report.bytesReceived === 'number') {
              currentRtcBytes += report.bytesReceived;
            }
          });
        } catch {}
      }

      let rtcDelta = 0;
      if (currentRtcBytes > 0 && lastRtcBytesRef.current > 0 && currentRtcBytes >= lastRtcBytesRef.current) {
        rtcDelta = currentRtcBytes - lastRtcBytesRef.current;
      }
      lastRtcBytesRef.current = currentRtcBytes;

      const wsBytes = trafficBytesRef.current;
      trafficBytesRef.current = 0;

      pingTick += 1;
      if (wsBytes === 0 && rtcDelta === 0 && pingTick % 2 === 0) {
        sendWsPayload({ type: 'live:ping' });
      }

      const totalKbps = (wsBytes + rtcDelta) / 1024 / elapsedSec;
      setSignalSpeedKbps(Number(totalKbps.toFixed(1)));

      if (viewModeRef.current === 'broadcast' && perfMonitorRef.current && pingTick % 3 === 0) {
        void perfMonitorRef.current.checkWebRtcCpuPressure(hostPeersRef.current.values());
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, wsConnected, sendWsPayload]);

  const fetchLobbyStreams = useCallback(async () => {
    setIsLoadingLobby(true);
    try {
      const res = await fetch('/api/live/streams', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.streams)) {
        setStreams(data.streams);
      }
    } catch {
      // Keep current streams if network flickers
    } finally {
      setIsLoadingLobby(false);
    }
  }, []);

  const fetchRecordings = useCallback(async () => {
    setIsLoadingRecordings(true);
    try {
      const res = await fetch('/api/live/recordings', {
        cache: 'no-store',
        headers: buildRecordingAuthHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.recordings)) {
        setRecordings(data.recordings);
      }
    } catch {
      // Keep existing recordings if network flickers
    } finally {
      setIsLoadingRecordings(false);
    }
  }, [buildRecordingAuthHeaders]);

  const fetchSchedules = useCallback(async () => {
    setIsLoadingSchedules(true);
    try {
      const res = await fetch('/api/live/schedules', {
        cache: 'no-store',
        headers: buildScheduleHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.schedules)) {
        setSchedules(data.schedules);
        if (Array.isArray(data.activityLogs)) {
          setLiveActivityLogs(data.activityLogs);
        }
      }
    } catch {
      // Keep current schedules if network flickers
    } finally {
      setIsLoadingSchedules(false);
    }
  }, [buildScheduleHeaders]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/live/notifications', {
        cache: 'no-store',
        headers: buildScheduleHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
        setUnreadNotifCount(Number(data.unreadCount || 0));
      }
    } catch {}
  }, [buildScheduleHeaders]);

  const fetchBreedersDirectory = useCallback(async () => {
    try {
      const res = await fetch('/api/live/breeders', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.breeders)) {
        const cleaned = (data.breeders as BreederDirectoryEntry[]).filter((b) => {
          const farmLower = (b.farmName || '').trim().toLowerCase();
          const nameLower = (b.name || '').trim().toLowerCase();
          if (farmLower && EXCLUDED_LIVE_BREEDER_NAMES.has(farmLower)) return false;
          if (nameLower && EXCLUDED_LIVE_BREEDER_NAMES.has(nameLower)) return false;
          return Boolean(farmLower || nameLower);
        });
        setBreedersDirectory(cleaned);
      }
    } catch {}
  }, []);

  const checkRecoverableHostSession = useCallback(async () => {
    const saved = loadActiveHostSessionFromStorage();
    if (!saved) {
      setRecoverableHostSession(null);
      return;
    }
    try {
      const res = await fetch(`/api/live/streams/${encodeURIComponent(saved.streamId)}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (res.ok && data.success && data.stream && data.stream.status === 'live') {
        setRecoverableHostSession(saved);
      } else {
        clearActiveHostSessionStorage();
        setRecoverableHostSession(null);
      }
    } catch {
      // Keep saved candidate until server responds
    }
  }, []);

  const fetchMusicCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/live/music/tracks', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.tracks)) {
        setMusicCatalog(data.tracks);
      }
    } catch {}
  }, []);

  const fetchBreederPlaylists = useCallback(async () => {
    try {
      const res = await fetch('/api/live/playlists', {
        cache: 'no-store',
        headers: buildRecordingAuthHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPlaylistAuthOk(Boolean(data.authenticated));
        if (Array.isArray(data.playlists)) {
          setBreederPlaylists(data.playlists);
          setSelectedPlaylistId((prev) =>
            prev && data.playlists.some((p: BreederLivePlaylist) => p.id === prev)
              ? prev
              : data.playlists[0]?.id ?? null
          );
        }
      }
    } catch {}
  }, [buildRecordingAuthHeaders]);

  const syncBroadcastEffectsMeta = useCallback(
    (
      nextFilterId: LiveFaceFilterId = activeFilterRef.current,
      trackObj: LiveMusicTrack | null = currentMusicTrackRef.current,
      playing: boolean = isMusicPlayingRef.current
    ) => {
      const stream = activeStreamRef.current;
      if (!stream || viewModeRef.current !== 'broadcast') return;
      const preset = LIVE_FACE_FILTER_PRESETS.find((f) => f.id === nextFilterId);
      sendWsPayload({
        type: 'live:effects-state',
        streamId: stream.id,
        filterId: nextFilterId,
        filterLabel:
          nextFilterId === 'none' ? '' : isEn ? preset?.labelEn || '' : preset?.labelId || '',
        musicTitle: playing && trackObj ? trackObj.title : '',
        musicPlaying: playing
      });
    },
    [isEn, sendWsPayload]
  );

  const swapOutgoingVideoTrack = useCallback(
    async (nextVideoTrack: MediaStreamTrack) => {
      if (!localStreamRef.current) {
        localStreamRef.current = new MediaStream([nextVideoTrack]);
      } else {
        const stream = localStreamRef.current;
        for (const oldTrack of stream.getVideoTracks()) {
          if (oldTrack !== nextVideoTrack) {
            stream.removeTrack(oldTrack);
          }
        }
        if (!stream.getVideoTracks().includes(nextVideoTrack)) {
          stream.addTrack(nextVideoTrack);
        }
      }
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        void localVideoRef.current.play().catch(() => {});
      }

      for (const pc of hostPeersRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(nextVideoTrack).catch(() => {});
        }
      }

      if (relayNeededRef.current && activeStreamRef.current) {
        stopHostMediaRecorder();
        startHostMediaRecorderIfNeeded(activeStreamRef.current.id);
      }

      const wasRecording =
        viewModeRef.current === 'broadcast' &&
        recordingSessionActiveRef.current &&
        Boolean(recordingRecorderRef.current);
      if (wasRecording && activeStreamRef.current && localStreamRef.current) {
        await stopCurrentRecordingSegment();
        recordingPartRef.current += 1;
        startRecordingSegment(activeStreamRef.current.id, localStreamRef.current);
      }
    },
    [startHostMediaRecorderIfNeeded, startRecordingSegment, stopCurrentRecordingSegment, stopHostMediaRecorder]
  );

  const ensurePerfMonitor = useCallback(() => {
    if (perfMonitorRef.current) return perfMonitorRef.current;
    const monitor = new LivePerformanceMonitor(deviceProfile.initialTier, {
      onTelemetry: (stats) => {
        setPerfTelemetry(stats);
      },
      onTierDowngrade: (nextTier) => {
        perfTierRef.current = nextTier;
        setPerfTier(nextTier);
        faceFilterRef.current?.setTier(nextTier);

        const nextAudioTier: LiveAudioQualityTier =
          nextTier === 'filter_paused' || nextTier === 'low' ? 'low' : 'balanced';
        audioQualityTierRef.current = nextAudioTier;
        setAudioQualityTier(nextAudioTier);
        audioMixerRef.current?.setQualityTier(nextAudioTier);

        if (nextTier === 'filter_paused') {
          setAdaptiveNotice(
            isEn
              ? 'Device load is high — Screen Filter paused & Audio DSP switched to low-CPU mode to keep Live smooth.'
              : 'Beban perangkat tinggi — Filter Layar dijeda & pemrosesan audio beralih ke mode hemat CPU agar Live tetap lancar.'
          );
          if (activeFilterRef.current !== 'none') {
            activeFilterRef.current = 'none';
            setActiveFilterId('none');
            faceFilterRef.current?.stop();
            faceFilterRef.current = null;
            const rawSource =
              isScreenSharingRef.current && screenStreamRef.current
                ? screenStreamRef.current
                : rawCameraStreamRef.current;
            const rawTrack = rawSource?.getVideoTracks()[0];
            if (rawTrack) {
              rawTrack.enabled = cameraEnabledRef.current;
              void swapOutgoingVideoTrack(rawTrack);
            }
            syncBroadcastEffectsMeta('none', currentMusicTrackRef.current, isMusicPlayingRef.current);
          }
        } else {
          setAdaptiveNotice(
            isEn
              ? 'Video & audio processing quality adjusted automatically for device stability.'
              : 'Kualitas pemrosesan video & audio disesuaikan otomatis agar siaran Live tetap stabil.'
          );
        }
      }
    });
    perfMonitorRef.current = monitor;
    return monitor;
  }, [
    deviceProfile.initialTier,
    isEn,
    swapOutgoingVideoTrack,
    syncBroadcastEffectsMeta
  ]);

  const handleSelectFaceFilter = useCallback(
    async (filterId: LiveFaceFilterId) => {
      const rawStream =
        isScreenSharingRef.current && screenStreamRef.current
          ? screenStreamRef.current
          : rawCameraStreamRef.current;
      const rawVideoTrack = rawStream?.getVideoTracks()[0];
      if (!rawStream || !rawVideoTrack) return;

      activeFilterRef.current = filterId;
      setActiveFilterId(filterId);

      if (filterId === 'none') {
        if (faceFilterRef.current) {
          faceFilterRef.current.stop();
          faceFilterRef.current = null;
        }
        rawVideoTrack.enabled = cameraEnabledRef.current;
        await swapOutgoingVideoTrack(rawVideoTrack);
        syncBroadcastEffectsMeta('none', currentMusicTrackRef.current, isMusicPlayingRef.current);
        return;
      }

      if (perfTierRef.current === 'filter_paused') {
        const resetTier = deviceProfile.initialTier === 'low' ? 'low' : 'balanced';
        perfTierRef.current = resetTier;
        setPerfTier(resetTier);
        perfMonitorRef.current?.setTier(resetTier);
        setAdaptiveNotice(null);
      }

      const monitor = ensurePerfMonitor();
      if (!faceFilterRef.current) {
        faceFilterRef.current = new LiveFaceFilterProcessor({
          initialFilter: filterId,
          initialTier: perfTierRef.current,
          onFrameRendered: (renderMs) => monitor.recordFrame(renderMs)
        });
        const processedTrack = await faceFilterRef.current.start(rawStream);
        if (processedTrack) {
          processedTrack.enabled = cameraEnabledRef.current;
          await swapOutgoingVideoTrack(processedTrack);
        }
      } else {
        faceFilterRef.current.setFilter(filterId);
        faceFilterRef.current.setTier(perfTierRef.current);
      }

      syncBroadcastEffectsMeta(filterId, currentMusicTrackRef.current, isMusicPlayingRef.current);
    },
    [
      deviceProfile.initialTier,
      ensurePerfMonitor,
      swapOutgoingVideoTrack,
      syncBroadcastEffectsMeta
    ]
  );

  const ensureAudioMixerAttached = useCallback(async (): Promise<LiveAudioMixer | null> => {
    const rawStream = rawCameraStreamRef.current;
    if (!rawStream) return null;
    if (!audioMixerRef.current) {
      const mixer = new LiveAudioMixer({
        micVolumePercent: micVolumeRef.current,
        musicVolumePercent: musicVolumeRef.current,
        micEnabled: micEnabledRef.current,
        initialSettings: appliedAudioSettingsRef.current,
        initialQualityTier: audioQualityTierRef.current,
        onTrackError: (msg) => setMusicError(msg),
        onPlaybackChange: (playing) => {
          isMusicPlayingRef.current = playing;
          setIsMusicPlaying(playing);
        },
        onPreviewChange: (playing) => {
          setIsAudioPreviewPlaying(playing);
        },
        onQualityTierChange: (tier) => {
          audioQualityTierRef.current = tier;
          setAudioQualityTier(tier);
        }
      });
      const mixedTrack = mixer.attachMicStream(rawStream);
      audioMixerRef.current = mixer;

      if (mixedTrack && localStreamRef.current) {
        const existingAudio = localStreamRef.current.getAudioTracks();
        for (const oldA of existingAudio) {
          if (oldA !== mixedTrack) localStreamRef.current.removeTrack(oldA);
        }
        if (!localStreamRef.current.getAudioTracks().includes(mixedTrack)) {
          localStreamRef.current.addTrack(mixedTrack);
        }
        for (const pc of hostPeersRef.current.values()) {
          const audioSender = pc.getSenders().find((s) => s.track?.kind === 'audio');
          if (audioSender) {
            await audioSender.replaceTrack(mixedTrack).catch(() => {});
          }
        }
      }
    }
    return audioMixerRef.current;
  }, []);

  const handlePlayMusicTrack = useCallback(
    async (track: LiveMusicTrack) => {
      setMusicError(null);
      const mixer = await ensureAudioMixerAttached();
      if (!mixer) {
        setMusicError(
          isEn
            ? 'Camera/microphone setup must be active before playing music.'
            : 'Aktifkan persiapan kamera & mikrofon sebelum memutar musik.'
        );
        return;
      }
      currentMusicTrackRef.current = track;
      setCurrentMusicTrack(track);
      const ok = await mixer.playTrack(track);
      if (ok) {
        isMusicPlayingRef.current = true;
        setIsMusicPlaying(true);
        syncBroadcastEffectsMeta(activeFilterRef.current, track, true);
      }
    },
    [ensureAudioMixerAttached, isEn, syncBroadcastEffectsMeta]
  );

  const handleToggleMusicPlayback = useCallback(async () => {
    const mixer = audioMixerRef.current;
    const track = currentMusicTrackRef.current;
    if (!mixer || !track) return;
    if (isMusicPlayingRef.current) {
      mixer.pauseMusic();
      isMusicPlayingRef.current = false;
      setIsMusicPlaying(false);
      syncBroadcastEffectsMeta(activeFilterRef.current, track, false);
    } else {
      const ok = await mixer.resumeMusic();
      if (ok) {
        isMusicPlayingRef.current = true;
        setIsMusicPlaying(true);
        syncBroadcastEffectsMeta(activeFilterRef.current, track, true);
      }
    }
  }, [syncBroadcastEffectsMeta]);

  const handleStopMusic = useCallback(() => {
    audioMixerRef.current?.stopMusic();
    currentMusicTrackRef.current = null;
    isMusicPlayingRef.current = false;
    setCurrentMusicTrack(null);
    setIsMusicPlaying(false);
    syncBroadcastEffectsMeta(activeFilterRef.current, null, false);
  }, [syncBroadcastEffectsMeta]);

  const handleNextMusicTrack = useCallback(() => {
    const activePl = breederPlaylists.find((p) => p.id === selectedPlaylistId);
    const pool =
      musicDrawerTab === 'playlist' && activePl && activePl.tracks.length > 0
        ? activePl.tracks
        : musicCatalog;
    if (pool.length === 0) return;
    const cur = currentMusicTrackRef.current;
    const idx = cur ? pool.findIndex((t) => t.id === cur.id) : -1;
    const nextTrack = pool[(idx + 1) % pool.length];
    void handlePlayMusicTrack(nextTrack);
  }, [breederPlaylists, handlePlayMusicTrack, musicCatalog, musicDrawerTab, selectedPlaylistId]);

  const handleChangeMicVolume = useCallback((pct: number) => {
    micVolumeRef.current = pct;
    setMicVolumePercent(pct);
    setDraftAudioSettings((prev) => ({ ...prev, micVolumePercent: pct }));
    setAppliedAudioSettings((prev) => {
      const next = { ...prev, micVolumePercent: pct };
      appliedAudioSettingsRef.current = next;
      saveLiveAudioSettings(next);
      return next;
    });
    audioMixerRef.current?.setMicVolumePercent(pct);
  }, []);

  const handleChangeMusicVolume = useCallback((pct: number) => {
    musicVolumeRef.current = pct;
    setMusicVolumePercent(pct);
    setDraftAudioSettings((prev) => ({ ...prev, musicVolumePercent: pct }));
    setAppliedAudioSettings((prev) => {
      const next = { ...prev, musicVolumePercent: pct };
      appliedAudioSettingsRef.current = next;
      saveLiveAudioSettings(next);
      return next;
    });
    audioMixerRef.current?.setMusicVolumePercent(pct);
  }, []);

  const handleUpdateDraftAudio = useCallback((patch: Partial<LiveAudioSettings>) => {
    setAudioApplyNotice(null);
    setDraftAudioSettings((prev) => {
      const next: LiveAudioSettings = {
        ...prev,
        ...patch
      };
      if (
        typeof patch.bassDb === 'number' ||
        typeof patch.midDb === 'number' ||
        typeof patch.trebleDb === 'number' ||
        typeof patch.bassBoostLevel === 'number'
      ) {
        if (!patch.preset) {
          next.preset = 'custom';
        }
      }
      if (typeof patch.micVolumePercent === 'number') {
        micVolumeRef.current = patch.micVolumePercent;
        setMicVolumePercent(patch.micVolumePercent);
        audioMixerRef.current?.setMicVolumePercent(patch.micVolumePercent);
      }
      if (typeof patch.musicVolumePercent === 'number') {
        musicVolumeRef.current = patch.musicVolumePercent;
        setMusicVolumePercent(patch.musicVolumePercent);
        audioMixerRef.current?.setMusicVolumePercent(patch.musicVolumePercent);
      }
      audioMixerRef.current?.updatePreviewSettings(next);
      return next;
    });
  }, []);

  const handleSelectAudioPreset = useCallback((presetId: Exclude<LiveAudioPresetId, 'custom'>) => {
    const presetMeta = LIVE_AUDIO_PRESETS.find((p) => p.id === presetId);
    if (!presetMeta) return;
    setAudioApplyNotice(null);
    setDraftAudioSettings((prev) => {
      const next: LiveAudioSettings = {
        ...prev,
        preset: presetMeta.id,
        equalizerEnabled: presetId !== 'normal',
        bassDb: presetMeta.bassDb,
        midDb: presetMeta.midDb,
        trebleDb: presetMeta.trebleDb,
        bassBoosterEnabled: presetMeta.bassBoosterEnabled,
        bassBoostLevel: presetMeta.bassBoostLevel
      };
      audioMixerRef.current?.updatePreviewSettings(next);
      return next;
    });
  }, []);

  const handleToggleAudioPreview = useCallback(async () => {
    let mixer = audioMixerRef.current;
    if (!mixer) {
      mixer = await ensureAudioMixerAttached();
      if (!mixer) {
        mixer = new LiveAudioMixer({
          micVolumePercent: micVolumeRef.current,
          musicVolumePercent: musicVolumeRef.current,
          micEnabled: micEnabledRef.current,
          initialSettings: appliedAudioSettingsRef.current,
          initialQualityTier: audioQualityTierRef.current,
          onTrackError: (msg) => setMusicError(msg),
          onPlaybackChange: (playing) => {
            isMusicPlayingRef.current = playing;
            setIsMusicPlaying(playing);
          },
          onPreviewChange: (playing) => {
            setIsAudioPreviewPlaying(playing);
          },
          onQualityTierChange: (tier) => {
            audioQualityTierRef.current = tier;
            setAudioQualityTier(tier);
          }
        });
        audioMixerRef.current = mixer;
      }
    }

    if (isAudioPreviewPlaying) {
      mixer.stopPreview();
      setIsAudioPreviewPlaying(false);
      return;
    }

    const sampleTrack = currentMusicTrackRef.current || musicCatalog[0] || null;
    await mixer.startPreview(draftAudioSettings, sampleTrack);
  }, [draftAudioSettings, ensureAudioMixerAttached, isAudioPreviewPlaying, musicCatalog]);

  const handleApplyAudioSettings = useCallback(async () => {
    const next: LiveAudioSettings = { ...draftAudioSettings };
    appliedAudioSettingsRef.current = next;
    setAppliedAudioSettings(next);
    saveLiveAudioSettings(next);

    micVolumeRef.current = next.micVolumePercent;
    musicVolumeRef.current = next.musicVolumePercent;
    setMicVolumePercent(next.micVolumePercent);
    setMusicVolumePercent(next.musicVolumePercent);

    const mixer = await ensureAudioMixerAttached();
    mixer?.stopPreview();
    setIsAudioPreviewPlaying(false);
    mixer?.applySettings(next);

    setAudioApplyNotice(
      isEn
        ? 'LIVE Audio Settings applied directly to broadcast stream.'
        : 'Pengaturan Audio LIVE berhasil diterapkan ke siaran penonton.'
    );
  }, [draftAudioSettings, ensureAudioMixerAttached, isEn]);

  const handleResetAudioSettings = useCallback(async () => {
    const reset: LiveAudioSettings = { ...DEFAULT_LIVE_AUDIO_SETTINGS };
    setDraftAudioSettings(reset);
    setAppliedAudioSettings(reset);
    appliedAudioSettingsRef.current = reset;
    saveLiveAudioSettings(reset);
    micVolumeRef.current = reset.micVolumePercent;
    musicVolumeRef.current = reset.musicVolumePercent;
    setMicVolumePercent(reset.micVolumePercent);
    setMusicVolumePercent(reset.musicVolumePercent);

    const mixer = audioMixerRef.current;
    mixer?.stopPreview();
    setIsAudioPreviewPlaying(false);
    mixer?.applySettings(reset);
    setAudioApplyNotice(
      isEn ? 'Audio settings reset to default.' : 'Pengaturan Audio LIVE dikembalikan ke awal.'
    );
  }, [isEn]);

  const handleCreatePlaylist = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const name = newPlaylistName.trim();
      if (name.length < 2 || isSavingPlaylist) return;
      setIsSavingPlaylist(true);
      setMusicError(null);
      try {
        const res = await fetch('/api/live/playlists', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildRecordingAuthHeaders()
          },
          body: JSON.stringify({ name, tracks: [] })
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.playlist) {
          setMusicError(data.error || 'Gagal membuat playlist.');
          return;
        }
        setBreederPlaylists((prev) => [data.playlist, ...prev]);
        setSelectedPlaylistId(data.playlist.id);
        setNewPlaylistName('');
      } catch {
        setMusicError('Gagal menghubungi server saat menyimpan playlist.');
      } finally {
        setIsSavingPlaylist(false);
      }
    },
    [buildRecordingAuthHeaders, isSavingPlaylist, newPlaylistName]
  );

  const handleAddTrackToPlaylist = useCallback(
    async (track: LiveMusicTrack) => {
      setMusicError(null);
      let targetPl = breederPlaylists.find((p) => p.id === selectedPlaylistId) || breederPlaylists[0];
      if (!targetPl) {
        try {
          const createRes = await fetch('/api/live/playlists', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...buildRecordingAuthHeaders()
            },
            body: JSON.stringify({
              name: isEn ? 'My Live Playlist' : 'Playlist Live Saya',
              tracks: [track]
            })
          });
          const createData = await createRes.json();
          if (!createRes.ok || !createData.success || !createData.playlist) {
            setMusicError(
              createData.error ||
                (isEn
                  ? 'Sign in as a registered breeder to save personal playlists.'
                  : 'Masuk sebagai breeder terdaftar untuk menyimpan Playlist Pribadi.')
            );
            return;
          }
          setBreederPlaylists([createData.playlist]);
          setSelectedPlaylistId(createData.playlist.id);
          return;
        } catch {
          setMusicError('Gagal menyimpan playlist ke server.');
          return;
        }
      }

      if (targetPl.tracks.some((t) => t.id === track.id || t.audioUrl === track.audioUrl)) {
        return;
      }

      const nextTracks = [...targetPl.tracks, track];
      try {
        const res = await fetch(`/api/live/playlists/${encodeURIComponent(targetPl.id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...buildRecordingAuthHeaders()
          },
          body: JSON.stringify({ tracks: nextTracks })
        });
        const data = await res.json();
        if (res.ok && data.success && data.playlist) {
          setBreederPlaylists((prev) =>
            prev.map((p) => (p.id === data.playlist.id ? data.playlist : p))
          );
        } else {
          setMusicError(data.error || 'Gagal menambahkan musik ke playlist.');
        }
      } catch {
        setMusicError('Gagal menghubungi server.');
      }
    },
    [breederPlaylists, buildRecordingAuthHeaders, isEn, selectedPlaylistId]
  );

  const handleRemoveTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const targetPl = breederPlaylists.find((p) => p.id === playlistId);
      if (!targetPl) return;
      const nextTracks = targetPl.tracks.filter((t) => t.id !== trackId);
      try {
        const res = await fetch(`/api/live/playlists/${encodeURIComponent(playlistId)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...buildRecordingAuthHeaders()
          },
          body: JSON.stringify({ tracks: nextTracks })
        });
        const data = await res.json();
        if (res.ok && data.success && data.playlist) {
          setBreederPlaylists((prev) =>
            prev.map((p) => (p.id === data.playlist.id ? data.playlist : p))
          );
        }
      } catch {}
    },
    [breederPlaylists, buildRecordingAuthHeaders]
  );

  const handleDeletePlaylist = useCallback(
    async (playlistId: string) => {
      try {
        const res = await fetch(`/api/live/playlists/${encodeURIComponent(playlistId)}`, {
          method: 'DELETE',
          headers: buildRecordingAuthHeaders()
        });
        if (res.ok) {
          setBreederPlaylists((prev) => {
            const next = prev.filter((p) => p.id !== playlistId);
            setSelectedPlaylistId(next[0]?.id ?? null);
            return next;
          });
        }
      } catch {}
    },
    [buildRecordingAuthHeaders]
  );

  const handleSelectMp3File = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] || null;
      setMusicError(null);
      if (!file) return;
      if (file.size > 20 * 1024 * 1024) {
        setMusicError(
          isEn ? 'Audio file size must not exceed 20 MB.' : 'Ukuran file MP3 maksimal 20 MB.'
        );
        e.target.value = '';
        return;
      }
      setSelectedMp3File(file);
      if (!customTrackTitle.trim()) {
        const cleanName = file.name.replace(/\.[a-z0-9]+$/i, '').trim();
        if (cleanName) setCustomTrackTitle(cleanName.slice(0, 80));
      }
    },
    [customTrackTitle, isEn]
  );

  const handleUploadMp3ToPlaylist = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isUploadingMp3) return;
      const title = customTrackTitle.trim();
      if (!title) {
        setMusicError(isEn ? 'Please enter a track title.' : 'Judul musik wajib diisi.');
        return;
      }
      if (!selectedMp3File) {
        setMusicError(
          isEn
            ? 'Please choose an MP3 file from your device storage.'
            : 'Pilih file MP3 dari penyimpanan perangkat terlebih dahulu.'
        );
        return;
      }

      setIsUploadingMp3(true);
      setMusicError(null);
      try {
        const uploadRes = await fetch('/api/live/music/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-track-title': encodeURIComponent(title),
            'x-file-name': encodeURIComponent(selectedMp3File.name),
            ...buildRecordingAuthHeaders()
          },
          body: selectedMp3File
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok || !uploadData.success || !uploadData.track) {
          setMusicError(
            uploadData.error ||
              (isEn ? 'Failed to upload MP3 audio.' : 'Gagal mengupload file MP3.')
          );
          return;
        }

        await handleAddTrackToPlaylist(uploadData.track);
        setCustomTrackTitle('');
        setSelectedMp3File(null);
        if (mp3FileInputRef.current) mp3FileInputRef.current.value = '';
        setShowCustomTrackForm(false);
      } catch {
        setMusicError(
          isEn ? 'Network error while uploading MP3 file.' : 'Gagal menghubungi server saat upload MP3.'
        );
      } finally {
        setIsUploadingMp3(false);
      }
    },
    [
      buildRecordingAuthHeaders,
      customTrackTitle,
      handleAddTrackToPlaylist,
      isEn,
      isUploadingMp3,
      selectedMp3File
    ]
  );

  // Poll recordings automatically while any recording is still processing to MP4
  useEffect(() => {
    if (!isOpen) return;
    const hasProcessing = recordings.some((r) => r.status === 'processing');
    if (!hasProcessing) return;
    const timer = setInterval(() => {
      void fetchRecordings();
    }, 3000);
    return () => clearInterval(timer);
  }, [fetchRecordings, isOpen, recordings]);

  // Connect & maintain /ws/live-video while modal is open
  useEffect(() => {
    if (!isOpen) return;

    let closedByEffect = false;

    const connectSocket = () => {
      if (closedByEffect) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/live-video`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        reconnectTimerRef.current = setTimeout(connectSocket, 2500);
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        const subscriberKeys = [
          liveSubscriberId,
          breederIdentity,
          currentBreeder?.uniqueCode
        ].filter((k): k is string => Boolean(k && k.trim()));
        sendWsPayload({
          type: 'live:register-subscriber',
          keys: subscriberKeys
        });

        const currentStream = activeStreamRef.current;
        const currentMode = viewModeRef.current;

        if (currentMode === 'broadcast' && currentStream && hostSecretRef.current) {
          sendWsPayload({
            type: 'live:host-join',
            streamId: currentStream.id,
            hostSecret: hostSecretRef.current,
            cameraEnabled: cameraEnabledRef.current,
            micEnabled: micEnabledRef.current
          });
        } else if (currentMode === 'watch' && currentStream) {
          sendWsPayload({
            type: 'live:viewer-join',
            streamId: currentStream.id,
            sessionId: viewerSessionId,
            userId: breederIdentity || viewerSessionId,
            userName: currentBreeder?.farmName || currentBreeder?.name || guestViewerName.trim() || 'Penonton',
            farmName: currentBreeder?.farmName
          });
        } else {
          sendWsPayload({ type: 'live:subscribe-lobby' });
        }

        void fetchNotifications();

        if (heartbeatTimerRef.current) clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = setInterval(() => {
          sendWsPayload({ type: 'live:ping' });
        }, 18000);
      };

      ws.onmessage = (event) => {
        const rawText = String(event.data || '');
        trafficBytesRef.current += rawText.length;
        let msg: any;
        try {
          msg = JSON.parse(rawText);
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        switch (msg.type) {
          case 'live:rooms-snapshot': {
            if (Array.isArray(msg.streams)) {
              setStreams(msg.streams);
            }
            break;
          }
          case 'live:schedules-updated': {
            void fetchSchedules();
            break;
          }
          case 'live:notification': {
            const incoming = msg.notification as LiveUserNotification | undefined;
            if (!incoming || !incoming.id) break;
            setNotifications((prev) => {
              if (prev.some((n) => n.id === incoming.id || n.dedupeKey === incoming.dedupeKey)) {
                return prev;
              }
              setUnreadNotifCount((c) => c + 1);
              return [incoming, ...prev].slice(0, 60);
            });
            setToastNotification(incoming);
            setTimeout(() => {
              setToastNotification((curr) => (curr?.id === incoming.id ? null : curr));
            }, 6500);
            if (
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              try {
                new Notification(incoming.title, { body: incoming.message });
              } catch {}
            }
            void fetchSchedules();
            break;
          }
          case 'live:stream-status': {
            if (activeStreamRef.current?.id === msg.streamId) {
              const pausedNow = Boolean(msg.isPaused);
              setActiveStream((prev) =>
                prev
                  ? {
                      ...prev,
                      ...(msg.stream || {}),
                      lifecycleStatus: msg.lifecycleStatus || prev.lifecycleStatus,
                      isPaused: pausedNow,
                      pausedAt: msg.pausedAt ?? prev.pausedAt,
                      resumedAt: msg.resumedAt ?? prev.resumedAt,
                      allowChatWhenPaused:
                        typeof msg.allowChatWhenPaused === 'boolean'
                          ? msg.allowChatWhenPaused
                          : prev.allowChatWhenPaused
                    }
                  : prev
              );
              if (typeof msg.allowChatWhenPaused === 'boolean') {
                setAllowChatWhenPaused(msg.allowChatWhenPaused);
              }
              if (viewModeRef.current === 'watch' && isGuestLiveRef.current && guestLocalStreamRef.current) {
                if (pausedNow) {
                  prePauseGuestRef.current = {
                    cam: guestLocalStreamRef.current.getVideoTracks().some((t) => t.enabled),
                    mic: guestLocalStreamRef.current.getAudioTracks().some((t) => t.enabled)
                  };
                  for (const track of guestLocalStreamRef.current.getTracks()) {
                    track.enabled = false;
                  }
                } else {
                  for (const track of guestLocalStreamRef.current.getVideoTracks()) {
                    track.enabled = prePauseGuestRef.current.cam;
                  }
                  for (const track of guestLocalStreamRef.current.getAudioTracks()) {
                    track.enabled = prePauseGuestRef.current.mic;
                  }
                }
              }
            }
            break;
          }
          case 'live:host-ready': {
            if (msg.stream) {
              setActiveStream(msg.stream);
              setViewerCount(Number(msg.stream.viewerCount || 0));
              setLikesCount(Number(msg.stream.likesCount || 0));
              setMultiGuestOpen(msg.stream.multiGuestOpen !== false);
              if (typeof msg.stream.allowChatWhenPaused === 'boolean') {
                setAllowChatWhenPaused(msg.stream.allowChatWhenPaused);
              }
            }
            if (Array.isArray(msg.comments)) {
              setComments(msg.comments);
            }
            setPinnedComment(msg.pinnedComment ?? msg.stream?.pinnedComment ?? null);
            setGuests(Array.isArray(msg.guests) ? msg.guests : []);
            setGuestRequests(Array.isArray(msg.guestRequests) ? msg.guestRequests : []);
            setBlockedUsers(Array.isArray(msg.blockedUsers) ? msg.blockedUsers : []);
            relayNeededRef.current = Boolean(msg.relayActive);
            if (relayNeededRef.current && msg.stream?.id) {
              startHostMediaRecorderIfNeeded(msg.stream.id);
            }
            if (Array.isArray(msg.waitingViewers) && msg.stream?.id) {
              for (const wv of msg.waitingViewers) {
                if (wv?.viewerSessionId) {
                  void createOfferForViewer(msg.stream.id, wv.viewerSessionId);
                }
              }
            }
            break;
          }
          case 'live:room-state': {
            if (msg.stream) {
              setActiveStream(msg.stream);
              setViewerCount(Number(msg.stream.viewerCount || 0));
              setLikesCount(Number(msg.stream.likesCount || 0));
              setMultiGuestOpen(
                typeof msg.multiGuestOpen === 'boolean'
                  ? msg.multiGuestOpen
                  : msg.stream.multiGuestOpen !== false
              );
              if (typeof msg.stream.allowChatWhenPaused === 'boolean') {
                setAllowChatWhenPaused(msg.stream.allowChatWhenPaused);
              }
              setStreamEndedNotice(null);
            }
            if (Array.isArray(msg.comments)) {
              setComments(msg.comments);
            }
            setPinnedComment(msg.pinnedComment ?? msg.stream?.pinnedComment ?? null);
            if (Array.isArray(msg.guests)) {
              setGuests(msg.guests);
            }
            break;
          }
          case 'live:pinned-comment': {
            if (activeStreamRef.current?.id === msg.streamId) {
              setPinnedComment(msg.pinnedComment ?? null);
            }
            break;
          }
          case 'live:comments-sync': {
            if (activeStreamRef.current?.id === msg.streamId && Array.isArray(msg.comments)) {
              setComments(msg.comments);
            }
            break;
          }
          case 'live:you-are-blocked': {
            stopGuestOutboundOnly();
            cleanupMultiGuestAll();
            cleanupViewerRtc();
            cleanupAllHostPeers();
            stopLocalCameraAndMic();
            setActiveStream(null);
            activeStreamRef.current = null;
            setViewMode('lobby');
            viewModeRef.current = 'lobby';
            sendWsPayload({ type: 'live:subscribe-lobby' });
            void fetchLobbyStreams();
            setRecordingNotice({
              type: 'error',
              text: String(
                msg.reason ||
                  (isEn
                    ? 'You have been blocked from participating in this Live stream.'
                    : 'Anda telah diblokir dari siaran Live Video ini.')
              )
            });
            break;
          }
          case 'live:guests-state': {
            if (activeStreamRef.current?.id === msg.streamId) {
              if (typeof msg.multiGuestOpen === 'boolean') {
                setMultiGuestOpen(msg.multiGuestOpen);
              }
              if (Array.isArray(msg.guests)) {
                setGuests(msg.guests);
              }
            }
            break;
          }
          case 'live:host-guest-state': {
            if (viewModeRef.current === 'broadcast' && activeStreamRef.current?.id === msg.streamId) {
              if (typeof msg.multiGuestOpen === 'boolean') {
                setMultiGuestOpen(msg.multiGuestOpen);
              }
              if (Array.isArray(msg.guests)) {
                setGuests(msg.guests);
              }
              if (Array.isArray(msg.guestRequests)) {
                setGuestRequests(msg.guestRequests);
              }
              if (Array.isArray(msg.blockedUsers)) {
                setBlockedUsers(msg.blockedUsers);
              }
            }
            break;
          }
          case 'live:guest-request-status': {
            if (activeStreamRef.current?.id === msg.streamId) {
              setGuestRequestStatus(msg.status === 'pending' ? 'pending' : 'idle');
            }
            break;
          }
          case 'live:guest-approved': {
            if (viewModeRef.current !== 'watch' || activeStreamRef.current?.id !== msg.streamId) break;
            setGuestRequestStatus('joining');
            void (async () => {
              let stream: MediaStream | null = null;
              if (primedGuestStreamRef.current) {
                const liveTracks = primedGuestStreamRef.current
                  .getTracks()
                  .filter((t) => t.readyState === 'live');
                if (liveTracks.length > 0) {
                  stream = primedGuestStreamRef.current;
                  primedGuestStreamRef.current = null;
                } else {
                  releasePrimedGuestStream();
                }
              }
              if (!stream && primedGuestPromiseRef.current) {
                try {
                  const awaited = await primedGuestPromiseRef.current;
                  if (awaited && awaited.getTracks().some((t) => t.readyState === 'live')) {
                    stream = awaited;
                    primedGuestStreamRef.current = null;
                  }
                } catch {}
              }
              if (!stream) {
                stream = await acquireGuestMediaStream(guestFacingMode);
              }
              if (!stream) {
                setGuestRequestStatus('idle');
                sendWsPayload({ type: 'live:guest-cancel-request', streamId: msg.streamId });
                setRoomError(
                  isEn
                    ? 'Camera & microphone permission is required to join Multi-Guest.'
                    : 'Izin kamera dan mikrofon diperlukan untuk bergabung di Multi-Guest.'
                );
                return;
              }
              for (const t of stream.getTracks()) {
                t.enabled = true;
              }
              guestLocalStreamRef.current = stream;
              setGuestLocalStream(new MediaStream(stream.getTracks()));
              const hasCam = stream.getVideoTracks().length > 0;
              const hasMic = stream.getAudioTracks().length > 0;
              setGuestCameraEnabled(hasCam);
              setGuestMicEnabled(hasMic);
              isGuestLiveRef.current = true;
              setGuestRequestStatus('active');
              sendWsPayload({
                type: 'live:guest-join',
                streamId: msg.streamId,
                cameraEnabled: hasCam,
                micEnabled: hasMic
              });
            })();
            break;
          }
          case 'live:guest-rejected': {
            stopGuestOutboundOnly();
            setRoomError(
              isEn
                ? 'Host declined your Multi-Guest request.'
                : 'Host belum dapat menerima permintaan Multi-Guest Anda.'
            );
            break;
          }
          case 'live:guest-removed': {
            stopGuestOutboundOnly();
            setRoomError(
              String(
                msg.reason ||
                  (isEn ? 'Host removed you from Multi-Guest.' : 'Host menurunkan Anda dari sesi Multi-Guest.')
              )
            );
            break;
          }
          case 'live:guest-peers-list': {
            if (
              activeStreamRef.current?.id === msg.streamId &&
              isGuestLiveRef.current &&
              Array.isArray(msg.peers)
            ) {
              for (const peer of msg.peers) {
                if (peer?.peerSessionId) {
                  void createMultiGuestOutboundOffer(msg.streamId, peer.peerSessionId);
                }
              }
            }
            break;
          }
          case 'live:mg-peer-joined': {
            if (
              activeStreamRef.current?.id === msg.streamId &&
              isGuestLiveRef.current &&
              msg.peerSessionId
            ) {
              void createMultiGuestOutboundOffer(msg.streamId, msg.peerSessionId);
            }
            break;
          }
          case 'live:guest-left': {
            const gSid = typeof msg.guestSessionId === 'string' ? msg.guestSessionId : '';
            if (!gSid) break;
            const inPc = mgInboundPeersRef.current.get(gSid);
            if (inPc) {
              try {
                inPc.close();
              } catch {}
              mgInboundPeersRef.current.delete(gSid);
            }
            mgInboundPendingIceRef.current.delete(gSid);
            setRemoteGuestStreams((prev) => {
              const copy = { ...prev };
              delete copy[gSid];
              return copy;
            });
            break;
          }
          case 'live:mg-offer': {
            if (
              activeStreamRef.current?.id === msg.streamId &&
              msg.fromSessionId &&
              msg.sdp
            ) {
              void handleReceivedMultiGuestOffer(msg.streamId, msg.fromSessionId, msg.sdp);
            }
            break;
          }
          case 'live:mg-answer': {
            if (
              activeStreamRef.current?.id === msg.streamId &&
              msg.fromSessionId &&
              msg.sdp
            ) {
              const pc = mgOutboundPeersRef.current.get(msg.fromSessionId);
              if (pc) {
                void (async () => {
                  try {
                    await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
                    const queued = mgOutboundPendingIceRef.current.get(msg.fromSessionId) || [];
                    mgOutboundPendingIceRef.current.set(msg.fromSessionId, []);
                    for (const cand of queued) {
                      try {
                        await pc.addIceCandidate(new RTCIceCandidate(cand));
                      } catch {}
                    }
                  } catch {}
                })();
              }
            }
            break;
          }
          case 'live:mg-ice': {
            if (
              activeStreamRef.current?.id !== msg.streamId ||
              !msg.fromSessionId ||
              !msg.candidate
            ) {
              break;
            }
            if (msg.direction === 'pub') {
              const inPc = mgInboundPeersRef.current.get(msg.fromSessionId);
              if (inPc && inPc.remoteDescription) {
                void inPc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
              } else {
                const list = mgInboundPendingIceRef.current.get(msg.fromSessionId) || [];
                list.push(msg.candidate);
                mgInboundPendingIceRef.current.set(msg.fromSessionId, list);
              }
            } else {
              const outPc = mgOutboundPeersRef.current.get(msg.fromSessionId);
              if (outPc && outPc.remoteDescription) {
                void outPc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
              } else {
                const list = mgOutboundPendingIceRef.current.get(msg.fromSessionId) || [];
                list.push(msg.candidate);
                mgOutboundPendingIceRef.current.set(msg.fromSessionId, list);
              }
            }
            break;
          }
          case 'live:viewer-joined': {
            if (viewModeRef.current === 'broadcast' && msg.streamId && msg.viewerSessionId) {
              void createOfferForViewer(msg.streamId, msg.viewerSessionId);
              if (activeFilterRef.current !== 'none' || isMusicPlayingRef.current) {
                syncBroadcastEffectsMeta(
                  activeFilterRef.current,
                  currentMusicTrackRef.current,
                  isMusicPlayingRef.current
                );
              }
            }
            break;
          }
          case 'live:viewer-left': {
            if (msg.viewerSessionId) {
              const pc = hostPeersRef.current.get(msg.viewerSessionId);
              if (pc) {
                try {
                  pc.close();
                } catch {}
                hostPeersRef.current.delete(msg.viewerSessionId);
              }
              hostPendingIceRef.current.delete(msg.viewerSessionId);
              refreshHostConnectedCount();
            }
            break;
          }
          case 'live:viewer-count': {
            const countNum = Number(msg.viewerCount || 0);
            if (activeStreamRef.current?.id === msg.streamId) {
              setViewerCount(countNum);
              if (recordingStatsRef.current && countNum > recordingStatsRef.current.viewerPeakCount) {
                recordingStatsRef.current.viewerPeakCount = countNum;
              }
            }
            break;
          }
          case 'live:recording-status': {
            const incoming = msg.recording as LiveRecordingViewItem | undefined;
            if (!incoming || !incoming.id) break;
            if (incoming.status === 'ready') {
              void fetchRecordings();
              setRecordingNotice({
                type: 'success',
                text: isEn
                  ? `Recording "${incoming.title}" is saved as MP4 and ready to watch or download.`
                  : `Rekaman "${incoming.title}" berhasil disimpan sebagai MP4 dan siap diputar atau didownload.`
              });
            } else if (incoming.status === 'failed') {
              setRecordings((prev) => {
                const exists = prev.some((r) => r.id === incoming.id);
                return exists
                  ? prev.map((r) => (r.id === incoming.id ? { ...r, ...incoming } : r))
                  : [incoming, ...prev];
              });
            } else {
              setRecordings((prev) => {
                const exists = prev.some((r) => r.id === incoming.id);
                return exists
                  ? prev.map((r) => (r.id === incoming.id ? { ...r, ...incoming } : r))
                  : [incoming, ...prev];
              });
            }
            break;
          }
          case 'live:rtc-offer': {
            if (viewModeRef.current === 'watch' && activeStreamRef.current?.id === msg.streamId && msg.sdp) {
              void handleViewerReceivedOffer(msg.streamId, msg.sdp);
            }
            break;
          }
          case 'live:rtc-answer': {
            if (
              viewModeRef.current === 'broadcast' &&
              msg.viewerSessionId &&
              msg.sdp
            ) {
              const pc = hostPeersRef.current.get(msg.viewerSessionId);
              if (pc) {
                void (async () => {
                  try {
                    await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
                    const queued = hostPendingIceRef.current.get(msg.viewerSessionId) || [];
                    hostPendingIceRef.current.set(msg.viewerSessionId, []);
                    for (const cand of queued) {
                      try {
                        await pc.addIceCandidate(new RTCIceCandidate(cand));
                      } catch {}
                    }
                  } catch {}
                })();
              }
            }
            break;
          }
          case 'live:rtc-ice': {
            if (!msg.candidate) break;
            if (viewModeRef.current === 'broadcast' && msg.viewerSessionId) {
              const pc = hostPeersRef.current.get(msg.viewerSessionId);
              if (pc && pc.remoteDescription) {
                void pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
              } else {
                const list = hostPendingIceRef.current.get(msg.viewerSessionId) || [];
                list.push(msg.candidate);
                hostPendingIceRef.current.set(msg.viewerSessionId, list);
              }
            } else if (viewModeRef.current === 'watch') {
              const pc = viewerPeerRef.current;
              if (pc && pc.remoteDescription) {
                void pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
              } else {
                viewerPendingIceRef.current.push(msg.candidate);
              }
            }
            break;
          }
          case 'live:media-state': {
            if (activeStreamRef.current?.id === msg.streamId) {
              setActiveStream((prev) =>
                prev
                  ? {
                      ...prev,
                      cameraEnabled:
                        typeof msg.cameraEnabled === 'boolean' ? msg.cameraEnabled : prev.cameraEnabled,
                      micEnabled:
                        typeof msg.micEnabled === 'boolean' ? msg.micEnabled : prev.micEnabled
                    }
                  : prev
              );
            }
            break;
          }
          case 'live:effects-state': {
            if (viewModeRef.current === 'watch' && activeStreamRef.current?.id === msg.streamId) {
              const filterLabel = typeof msg.filterLabel === 'string' ? msg.filterLabel : '';
              const musicTitle = typeof msg.musicTitle === 'string' ? msg.musicTitle : '';
              const musicPlaying = Boolean(msg.musicPlaying);
              if (!filterLabel && (!musicPlaying || !musicTitle)) {
                setViewerEffectsBadge(null);
              } else {
                setViewerEffectsBadge({
                  filterLabel: filterLabel || undefined,
                  musicTitle: musicTitle || undefined,
                  musicPlaying
                });
              }
            }
            break;
          }
          case 'live:comment': {
            const incoming = msg.comment as LiveStreamComment | undefined;
            if (!incoming || !incoming.id || activeStreamRef.current?.id !== msg.streamId) break;
            setComments((prev) => {
              if (prev.some((c) => c.id === incoming.id)) return prev;
              return [...prev.slice(-199), incoming];
            });
            if (mobileRoomTabRef.current === 'video') {
              setUnreadMobileChatCount((c) => Math.min(99, c + 1));
            }
            break;
          }
          case 'live:like': {
            if (activeStreamRef.current?.id !== msg.streamId) break;
            const likesNum = Number(msg.likesCount || 0);
            setLikesCount(likesNum);
            if (recordingStatsRef.current) {
              recordingStatsRef.current.likesCount = likesNum;
            }
            spawnFloatingHeart();
            break;
          }
          case 'live:relay-needed': {
            if (viewModeRef.current === 'broadcast' && activeStreamRef.current?.id === msg.streamId) {
              relayNeededRef.current = Boolean(msg.active);
              if (relayNeededRef.current) {
                startHostMediaRecorderIfNeeded(msg.streamId);
              } else {
                stopHostMediaRecorder();
              }
            }
            break;
          }
          case 'live:relay-init': {
            if (
              viewModeRef.current === 'watch' &&
              activeStreamRef.current?.id === msg.streamId &&
              typeof msg.mimeType === 'string' &&
              typeof msg.chunkBase64 === 'string'
            ) {
              attachRelayInitSegment(msg.mimeType, msg.chunkBase64);
            }
            break;
          }
          case 'live:relay-chunk': {
            if (
              viewModeRef.current === 'watch' &&
              activeStreamRef.current?.id === msg.streamId &&
              relayActiveRef.current &&
              typeof msg.chunkBase64 === 'string'
            ) {
              const bytes = base64ToUint8Array(msg.chunkBase64);
              relayQueueRef.current.push(bytes);
              if (relayQueueRef.current.length > 25) {
                relayQueueRef.current = relayQueueRef.current.slice(-10);
              }
              flushRelayQueue();
            }
            break;
          }
          case 'live:host-reconnecting': {
            if (viewModeRef.current === 'watch' && activeStreamRef.current?.id === msg.streamId) {
              setTransportStatus('reconnecting');
            }
            break;
          }
          case 'live:host-reconnected': {
            if (viewModeRef.current === 'watch' && activeStreamRef.current?.id === msg.streamId) {
              setTransportStatus('connecting');
            }
            break;
          }
          case 'live:ended': {
            if (activeStreamRef.current?.id === msg.streamId) {
              clearActiveHostSessionStorage();
              setRecoverableHostSession(null);
              setStreamEndedNotice(msg.reason || 'Siaran Live telah berakhir.');
              stopGuestOutboundOnly();
              cleanupMultiGuestAll();
              cleanupViewerRtc();
              cleanupAllHostPeers();
              stopLocalCameraAndMic();
            }
            break;
          }
          case 'live:error': {
            if (msg.error) setRoomError(String(msg.error));
            break;
          }
          case 'live:warning': {
            if (msg.message) setRoomError(String(msg.message));
            break;
          }
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (heartbeatTimerRef.current) {
          clearInterval(heartbeatTimerRef.current);
          heartbeatTimerRef.current = null;
        }
        if (!closedByEffect) {
          reconnectTimerRef.current = setTimeout(connectSocket, 2000);
        }
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {}
      };
    };

    connectSocket();
    void fetchLobbyStreams();
    void fetchSchedules();
    void fetchNotifications();
    void fetchBreedersDirectory();
    void checkRecoverableHostSession();
    void fetchRecordings();
    void fetchMusicCatalog();
    void fetchBreederPlaylists();

    return () => {
      closedByEffect = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (heartbeatTimerRef.current) clearInterval(heartbeatTimerRef.current);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
        wsRef.current = null;
      }
      setWsConnected(false);
    };
  }, [
    isOpen,
    fetchLobbyStreams,
    fetchSchedules,
    fetchNotifications,
    fetchBreedersDirectory,
    checkRecoverableHostSession,
    fetchRecordings,
    fetchMusicCatalog,
    fetchBreederPlaylists,
    sendWsPayload,
    createOfferForViewer,
    refreshHostConnectedCount,
    handleViewerReceivedOffer,
    spawnFloatingHeart,
    startHostMediaRecorderIfNeeded,
    stopHostMediaRecorder,
    attachRelayInitSegment,
    flushRelayQueue,
    cleanupViewerRtc,
    cleanupAllHostPeers,
    cleanupMultiGuestAll,
    stopGuestOutboundOnly,
    acquireGuestMediaStream,
    createMultiGuestOutboundOffer,
    handleReceivedMultiGuestOffer,
    guestFacingMode,
    stopLocalCameraAndMic,
    syncBroadcastEffectsMeta,
    liveSubscriberId,
    viewerSessionId,
    breederIdentity,
    currentBreeder?.uniqueCode,
    currentBreeder?.farmName,
    currentBreeder?.name,
    isEn
  ]);

  const [hasLiveStreamTracks, setHasLiveStreamTracks] = useState(false);

  // Acquire real camera + mic stream for setup / broadcast with progressive fallback
  const acquireRealCameraAndMic = useCallback(
    async (requestedFacing: 'user' | 'environment' = facingMode) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setHasLiveStreamTracks(false);
        setCameraEnabled(false);
        setMicEnabled(false);
        setMediaError(
          isEn
            ? 'Camera/Microphone API is not available in this browser or requires HTTPS.'
            : 'Kamera dan mikrofon tidak tersedia di browser ini atau membutuhkan koneksi HTTPS.'
        );
        return null;
      }

      setIsRequestingMedia(true);
      setMediaError(null);

      const attemptOrder: Array<{
        constraints: MediaStreamConstraints;
        warningId?: string;
        warningEn?: string;
      }> = [
        {
          constraints: {
            video: {
              facingMode: { ideal: requestedFacing },
              width: { ideal: deviceProfile.isLowEnd ? 640 : 854, max: 1280 },
              height: { ideal: deviceProfile.isLowEnd ? 360 : 480, max: 720 },
              frameRate: { ideal: deviceProfile.isLowEnd ? 18 : 24, max: 24 }
            },
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          }
        },
        {
          constraints: {
            video: { facingMode: { ideal: requestedFacing } },
            audio: true
          }
        },
        {
          constraints: {
            video: true,
            audio: true
          }
        },
        {
          constraints: {
            video: { facingMode: { ideal: requestedFacing } },
            audio: false
          },
          warningId: 'Kamera aktif otomatis, namun izin mikrofon belum tersedia di perangkat/browser ini.',
          warningEn: 'Camera is active, but microphone permission is unavailable on this browser/device.'
        },
        {
          constraints: {
            video: true,
            audio: false
          },
          warningId: 'Kamera aktif otomatis, namun mikrofon tidak tersedia atau diblokir.',
          warningEn: 'Camera is active, but microphone is unavailable or blocked.'
        }
      ];

      let acquiredStream: MediaStream | null = null;
      let partialWarning: string | null = null;
      let lastError: any = null;

      try {
        for (const attempt of attemptOrder) {
          try {
            acquiredStream = await navigator.mediaDevices.getUserMedia(attempt.constraints);
            if (attempt.warningId) {
              partialWarning = isEn ? attempt.warningEn || null : attempt.warningId;
            }
            break;
          } catch (err) {
            lastError = err;
          }
        }

        if (!acquiredStream) {
          throw lastError || new Error('GET_USER_MEDIA_FAILED');
        }

        stopLocalCameraAndMic();
        rawCameraStreamRef.current = acquiredStream;

        const videoTracks = acquiredStream.getVideoTracks();
        const audioTracks = acquiredStream.getAudioTracks();
        const hasCam = videoTracks.length > 0;
        const hasMic = audioTracks.length > 0;

        for (const vTrack of videoTracks) {
          vTrack.enabled = true;
        }
        for (const aTrack of audioTracks) {
          aTrack.enabled = true;
        }

        // Route audio through Web Audio DSP Mixer (EQ, Bass Booster, Stabilizer, Noise Reduction, Ducking)
        const mixer = new LiveAudioMixer({
          micVolumePercent: micVolumeRef.current,
          musicVolumePercent: musicVolumeRef.current,
          micEnabled: hasMic,
          initialSettings: appliedAudioSettingsRef.current,
          initialQualityTier: audioQualityTierRef.current,
          onTrackError: (msg) => setMusicError(msg),
          onPlaybackChange: (playing) => {
            isMusicPlayingRef.current = playing;
            setIsMusicPlaying(playing);
          },
          onPreviewChange: (playing) => {
            setIsAudioPreviewPlaying(playing);
          },
          onQualityTierChange: (tier) => {
            audioQualityTierRef.current = tier;
            setAudioQualityTier(tier);
          }
        });
        const mixedAudioTrack = mixer.attachMicStream(acquiredStream);
        audioMixerRef.current = mixer;

        const composedTracks: MediaStreamTrack[] = [];
        if (videoTracks[0]) composedTracks.push(videoTracks[0]);
        if (mixedAudioTrack) {
          composedTracks.push(mixedAudioTrack);
        } else if (audioTracks[0]) {
          composedTracks.push(audioTracks[0]);
        }
        localStreamRef.current = new MediaStream(composedTracks);

        setHasLiveStreamTracks(hasCam || hasMic);
        cameraEnabledRef.current = hasCam;
        micEnabledRef.current = hasMic;
        setCameraEnabled(hasCam);
        setMicEnabled(hasMic);
        if (partialWarning) {
          setRoomError(partialWarning);
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
          void localVideoRef.current.play().catch(() => {});
        }
        return localStreamRef.current;
      } catch (err: any) {
        setHasLiveStreamTracks(false);
        setCameraEnabled(false);
        setMicEnabled(false);
        const errName = err?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setMediaError(
            isEn
              ? 'Camera & microphone access was blocked by the browser. Please allow camera and microphone permissions in your browser settings.'
              : 'Izin kamera atau mikrofon ditolak oleh browser. Aktifkan izin kamera dan mikrofon di pengaturan browser.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setMediaError(
            isEn
              ? 'No camera hardware found on this device.'
              : 'Perangkat kamera tidak ditemukan pada perangkat ini.'
          );
        } else {
          setMediaError(
            err?.message ||
              (isEn
                ? 'Failed to access camera and microphone.'
                : 'Gagal mengakses kamera dan mikrofon.')
          );
        }
        return null;
      } finally {
        setIsRequestingMedia(false);
      }
    },
    [deviceProfile.isLowEnd, facingMode, isEn, stopLocalCameraAndMic]
  );

  // Auto-retry camera & mic when permission is granted or window regains focus after tapping Apply
  useEffect(() => {
    if (!isOpen || viewMode !== 'setup' || !mediaError) return;

    let cancelled = false;
    const cleanups: Array<() => void> = [];

    const retryNow = () => {
      if (!cancelled && viewModeRef.current === 'setup' && !isRequestingMedia) {
        void acquireRealCameraAndMic(facingMode);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        retryNow();
      }
    };

    window.addEventListener('focus', retryNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    cleanups.push(() => {
      window.removeEventListener('focus', retryNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const watchPermission = async (name: PermissionName) => {
        try {
          const status = await navigator.permissions.query({ name });
          const onChange = () => {
            if (!cancelled && status.state === 'granted' && viewModeRef.current === 'setup') {
              void acquireRealCameraAndMic(facingMode);
            }
          };
          status.addEventListener('change', onChange);
          cleanups.push(() => status.removeEventListener('change', onChange));
        } catch {
          // Ignore browsers without camera/microphone permission query support
        }
      };

      void watchPermission('camera' as PermissionName);
      void watchPermission('microphone' as PermissionName);
    }

    return () => {
      cancelled = true;
      cleanups.forEach((fn) => fn());
    };
  }, [acquireRealCameraAndMic, facingMode, isOpen, isRequestingMedia, mediaError, viewMode]);

  // Sync local video element when stream, viewMode, or active stream changes
  useEffect(() => {
    if ((viewMode === 'setup' || viewMode === 'broadcast') && localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      void localVideoRef.current.play().catch(() => {});
    }
  }, [viewMode, cameraEnabled, hasLiveStreamTracks, activeStream?.id]);

  // Ensure host camera & mic are automatically active when entering an unpaused broadcast session
  useEffect(() => {
    if (!isOpen || viewMode !== 'broadcast' || !activeStream) return;
    if (activeStream.isPaused || activeStream.lifecycleStatus === 'dijeda') return;
    if (isScreenSharingRef.current || isRequestingMedia) return;

    const current = localStreamRef.current;
    const hasLiveTrack = Boolean(current && current.getTracks().some((t) => t.readyState === 'live'));
    if (!hasLiveTrack) {
      void acquireRealCameraAndMic(facingMode);
    }
  }, [
    acquireRealCameraAndMic,
    activeStream?.id,
    activeStream?.isPaused,
    activeStream?.lifecycleStatus,
    facingMode,
    isOpen,
    isRequestingMedia,
    viewMode
  ]);

  const handleOpenSetup = (fromSchedule?: LiveScheduleViewItem) => {
    setRoomError(null);
    setStreamEndedNotice(null);
    setHasLiveStreamTracks(false);
    setActiveToolDrawer('none');
    setMobileRoomTab('video');
    setUnreadMobileChatCount(0);
    if (fromSchedule) {
      setPendingStartScheduleId(fromSchedule.id);
      setStreamTitleInput(fromSchedule.title);
      setStreamDescriptionInput(fromSchedule.description || '');
      setStreamThumbnailInput(fromSchedule.thumbnailUrl || '');
      setSetupInvitedGuests(fromSchedule.invitedGuests || []);
      setSaveRecordingEnabled(fromSchedule.saveRecordingEnabled !== false);
      setScheduleTextInput(`${fromSchedule.scheduledDateWib} · ${fromSchedule.scheduledTimeWib} WIB`);
    } else {
      setPendingStartScheduleId(null);
      setStreamDescriptionInput('');
      setStreamThumbnailInput('');
      setSetupInvitedGuests([]);
      setScheduleTextInput(isEn ? 'Live Now' : 'Langsung Sekarang');
    }
    setViewMode('setup');
    void acquireRealCameraAndMic(facingMode);
  };

  const handleToggleCamera = () => {
    const next = !cameraEnabled;
    if (next && isScreenSharingRef.current) {
      void stopScreenShare();
      return;
    }
    setCameraEnabled(next);
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getVideoTracks()) {
        track.enabled = next;
      }
    }
    if (viewMode === 'broadcast' && activeStream) {
      sendWsPayload({
        type: 'live:media-state',
        streamId: activeStream.id,
        cameraEnabled: next,
        micEnabled
      });
    }
  };

  const handleToggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    if (audioMixerRef.current) {
      audioMixerRef.current.setMicEnabled(next);
    } else if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = next;
      }
    }
    if (viewMode === 'broadcast' && activeStream) {
      sendWsPayload({
        type: 'live:media-state',
        streamId: activeStream.id,
        cameraEnabled,
        micEnabled: next
      });
    }
  };

  const handleSwitchCamera = async (targetFacing?: 'user' | 'environment') => {
    const nextFacing = targetFacing ?? (facingMode === 'environment' ? 'user' : 'environment');
    const existingVideoTracks = localStreamRef.current?.getVideoTracks() || [];
    if (targetFacing && targetFacing === facingMode && existingVideoTracks.length > 0 && cameraEnabled) {
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) return;

    const prevFacing = facingMode;
    setFacingMode(nextFacing);
    setRoomError(null);

    const wasRecordingSegment =
      viewModeRef.current === 'broadcast' &&
      recordingSessionActiveRef.current &&
      Boolean(recordingRecorderRef.current);
    if (wasRecordingSegment) {
      await stopCurrentRecordingSegment();
      recordingPartRef.current += 1;
    }

    if (appScreenCapturerRef.current) {
      appScreenCapturerRef.current.stop();
      appScreenCapturerRef.current = null;
    }
    if (screenStreamRef.current) {
      for (const track of screenStreamRef.current.getTracks()) {
        try {
          track.onended = null;
          track.stop();
        } catch {}
      }
      screenStreamRef.current = null;
    }
    isScreenSharingRef.current = false;
    setIsScreenSharing(false);
    setScreenShareMode('none');
    setIsMinimizedForScreenShare(false);

    try {
      // Release old camera tracks first so mobile Android/iOS hardware unlocks the other lens
      if (rawCameraStreamRef.current) {
        for (const old of rawCameraStreamRef.current.getVideoTracks()) {
          rawCameraStreamRef.current.removeTrack(old);
          try {
            old.stop();
          } catch {}
        }
      }
      if (faceFilterRef.current) {
        faceFilterRef.current.stop();
      }
      const currentStream = localStreamRef.current;
      if (currentStream) {
        for (const old of currentStream.getVideoTracks()) {
          currentStream.removeTrack(old);
          try {
            old.stop();
          } catch {}
        }
      }

      let nextCamStream: MediaStream | null = null;
      const tryConstraints: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { exact: nextFacing },
            width: { ideal: deviceProfile.isLowEnd ? 640 : 854, max: 1280 },
            height: { ideal: deviceProfile.isLowEnd ? 360 : 480, max: 720 },
            frameRate: { ideal: deviceProfile.isLowEnd ? 18 : 24, max: 24 }
          }
        },
        {
          video: { facingMode: { ideal: nextFacing } }
        }
      ];

      for (const constraints of tryConstraints) {
        try {
          nextCamStream = await navigator.mediaDevices.getUserMedia(constraints);
          if (nextCamStream.getVideoTracks().length > 0) break;
        } catch {}
      }

      // Fallback by deviceId matching rear/front camera label
      if (!nextCamStream && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        if (cams.length > 1) {
          const matched = cams.find((d) => {
            const lbl = (d.label || '').toLowerCase();
            return nextFacing === 'user'
              ? lbl.includes('front') || lbl.includes('user') || lbl.includes('depan')
              : lbl.includes('back') || lbl.includes('rear') || lbl.includes('environment') || lbl.includes('belakang');
          }) || (nextFacing === 'user' ? cams[0] : cams[cams.length - 1]);
          if (matched?.deviceId) {
            nextCamStream = await navigator.mediaDevices.getUserMedia({
              video: { deviceId: { exact: matched.deviceId } }
            });
          }
        } else if (cams.length === 1) {
          nextCamStream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
      }

      const rawNewVideoTrack = nextCamStream?.getVideoTracks()[0];
      if (!rawNewVideoTrack) {
        throw new Error('NO_CAMERA_TRACK');
      }
      rawNewVideoTrack.enabled = true;
      setCameraEnabled(true);
      setHasLiveStreamTracks(true);

      if (rawCameraStreamRef.current) {
        rawCameraStreamRef.current.addTrack(rawNewVideoTrack);
      } else {
        rawCameraStreamRef.current = new MediaStream([rawNewVideoTrack]);
      }

      let outgoingVideoTrack: MediaStreamTrack = rawNewVideoTrack;
      if (activeFilterRef.current !== 'none' && perfTierRef.current !== 'filter_paused' && rawCameraStreamRef.current) {
        const monitor = ensurePerfMonitor();
        if (!faceFilterRef.current) {
          faceFilterRef.current = new LiveFaceFilterProcessor({
            initialFilter: activeFilterRef.current,
            initialTier: perfTierRef.current,
            onFrameRendered: (renderMs) => monitor.recordFrame(renderMs)
          });
        } else {
          faceFilterRef.current.setFilter(activeFilterRef.current);
          faceFilterRef.current.setTier(perfTierRef.current);
        }
        const filteredTrack = await faceFilterRef.current.start(rawCameraStreamRef.current);
        if (filteredTrack) {
          outgoingVideoTrack = filteredTrack;
        }
      }

      if (localStreamRef.current) {
        localStreamRef.current.addTrack(outgoingVideoTrack);
      } else {
        localStreamRef.current = new MediaStream([outgoingVideoTrack]);
      }

      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        void localVideoRef.current.play().catch(() => {});
      }

      // Seamlessly replace video track on all active WebRTC peer connections
      for (const pc of hostPeersRef.current.values()) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(outgoingVideoTrack).catch(() => {});
        }
      }

      if (viewModeRef.current === 'broadcast' && activeStreamRef.current) {
        sendWsPayload({
          type: 'live:media-state',
          streamId: activeStreamRef.current.id,
          cameraEnabled: true,
          micEnabled
        });
      }

      if (relayNeededRef.current && activeStreamRef.current) {
        stopHostMediaRecorder();
        startHostMediaRecorderIfNeeded(activeStreamRef.current.id);
      }

      if (wasRecordingSegment && activeStreamRef.current && localStreamRef.current) {
        startRecordingSegment(activeStreamRef.current.id, localStreamRef.current);
      }
    } catch {
      setFacingMode(prevFacing);
      setRoomError(
        isEn ? 'Failed to switch camera on this device.' : 'Gagal mengganti kamera pada perangkat ini.'
      );
      void acquireRealCameraAndMic(prevFacing);
    }
  };

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      void localVideoRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      void remoteVideoRef.current.play().catch(() => {});
    }
  }, [guests.length, isScreenSharing]);

  const stopScreenShare = useCallback(async () => {
    if (appScreenCapturerRef.current) {
      appScreenCapturerRef.current.stop();
      appScreenCapturerRef.current = null;
    }
    if (screenStreamRef.current) {
      for (const track of screenStreamRef.current.getTracks()) {
        try {
          track.onended = null;
          track.stop();
        } catch {}
      }
      screenStreamRef.current = null;
    }
    isScreenSharingRef.current = false;
    setIsScreenSharing(false);
    setScreenShareMode('none');
    setIsMinimizedForScreenShare(false);

    const rawCamStream = rawCameraStreamRef.current;
    const rawCamTrack = rawCamStream?.getVideoTracks().find((t) => t.readyState === 'live');
    if (rawCamStream && rawCamTrack) {
      let nextTrack: MediaStreamTrack = rawCamTrack;
      if (activeFilterRef.current !== 'none' && perfTierRef.current !== 'filter_paused') {
        const monitor = ensurePerfMonitor();
        if (!faceFilterRef.current) {
          faceFilterRef.current = new LiveFaceFilterProcessor({
            initialFilter: activeFilterRef.current,
            initialTier: perfTierRef.current,
            onFrameRendered: (renderMs) => monitor.recordFrame(renderMs)
          });
        } else {
          faceFilterRef.current.setFilter(activeFilterRef.current);
          faceFilterRef.current.setTier(perfTierRef.current);
        }
        const filtered = await faceFilterRef.current.start(rawCamStream);
        if (filtered) nextTrack = filtered;
      }
      nextTrack.enabled = true;
      setCameraEnabled(true);
      cameraEnabledRef.current = true;
      await swapOutgoingVideoTrack(nextTrack);
      if (viewModeRef.current === 'broadcast' && activeStreamRef.current) {
        sendWsPayload({
          type: 'live:media-state',
          streamId: activeStreamRef.current.id,
          cameraEnabled: true,
          micEnabled: micEnabledRef.current
        });
      }
    } else if (rawCameraStreamRef.current) {
      await handleSwitchCamera(facingMode);
    } else {
      setCameraEnabled(false);
      cameraEnabledRef.current = false;
      if (viewModeRef.current === 'broadcast' && activeStreamRef.current) {
        sendWsPayload({
          type: 'live:media-state',
          streamId: activeStreamRef.current.id,
          cameraEnabled: false,
          micEnabled: micEnabledRef.current
        });
      }
    }
  }, [ensurePerfMonitor, facingMode, sendWsPayload, swapOutgoingVideoTrack]);

  const handleStartLiveBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStartingLive) return;

    const cleanTitle = streamTitleInput.trim();
    if (cleanTitle.length < 3) {
      setRoomError(
        isEn ? 'Please enter a live title (min 3 characters).' : 'Judul Live wajib diisi minimal 3 karakter.'
      );
      return;
    }

    const cleanSchedule = scheduleTextInput.trim();
    if (cleanSchedule.length < 3) {
      setRoomError(
        isEn
          ? 'Please enter a live schedule (min 3 characters).'
          : 'Jadwal Live Video wajib diisi minimal 3 karakter.'
      );
      return;
    }

    let streamToUse = localStreamRef.current;
    const hasLiveTracks = Boolean(
      streamToUse && streamToUse.getTracks().some((track) => track.readyState === 'live')
    );
    if (!hasLiveTracks) {
      streamToUse = await acquireRealCameraAndMic(facingMode);
    }

    if (!streamToUse || streamToUse.getTracks().length === 0) {
      setRoomError(
        isEn
          ? 'Camera and microphone access is required before going live.'
          : 'Kamera dan mikrofon harus aktif sebelum memulai siaran Live.'
      );
      return;
    }

    // Automatically activate camera and microphone tracks when host starts the broadcast session
    const liveVideoTracks = streamToUse.getVideoTracks().filter((t) => t.readyState === 'live');
    const liveAudioTracks = streamToUse.getAudioTracks().filter((t) => t.readyState === 'live');
    for (const vTrack of liveVideoTracks) {
      vTrack.enabled = true;
    }
    for (const aTrack of liveAudioTracks) {
      aTrack.enabled = true;
    }
    if (rawCameraStreamRef.current) {
      for (const vTrack of rawCameraStreamRef.current.getVideoTracks()) {
        vTrack.enabled = true;
      }
      for (const aTrack of rawCameraStreamRef.current.getAudioTracks()) {
        aTrack.enabled = true;
      }
    }
    const autoCamEnabled = liveVideoTracks.length > 0;
    const autoMicEnabled = liveAudioTracks.length > 0;
    const finalizedAudio: LiveAudioSettings = {
      ...draftAudioSettings,
      micVolumePercent: micVolumeRef.current,
      musicVolumePercent: musicVolumeRef.current
    };
    appliedAudioSettingsRef.current = finalizedAudio;
    setAppliedAudioSettings(finalizedAudio);
    saveLiveAudioSettings(finalizedAudio);
    audioMixerRef.current?.stopPreview();
    setIsAudioPreviewPlaying(false);
    audioMixerRef.current?.applySettings(finalizedAudio);
    audioMixerRef.current?.setMicEnabled(autoMicEnabled);
    cameraEnabledRef.current = autoCamEnabled;
    micEnabledRef.current = autoMicEnabled;
    setCameraEnabled(autoCamEnabled);
    setMicEnabled(autoMicEnabled);

    const hostName = currentBreeder?.name || guestHostNameInput.trim() || 'Breeder GeckoHub';
    const hostFarmName = currentBreeder?.farmName || guestHostNameInput.trim() || hostName;
    const hostId = breederIdentity || `guest-host-${viewerSessionId}`;

    setIsStartingLive(true);
    setRoomError(null);
    setStreamEndedNotice(null);
    setRecordingNotice(null);

    try {
      const res = await fetch('/api/live/streams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildScheduleHeaders(pendingStartScheduleId || undefined)
        },
        body: JSON.stringify({
          title: cleanTitle,
          scheduleText: cleanSchedule,
          description: streamDescriptionInput.trim() || undefined,
          thumbnailUrl: streamThumbnailInput.trim() || undefined,
          scheduleId: pendingStartScheduleId || undefined,
          invitedGuests: setupInvitedGuests,
          hostId,
          hostName,
          hostFarmName,
          hostUniqueCode: currentBreeder?.uniqueCode,
          hostPhone: currentBreeder?.phone,
          hostAvatar: currentBreeder?.avatar,
          cameraEnabled: autoCamEnabled,
          micEnabled: autoMicEnabled,
          saveRecordingEnabled
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.stream || !data.hostSecret) {
        throw new Error(data.error || 'Gagal memulai siaran Live.');
      }

      hostSecretRef.current = data.hostSecret;
      saveActiveHostSessionToStorage({
        streamId: data.stream.id,
        hostSecret: data.hostSecret,
        title: data.stream.title,
        startedAt: data.stream.startedAt,
        scheduleId: data.stream.scheduleId,
        savedAt: new Date().toISOString()
      });
      setRecoverableHostSession(null);
      setPendingStartScheduleId(null);
      setAllowChatWhenPaused(true);
      setMobileRoomTab('video');
      setUnreadMobileChatCount(0);
      setActiveStream(data.stream);
      activeStreamRef.current = data.stream;
      setComments([]);
      setPinnedComment(null);
      setGuests([]);
      setGuestRequests([]);
      setBlockedUsers([]);
      setMultiGuestOpen(true);
      setViewerCount(0);
      setLikesCount(0);
      setConnectedPeerCount(0);
      setViewMode('broadcast');
      viewModeRef.current = 'broadcast';

      if (saveRecordingEnabled && data.recordingUploadToken && localStreamRef.current) {
        recordingSessionActiveRef.current = true;
        recordingUploadTokenRef.current = data.recordingUploadToken;
        if (data.recordingOwnerToken) {
          saveLiveOwnerToken(data.stream.id, data.recordingOwnerToken);
        }
        recordingPartRef.current = 0;
        recordingUploadChainRef.current = Promise.resolve();
        recordingStatsRef.current = {
          viewerPeakCount: 0,
          likesCount: 0,
          startedAt: data.stream.startedAt,
          title: data.stream.title,
          scheduleText: cleanSchedule,
          hostName,
          hostFarmName,
          hostUniqueCode: currentBreeder?.uniqueCode,
          hostPhone: currentBreeder?.phone,
          hostAvatar: currentBreeder?.avatar
        };
        startRecordingSegment(data.stream.id, localStreamRef.current);
      } else {
        recordingSessionActiveRef.current = false;
        recordingUploadTokenRef.current = null;
        recordingStatsRef.current = null;
        setIsRecordingCaptureActive(false);
      }

      sendWsPayload({
        type: 'live:host-join',
        streamId: data.stream.id,
        hostSecret: data.hostSecret,
        cameraEnabled: cameraEnabledRef.current || isScreenSharingRef.current,
        micEnabled: micEnabledRef.current
      });
      if (isScreenSharingRef.current && screenShareMode === 'in_app') {
        setIsMinimizedForScreenShare(true);
      }
      if (activeFilterRef.current !== 'none' || isMusicPlayingRef.current) {
        syncBroadcastEffectsMeta(
          activeFilterRef.current,
          currentMusicTrackRef.current,
          isMusicPlayingRef.current
        );
      }
      void fetchSchedules();
    } catch (err: any) {
      setRoomError(err?.message || 'Gagal memulai siaran Live.');
    } finally {
      setIsStartingLive(false);
    }
  };

  const handleEndLiveBroadcast = useCallback(async () => {
    const stream = activeStreamRef.current;
    const secret = hostSecretRef.current;
    const shouldFinalizeRecording =
      recordingSessionActiveRef.current &&
      Boolean(recordingUploadTokenRef.current) &&
      Boolean(stream?.id);
    const uploadToken = recordingUploadTokenRef.current;
    const statsSnapshot = recordingStatsRef.current;

    recordingSessionActiveRef.current = false;
    setIsRecordingCaptureActive(false);
    clearActiveHostSessionStorage();
    setRecoverableHostSession(null);

    if (shouldFinalizeRecording) {
      await stopCurrentRecordingSegment();
    }

    if (stream && secret) {
      sendWsPayload({
        type: 'live:end',
        streamId: stream.id,
        hostSecret: secret
      });
      try {
        await fetch(`/api/live/streams/${stream.id}/end`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hostSecret: secret })
        });
      } catch {}
    }

    hostSecretRef.current = null;
    cleanupMultiGuestAll();
    cleanupAllHostPeers();
    stopLocalCameraAndMic();
    setActiveStream(null);
    activeStreamRef.current = null;
    setComments([]);
    setViewMode('lobby');
    viewModeRef.current = 'lobby';
    sendWsPayload({ type: 'live:subscribe-lobby' });
    void fetchLobbyStreams();
    void fetchSchedules();

    if (shouldFinalizeRecording && stream && uploadToken) {
      const endedAt = new Date().toISOString();
      const startedAt = statsSnapshot?.startedAt || stream.startedAt;
      const durationSeconds = Math.max(
        1,
        Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000)
      );
      recordingUploadTokenRef.current = null;
      recordingStatsRef.current = null;
      setLobbyTab('history');
      setRecordingNotice({
        type: 'info',
        text: isEn
          ? 'Processing your live recording into MP4. It will be ready in Live History shortly.'
          : 'Rekaman Live Video sedang diproses menjadi MP4 dan akan otomatis tersimpan di Riwayat Live Video.'
      });
      try {
        const finRes = await fetch(`/api/live/recordings/${encodeURIComponent(stream.id)}/finalize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-recording-upload-token': uploadToken
          },
          body: JSON.stringify({
            title: statsSnapshot?.title || stream.title,
            scheduleText: statsSnapshot?.scheduleText || stream.scheduleText,
            hostName: statsSnapshot?.hostName || stream.hostName,
            hostFarmName: statsSnapshot?.hostFarmName || stream.hostFarmName,
            hostUniqueCode: statsSnapshot?.hostUniqueCode,
            hostPhone: statsSnapshot?.hostPhone,
            hostAvatar: statsSnapshot?.hostAvatar,
            startedAt,
            endedAt,
            durationSeconds,
            viewerPeakCount: statsSnapshot?.viewerPeakCount ?? 0,
            likesCount: statsSnapshot?.likesCount ?? 0
          })
        });
        const finData = await finRes.json();
        if (finRes.ok && finData.success) {
          if (finData.ownerToken) {
            saveLiveOwnerToken(stream.id, finData.ownerToken);
          }
          void fetchRecordings();
        } else {
          setRecordingNotice({
            type: 'error',
            text: finData.error || (isEn ? 'Failed to process live recording.' : 'Gagal memproses rekaman Live.')
          });
        }
      } catch {
        setRecordingNotice({
          type: 'error',
          text: isEn ? 'Failed to reach server for recording.' : 'Gagal menghubungi server saat memproses rekaman.'
        });
      }
    } else {
      recordingUploadTokenRef.current = null;
      recordingStatsRef.current = null;
    }
  }, [
    cleanupAllHostPeers,
    cleanupMultiGuestAll,
    fetchLobbyStreams,
    fetchRecordings,
    fetchSchedules,
    isEn,
    sendWsPayload,
    stopCurrentRecordingSegment,
    stopLocalCameraAndMic
  ]);

  // Pause & Resume Live Broadcast (Host Only)
  const handlePauseLive = useCallback(async () => {
    const stream = activeStreamRef.current;
    const secret = hostSecretRef.current;
    if (!stream || !secret || viewModeRef.current !== 'broadcast' || isTogglingPause) return;
    setIsTogglingPause(true);
    try {
      prePauseStatesRef.current = {
        cam: cameraEnabledRef.current,
        mic: micEnabledRef.current,
        musicPlaying: isMusicPlayingRef.current
      };

      // Temporarily mute local camera & microphone + pause music & media recorders without closing session
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          track.enabled = false;
        }
      }
      if (rawCameraStreamRef.current) {
        for (const track of rawCameraStreamRef.current.getTracks()) {
          track.enabled = false;
        }
      }
      audioMixerRef.current?.setMicEnabled(false);
      if (isMusicPlayingRef.current) {
        audioMixerRef.current?.pauseMusic();
      }
      if (recordingRecorderRef.current && recordingRecorderRef.current.state === 'recording') {
        try {
          recordingRecorderRef.current.pause();
        } catch {}
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.pause();
        } catch {}
      }

      const nowPausedIso = new Date().toISOString();
      setActiveStream((prev) =>
        prev
          ? {
              ...prev,
              isPaused: true,
              lifecycleStatus: 'dijeda',
              pausedAt: prev.pausedAt || nowPausedIso
            }
          : prev
      );

      const sent = sendWsPayload({
        type: 'live:pause',
        streamId: stream.id,
        hostSecret: secret,
        allowChatWhenPaused
      });
      if (!sent) {
        const res = await fetch(`/api/live/streams/${encodeURIComponent(stream.id)}/pause`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hostSecret: secret, allowChatWhenPaused })
        });
        const data = await res.json();
        if (res.ok && data.stream) {
          setActiveStream(data.stream);
        }
      }
    } finally {
      setIsTogglingPause(false);
    }
  }, [allowChatWhenPaused, isTogglingPause, sendWsPayload]);

  const handleResumeLive = useCallback(async () => {
    const stream = activeStreamRef.current;
    const secret = hostSecretRef.current;
    if (!stream || !secret || viewModeRef.current !== 'broadcast' || isTogglingPause) return;
    setIsTogglingPause(true);
    try {
      const prev = prePauseStatesRef.current;
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getVideoTracks()) {
          track.enabled = prev.cam;
        }
        for (const track of localStreamRef.current.getAudioTracks()) {
          track.enabled = prev.mic;
        }
      }
      if (rawCameraStreamRef.current) {
        for (const track of rawCameraStreamRef.current.getVideoTracks()) {
          track.enabled = prev.cam;
        }
        for (const track of rawCameraStreamRef.current.getAudioTracks()) {
          track.enabled = prev.mic;
        }
      }
      audioMixerRef.current?.setMicEnabled(prev.mic);
      if (prev.musicPlaying) {
        void audioMixerRef.current?.resumeMusic();
      }
      if (recordingRecorderRef.current && recordingRecorderRef.current.state === 'paused') {
        try {
          recordingRecorderRef.current.resume();
        } catch {}
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
        try {
          mediaRecorderRef.current.resume();
        } catch {}
      }

      const sent = sendWsPayload({
        type: 'live:resume',
        streamId: stream.id,
        hostSecret: secret
      });
      if (!sent) {
        const res = await fetch(`/api/live/streams/${encodeURIComponent(stream.id)}/resume`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hostSecret: secret })
        });
        const data = await res.json();
        if (res.ok && data.stream) {
          setActiveStream(data.stream);
        }
      }
    } finally {
      setIsTogglingPause(false);
    }
  }, [isTogglingPause, sendWsPayload]);

  const handleTogglePausedChat = useCallback(() => {
    const stream = activeStreamRef.current;
    const secret = hostSecretRef.current;
    const next = !allowChatWhenPaused;
    setAllowChatWhenPaused(next);
    if (stream && secret && viewModeRef.current === 'broadcast') {
      sendWsPayload({
        type: 'live:toggle-paused-chat',
        streamId: stream.id,
        hostSecret: secret,
        allowChatWhenPaused: next
      });
    }
  }, [allowChatWhenPaused, sendWsPayload]);

  const handleRecoverHostSession = useCallback(async () => {
    if (!recoverableHostSession || isRecoveringHost) return;
    setIsRecoveringHost(true);
    setRoomError(null);
    try {
      const res = await fetch(
        `/api/live/streams/${encodeURIComponent(recoverableHostSession.streamId)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok || !data.success || !data.stream) {
        clearActiveHostSessionStorage();
        setRecoverableHostSession(null);
        setScheduleNotice({
          type: 'error',
          text: isEn
            ? 'Previous live session has already ended.'
            : 'Sesi Live sebelumnya sudah berakhir.'
        });
        return;
      }

      const media = await acquireRealCameraAndMic(facingMode);
      if (data.stream.isPaused && media) {
        for (const track of media.getTracks()) track.enabled = false;
      }

      hostSecretRef.current = recoverableHostSession.hostSecret;
      setActiveStream(data.stream);
      activeStreamRef.current = data.stream;
      setComments(Array.isArray(data.comments) ? data.comments : []);
      setAllowChatWhenPaused(data.stream.allowChatWhenPaused !== false);
      setViewerCount(Number(data.stream.viewerCount || 0));
      setLikesCount(Number(data.stream.likesCount || 0));
      setGuests(Array.isArray(data.stream.guests) ? data.stream.guests : []);
      setMultiGuestOpen(data.stream.multiGuestOpen !== false);
      setMobileRoomTab('video');
      setViewMode('broadcast');
      viewModeRef.current = 'broadcast';
      setRecoverableHostSession(null);

      sendWsPayload({
        type: 'live:host-join',
        streamId: data.stream.id,
        hostSecret: recoverableHostSession.hostSecret,
        cameraEnabled: !data.stream.isPaused && cameraEnabledRef.current,
        micEnabled: !data.stream.isPaused && micEnabledRef.current
      });
    } finally {
      setIsRecoveringHost(false);
    }
  }, [
    acquireRealCameraAndMic,
    facingMode,
    isEn,
    isRecoveringHost,
    recoverableHostSession,
    sendWsPayload
  ]);

  // Schedule Management Handlers
  const compressThumbnailFileToDataUrl = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 960;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('CANVAS_ERR'));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => reject(new Error('IMG_ERR'));
        img.src = String(reader.result || '');
      };
      reader.onerror = () => reject(new Error('READ_ERR'));
      reader.readAsDataURL(file);
    });
  }, []);

  const handleScheduleThumbnailUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>, target: 'schedule' | 'setup') => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const dataUrl = await compressThumbnailFileToDataUrl(file);
        if (target === 'schedule') {
          setSchedThumbnail(dataUrl);
        } else {
          setStreamThumbnailInput(dataUrl);
        }
      } catch {
        setScheduleNotice({
          type: 'error',
          text: isEn ? 'Failed to process thumbnail image.' : 'Gagal memproses gambar thumbnail.'
        });
      }
    },
    [compressThumbnailFileToDataUrl, isEn]
  );

  const openCreateScheduleForm = useCallback(() => {
    const def = getDefaultWibScheduleInputs(60);
    setLobbyTab('schedules');
    setReplayingRecording(null);
    setEditingScheduleId(null);
    setSchedTitle('');
    setSchedDesc('');
    setSchedDateWib(def.dateWib);
    setSchedTimeWib(def.timeWib);
    setSchedThumbnail('');
    setSchedInvitedGuests([]);
    setSchedSaveRecording(true);
    setGuestDirectorySearch('');
    setScheduleNotice(null);
    setShowScheduleForm(true);
    void fetchSchedules();
    void fetchBreedersDirectory();
  }, [fetchBreedersDirectory, fetchSchedules]);

  const openEditScheduleForm = useCallback((sched: LiveScheduleViewItem) => {
    setEditingScheduleId(sched.id);
    setSchedTitle(sched.title);
    setSchedDesc(sched.description || '');
    setSchedDateWib(sched.scheduledDateWib);
    setSchedTimeWib(sched.scheduledTimeWib);
    setSchedThumbnail(sched.thumbnailUrl || '');
    setSchedInvitedGuests(sched.invitedGuests || []);
    setSchedSaveRecording(sched.saveRecordingEnabled !== false);
    setGuestDirectorySearch('');
    setScheduleNotice(null);
    setShowScheduleForm(true);
  }, []);

  const toggleInvitedGuestInList = useCallback(
    (
      entry: { id?: string; userId?: string; uniqueCode?: string; name: string; farmName?: string; avatar?: string },
      list: LiveScheduledGuestInvite[],
      setter: React.Dispatch<React.SetStateAction<LiveScheduledGuestInvite[]>>
    ) => {
      const key = entry.uniqueCode || entry.userId || entry.id || entry.name;
      const exists = list.some(
        (g) =>
          (entry.uniqueCode && g.uniqueCode === entry.uniqueCode) ||
          (entry.userId && g.userId === entry.userId) ||
          (entry.id && g.userId === entry.id) ||
          g.id === key
      );
      if (exists) {
        setter(
          list.filter(
            (g) =>
              !(
                (entry.uniqueCode && g.uniqueCode === entry.uniqueCode) ||
                (entry.userId && g.userId === entry.userId) ||
                (entry.id && g.userId === entry.id) ||
                g.id === key
              )
          )
        );
        return;
      }
      if (list.length >= 3) {
        setScheduleNotice({
          type: 'error',
          text: isEn ? 'Maximum 3 Multi-Guest invitations.' : 'Maksimal 3 Guest yang dapat diundang.'
        });
        return;
      }
      setter([
        ...list,
        {
          id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: entry.userId || entry.id,
          uniqueCode: entry.uniqueCode,
          name: entry.name,
          farmName: entry.farmName || entry.name,
          avatar: entry.avatar,
          invitedAt: new Date().toISOString()
        }
      ]);
    },
    [isEn]
  );

  const handleSaveSchedule = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isSavingSchedule) return;
      const title = schedTitle.trim();
      if (title.length < 3) {
        setScheduleNotice({
          type: 'error',
          text: isEn ? 'Schedule title min 3 chars.' : 'Judul jadwal wajib diisi minimal 3 karakter.'
        });
        return;
      }
      setIsSavingSchedule(true);
      setScheduleNotice(null);
      try {
        const hostName = currentBreeder?.name || guestHostNameInput.trim() || 'Breeder GeckoHub';
        const hostFarmName = currentBreeder?.farmName || guestHostNameInput.trim() || hostName;
        const hostId = breederIdentity || liveSubscriberId;
        const url = editingScheduleId
          ? `/api/live/schedules/${encodeURIComponent(editingScheduleId)}`
          : '/api/live/schedules';
        const method = editingScheduleId ? 'PATCH' : 'POST';
        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            ...buildScheduleHeaders(editingScheduleId || undefined)
          },
          body: JSON.stringify({
            title,
            description: schedDesc.trim(),
            scheduledDateWib: schedDateWib,
            scheduledTimeWib: schedTimeWib,
            thumbnailUrl: schedThumbnail || undefined,
            invitedGuests: schedInvitedGuests,
            saveRecordingEnabled: schedSaveRecording,
            hostId,
            hostName,
            hostFarmName,
            hostUniqueCode: currentBreeder?.uniqueCode,
            hostAvatar: currentBreeder?.avatar
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setScheduleNotice({
            type: 'error',
            text: data.error || (isEn ? 'Failed to save schedule.' : 'Gagal menyimpan jadwal Live.')
          });
          return;
        }
        if (data.scheduleOwnerToken && data.schedule?.id) {
          saveScheduleOwnerToken(data.schedule.id, data.scheduleOwnerToken);
        }
        setShowScheduleForm(false);
        setEditingScheduleId(null);
        setScheduleNotice({
          type: 'success',
          text: editingScheduleId
            ? isEn
              ? 'Live schedule updated.'
              : 'Jadwal Live berhasil diperbarui.'
            : isEn
            ? 'Live schedule created.'
            : 'Jadwal Live Video berhasil dibuat.'
        });
        void fetchSchedules();
      } catch {
        setScheduleNotice({
          type: 'error',
          text: isEn ? 'Connection error saving schedule.' : 'Gagal menghubungi server saat menyimpan jadwal.'
        });
      } finally {
        setIsSavingSchedule(false);
      }
    },
    [
      breederIdentity,
      buildScheduleHeaders,
      currentBreeder?.avatar,
      currentBreeder?.farmName,
      currentBreeder?.name,
      currentBreeder?.uniqueCode,
      editingScheduleId,
      fetchSchedules,
      guestHostNameInput,
      isEn,
      isSavingSchedule,
      liveSubscriberId,
      schedDateWib,
      schedDesc,
      schedInvitedGuests,
      schedSaveRecording,
      schedThumbnail,
      schedTimeWib,
      schedTitle
    ]
  );

  const handleCancelSchedule = useCallback(
    async (scheduleId: string) => {
      try {
        const res = await fetch(`/api/live/schedules/${encodeURIComponent(scheduleId)}/cancel`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildScheduleHeaders(scheduleId)
          },
          body: JSON.stringify({
            reason: cancelReasonInput.trim() || undefined
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setScheduleNotice({
            type: 'error',
            text: data.error || (isEn ? 'Failed to cancel schedule.' : 'Gagal membatalkan jadwal.')
          });
          return;
        }
        setConfirmCancelSchedId(null);
        setCancelReasonInput('');
        setScheduleNotice({
          type: 'info',
          text: isEn ? 'Schedule cancelled.' : 'Jadwal Live dibatalkan dan pengingat diberitahu.'
        });
        void fetchSchedules();
      } catch {
        setScheduleNotice({
          type: 'error',
          text: isEn ? 'Connection error.' : 'Gagal terhubung ke server.'
        });
      }
    },
    [buildScheduleHeaders, cancelReasonInput, fetchSchedules, isEn]
  );

  const handleToggleReminder = useCallback(
    async (sched: LiveScheduleViewItem) => {
      const nextEnabled = !sched.hasReminder;
      if (
        nextEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'default'
      ) {
        try {
          void Notification.requestPermission();
        } catch {}
      }
      try {
        const res = await fetch(
          `/api/live/schedules/${encodeURIComponent(sched.id)}/reminder`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...buildScheduleHeaders(sched.id)
            },
            body: JSON.stringify({ enabled: nextEnabled })
          }
        );
        const data = await res.json();
        if (res.ok && data.success) {
          setSchedules((prev) =>
            prev.map((item) =>
              item.id === sched.id
                ? {
                    ...item,
                    hasReminder: nextEnabled,
                    reminderCount: Number(data.reminderCount ?? item.reminderCount ?? 0)
                  }
                : item
            )
          );
          setScheduleNotice({
            type: 'success',
            text: nextEnabled
              ? isEn
                ? `Reminder active for "${sched.title}".`
                : `Pengingat aktif! Anda akan diberi notifikasi 30 menit & 5 menit sebelum "${sched.title}".`
              : isEn
              ? 'Reminder turned off.'
              : 'Pengingat jadwal dimatikan.'
          });
        }
      } catch {}
    },
    [buildScheduleHeaders, isEn]
  );

  const handleMarkNotificationsRead = useCallback(
    async (notificationId?: string) => {
      try {
        await fetch('/api/live/notifications/read', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildScheduleHeaders()
          },
          body: JSON.stringify({ notificationId })
        });
        setNotifications((prev) =>
          prev.map((n) => (!notificationId || n.id === notificationId ? { ...n, isRead: true } : n))
        );
        setUnreadNotifCount((prev) =>
          notificationId ? Math.max(0, prev - 1) : 0
        );
      } catch {}
    },
    [buildScheduleHeaders]
  );

  const handleJoinAsViewer = useCallback(
    (stream: LiveStreamSession) => {
      cleanupMultiGuestAll();
      cleanupViewerRtc();
      setRoomError(null);
      setStreamEndedNotice(null);
      setComments([]);
      setPinnedComment(stream.pinnedComment ?? null);
      setGuests(Array.isArray(stream.guests) ? stream.guests : []);
      setMultiGuestOpen(stream.multiGuestOpen !== false);
      setAllowChatWhenPaused(stream.allowChatWhenPaused !== false);
      setMobileRoomTab('video');
      setUnreadMobileChatCount(0);
      setActiveStream(stream);
      activeStreamRef.current = stream;
      setViewerEffectsBadge(null);
      setViewerCount(stream.viewerCount || 0);
      setLikesCount(stream.likesCount || 0);
      setIsRemoteMuted(false);
      setNeedsUnmuteTap(false);
      setTransportStatus('connecting');
      setViewMode('watch');
      viewModeRef.current = 'watch';

      sendWsPayload({
        type: 'live:viewer-join',
        streamId: stream.id,
        sessionId: viewerSessionId,
        userId: breederIdentity || viewerSessionId,
        userName: currentBreeder?.farmName || currentBreeder?.name || guestViewerName.trim() || 'Penonton',
        farmName: currentBreeder?.farmName
      });
    },
    [
      breederIdentity,
      cleanupMultiGuestAll,
      cleanupViewerRtc,
      currentBreeder?.farmName,
      currentBreeder?.name,
      guestViewerName,
      sendWsPayload,
      viewerSessionId
    ]
  );

  const handleLeaveViewerRoom = useCallback(() => {
    const stream = activeStreamRef.current;
    if (stream) {
      if (isGuestLiveRef.current) {
        sendWsPayload({ type: 'live:guest-leave', streamId: stream.id });
      }
      sendWsPayload({
        type: 'live:viewer-leave',
        streamId: stream.id,
        sessionId: viewerSessionId
      });
    }
    cleanupMultiGuestAll();
    cleanupViewerRtc();
    setActiveStream(null);
    activeStreamRef.current = null;
    setViewerEffectsBadge(null);
    setComments([]);
    setStreamEndedNotice(null);
    setViewMode('lobby');
    viewModeRef.current = 'lobby';
    sendWsPayload({ type: 'live:subscribe-lobby' });
    void fetchLobbyStreams();
  }, [cleanupMultiGuestAll, cleanupViewerRtc, fetchLobbyStreams, sendWsPayload, viewerSessionId]);

  const handleToggleRemoteMute = () => {
    const nextMuted = !isRemoteMuted;
    setIsRemoteMuted(nextMuted);
    setNeedsUnmuteTap(false);
    if (remoteVideoRef.current) {
      remoteVideoRef.current.muted = nextMuted;
      if (!nextMuted) {
        void remoteVideoRef.current.play().catch(() => {});
      }
    }
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    const stream = activeStreamRef.current;
    const clean = commentInput.trim();
    if (!stream || !clean || streamEndedNotice) return;

    const senderName =
      viewMode === 'broadcast'
        ? stream.hostFarmName
        : currentBreeder?.farmName || currentBreeder?.name || guestViewerName.trim() || 'Penonton';

    const ok = sendWsPayload({
      type: 'live:comment',
      streamId: stream.id,
      senderId: viewMode === 'broadcast' ? stream.hostId : breederIdentity || viewerSessionId,
      senderName,
      senderFarmName:
        viewMode === 'broadcast' ? `${stream.hostFarmName} (Host)` : currentBreeder?.farmName,
      text: clean
    });
    if (ok) {
      setCommentInput('');
      setRoomError(null);
    } else {
      setRoomError(isEn ? 'Reconnecting to server...' : 'Sedang menyambung ulang ke server...');
    }
  };

  const handleSendLike = () => {
    const stream = activeStreamRef.current;
    if (!stream || streamEndedNotice) return;
    sendWsPayload({
      type: 'live:like',
      streamId: stream.id,
      senderName: currentBreeder?.farmName || currentBreeder?.name || guestViewerName.trim() || 'Penonton'
    });
  };

  // Pin / Unpin Comment (Host Only)
  const handleTogglePinComment = (comment: LiveStreamComment) => {
    const stream = activeStreamRef.current;
    if (!stream || viewMode !== 'broadcast') return;
    const isAlreadyPinned = pinnedComment?.id === comment.id;
    if (isAlreadyPinned) {
      sendWsPayload({
        type: 'live:unpin-comment',
        streamId: stream.id,
        hostSecret: hostSecretRef.current
      });
    } else {
      sendWsPayload({
        type: 'live:pin-comment',
        streamId: stream.id,
        hostSecret: hostSecretRef.current,
        commentId: comment.id
      });
    }
  };

  // Host Block / Unblock Viewer
  const handleConfirmBlockUser = (e: React.FormEvent) => {
    e.preventDefault();
    const stream = activeStreamRef.current;
    if (!stream || !blockConfirmTarget || viewMode !== 'broadcast') return;
    sendWsPayload({
      type: 'live:block-user',
      streamId: stream.id,
      hostSecret: hostSecretRef.current,
      targetSessionId: blockConfirmTarget.targetSessionId,
      targetUserId: blockConfirmTarget.targetUserId,
      targetUserName: blockConfirmTarget.targetUserName,
      reason: blockReasonInput.trim() || undefined
    });
    setBlockConfirmTarget(null);
    setBlockReasonInput('');
  };

  const handleUnblockUser = (blk: LiveUserBlock) => {
    const stream = activeStreamRef.current;
    if (!stream || viewMode !== 'broadcast') return;
    sendWsPayload({
      type: 'live:unblock-user',
      streamId: stream.id,
      hostSecret: hostSecretRef.current,
      blockId: blk.id,
      targetSessionId: blk.targetSessionId,
      targetUserId: blk.targetUserId
    });
  };

  // Submit Report (Host / Guest / Viewer)
  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const stream = activeStreamRef.current;
    if (!stream || !reportTarget || isSubmittingReport) return;
    const reason = reportReasonInput.trim();
    if (reason.length < 4) {
      setReportNotice({
        type: 'error',
        text: isEn ? 'Report reason must be at least 4 characters.' : 'Alasan laporan minimal 4 karakter.'
      });
      return;
    }

    setIsSubmittingReport(true);
    setReportNotice(null);
    const reporterRole: 'host' | 'guest' | 'viewer' =
      viewMode === 'broadcast' ? 'host' : guestRequestStatus === 'active' ? 'guest' : 'viewer';
    const reporterName =
      viewMode === 'broadcast'
        ? stream.hostFarmName
        : currentBreeder?.farmName || currentBreeder?.name || guestViewerName.trim() || 'Penonton';
    const reporterId = viewMode === 'broadcast' ? stream.hostId : breederIdentity || viewerSessionId;

    try {
      const res = await fetch('/api/live/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          streamId: stream.id,
          streamTitle: stream.title,
          reportedUserId: reportTarget.reportedUserId,
          reportedSessionId: reportTarget.reportedSessionId,
          reportedUserName: reportTarget.reportedUserName,
          commentId: reportTarget.commentId,
          commentText: reportTarget.commentText,
          reporterId,
          reporterName,
          reporterRole,
          reason
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setReportNotice({
          type: 'error',
          text: data.error || (isEn ? 'Failed to submit report.' : 'Gagal mengirim laporan.')
        });
        return;
      }
      setReportNotice({
        type: 'success',
        text: isEn
          ? 'Report submitted to Main Admin for review.'
          : 'Laporan berhasil dikirim dan akan ditinjau oleh Admin Utama.'
      });
      setTimeout(() => {
        setReportTarget(null);
        setReportReasonInput('');
        setReportNotice(null);
      }, 1200);
    } catch {
      setReportNotice({
        type: 'error',
        text: isEn ? 'Connection error while submitting report.' : 'Gagal terhubung ke server.'
      });
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Multi-Guest Controls
  const handleToggleMultiGuestOpen = () => {
    const stream = activeStreamRef.current;
    if (!stream || viewMode !== 'broadcast') return;
    const nextOpen = !multiGuestOpen;
    setMultiGuestOpen(nextOpen);
    sendWsPayload({
      type: 'live:guest-toggle-open',
      streamId: stream.id,
      hostSecret: hostSecretRef.current,
      open: nextOpen
    });
  };

  const handleRequestJoinMultiGuest = () => {
    const stream = activeStreamRef.current;
    if (!stream || viewMode !== 'watch' || streamEndedNotice) return;
    if (!primedGuestStreamRef.current && !primedGuestPromiseRef.current) {
      primedGuestPromiseRef.current = acquireGuestMediaStream(guestFacingMode)
        .then((media) => {
          if (media) {
            for (const track of media.getTracks()) {
              track.enabled = false;
            }
            primedGuestStreamRef.current = media;
          }
          return media;
        })
        .catch(() => null)
        .finally(() => {
          primedGuestPromiseRef.current = null;
        });
    }
    sendWsPayload({
      type: 'live:guest-request',
      streamId: stream.id,
      userName: currentBreeder?.farmName || currentBreeder?.name || guestViewerName.trim() || 'Penonton'
    });
  };

  const handleCancelMultiGuestRequest = () => {
    const stream = activeStreamRef.current;
    releasePrimedGuestStream();
    if (!stream) return;
    sendWsPayload({ type: 'live:guest-cancel-request', streamId: stream.id });
    setGuestRequestStatus('idle');
  };

  const handleApproveGuest = (targetSessionId: string) => {
    const stream = activeStreamRef.current;
    if (!stream || viewMode !== 'broadcast') return;
    sendWsPayload({
      type: 'live:guest-approve',
      streamId: stream.id,
      hostSecret: hostSecretRef.current,
      targetSessionId
    });
  };

  const handleRejectGuest = (targetSessionId: string) => {
    const stream = activeStreamRef.current;
    if (!stream || viewMode !== 'broadcast') return;
    sendWsPayload({
      type: 'live:guest-reject',
      streamId: stream.id,
      hostSecret: hostSecretRef.current,
      targetSessionId
    });
  };

  const handleRemoveGuest = (targetSessionId: string) => {
    const stream = activeStreamRef.current;
    if (!stream || viewMode !== 'broadcast') return;
    sendWsPayload({
      type: 'live:guest-remove',
      streamId: stream.id,
      hostSecret: hostSecretRef.current,
      targetSessionId
    });
  };

  const handleLeaveMultiGuest = () => {
    const stream = activeStreamRef.current;
    stopGuestOutboundOnly();
    if (stream) {
      sendWsPayload({ type: 'live:guest-leave', streamId: stream.id });
    }
  };

  const handleToggleGuestCamera = () => {
    const stream = activeStreamRef.current;
    const next = !guestCameraEnabled;
    setGuestCameraEnabled(next);
    if (guestLocalStreamRef.current) {
      for (const track of guestLocalStreamRef.current.getVideoTracks()) {
        track.enabled = next;
      }
    }
    if (stream && isGuestLiveRef.current) {
      sendWsPayload({
        type: 'live:guest-media-state',
        streamId: stream.id,
        cameraEnabled: next,
        micEnabled: guestMicEnabled
      });
    }
  };

  const handleToggleGuestMic = () => {
    const stream = activeStreamRef.current;
    const next = !guestMicEnabled;
    setGuestMicEnabled(next);
    if (guestLocalStreamRef.current) {
      for (const track of guestLocalStreamRef.current.getAudioTracks()) {
        track.enabled = next;
      }
    }
    if (stream && isGuestLiveRef.current) {
      sendWsPayload({
        type: 'live:guest-media-state',
        streamId: stream.id,
        cameraEnabled: guestCameraEnabled,
        micEnabled: next
      });
    }
  };

  const handleSwitchGuestCamera = async () => {
    if (!guestLocalStreamRef.current || !navigator.mediaDevices?.getUserMedia) return;
    const nextFacing = guestFacingMode === 'user' ? 'environment' : 'user';
    setGuestFacingMode(nextFacing);
    try {
      for (const oldTrack of guestLocalStreamRef.current.getVideoTracks()) {
        guestLocalStreamRef.current.removeTrack(oldTrack);
        try {
          oldTrack.stop();
        } catch {}
      }
      const nextCam = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextFacing } }
      });
      const newTrack = nextCam.getVideoTracks()[0];
      if (!newTrack) return;
      newTrack.enabled = true;
      setGuestCameraEnabled(true);
      guestLocalStreamRef.current.addTrack(newTrack);
      setGuestLocalStream(new MediaStream(guestLocalStreamRef.current.getTracks()));
      for (const pc of mgOutboundPeersRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(newTrack).catch(() => {});
        }
      }
      if (activeStreamRef.current) {
        sendWsPayload({
          type: 'live:guest-media-state',
          streamId: activeStreamRef.current.id,
          cameraEnabled: true,
          micEnabled: guestMicEnabled
        });
      }
    } catch {
      setRoomError(isEn ? 'Failed to switch guest camera.' : 'Gagal mengganti kamera tamu.');
    }
  };

  const handleDownloadRecording = useCallback(
    async (rec: LiveRecordingViewItem) => {
      if (rec.status !== 'ready' || !rec.canDownload || downloadingRecordingId) return;
      setDownloadingRecordingId(rec.id);
      setRecordingNotice(null);
      try {
        const res = await fetch(`/api/live/recordings/${encodeURIComponent(rec.id)}/download`, {
          method: 'GET',
          headers: buildRecordingAuthHeaders(rec.streamId)
        });
        if (!res.ok) {
          let errMsg = isEn ? 'Failed to download MP4 recording.' : 'Gagal mengunduh rekaman MP4.';
          try {
            const errJson = await res.json();
            if (errJson?.error) errMsg = errJson.error;
          } catch {}
          setRecordingNotice({ type: 'error', text: errMsg });
          return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const slug =
          rec.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48) || 'live-geckohub';
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `GeckoHub-${slug}.mp4`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => {
          try {
            URL.revokeObjectURL(url);
          } catch {}
        }, 4000);
      } catch {
        setRecordingNotice({
          type: 'error',
          text: isEn ? 'Connection error while downloading recording.' : 'Terjadi gangguan jaringan saat mengunduh rekaman.'
        });
      } finally {
        setDownloadingRecordingId(null);
      }
    },
    [buildRecordingAuthHeaders, downloadingRecordingId, isEn]
  );

  const handleDeleteOwnRecording = useCallback(
    async (rec: LiveRecordingViewItem) => {
      if (!rec.isOwner || deletingRecordingId) return;
      setDeletingRecordingId(rec.id);
      try {
        const res = await fetch(`/api/live/recordings/${encodeURIComponent(rec.id)}`, {
          method: 'DELETE',
          headers: buildRecordingAuthHeaders(rec.streamId)
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setRecordings((prev) => prev.filter((item) => item.id !== rec.id));
          if (replayingRecording?.id === rec.id) {
            setReplayingRecording(null);
          }
          setConfirmDeleteId(null);
        } else {
          setRecordingNotice({
            type: 'error',
            text: data.error || (isEn ? 'Failed to delete recording.' : 'Gagal menghapus rekaman.')
          });
        }
      } catch {
        setRecordingNotice({
          type: 'error',
          text: isEn ? 'Connection error while deleting recording.' : 'Gagal menghubungi server saat menghapus rekaman.'
        });
      } finally {
        setDeletingRecordingId(null);
      }
    },
    [buildRecordingAuthHeaders, deletingRecordingId, isEn, replayingRecording?.id]
  );

  const getReplayStreamUrl = useCallback(
    (rec: LiveRecordingViewItem) => {
      const base = rec.playbackUrl || `/api/live/recordings/${encodeURIComponent(rec.id)}/stream`;
      if (rec.isHiddenByAdmin && externalAdminToken) {
        return `${base}?adminToken=${encodeURIComponent(externalAdminToken)}`;
      }
      return base;
    },
    [externalAdminToken]
  );

  const handleCloseModal = useCallback(() => {
    if (viewModeRef.current === 'broadcast' && activeStreamRef.current) {
      void handleEndLiveBroadcast();
    } else if (viewModeRef.current === 'watch' && activeStreamRef.current) {
      handleLeaveViewerRoom();
    } else {
      cleanupMultiGuestAll();
      cleanupAllHostPeers();
      cleanupViewerRtc();
      stopLocalCameraAndMic();
      setViewMode('lobby');
    }
    onClose();
  }, [
    cleanupAllHostPeers,
    cleanupMultiGuestAll,
    cleanupViewerRtc,
    handleEndLiveBroadcast,
    handleLeaveViewerRoom,
    onClose,
    stopLocalCameraAndMic
  ]);

  const filteredSortedBreeders = useMemo(() => {
    const query = guestDirectorySearch.trim().toLowerCase();
    const seen = new Set<string>();
    const list: BreederDirectoryEntry[] = [];
    for (const b of breedersDirectory) {
      if (b.id === breederIdentity) continue;
      if (b.uniqueCode && currentBreeder?.uniqueCode && b.uniqueCode === currentBreeder.uniqueCode) {
        continue;
      }
      const farmLower = (b.farmName || '').trim().toLowerCase();
      const nameLower = (b.name || '').trim().toLowerCase();
      if (farmLower && EXCLUDED_LIVE_BREEDER_NAMES.has(farmLower)) continue;
      if (nameLower && EXCLUDED_LIVE_BREEDER_NAMES.has(nameLower)) continue;

      const display = (b.farmName || b.name || '').trim();
      const norm = display.toLowerCase();
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);

      if (query) {
        const cleanQuery = query.replace(/^@+/, '');
        const farmNorm = farmLower.replace(/^@+/, '');
        const nameNorm = nameLower.replace(/^@+/, '');
        const codeNorm = (b.uniqueCode || '').trim().toLowerCase();
        const matchesPrefix =
          farmNorm.startsWith(cleanQuery) ||
          nameNorm.startsWith(cleanQuery) ||
          codeNorm.startsWith(cleanQuery);
        if (!matchesPrefix) continue;
      }
      list.push(b);
    }
    list.sort((a, b) =>
      (a.farmName || a.name).localeCompare(b.farmName || b.name, 'id', {
        sensitivity: 'base'
      })
    );
    return list;
  }, [
    breederIdentity,
    breedersDirectory,
    currentBreeder?.uniqueCode,
    guestDirectorySearch
  ]);

  if (!isOpen) return null;

  const activeFilterPreset =
    LIVE_FACE_FILTER_PRESETS.find((f) => f.id === activeFilterId) || LIVE_FACE_FILTER_PRESETS[0];
  const selectedPlaylist =
    breederPlaylists.find((p) => p.id === selectedPlaylistId) || breederPlaylists[0] || null;

  const renderEffectsDrawers = () => (
    <>
      {adaptiveNotice && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-start justify-between gap-2 text-[11px] text-amber-200">
          <div className="flex items-start gap-1.5 min-w-0">
            <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{adaptiveNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setAdaptiveNotice(null)}
            className="text-amber-300/80 hover:text-white cursor-pointer shrink-0"
            aria-label={isEn ? 'Close notice' : 'Tutup pemberitahuan'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeToolDrawer === 'filter' && (
        <div className="p-3 rounded-2xl bg-neutral-900/95 border border-neutral-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-extrabold text-white truncate">
                {isEn ? 'Screen Filter' : 'Filter Layar'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-950 border border-neutral-800 text-[10px] font-mono text-neutral-300">
                <Cpu className="w-3 h-3 text-emerald-400" />
                <span>
                  {perfTier === 'high'
                    ? 'HD'
                    : perfTier === 'balanced'
                    ? 'Stabil'
                    : perfTier === 'low'
                    ? 'Hemat'
                    : 'Jeda'}
                  {perfTelemetry && activeFilterId !== 'none'
                    ? ` · ${perfTelemetry.measuredFps}fps`
                    : ''}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setActiveToolDrawer('none')}
                className="p-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
                aria-label={isEn ? 'Close Filter' : 'Tutup Filter'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {LIVE_FACE_FILTER_PRESETS.map((preset) => {
              const selected = activeFilterId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!hasLiveStreamTracks && !cameraEnabled}
                  onClick={() => void handleSelectFaceFilter(preset.id)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-45 ${
                    selected
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: preset.badgeColor }}
                  />
                  <span className="truncate">{isEn ? preset.labelEn : preset.labelId}</span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] text-neutral-400 leading-relaxed">
            {isEn
              ? 'Filters apply directly to the live video stream seen by viewers and auto-adjust if device load increases.'
              : 'Filter langsung diterapkan ke video siaran penonton dan otomatis menyesuaikan performa perangkat.'}
          </p>
        </div>
      )}

      {activeToolDrawer === 'audio' && (
        <div className="p-3.5 rounded-2xl bg-neutral-900/95 border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-extrabold text-white truncate">
                {isEn ? 'LIVE Audio Settings' : 'Pengaturan Audio LIVE'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-neutral-950 border border-neutral-700 text-[10px] font-bold text-emerald-300 shrink-0">
                {audioQualityTier === 'low'
                  ? isEn
                    ? 'Low CPU'
                    : 'Hemat CPU'
                  : audioQualityTier === 'balanced'
                  ? isEn
                    ? 'Balanced'
                    : 'Seimbang'
                  : isEn
                  ? 'Pro DSP'
                  : 'Pro DSP'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveToolDrawer('none')}
              className="p-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer shrink-0"
              aria-label={isEn ? 'Close Audio Settings' : 'Tutup Pengaturan Audio LIVE'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Preset Audio Selection */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-neutral-300">
                {isEn ? 'Audio Presets' : 'Preset Audio'}
              </span>
              {draftAudioSettings.preset === 'custom' && (
                <span className="text-[10px] font-bold text-amber-300">Custom</span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {LIVE_AUDIO_PRESETS.map((preset) => {
                const active = draftAudioSettings.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectAudioPreset(preset.id)}
                    className={`min-h-[36px] px-2 py-1.5 rounded-xl border text-[11px] font-extrabold cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-500 border-emerald-400 text-neutral-950'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-600'
                    }`}
                  >
                    {isEn ? preset.labelEn : preset.labelId}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Effect ON/OFF Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                {
                  key: 'equalizerEnabled',
                  titleId: 'Audio Equalizer',
                  titleEn: 'Audio Equalizer',
                  descId: 'Atur karakter Bass, Mid, Treble',
                  descEn: 'Shape Bass, Mid, Treble tone'
                },
                {
                  key: 'bassBoosterEnabled',
                  titleId: 'Bass Booster',
                  titleEn: 'Bass Booster',
                  descId: 'Bass lebih bertenaga anti-pecah',
                  descEn: 'Punchy low end with distortion guard'
                },
                {
                  key: 'stabilizerEnabled',
                  titleId: 'Audio Stabilizer',
                  titleEn: 'Audio Stabilizer',
                  descId: 'Compressor & Limiter cegah clipping',
                  descEn: 'Compressor & Limiter prevent clipping'
                },
                {
                  key: 'noiseReductionEnabled',
                  titleId: 'Noise Reduction',
                  titleEn: 'Noise Reduction',
                  descId: 'Kurangi bising sekitar jaga suara host',
                  descEn: 'Reduce room noise, keep voice clear'
                },
                {
                  key: 'duckingEnabled',
                  titleId: 'Auto Ducking Musik',
                  titleEn: 'Auto Music Ducking',
                  descId: 'Turunkan musik saat host berbicara',
                  descEn: 'Lower music automatically when speaking'
                }
              ] as const
            ).map((item) => {
              const enabled = Boolean(draftAudioSettings[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => handleUpdateDraftAudio({ [item.key]: !enabled })}
                  className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                    enabled
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-neutral-950 border-neutral-800 hover:border-neutral-700'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-white truncate">
                      {isEn ? item.titleEn : item.titleId}
                    </p>
                    <p className="text-[10px] text-neutral-400 truncate">
                      {isEn ? item.descEn : item.descId}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                      enabled
                        ? 'bg-emerald-500 text-neutral-950'
                        : 'bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    {enabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Equalizer & Bass Booster Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800">
            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200">Bass (EQ)</span>
                <span className="font-mono text-emerald-400">
                  {draftAudioSettings.bassDb > 0
                    ? `+${draftAudioSettings.bassDb.toFixed(1)}`
                    : draftAudioSettings.bassDb.toFixed(1)}{' '}
                  dB
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={8}
                step={0.5}
                disabled={!draftAudioSettings.equalizerEnabled}
                value={draftAudioSettings.bassDb}
                onChange={(e) => handleUpdateDraftAudio({ bassDb: Number(e.target.value) })}
                className="w-full accent-emerald-500 cursor-pointer disabled:opacity-40"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200">Mid (EQ)</span>
                <span className="font-mono text-emerald-400">
                  {draftAudioSettings.midDb > 0
                    ? `+${draftAudioSettings.midDb.toFixed(1)}`
                    : draftAudioSettings.midDb.toFixed(1)}{' '}
                  dB
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={6}
                step={0.5}
                disabled={!draftAudioSettings.equalizerEnabled}
                value={draftAudioSettings.midDb}
                onChange={(e) => handleUpdateDraftAudio({ midDb: Number(e.target.value) })}
                className="w-full accent-emerald-500 cursor-pointer disabled:opacity-40"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200">Treble (EQ)</span>
                <span className="font-mono text-emerald-400">
                  {draftAudioSettings.trebleDb > 0
                    ? `+${draftAudioSettings.trebleDb.toFixed(1)}`
                    : draftAudioSettings.trebleDb.toFixed(1)}{' '}
                  dB
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={6}
                step={0.5}
                disabled={!draftAudioSettings.equalizerEnabled}
                value={draftAudioSettings.trebleDb}
                onChange={(e) => handleUpdateDraftAudio({ trebleDb: Number(e.target.value) })}
                className="w-full accent-emerald-500 cursor-pointer disabled:opacity-40"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200">Bass Booster</span>
                <span className="font-mono text-emerald-400">
                  {draftAudioSettings.bassBoostLevel}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={!draftAudioSettings.bassBoosterEnabled}
                value={draftAudioSettings.bassBoostLevel}
                onChange={(e) =>
                  handleUpdateDraftAudio({ bassBoostLevel: Number(e.target.value) })
                }
                className="w-full accent-emerald-500 cursor-pointer disabled:opacity-40"
              />
            </label>
          </div>

          {/* Mic & Music Balance Volumes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800">
            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200 flex items-center gap-1">
                  <Mic className="w-3 h-3 text-emerald-400" />
                  <span>{isEn ? 'Mic Volume' : 'Volume Mikrofon'}</span>
                </span>
                <span className="font-mono text-emerald-400">
                  {draftAudioSettings.micVolumePercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={draftAudioSettings.micVolumePercent}
                onChange={(e) => handleChangeMicVolume(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200 flex items-center gap-1">
                  <Music className="w-3 h-3 text-emerald-400" />
                  <span>{isEn ? 'Music Volume' : 'Volume Musik'}</span>
                </span>
                <span className="font-mono text-emerald-400">
                  {draftAudioSettings.musicVolumePercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={draftAudioSettings.musicVolumePercent}
                onChange={(e) => handleChangeMusicVolume(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </label>
          </div>

          {JSON.stringify(draftAudioSettings) !== JSON.stringify(appliedAudioSettings) && (
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/35 text-[11px] text-amber-200 flex items-center justify-between gap-2">
              <span>
                {isEn
                  ? 'Changes are in preview mode. Tap "Apply Live Video" to push to viewers.'
                  : 'Perubahan siap diuji. Klik "Terapkan Live Video" agar langsung didengar penonton.'}
              </span>
            </div>
          )}

          {audioApplyNotice && (
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-[11px] text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{audioApplyNotice}</span>
            </div>
          )}

          {/* Preview, Reset & Apply Actions */}
          <div className="space-y-2 pt-0.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleToggleAudioPreview()}
                className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  isAudioPreviewPlaying
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-neutral-950 border-neutral-700 text-white hover:bg-neutral-800'
                }`}
              >
                {isAudioPreviewPlaying ? (
                  <Square className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span>
                  {isAudioPreviewPlaying
                    ? isEn
                      ? 'Stop Preview'
                      : 'Hentikan Preview'
                    : isEn
                    ? 'Preview Audio'
                    : 'Preview Audio'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleResetAudioSettings()}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Reset' : 'Reset Pengaturan'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleApplyAudioSettings()}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <CheckCheck className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Apply Live Video' : 'Terapkan Live Video'}</span>
            </button>
          </div>

          <p className="text-[10px] text-neutral-400 leading-relaxed">
            {isEn
              ? 'All audio DSP (Equalizer, Bass Booster, Stabilizer, Noise Reduction, and Ducking) processes the outgoing LIVE broadcast audio heard by viewers.'
              : 'Seluruh efek (Equalizer, Bass Booster, Stabilizer, Noise Reduction, dan Ducking) diproses langsung pada jalur audio LIVE yang didengar penonton.'}
          </p>
        </div>
      )}

      {activeToolDrawer === 'music' && (
        <div className="p-3 rounded-2xl bg-neutral-900/95 border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Music className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-extrabold text-white truncate">
                {isEn ? 'Live Licensed Music & Playlist' : 'Musik Live & Playlist Pribadi'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveToolDrawer('none')}
              className="p-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer shrink-0"
              aria-label={isEn ? 'Close Music' : 'Tutup Musik'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Now Playing Transport */}
          <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-white truncate">
                {currentMusicTrack
                  ? currentMusicTrack.title
                  : isEn
                  ? 'No background music playing'
                  : 'Belum ada musik diputar'}
              </p>
              <p className="text-[10px] text-neutral-400 truncate">
                {currentMusicTrack
                  ? `${currentMusicTrack.artist} · ${currentMusicTrack.licenseType}`
                  : isEn
                  ? 'Select a licensed track below to mix into Live audio'
                  : 'Pilih lagu berlisensi di bawah untuk diputar saat Live'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!currentMusicTrack}
                onClick={() => void handleToggleMusicPlayback()}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                title={isMusicPlaying ? (isEn ? 'Pause' : 'Jeda') : isEn ? 'Play' : 'Putar'}
              >
                {isMusicPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isMusicPlaying ? (isEn ? 'Pause' : 'Jeda') : isEn ? 'Play' : 'Putar'}</span>
              </button>
              <button
                type="button"
                disabled={musicCatalog.length === 0 && !selectedPlaylist?.tracks.length}
                onClick={handleNextMusicTrack}
                className="min-h-[34px] px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                title={isEn ? 'Next Track' : 'Lagu Berikutnya'}
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!currentMusicTrack}
                onClick={handleStopMusic}
                className="min-h-[34px] px-2 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                title={isEn ? 'Stop Music' : 'Matikan Musik'}
              >
                <Square className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Separate Mic & Music Volume Controls (Voice Priority) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200 flex items-center gap-1">
                  <Mic className="w-3 h-3 text-emerald-400" />
                  <span>{isEn ? 'Mic Volume' : 'Volume Mikrofon'}</span>
                </span>
                <span className="font-mono text-emerald-400">{micVolumePercent}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={micVolumePercent}
                onChange={(e) => handleChangeMicVolume(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-neutral-200 flex items-center gap-1">
                  <Music className="w-3 h-3 text-emerald-400" />
                  <span>{isEn ? 'Music Volume' : 'Volume Musik'}</span>
                </span>
                <span className="font-mono text-emerald-400">{musicVolumePercent}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={musicVolumePercent}
                onChange={(e) => handleChangeMusicVolume(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </label>
          </div>

          {musicError && (
            <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300">
              {musicError}
            </div>
          )}

          {/* Catalog vs Breeder Personal Playlist Tabs */}
          <div className="flex items-center gap-1.5 bg-neutral-950 p-1 rounded-xl border border-neutral-800">
            <button
              type="button"
              onClick={() => setMusicDrawerTab('catalog')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                musicDrawerTab === 'catalog'
                  ? 'bg-emerald-500 text-neutral-950'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              {isEn ? 'Licensed Catalog' : 'Musik Berlisensi'}
            </button>
            <button
              type="button"
              onClick={() => setMusicDrawerTab('playlist')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                musicDrawerTab === 'playlist'
                  ? 'bg-emerald-500 text-neutral-950'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? `Personal Playlist (${breederPlaylists.length})`
                  : `Playlist Pribadi (${breederPlaylists.length})`}
              </span>
            </button>
          </div>

          {musicDrawerTab === 'catalog' ? (
            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
              {musicCatalog.map((track) => {
                const isPlayingThis = currentMusicTrack?.id === track.id && isMusicPlaying;
                return (
                  <div
                    key={track.id}
                    className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
                      currentMusicTrack?.id === track.id
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-neutral-950 border-neutral-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-white truncate">{track.title}</p>
                      <p className="text-[10px] text-neutral-400 truncate">
                        {track.category} · {track.licenseType}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          isPlayingThis ? void handleToggleMusicPlayback() : void handlePlayMusicTrack(track)
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        {isPlayingThis ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        <span>{isPlayingThis ? (isEn ? 'Pause' : 'Jeda') : isEn ? 'Play' : 'Putar'}</span>
                      </button>
                      {playlistAuthOk && (
                        <button
                          type="button"
                          onClick={() => void handleAddTrackToPlaylist(track)}
                          className="px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          title={isEn ? 'Save to Personal Playlist' : 'Simpan ke Playlist Pribadi'}
                        >
                          <Plus className="w-3 h-3 text-emerald-400" />
                          <span className="hidden sm:inline">{isEn ? 'Save' : 'Simpan'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {!playlistAuthOk ? (
                <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-[11px] text-neutral-300">
                  {isEn
                    ? 'Sign in with your Breeder Account to save permanent personal playlists across devices and sessions.'
                    : 'Masuk ke Akun Breeder untuk membuat dan menyimpan Playlist Pribadi secara permanen di semua perangkat.'}
                </div>
              ) : (
                <>
                  <form onSubmit={handleCreatePlaylist} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={60}
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      placeholder={isEn ? 'New playlist name...' : 'Nama playlist baru...'}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 text-[11px] text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={isSavingPlaylist || newPlaylistName.trim().length < 2}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-extrabold cursor-pointer disabled:opacity-45 shrink-0"
                    >
                      {isEn ? 'Create' : 'Buat'}
                    </button>
                  </form>

                  {breederPlaylists.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {breederPlaylists.map((pl) => (
                        <div
                          key={pl.id}
                          className={`inline-flex items-center rounded-lg border text-[11px] font-bold ${
                            selectedPlaylist?.id === pl.id
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedPlaylistId(pl.id)}
                            className="px-2.5 py-1 cursor-pointer"
                          >
                            {pl.name} ({pl.tracks.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePlaylist(pl.id)}
                            className="pr-2 py-1 text-neutral-400 hover:text-rose-400 cursor-pointer"
                            title={isEn ? 'Delete playlist' : 'Hapus playlist'}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedPlaylist ? (
                    <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                      {selectedPlaylist.tracks.length === 0 ? (
                        <p className="text-[11px] text-neutral-400 py-2 text-center">
                          {isEn
                            ? 'Playlist is empty. Save tracks from Licensed Catalog or upload an MP3 below.'
                            : 'Playlist masih kosong. Simpan musik dari tab Musik Berlisensi atau upload MP3 di bawah.'}
                        </p>
                      ) : (
                        selectedPlaylist.tracks.map((track) => {
                          const isPlayingThis = currentMusicTrack?.id === track.id && isMusicPlaying;
                          return (
                            <div
                              key={track.id}
                              className="p-2 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold text-white truncate">{track.title}</p>
                                <p className="text-[10px] text-neutral-400 truncate">{track.artist}</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isPlayingThis
                                      ? void handleToggleMusicPlayback()
                                      : void handlePlayMusicTrack(track)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-extrabold cursor-pointer"
                                >
                                  {isPlayingThis ? (isEn ? 'Pause' : 'Jeda') : isEn ? 'Play' : 'Putar'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRemoveTrackFromPlaylist(selectedPlaylist.id, track.id)
                                  }
                                  className="p-1.5 rounded-lg bg-neutral-800 hover:bg-rose-950/70 text-neutral-300 hover:text-rose-300 cursor-pointer"
                                  title={isEn ? 'Remove from playlist' : 'Hapus dari playlist'}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : null}

                  <div className="pt-1 border-t border-neutral-800">
                    <button
                      type="button"
                      onClick={() => setShowCustomTrackForm((prev) => !prev)}
                      className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {showCustomTrackForm
                          ? isEn
                            ? 'Hide MP3 Upload Form'
                            : 'Tutup Upload MP3'
                          : isEn
                          ? 'Upload MP3 from Android Storage'
                          : 'Upload Mp3 dari penyimpanan android'}
                      </span>
                    </button>

                    {showCustomTrackForm && (
                      <form onSubmit={handleUploadMp3ToPlaylist} className="mt-2 space-y-2">
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={customTrackTitle}
                          onChange={(e) => setCustomTrackTitle(e.target.value)}
                          placeholder={isEn ? 'Track title *' : 'Judul musik *'}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-white placeholder-neutral-500"
                        />

                        <input
                          ref={mp3FileInputRef}
                          type="file"
                          accept=".mp3,audio/mpeg,audio/*"
                          onChange={handleSelectMp3File}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => mp3FileInputRef.current?.click()}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-dashed border-emerald-500/45 text-[11px] font-bold text-emerald-300 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {selectedMp3File
                              ? `${selectedMp3File.name} (${formatFileSize(selectedMp3File.size)})`
                              : isEn
                              ? 'Upload MP3 from Android Storage'
                              : 'Upload Mp3 dari penyimpanan android'}
                          </span>
                        </button>

                        <button
                          type="submit"
                          disabled={isUploadingMp3 || !selectedMp3File || !customTrackTitle.trim()}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                        >
                          {isUploadingMp3 && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>
                            {isUploadingMp3
                              ? isEn
                                ? 'Uploading...'
                                : 'Mengupload...'
                              : isEn
                              ? 'Save to Playlist'
                              : 'Simpan ke Playlist'}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );

  return (
    <>
      {isMinimizedForScreenShare && viewMode === 'broadcast' && activeStream && (
        <div
          data-live-pip-bar="true"
          className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:w-[400px] z-[75] rounded-2xl bg-neutral-950/95 border border-emerald-500/60 shadow-2xl p-3 flex items-center justify-between gap-2.5"
        >
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">
                LIVE {formatDuration(elapsedSeconds)} · {isEn ? 'Screen Sharing' : 'Bagikan Layar Aktif'}
              </p>
              <p className="text-[10px] text-emerald-300 font-mono truncate">
                {viewerCount} {isEn ? 'viewers' : 'penonton'} · {signalSpeedKbps.toFixed(1)} KB/s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleMic}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                micEnabled
                  ? 'bg-neutral-900 border-neutral-700 text-white'
                  : 'bg-rose-950/80 border-rose-700 text-rose-300'
              }`}
              title={micEnabled ? (isEn ? 'Mute Mic' : 'Bisukan Mikrofon') : (isEn ? 'Unmute Mic' : 'Nyalakan Mikrofon')}
            >
              {micEnabled ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setIsMinimizedForScreenShare(false)}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer"
            >
              {isEn ? 'Open Live' : 'Buka Live'}
            </button>

            <button
              type="button"
              onClick={() => void stopScreenShare()}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer"
            >
              {isEn ? 'Stop' : 'Hentikan'}
            </button>
          </div>
        </div>
      )}

      <div
        data-live-modal-root="true"
        className={
          isMinimizedForScreenShare
            ? 'pointer-events-none opacity-0 fixed -z-10 inset-0 overflow-hidden'
            : 'fixed inset-0 z-70 flex items-center justify-center p-2 sm:p-5 bg-black/90 overflow-y-auto'
        }
        onClick={isMinimizedForScreenShare ? undefined : handleCloseModal}
      >
        <div
          className="relative w-full max-w-5xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[94vh] animate-in fade-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
        {/* Top Modal Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-4 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white tracking-tight truncate">
                {viewMode === 'lobby'
                  ? 'Live Video'
                  : viewMode === 'setup'
                  ? isEn
                    ? 'Streaming Settings'
                    : 'Pengaturan Streaming'
                  : activeStream?.title || 'Live Video'}
              </h2>
              <div className="flex items-center gap-2 whitespace-nowrap text-[11px] text-neutral-400">
                <span className="inline-flex items-center gap-1">
                  {wsConnected ? (
                    <>
                      <Wifi className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400 font-mono tabular-nums font-semibold">
                        {signalSpeedKbps.toFixed(1)} KB/s
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3 text-amber-400" />
                      <span className="text-amber-400 font-medium">
                        {isEn ? 'Connecting...' : 'Menyambungkan...'}
                      </span>
                    </>
                  )}
                </span>
                {viewMode === 'broadcast' && activeStream && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-rose-400 font-bold">
                      {formatDuration(elapsedSeconds)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {viewMode === 'lobby' && (
              <button
                type="button"
                onClick={() => setShowNotificationsPanel((prev) => !prev)}
                aria-label={isEn ? 'Live Notifications' : 'Notifikasi Pengingat Live'}
                className={`relative min-h-[40px] min-w-[40px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl border transition-colors cursor-pointer ${
                  showNotificationsPanel
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-400'
                    : 'bg-neutral-900 border-neutral-800 text-emerald-400 hover:bg-neutral-800'
                }`}
              >
                {unreadNotifCount > 0 ? (
                  <BellRing className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Bell className="w-4 h-4 text-emerald-400" />
                )}
                {unreadNotifCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[10px] font-black leading-none">
                    {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              aria-label={isEn ? 'Close Live Video' : 'Tutup Live Video'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Real-Time Toast Notification Banner */}
        {toastNotification && (
          <div className="px-4 py-2.5 bg-emerald-950/90 border-b border-emerald-500/40 flex items-center justify-between gap-3 text-xs shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <BellRing className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <span className="font-extrabold text-emerald-300 mr-1.5">
                  {toastNotification.title}:
                </span>
                <span className="text-neutral-200">{toastNotification.message}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {toastNotification.streamId && viewMode === 'lobby' && (
                <button
                  type="button"
                  onClick={() => {
                    const matched = streams.find((s) => s.id === toastNotification.streamId);
                    if (matched) handleJoinAsViewer(matched);
                    setToastNotification(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-extrabold cursor-pointer"
                >
                  {isEn ? 'Watch' : 'Tonton'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setToastNotification(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Notifications Drawer */}
        {showNotificationsPanel && (
          <div className="px-4 py-3 bg-neutral-950 border-b border-neutral-800 space-y-2.5 max-h-64 overflow-y-auto shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-black text-white">
                  {isEn ? 'Live Reminder Notifications' : 'Notifikasi Pengingat Live'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkNotificationsRead()}
                    className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-[11px] font-bold text-emerald-300 flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Mark All Read' : 'Tandai Dibaca'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotificationsPanel(false)}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-neutral-500 py-2">
                {isEn
                  ? 'No notifications yet. Enable reminders on upcoming schedules to receive alerts 30m & 5m before Live starts.'
                  : 'Belum ada notifikasi. Aktifkan pengingat pada jadwal Live untuk menerima notifikasi 30 menit & 5 menit sebelum dimulai.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (!n.isRead) void handleMarkNotificationsRead(n.id);
                    }}
                    className={`p-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                      n.isRead
                        ? 'bg-neutral-900/50 border-neutral-800 text-neutral-400'
                        : 'bg-emerald-500/10 border-emerald-500/35 text-neutral-100'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                        )}
                        <p className="font-extrabold text-white">{n.title}</p>
                      </div>
                      <p className="text-[11px] text-neutral-300 leading-snug">{n.message}</p>
                      <p className="text-[10px] text-neutral-500">
                        {formatWibDateTimeDisplay(n.createdAt, isEn)}
                      </p>
                    </div>
                    {n.streamId && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const matched = streams.find((s) => s.id === n.streamId);
                          if (matched) {
                            handleJoinAsViewer(matched);
                            setShowNotificationsPanel(false);
                          } else {
                            void fetchLobbyStreams();
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-extrabold shrink-0 cursor-pointer"
                      >
                        {isEn ? 'Watch' : 'Tonton'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto modal-scroll overscroll-contain p-4 sm:p-6">
          {/* 1. LOBBY VIEW */}
          {viewMode === 'lobby' && (
            <div className="space-y-5">
              {/* Host Session Recovery Banner */}
              {recoverableHostSession && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/45 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn
                          ? 'Active Host Session Found'
                          : 'Sesi Siaran Host Masih Aktif di Server'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-200 truncate">
                      {recoverableHostSession.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isRecoveringHost}
                      onClick={() => void handleRecoverHostSession()}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isRecoveringHost ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>{isEn ? 'Recover Live Session' : 'Pulihkan Sesi Live'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearActiveHostSessionStorage();
                        setRecoverableHostSession(null);
                      }}
                      className="min-h-[40px] px-2.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white text-xs font-bold cursor-pointer"
                    >
                      {isEn ? 'Dismiss' : 'Abaikan'}
                    </button>
                  </div>
                </div>
              )}

              {/* Lobby Navigation Switcher & Action Buttons */}
              <div className="flex flex-col items-start gap-3 border-b border-neutral-800 pb-4">
                <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-neutral-950 border border-neutral-800 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyTab('active');
                      setReplayingRecording(null);
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      lobbyTab === 'active'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Active Streams' : 'Siaran Aktif'}</span>
                    {streams.length > 0 && (
                      <span className="ml-0.5 px-1.5 py-0.5 rounded bg-black/25 font-mono text-[10px] tabular-nums">
                        {streams.length}
                      </span>
                    )}
                  </button>

                  {SHOW_LIVE_SCHEDULE_TAB && (
                    <button
                      type="button"
                      onClick={() => {
                        setLobbyTab('schedules');
                        setReplayingRecording(null);
                        void fetchSchedules();
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        lobbyTab === 'schedules'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Schedules' : 'Jadwal Live'}</span>
                      {schedules.filter(
                        (s) => s.status === 'terjadwal' || s.status === 'menunggu_host'
                      ).length > 0 && (
                        <span className="ml-0.5 px-1.5 py-0.5 rounded bg-black/25 font-mono text-[10px] tabular-nums">
                          {
                            schedules.filter(
                              (s) => s.status === 'terjadwal' || s.status === 'menunggu_host'
                            ).length
                          }
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setLobbyTab('history');
                      void fetchRecordings();
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      lobbyTab === 'history'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Live History' : 'Riwayat Live Video'}</span>
                    {recordings.length > 0 && (
                      <span className="ml-0.5 px-1.5 py-0.5 rounded bg-black/25 font-mono text-[10px] tabular-nums">
                        {recordings.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {recordingNotice && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    recordingNotice.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : recordingNotice.type === 'error'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}
                >
                  <span>{recordingNotice.text}</span>
                  <button
                    type="button"
                    onClick={() => setRecordingNotice(null)}
                    className="text-neutral-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {lobbyTab === 'active' ? (
                <>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      {isEn ? 'Active Live Streams' : 'Siaran Live Aktif'}
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {isEn
                        ? 'Watch Live Video from GeckoHub.Id breeders.'
                        : 'Tonton Live Video dari para breeder GeckoHub.Id.'}
                    </p>
                  </div>

                  {streams.length === 0 ? (
                    <div className="py-12 px-4 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-500 mx-auto">
                        <Video className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-neutral-200">
                          {isEn ? 'No active live streams right now' : 'Belum ada siaran Live yang aktif'}
                        </p>
                        <p className="text-xs text-neutral-500 max-w-md mx-auto">
                          {SHOW_LIVE_BROADCAST_BUTTON
                            ? isEn
                              ? 'Tap "Broadcast Now" to start a real-time broadcast.'
                              : 'Klik "Siarkan Sekarang" untuk memulai siaran langsung.'
                            : isEn
                            ? 'Live Video broadcasts from breeders will appear here automatically once started.'
                            : 'Siaran Live Video dari para breeder akan tampil otomatis di sini saat berlangsung.'}
                        </p>
                      </div>
                      <div className="flex flex-col items-center justify-center gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => handleOpenSetup()}
                          className="min-h-[42px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm whitespace-nowrap transition-colors"
                        >
                          <Camera className="w-4 h-4" />
                          <span>{isEn ? 'Broadcast Live' : 'Siarkan Langsung'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={openCreateScheduleForm}
                          className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm whitespace-nowrap transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{isEn ? 'Create Schedule' : 'Buat Jadwal Live'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {streams.map((stream) => {
                        const stKey: LiveLifecycleStatus =
                          stream.lifecycleStatus ||
                          (stream.isPaused ? 'dijeda' : 'sedang_berlangsung');
                        const stMeta = LIVE_STATUS_META[stKey];
                        return (
                          <div
                            key={stream.id}
                            className="rounded-2xl bg-neutral-950 border border-neutral-800 hover:border-rose-500/40 p-4 flex flex-col justify-between gap-4 transition-colors"
                          >
                            <div className="space-y-2.5">
                              {stream.thumbnailUrl && (
                                <img
                                  src={stream.thumbnailUrl}
                                  alt={stream.title}
                                  className="w-full h-32 object-cover rounded-xl border border-neutral-800"
                                />
                              )}
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${stMeta.badgeClass}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dotClass}`} />
                                  <span>{isEn ? stMeta.labelEn : stMeta.labelId}</span>
                                </span>
                                <div className="flex items-center gap-2.5 text-neutral-400 font-mono tabular-nums">
                                  <span className="inline-flex items-center gap-1">
                                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>{stream.viewerCount}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Heart className="w-3.5 h-3.5 text-rose-400" />
                                    <span>{stream.likesCount}</span>
                                  </span>
                                </div>
                              </div>

                              <div>
                                <h4 className="text-sm font-black text-white line-clamp-2 leading-snug">
                                  {stream.title}
                                </h4>
                                <p className="text-xs text-neutral-400 mt-1 truncate">
                                  {stream.hostFarmName} · {stream.hostName}
                                </p>
                                {stream.description && (
                                  <p className="text-[11px] text-neutral-500 mt-1 line-clamp-2">
                                    {stream.description}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[11px] text-neutral-300">
                                  {stream.category && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300">
                                      <Tag className="w-3 h-3 text-rose-400 shrink-0" />
                                      <span>{stream.category}</span>
                                    </span>
                                  )}
                                  {stream.scheduleText && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300">
                                      <Calendar className="w-3 h-3 text-emerald-400 shrink-0" />
                                      <span className="truncate max-w-[160px]">{stream.scheduleText}</span>
                                    </span>
                                  )}
                                  {stream.guests && stream.guests.length > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
                                      <UserPlus className="w-3 h-3 shrink-0" />
                                      <span>{stream.guests.length} Guest</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleJoinAsViewer(stream)}
                              className="w-full min-h-[44px] py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                            >
                              <Radio className="w-4 h-4" />
                              <span>{isEn ? 'Watch Live' : 'Tonton Live'}</span>
                            </button>
                          </div>
                        );
                      })}
                      </div>
                      <div className="flex flex-col items-start gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenSetup()}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-sm whitespace-nowrap transition-colors"
                        >
                          <Camera className="w-4 h-4" />
                          <span>{isEn ? 'Broadcast Live' : 'Siarkan Langsung'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={openCreateScheduleForm}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-sm whitespace-nowrap transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{isEn ? 'Create Schedule' : 'Buat Jadwal Live'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </>
              ) : lobbyTab === 'schedules' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-white">
                        {isEn ? 'Live Video Schedules (WIB)' : 'Jadwal Live Video (WIB)'}
                      </h3>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        {isEn
                          ? 'Schedule upcoming streams, invite up to 3 Multi-Guests, or activate automatic reminders.'
                          : 'Jadwalkan siaran mendatang, undang maksimal 3 Guest, atau aktifkan pengingat otomatis.'}
                      </p>
                    </div>
                  </div>

                  {scheduleNotice && (
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                        scheduleNotice.type === 'success'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : scheduleNotice.type === 'error'
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      }`}
                    >
                      <span>{scheduleNotice.text}</span>
                      <button
                        type="button"
                        onClick={() => setScheduleNotice(null)}
                        className="text-neutral-400 hover:text-white cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Create / Edit Schedule Form */}
                  {showScheduleForm && (
                    <form
                      onSubmit={handleSaveSchedule}
                      className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-emerald-500/40 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-black text-white flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-emerald-400" />
                          <span>
                            {editingScheduleId
                              ? isEn
                                ? 'Edit Live Schedule'
                                : 'Edit Jadwal Live Video'
                              : isEn
                              ? 'Create Live Schedule'
                              : 'Buat Jadwal Live Video'}
                          </span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setShowScheduleForm(false);
                            setEditingScheduleId(null);
                          }}
                          className="text-neutral-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold text-neutral-300 mb-1">
                            {isEn ? 'Title *' : 'Judul Live *'}
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={schedTitle}
                            onChange={(e) => setSchedTitle(e.target.value)}
                            placeholder={
                              isEn ? 'e.g. Weekend Gecko Auction' : 'Contoh: Lelang Malam Minggu Black Night'
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-300 mb-1">
                            {isEn ? 'Date (WIB) *' : 'Tanggal (WIB) *'}
                          </label>
                          <input
                            type="date"
                            required
                            value={schedDateWib}
                            onChange={(e) => setSchedDateWib(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-300 mb-1">
                            {isEn ? 'Start Time (WIB) *' : 'Jam Mulai (WIB) *'}
                          </label>
                          <input
                            type="time"
                            required
                            value={schedTimeWib}
                            onChange={(e) => setSchedTimeWib(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-300 mb-1">
                          {isEn ? 'Description' : 'Deskripsi Siaran'}
                        </label>
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={schedDesc}
                          onChange={(e) => setSchedDesc(e.target.value)}
                          placeholder={
                            isEn
                              ? 'Describe morphs, Q&A topic, or promo details...'
                              : 'Jelaskan morph yang akan ditampilkan, materi diskusi, atau info promo...'
                          }
                          className="w-full px-3.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-none"
                        />
                      </div>

                      {/* Thumbnail Upload */}
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-neutral-300">
                          {isEn ? 'Thumbnail (Optional)' : 'Thumbnail Live (Opsional)'}
                        </label>
                        <input
                          ref={schedThumbInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => void handleScheduleThumbnailUpload(e, 'schedule')}
                          className="hidden"
                        />
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => schedThumbInputRef.current?.click()}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-dashed border-neutral-700 text-xs font-bold text-emerald-300 flex items-center gap-2 cursor-pointer"
                          >
                            <ImagePlus className="w-4 h-4" />
                            <span>{isEn ? 'Choose Image' : 'Pilih Gambar'}</span>
                          </button>
                          {schedThumbnail && (
                            <div className="flex items-center gap-2">
                              <img
                                src={schedThumbnail}
                                alt="Preview thumbnail"
                                className="h-12 w-20 object-cover rounded-lg border border-neutral-700"
                              />
                              <button
                                type="button"
                                onClick={() => setSchedThumbnail('')}
                                className="px-2 py-1 rounded-lg bg-neutral-900 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                              >
                                {isEn ? 'Remove' : 'Hapus'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Pre-Invite up to 3 Guests */}
                      <div className="space-y-2 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
                            <span>
                              {isEn
                                ? `Invite Multi-Guests (${schedInvitedGuests.length}/3)`
                                : `Undang Guest Sebelum Live (${schedInvitedGuests.length}/3)`}
                            </span>
                          </span>
                        </div>

                        {schedInvitedGuests.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {schedInvitedGuests.map((g) => (
                              <span
                                key={g.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-bold text-emerald-200"
                              >
                                <span>{g.farmName || g.name}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSchedInvitedGuests((prev) =>
                                      prev.filter((item) => item.id !== g.id)
                                    )
                                  }
                                  className="text-emerald-300 hover:text-white cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <div className="relative flex-1 min-w-[180px]">
                            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              maxLength={50}
                              value={guestDirectorySearch}
                              onChange={(e) => setGuestDirectorySearch(e.target.value)}
                              placeholder={
                                isEn
                                  ? 'Search farm name, letter, or breeder code...'
                                  : 'Cari huruf atau nama farm / breeder...'
                              }
                              className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                            />
                            {guestDirectorySearch && (
                              <button
                                type="button"
                                onClick={() => setGuestDirectorySearch('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                                aria-label={isEn ? 'Clear search' : 'Hapus pencarian'}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {guestDirectorySearch.trim().length > 0 &&
                          filteredSortedBreeders.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pt-1">
                              {filteredSortedBreeders.map((b) => {
                                const selected = schedInvitedGuests.some(
                                  (g) =>
                                    (b.uniqueCode && g.uniqueCode === b.uniqueCode) ||
                                    g.userId === b.id
                                );
                                return (
                                  <button
                                    key={b.id}
                                    type="button"
                                    onClick={() =>
                                      toggleInvitedGuestInList(
                                        b,
                                        schedInvitedGuests,
                                        setSchedInvitedGuests
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                      selected
                                        ? 'bg-emerald-500 text-neutral-950 border-emerald-400 font-extrabold'
                                        : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-600'
                                    }`}
                                  >
                                    {b.farmName || b.name}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                      </div>

                      <div className="space-y-3 pt-1">
                        <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={schedSaveRecording}
                            onChange={(e) => setSchedSaveRecording(e.target.checked)}
                            className="rounded border-neutral-700 accent-rose-600"
                          />
                          <span>
                            {isEn ? 'Auto-save MP4 recording' : 'Simpan rekaman MP4 otomatis'}
                          </span>
                        </label>

                        <div className="flex items-center justify-center gap-2.5">
                          <button
                            type="submit"
                            disabled={isSavingSchedule}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                          >
                            {isSavingSchedule && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>
                              {editingScheduleId
                                ? isEn
                                  ? 'Save Changes'
                                  : 'Simpan Perubahan'
                                : isEn
                                ? 'Publish Schedule'
                                : 'Simpan Jadwal'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowScheduleForm(false);
                              setEditingScheduleId(null);
                            }}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-neutral-200 cursor-pointer"
                          >
                            {isEn ? 'Cancel' : 'Batal'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {isLoadingSchedules && schedules.length === 0 ? (
                    <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
                      <Loader2 className="w-6 h-6 text-emerald-400 animate-spin mx-auto" />
                      <p className="text-xs text-neutral-400">
                        {isEn ? 'Loading schedules...' : 'Memuat jadwal Live Video...'}
                      </p>
                    </div>
                  ) : schedules.length === 0 ? (
                    <div className="py-12 px-4 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-500 mx-auto">
                        <Calendar className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-bold text-neutral-200">
                        {isEn ? 'No scheduled Live sessions yet' : 'Belum ada jadwal Live Video'}
                      </p>
                      <p className="text-xs text-neutral-500 max-w-md mx-auto">
                        {isEn
                          ? 'Create a schedule so followers can set automatic reminders before your broadcast begins.'
                          : 'Buat jadwal Live agar penonton dapat mengaktifkan pengingat otomatis sebelum siaran dimulai.'}
                      </p>
                      {SHOW_CREATE_SCHEDULE_BUTTON && (
                        <button
                          type="button"
                          onClick={openCreateScheduleForm}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{isEn ? 'Create Schedule' : 'Buat Jadwal Live'}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {schedules.map((sched) => {
                        const meta = LIVE_STATUS_META[sched.status] || LIVE_STATUS_META.terjadwal;
                        const canRemind =
                          sched.status === 'terjadwal' || sched.status === 'menunggu_host';
                        const isLiveActive =
                          sched.status === 'sedang_berlangsung' ||
                          sched.status === 'dijeda' ||
                          sched.status === 'dilanjutkan';
                        return (
                          <div
                            key={sched.id}
                            className="rounded-2xl bg-neutral-950 border border-neutral-800 hover:border-neutral-700 p-4 flex flex-col justify-between gap-3.5"
                          >
                            <div className="space-y-2.5">
                              {sched.thumbnailUrl && (
                                <img
                                  src={sched.thumbnailUrl}
                                  alt={sched.title}
                                  className="w-full h-36 object-cover rounded-xl border border-neutral-800"
                                />
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border font-extrabold ${meta.badgeClass}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                                  <span>{isEn ? meta.labelEn : meta.labelId}</span>
                                </span>

                                {sched.category && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300 font-semibold">
                                    <Tag className="w-3 h-3 text-rose-400" />
                                    <span>{sched.category}</span>
                                  </span>
                                )}
                              </div>

                              <div>
                                <h4
                                  className={`text-sm font-black leading-snug ${
                                    sched.status === 'dibatalkan'
                                      ? 'text-neutral-500 line-through'
                                      : 'text-white'
                                  }`}
                                >
                                  {sched.title}
                                </h4>
                                <p className="text-xs text-neutral-400 mt-0.5 truncate">
                                  {sched.hostFarmName} · {sched.hostName}
                                </p>
                                {sched.description && (
                                  <p className="text-xs text-neutral-400 mt-1.5 line-clamp-2 leading-relaxed">
                                    {sched.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-emerald-300 font-bold">
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {sched.scheduledDateWib} · {sched.scheduledTimeWib} WIB
                                  </span>
                                </span>
                                {canRemind && (
                                  <span className="text-neutral-400 font-medium">
                                    {formatCountdownToWib(sched.scheduledAt, isEn)}
                                  </span>
                                )}
                              </div>

                              {sched.isInvitedGuest && (
                                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-[11px] font-bold text-emerald-300">
                                  {isEn
                                    ? 'You are invited as Multi-Guest for this Live'
                                    : 'Anda diundang Host sebagai Tamu Multi-Guest'}
                                </div>
                              )}

                              {sched.invitedGuests && sched.invitedGuests.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                  <span className="text-neutral-500 font-semibold">Guest:</span>
                                  {sched.invitedGuests.map((g) => (
                                    <span
                                      key={g.id}
                                      className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300 font-semibold"
                                    >
                                      {g.farmName || g.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Schedule Actions */}
                            <div className="space-y-2 pt-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {canRemind && (
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleReminder(sched)}
                                    className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                      sched.hasReminder
                                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                        : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-700 text-white'
                                    }`}
                                  >
                                    {sched.hasReminder ? (
                                      <BellRing className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Bell className="w-3.5 h-3.5 text-amber-300" />
                                    )}
                                    <span>
                                      {sched.hasReminder
                                        ? isEn
                                          ? 'Reminder On'
                                          : 'Pengingat Aktif'
                                        : isEn
                                        ? 'Remind Me'
                                        : 'Aktifkan Pengingat'}
                                      {sched.reminderCount ? ` (${sched.reminderCount})` : ''}
                                    </span>
                                  </button>
                                )}

                                {isLiveActive && sched.activeStreamId && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const matched = streams.find(
                                        (s) => s.id === sched.activeStreamId
                                      );
                                      if (matched) {
                                        handleJoinAsViewer(matched);
                                        return;
                                      }
                                      try {
                                        const res = await fetch(
                                          `/api/live/streams/${encodeURIComponent(
                                            sched.activeStreamId!
                                          )}`,
                                          { cache: 'no-store' }
                                        );
                                        const data = await res.json();
                                        if (res.ok && data.success && data.stream) {
                                          handleJoinAsViewer(data.stream);
                                        }
                                      } catch {}
                                    }}
                                    className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Radio className="w-4 h-4" />
                                    <span>{isEn ? 'Watch Live' : 'Tonton Live'}</span>
                                  </button>
                                )}
                              </div>

                              {sched.isOwner && canRemind && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSetup(sched)}
                                    className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Video className="w-3.5 h-3.5" />
                                    <span>{isEn ? 'Start Broadcast' : 'Mulai Siaran'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditScheduleForm(sched)}
                                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-neutral-200 flex items-center gap-1 cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>{isEn ? 'Edit' : 'Edit'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmCancelSchedId(sched.id);
                                      setCancelReasonInput('');
                                    }}
                                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-rose-950/70 border border-neutral-800 hover:border-rose-700 text-xs font-bold text-rose-400 cursor-pointer"
                                  >
                                    {isEn ? 'Cancel' : 'Batalkan'}
                                  </button>
                                </div>
                              )}

                              {sched.isOwner && confirmCancelSchedId === sched.id && (
                                <div className="p-2.5 rounded-xl bg-rose-950/35 border border-rose-500/40 space-y-2">
                                  <input
                                    type="text"
                                    maxLength={160}
                                    value={cancelReasonInput}
                                    onChange={(e) => setCancelReasonInput(e.target.value)}
                                    placeholder={
                                      isEn
                                        ? 'Cancellation reason (optional)...'
                                        : 'Alasan pembatalan (opsional)...'
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500"
                                  />
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmCancelSchedId(null)}
                                      className="px-2.5 py-1 rounded-lg bg-neutral-800 text-xs text-neutral-300 font-bold cursor-pointer"
                                    >
                                      {isEn ? 'Back' : 'Batal'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleCancelSchedule(sched.id)}
                                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs text-white font-extrabold cursor-pointer"
                                    >
                                      {isEn ? 'Confirm Cancel' : 'Ya, Batalkan Jadwal'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Activity Log History Section */}
                  {liveActivityLogs.length > 0 && (
                    <div className="pt-2 border-t border-neutral-800">
                      <button
                        type="button"
                        onClick={() => setShowActivityLogs((prev) => !prev)}
                        className="text-xs font-bold text-neutral-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5 text-emerald-400" />
                        <span>
                          {showActivityLogs
                            ? isEn
                              ? 'Hide Schedule & Live Activity History'
                              : 'Tutup Riwayat Aktivitas Jadwal & Live'
                            : isEn
                            ? `View Schedule & Live Activity History (${liveActivityLogs.length})`
                            : `Lihat Riwayat Aktivitas Jadwal & Live (${liveActivityLogs.length})`}
                        </span>
                      </button>

                      {showActivityLogs && (
                        <div className="mt-2.5 space-y-1.5 max-h-56 overflow-y-auto pr-1">
                          {liveActivityLogs.map((log) => {
                            const meta = LIVE_STATUS_META[log.status] || LIVE_STATUS_META.terjadwal;
                            return (
                              <div
                                key={log.id}
                                className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-[11px] flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-neutral-200 leading-snug">{log.detail}</p>
                                  <p className="text-[10px] text-neutral-500">{log.wibTimestamp}</p>
                                </div>
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded border text-[10px] font-bold ${meta.badgeClass}`}
                                >
                                  {isEn ? meta.labelEn : meta.labelId}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      {isEn ? 'Live Video History' : 'Riwayat Live Video'}
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {isEn
                        ? 'Replay broadcasts and download recordings in MP4 format'
                        : 'Tonton ulang siaran dan unduh rekaman dalam format MP4'}
                    </p>
                  </div>

                  {/* Inline MP4 Replay Player */}
                  {replayingRecording && (
                    <div className="rounded-2xl bg-neutral-950 border border-rose-500/40 p-3.5 sm:p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] font-bold text-rose-400 uppercase tracking-wider">
                            <Play className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Replay Mode · MP4' : 'Tonton Ulang · MP4'}</span>
                          </div>
                          <h4 className="text-sm sm:text-base font-black text-white truncate mt-0.5">
                            {replayingRecording.title}
                          </h4>
                          <p className="text-xs text-neutral-400 truncate">
                            {replayingRecording.hostFarmName} · {formatDuration(replayingRecording.durationSeconds)} ·{' '}
                            {formatFileSize(replayingRecording.fileSizeBytes)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {replayingRecording.status === 'ready' && replayingRecording.canDownload && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadRecording(replayingRecording)}
                              disabled={downloadingRecordingId === replayingRecording.id}
                              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {downloadingRecordingId === replayingRecording.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              <span>{isEn ? 'Download MP4' : 'Download MP4'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setReplayingRecording(null)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
                            aria-label={isEn ? 'Close Player' : 'Tutup Pemutar'}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <video
                        key={replayingRecording.id}
                        src={getReplayStreamUrl(replayingRecording)}
                        controls
                        playsInline
                        autoPlay
                        className="w-full max-h-[55vh] rounded-xl bg-black border border-neutral-800"
                      />
                    </div>
                  )}

                  {isLoadingRecordings && recordings.length === 0 ? (
                    <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
                      <Loader2 className="w-6 h-6 text-rose-400 animate-spin mx-auto" />
                      <p className="text-xs text-neutral-400">
                        {isEn ? 'Loading recorded broadcasts...' : 'Memuat daftar rekaman Live Video...'}
                      </p>
                    </div>
                  ) : recordings.length === 0 ? (
                    <div className="py-12 px-4 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-500 mx-auto">
                        <History className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-bold text-neutral-200">
                        {isEn ? 'No saved live recordings yet' : 'Belum ada rekaman Live Video tersimpan'}
                      </p>
                      <p className="text-xs text-neutral-500 max-w-md mx-auto">
                        {isEn
                          ? 'Enable "Save Live Video Recording" before going live to automatically store MP4 replays here.'
                          : 'Aktifkan pengaturan "Simpan Rekaman Live Video" sebelum memulai siaran untuk menyimpan rekaman MP4 secara otomatis.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {recordings.map((rec) => {
                        const isReady = rec.status === 'ready';
                        const isProcessing = rec.status === 'processing';
                        const isFailed = rec.status === 'failed';
                        const isDownloading = downloadingRecordingId === rec.id;
                        const isDeleting = deletingRecordingId === rec.id;

                        return (
                          <div
                            key={rec.id}
                            className="rounded-2xl bg-neutral-950 border border-neutral-800 hover:border-rose-500/35 p-4 flex flex-col justify-between gap-3.5 transition-colors"
                          >
                            <div className="space-y-2.5">
                              {/* Status Row */}
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                {isProcessing && (
                                  <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>{isEn ? 'Processing' : 'Sedang Memproses'}</span>
                                  </span>
                                )}
                                {isReady && (
                                  <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-400">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{isEn ? 'Saved Successfully' : 'Berhasil Disimpan'}</span>
                                  </span>
                                )}
                                {isFailed && (
                                  <span className="inline-flex items-center gap-1.5 font-extrabold text-rose-400">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span>{isEn ? 'Processing Failed' : 'Gagal Diproses'}</span>
                                  </span>
                                )}

                                <div className="flex items-center gap-2 text-neutral-400 font-mono tabular-nums">
                                  {isReady && (
                                    <span className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300 font-bold">
                                      MP4 · {formatFileSize(rec.fileSizeBytes)}
                                    </span>
                                  )}
                                  <span>{formatDuration(rec.durationSeconds)}</span>
                                </div>
                              </div>

                              {/* Title & Host Metadata */}
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="text-sm font-black text-white line-clamp-2 leading-snug">
                                    {rec.title}
                                  </h4>
                                  {rec.isOwner && (
                                    <span className="shrink-0 text-[10px] font-bold text-rose-400 border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 rounded">
                                      {isEn ? 'Owner' : 'Milik Anda'}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-neutral-400 mt-1 truncate">
                                  {rec.hostFarmName} · {rec.hostName}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500 mt-1.5">
                                  <span>{formatRecordingTimestamp(rec.createdAt, isEn)}</span>
                                  {typeof rec.viewerPeakCount === 'number' && (
                                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                      <Users className="w-3 h-3" />
                                      <span>{rec.viewerPeakCount}</span>
                                    </span>
                                  )}
                                  {typeof rec.likesCount === 'number' && (
                                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                      <Heart className="w-3 h-3 text-rose-400" />
                                      <span>{rec.likesCount}</span>
                                    </span>
                                  )}
                                </div>
                              </div>

                              {isProcessing && (
                                <p className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                                  {isEn
                                    ? 'Optimizing video to MP4 format. Download & replay will appear automatically once ready.'
                                    : 'Mengoptimalkan ukuran dan kualitas rekaman ke format MP4. Tombol Tonton Ulang & Download akan muncul setelah selesai.'}
                                </p>
                              )}

                              {isFailed && (
                                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
                                  {rec.errorMessage ||
                                    (isEn
                                      ? 'Recording could not be processed to MP4.'
                                      : 'Rekaman gagal diproses menjadi file MP4.')}
                                </p>
                              )}
                            </div>

                            {/* Actions strictly gated by status === 'ready' and ownership */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {isReady && (
                                <button
                                  type="button"
                                  onClick={() => setReplayingRecording(rec)}
                                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>{isEn ? 'Replay' : 'Tonton Ulang'}</span>
                                </button>
                              )}

                              {/* Download ONLY rendered after processing completes (status === 'ready') and for broadcast owner / admin */}
                              {isReady && rec.canDownload && (
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadRecording(rec)}
                                  disabled={isDownloading}
                                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                                >
                                  {isDownloading ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Download className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    {isDownloading
                                      ? isEn
                                        ? 'Downloading...'
                                        : 'Mengunduh...'
                                      : isEn
                                      ? 'Download MP4'
                                      : 'Download MP4'}
                                  </span>
                                </button>
                              )}

                              {rec.isOwner && !isProcessing && (
                                confirmDeleteId === rec.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteOwnRecording(rec)}
                                      disabled={isDeleting}
                                      className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      {isDeleting ? '...' : isEn ? 'Confirm' : 'Hapus'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[44px] px-2.5 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                                    >
                                      {isEn ? 'Cancel' : 'Batal'}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(rec.id)}
                                    aria-label={isEn ? 'Delete Recording' : 'Hapus Rekaman'}
                                    title={isEn ? 'Delete Recording' : 'Hapus Rekaman'}
                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-rose-950/60 border border-neutral-800 hover:border-rose-600/50 text-neutral-400 hover:text-rose-400 cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. PRE-LIVE CAMERA & MIC SETUP */}
          {viewMode === 'setup' && (
            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 items-start">
              {/* Real Camera Preview */}
              <div className="space-y-3">
                <div className="relative aspect-video sm:aspect-[4/3] w-full rounded-2xl bg-neutral-950 border border-neutral-800 overflow-hidden">
                  <video
                    ref={localVideoRef}
                    muted
                    playsInline
                    autoPlay
                    className={`w-full h-full object-cover ${
                      facingMode === 'user' ? 'scale-x-[-1]' : ''
                    } ${isRequestingMedia || !cameraEnabled || mediaError ? 'hidden' : ''}`}
                  />

                  {isRequestingMedia && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-2 p-6">
                      <Loader2 className="w-7 h-7 text-emerald-400 animate-spin mx-auto" />
                      <p className="text-xs text-neutral-300">
                        {isEn ? 'Accessing camera & microphone...' : 'Mengakses kamera & mikrofon...'}
                      </p>
                    </div>
                  )}

                  {!isRequestingMedia && mediaError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
                      <div className="space-y-3 max-w-sm">
                        <CameraOff className="w-8 h-8 text-rose-400 mx-auto" />
                        <p className="text-xs text-rose-300 leading-relaxed">{mediaError}</p>
                        <button
                          type="button"
                          onClick={() => void acquireRealCameraAndMic(facingMode)}
                          className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-white cursor-pointer"
                        >
                          {isEn ? 'Retry Camera Access' : 'Coba Akses Kamera Lagi'}
                        </button>
                      </div>
                    </div>
                  )}

                  {!isRequestingMedia && !mediaError && !cameraEnabled && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-2 p-6">
                      <CameraOff className="w-8 h-8 text-neutral-500 mx-auto" />
                      <p className="text-xs text-neutral-400">
                        {isEn ? 'Camera is turned off' : 'Kamera dimatikan'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Camera / Mic / Flip Controls */}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={!hasLiveStreamTracks && !cameraEnabled}
                    onClick={handleToggleCamera}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 ${
                      cameraEnabled && hasLiveStreamTracks
                        ? 'bg-neutral-950 border-neutral-700 text-white hover:bg-neutral-800'
                        : 'bg-rose-950/70 border-rose-700 text-rose-300'
                    }`}
                  >
                    {cameraEnabled && hasLiveStreamTracks ? (
                      <Camera className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <CameraOff className="w-4 h-4" />
                    )}
                    <span>
                      {cameraEnabled && hasLiveStreamTracks
                        ? isEn
                          ? 'Camera On'
                          : 'Kamera Aktif'
                        : isEn
                        ? 'Camera Off'
                        : 'Kamera Mati'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasLiveStreamTracks && !micEnabled}
                    onClick={handleToggleMic}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 ${
                      micEnabled && hasLiveStreamTracks
                        ? 'bg-neutral-950 border-neutral-700 text-white hover:bg-neutral-800'
                        : 'bg-rose-950/70 border-rose-700 text-rose-300'
                    }`}
                  >
                    {micEnabled && hasLiveStreamTracks ? (
                      <Mic className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <MicOff className="w-4 h-4" />
                    )}
                    <span>
                      {micEnabled && hasLiveStreamTracks
                        ? isEn
                          ? 'Mic On'
                          : 'Mikrofon Aktif'
                        : isEn
                        ? 'Mic Muted'
                        : 'Mikrofon Bisu'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Setup Form */}
              <form
                onSubmit={handleStartLiveBroadcast}
                className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-white">
                      {isEn ? 'Live Stream Details' : 'Detail Siaran Live'}
                    </h3>
                    {pendingStartScheduleId && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-emerald-300">
                        {isEn ? 'From Schedule' : 'Dari Jadwal'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-400">
                    {isEn
                      ? 'Ensure your camera preview is clear before starting.'
                      : 'Pastikan tampilan kamera dan suara sudah sesuai sebelum memulai siaran.'}
                  </p>
                </div>

                {!currentBreeder && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      {isEn ? 'Host / Farm Name' : 'Nama Host / Farm'}
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={guestHostNameInput}
                      onChange={(e) => setGuestHostNameInput(e.target.value)}
                      placeholder={isEn ? 'e.g. Omah RepGeck' : 'Contoh: Omah RepGeck'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    {isEn ? 'Live Title *' : 'Judul Live Video *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={streamTitleInput}
                    onChange={(e) => setStreamTitleInput(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g. Evening Gecko Feeding & Morph Check'
                        : 'Contoh: Spill Koleksi Leopard Gecko Terbaru'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    {isEn ? 'Live Schedule *' : 'Jadwal Live Video *'}
                  </label>
                  <input
                    type="text"
                    required
                    readOnly
                    tabIndex={-1}
                    maxLength={80}
                    value={scheduleTextInput}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 focus:outline-none cursor-not-allowed select-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    {isEn ? 'Description (Optional)' : 'Deskripsi (Opsional)'}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={streamDescriptionInput}
                    onChange={(e) => setStreamDescriptionInput(e.target.value)}
                    placeholder={
                      isEn ? 'Notes for viewers...' : 'Informasi singkat tentang siaran Live Anda...'
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={setupThumbInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleScheduleThumbnailUpload(e, 'setup')}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setupThumbInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Thumbnail' : 'Thumbnail'}</span>
                  </button>
                  {streamThumbnailInput && (
                    <div className="flex items-center gap-2">
                      <img
                        src={streamThumbnailInput}
                        alt="Stream thumbnail"
                        className="h-9 w-16 object-cover rounded-lg border border-neutral-700"
                      />
                      <button
                        type="button"
                        onClick={() => setStreamThumbnailInput('')}
                        className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        {isEn ? 'Remove' : 'Hapus'}
                      </button>
                    </div>
                  )}
                  {setupInvitedGuests.length > 0 && (
                    <span className="text-[11px] text-emerald-300 font-bold">
                      {setupInvitedGuests.length} Guest {isEn ? 'invited' : 'diundang'}
                    </span>
                  )}
                </div>

                {/* Recording Storage Permission Toggle Before Going Live */}
                <div className="p-3.5 rounded-xl bg-neutral-900/90 border border-neutral-800 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span>{isEn ? 'Save Live Video Recording' : 'Simpan Rekaman Live Video'}</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      {isEn
                        ? 'Automatically optimize to MP4 & save to Live History when broadcast ends.'
                        : 'Otomatis memproses ke format MP4 & menyimpan ke Riwayat Live Video setelah siaran berakhir.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={saveRecordingEnabled}
                    aria-label={isEn ? 'Save Live Video Recording' : 'Simpan Rekaman Live Video'}
                    onClick={() => setSaveRecordingEnabled((prev) => !prev)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                      saveRecordingEnabled
                        ? 'bg-rose-600 border-rose-500'
                        : 'bg-neutral-800 border-neutral-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        saveRecordingEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {roomError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                    {roomError}
                  </div>
                )}

                <div className="flex items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopLocalCameraAndMic();
                      setViewMode('lobby');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-neutral-200 cursor-pointer"
                  >
                    {isEn ? 'Back' : 'Kembali'}
                  </button>
                  <button
                    type="submit"
                    disabled={isStartingLive || isRequestingMedia}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    <span>
                      {isStartingLive
                        ? isEn
                          ? 'Starting...'
                          : 'Memulai...'
                        : isEn
                        ? 'Start Broadcast'
                        : 'Mulai Siaran'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 3. BROADCAST OR WATCH ROOM */}
          {(viewMode === 'broadcast' || viewMode === 'watch') && activeStream && (() => {
            const roomStatusKey: LiveLifecycleStatus =
              activeStream.lifecycleStatus ||
              (activeStream.isPaused ? 'dijeda' : 'sedang_berlangsung');
            const roomStatusMeta = LIVE_STATUS_META[roomStatusKey];
            const isPausedNow = Boolean(activeStream.isPaused || roomStatusKey === 'dijeda');
            const isInvitedCurrentViewer =
              viewMode === 'watch' &&
              Array.isArray(activeStream.invitedGuests) &&
              activeStream.invitedGuests.some(
                (ig) =>
                  (breederIdentity && ig.userId === breederIdentity) ||
                  (currentBreeder?.uniqueCode &&
                    ig.uniqueCode?.toUpperCase() === currentBreeder.uniqueCode.toUpperCase())
              );

            return (
              <div className="space-y-3">
                {/* Mobile Responsive Video / Chat Tabs */}
                <div className="lg:hidden flex items-center justify-between gap-2 p-1 rounded-xl bg-neutral-950 border border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setMobileRoomTab('video')}
                    className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      mobileRoomTab === 'video'
                        ? 'bg-rose-600 text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileRoomTab('chat')}
                    className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      mobileRoomTab === 'chat'
                        ? 'bg-emerald-500 text-neutral-950'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Chat ({comments.length})</span>
                    {unreadMobileChatCount > 0 && mobileRoomTab !== 'chat' && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-mono text-[10px] leading-none">
                        +{unreadMobileChatCount}
                      </span>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 items-stretch">
                  {/* Video Stage */}
                  <div
                    className={`${
                      mobileRoomTab === 'chat' ? 'hidden lg:flex' : 'flex'
                    } flex-col gap-3`}
                  >
                    <div className="relative w-full rounded-2xl bg-black border border-neutral-800 overflow-hidden">
                      {guests.length > 0 && (
                        <div className="px-3 py-2 bg-neutral-950/95 border-b border-neutral-800 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs min-w-0">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-extrabold shrink-0 ${roomStatusMeta.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${roomStatusMeta.dotClass}`} />
                              <span>{isEn ? roomStatusMeta.labelEn : roomStatusMeta.labelId}</span>
                            </span>
                            <span className="font-bold text-white truncate">
                              {activeStream.hostFarmName}
                            </span>
                            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-300 shrink-0">
                              Multi-Guest ({guests.length + 1})
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-white shrink-0">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-emerald-400" />
                              <span>{viewerCount}</span>
                            </span>
                            <span aria-hidden="true" className="text-neutral-600">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                              <span>{likesCount}</span>
                            </span>
                          </div>
                        </div>
                      )}

                      <div
                        className={`relative w-full ${
                          guests.length > 0
                            ? 'grid grid-cols-2 gap-1.5 p-1.5 min-h-[340px] sm:min-h-[410px] auto-rows-fr'
                            : 'aspect-[3/4] sm:aspect-video flex items-center justify-center'
                        }`}
                      >
                        {/* Paused Stream Overlay */}
                        {isPausedNow && !streamEndedNotice && (
                          <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-xs flex items-center justify-center p-5 text-center">
                            <div className="max-w-sm space-y-3">
                              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 mx-auto">
                                <Pause className="w-7 h-7" />
                              </div>
                              <div className="space-y-1">
                                <p className="text-sm sm:text-base font-black text-white">
                                  {isEn
                                    ? 'LIVE Stream Paused by Host'
                                    : 'Siaran LIVE Sedang Dijeda oleh Host'}
                                </p>
                                <p className="text-xs text-neutral-300 leading-relaxed">
                                  {isEn
                                    ? 'Camera and microphone are temporarily paused. This exact session will continue shortly.'
                                    : 'Kamera dan mikrofon dihentikan sementara tanpa menutup siaran. Sesi yang sama akan segera dilanjutkan.'}
                                </p>
                              </div>
                              {viewMode === 'broadcast' && (
                                <button
                                  type="button"
                                  disabled={isTogglingPause}
                                  onClick={() => void handleResumeLive()}
                                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                >
                                  <Play className="w-4 h-4" />
                                  <span>{isEn ? 'Resume LIVE' : 'Lanjutkan LIVE'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Tile 1: Host Main Feed */}
                        <div
                          className={`relative w-full h-full flex items-center justify-center overflow-hidden ${
                            guests.length > 0
                              ? 'min-h-[170px] sm:min-h-[205px] rounded-xl bg-neutral-950 border-2 border-emerald-500'
                              : ''
                          }`}
                        >
                          {guests.length > 0 && (
                            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5 pointer-events-none z-10">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/80 border border-white/15 text-[10px] font-bold text-white max-w-[85%] truncate">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                                <span className="truncate">Host - {activeStream.hostFarmName}</span>
                                {((viewMode === 'broadcast' && !micEnabled) ||
                                  (viewMode === 'watch' && !activeStream.micEnabled)) && (
                                  <MicOff className="w-3 h-3 text-rose-400 shrink-0" />
                                )}
                              </span>
                            </div>
                          )}

                          {viewMode === 'broadcast' ? (
                            <>
                              <video
                                ref={localVideoRef}
                                muted
                                playsInline
                                autoPlay
                                className={`w-full h-full ${
                                  isScreenSharing ? 'object-contain bg-neutral-950' : 'object-cover'
                                } ${
                                  facingMode === 'user' && !isScreenSharing ? 'scale-x-[-1]' : ''
                                } ${!cameraEnabled ? 'hidden' : ''}`}
                              />
                              {!cameraEnabled && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-2 p-4">
                                  <CameraOff className="w-8 h-8 text-neutral-500 mx-auto" />
                                  <p className="text-xs text-neutral-400">
                                    {isEn ? 'Camera is turned off' : 'Kamera dimatikan'}
                                  </p>
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              <video
                                ref={remoteVideoRef}
                                playsInline
                                autoPlay
                                className={`w-full h-full object-cover ${
                                  streamEndedNotice || !activeStream.cameraEnabled || !remoteHasVideoFrame ? 'hidden' : ''
                                }`}
                              />

                              {!streamEndedNotice && !activeStream.cameraEnabled && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-2 p-4">
                                  <CameraOff className="w-8 h-8 text-neutral-500 mx-auto" />
                                  <p className="text-xs text-neutral-300 font-semibold">
                                    {isEn ? 'Camera is turned off' : 'Kamera dimatikan'}
                                  </p>
                                </div>
                              )}

                              {!streamEndedNotice && activeStream.cameraEnabled && !remoteHasVideoFrame && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-2.5 p-4">
                                  <Loader2 className="w-7 h-7 text-emerald-400 animate-spin mx-auto" />
                                  <p className="text-xs text-neutral-300">
                                    {transportStatus === 'reconnecting'
                                      ? isEn
                                        ? 'Reconnecting to host stream...'
                                        : 'Menyambung ulang ke siaran host...'
                                      : isEn
                                      ? 'Connecting to real-time video stream...'
                                      : 'Menghubungkan streaming video real-time...'}
                                  </p>
                                </div>
                              )}

                              {streamEndedNotice && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-3 p-4">
                                  <Radio className="w-8 h-8 text-neutral-500 mx-auto" />
                                  <p className="text-sm font-bold text-white">{streamEndedNotice}</p>
                                  <button
                                    type="button"
                                    onClick={handleLeaveViewerRoom}
                                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer"
                                  >
                                    {isEn ? 'Back to Live List' : 'Kembali ke Daftar Live'}
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {/* Multi-Guest Tiles */}
                        {guests.map((guest) => {
                          const isSelfGuest =
                            viewMode === 'watch' &&
                            guest.sessionId === viewerSessionId &&
                            guestRequestStatus === 'active';
                          const streamObj = isSelfGuest
                            ? guestLocalStream
                            : remoteGuestStreams[guest.sessionId] || null;
                          return (
                            <GuestVideoTile
                              key={guest.sessionId}
                              guest={guest}
                              stream={streamObj}
                              muted={isSelfGuest || isRemoteMuted}
                              mirror={isSelfGuest && guestFacingMode === 'user'}
                              isLocalSelf={isSelfGuest}
                              canHostRemove={viewMode === 'broadcast'}
                              onRemove={() => handleRemoveGuest(guest.sessionId)}
                              isEn={isEn}
                            />
                          );
                        })}

                        {/* Top Overlay Stats (single-screen mode) */}
                        {guests.length === 0 && (
                          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none z-10">
                            <div className="bg-black/75 border border-white/10 rounded-xl px-3 py-1.5 min-w-0">
                              <div className="flex items-center gap-2 text-xs">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${roomStatusMeta.badgeClass}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${roomStatusMeta.dotClass}`} />
                                  <span>{isEn ? roomStatusMeta.labelEn : roomStatusMeta.labelId}</span>
                                </span>
                                <span className="font-bold text-white truncate max-w-[140px] sm:max-w-[200px]">
                                  {activeStream.hostFarmName}
                                </span>
                              </div>
                      {activeStream.scheduleText && (
                        <p className="text-[10px] text-emerald-300 mt-0.5 flex items-center gap-1 truncate max-w-[240px]">
                          <Calendar className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{activeStream.scheduleText}</span>
                        </p>
                      )}
                      {viewMode === 'broadcast' && (
                        <p className="text-[10px] text-neutral-300 mt-0.5 font-mono tabular-nums flex items-center gap-1.5">
                          <span>
                            {connectedPeerCount > 0
                              ? `${connectedPeerCount} WebRTC`
                              : relayNeededRef.current
                              ? 'Relay Aktif'
                              : isEn
                              ? 'Waiting for viewers'
                              : 'Menunggu penonton'}
                          </span>
                        </p>
                      )}
                      {viewMode === 'watch' && (
                        <>
                          <p className="text-[10px] text-neutral-300 mt-0.5">
                            {!activeStream.micEnabled
                              ? isEn
                                ? 'Host mic muted'
                                : 'Mikrofon host dibisukan'
                              : transportStatus === 'webrtc'
                              ? 'Streaming Real-time (WebRTC)'
                              : transportStatus === 'relay'
                              ? 'Streaming Real-time (Relay)'
                              : isEn
                              ? 'Connecting stream...'
                              : 'Menghubungkan video...'}
                          </p>
                          {viewerEffectsBadge && (
                            <p className="text-[10px] text-emerald-300 mt-0.5 flex items-center gap-2 truncate max-w-[240px]">
                              {viewerEffectsBadge.filterLabel && (
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Sparkles className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{viewerEffectsBadge.filterLabel}</span>
                                </span>
                              )}
                              {viewerEffectsBadge.musicPlaying && viewerEffectsBadge.musicTitle && (
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Music className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{viewerEffectsBadge.musicTitle}</span>
                                </span>
                              )}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 bg-black/75 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono tabular-nums text-white shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{viewerCount}</span>
                      </span>
                      <span aria-hidden="true" className="text-neutral-500">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                        <span>{likesCount}</span>
                      </span>
                        </div>
                      </div>
                    )}

                    {/* Unmute Tap Prompt if Autoplay Blocked Unmuted Audio */}
                    {viewMode === 'watch' && needsUnmuteTap && !streamEndedNotice && (
                      <button
                        type="button"
                        onClick={handleToggleRemoteMute}
                        className="absolute bottom-4 left-4 z-10 px-3.5 py-2 rounded-xl bg-black/80 hover:bg-black text-white border border-white/20 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg"
                      >
                        <Volume2 className="w-4 h-4 text-emerald-400" />
                        <span>{isEn ? 'Tap to Unmute' : 'Ketuk untuk Nyalakan Suara'}</span>
                      </button>
                    )}

                    {/* Floating Heart Bursts */}
                    <div className="absolute bottom-4 right-4 z-10 pointer-events-none flex flex-col items-center">
                      {floatingHearts.map((hrt) => (
                        <div
                          key={hrt.id}
                          style={{ transform: `translateX(${hrt.offsetX}px)` }}
                          className="animate-bounce text-rose-500 drop-shadow"
                        >
                          <Heart className="w-6 h-6 fill-rose-500" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Host Pending Multi-Guest Requests Strip */}
                {viewMode === 'broadcast' && guestRequests.length > 0 && (
                  <div className="p-2.5 rounded-2xl bg-neutral-950 border border-emerald-500/35 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-emerald-300 flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>
                          {isEn
                            ? `Multi-Guest Requests (${guestRequests.length})`
                            : `Permintaan Multi-Guest (${guestRequests.length})`}
                        </span>
                      </span>
                      <span className="text-[11px] font-mono text-neutral-400">
                        {guests.length}/3 {isEn ? 'active' : 'aktif'}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {guestRequests.map((req) => (
                        <div
                          key={req.sessionId}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs"
                        >
                          <span className="font-bold text-white truncate">
                            {req.farmName || req.userName}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleApproveGuest(req.sessionId)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-extrabold cursor-pointer"
                            >
                              {isEn ? 'Accept' : 'Terima'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectGuest(req.sessionId)}
                              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold cursor-pointer"
                            >
                              {isEn ? 'Decline' : 'Tolak'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bottom Action Controls */}
                {viewMode === 'broadcast' ? (
                  <div className="flex flex-col gap-2.5 bg-neutral-950 border border-neutral-800 rounded-2xl p-2.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
                      <button
                        type="button"
                        onClick={handleToggleCamera}
                        className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          cameraEnabled
                            ? 'bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800'
                            : 'bg-rose-950/70 border-rose-700 text-rose-300'
                        }`}
                      >
                        {cameraEnabled ? (
                          <Camera className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <CameraOff className="w-4 h-4 shrink-0" />
                        )}
                        <span>{cameraEnabled ? (isEn ? 'Cam' : 'Kamera') : isEn ? 'Cam Off' : 'Mati'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleMic}
                        className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          micEnabled
                            ? 'bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800'
                            : 'bg-rose-950/70 border-rose-700 text-rose-300'
                        }`}
                      >
                        {micEnabled ? (
                          <Mic className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <MicOff className="w-4 h-4 shrink-0" />
                        )}
                        <span>{micEnabled ? (isEn ? 'Mic' : 'Mikrofon') : isEn ? 'Muted' : 'Bisu'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleSwitchCamera()}
                        className="min-h-[44px] px-2.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        title={isEn ? 'Switch Front / Back Camera' : 'Ganti Kamera Depan / Belakang'}
                      >
                        <SwitchCamera className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{isEn ? 'Flip' : 'Putar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleMultiGuestOpen}
                        className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          multiGuestOpen
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-neutral-900 border-neutral-700 text-neutral-400'
                        }`}
                      >
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>
                          {multiGuestOpen
                            ? isEn
                              ? `Multi-Guest (${guests.length}/3)`
                              : `Multi-Guest (${guests.length}/3)`
                            : isEn
                            ? 'Guest Closed'
                            : 'Guest Tutup'}
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 w-full">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveToolDrawer((prev) => (prev === 'filter' ? 'none' : 'filter'))
                        }
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          activeToolDrawer === 'filter' || activeFilterId !== 'none'
                            ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                            : 'bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800'
                        }`}
                      >
                        <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="truncate">
                          {activeFilterId !== 'none'
                            ? isEn
                              ? activeFilterPreset.labelEn
                              : activeFilterPreset.labelId
                            : isEn
                            ? 'Screen Filter'
                            : 'Filter Layar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveToolDrawer((prev) => (prev === 'music' ? 'none' : 'music'))
                        }
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          activeToolDrawer === 'music' || isMusicPlaying
                            ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                            : 'bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800'
                        }`}
                      >
                        <Music className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="truncate">
                          {isMusicPlaying && currentMusicTrack
                            ? currentMusicTrack.title
                            : isEn
                            ? 'Music & Playlist'
                            : 'Musik Live'}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveToolDrawer((prev) => (prev === 'audio' ? 'none' : 'audio'))
                      }
                      className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                        activeToolDrawer === 'audio'
                          ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                          : 'bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{isEn ? 'LIVE Audio Settings' : 'Pengaturan Audio LIVE'}</span>
                    </button>

                    {renderEffectsDrawers()}

                    {/* Host Pause / Resume + Chat Permission During Pause */}
                    <div className="flex flex-wrap items-center gap-2 w-full">
                      {!isPausedNow ? (
                        <button
                          type="button"
                          disabled={isTogglingPause}
                          onClick={() => void handlePauseLive()}
                          className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          <Pause className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Pause LIVE' : 'Jeda'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isTogglingPause}
                          onClick={() => void handleResumeLive()}
                          className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          <Play className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Resume LIVE' : 'Lanjutkan LIVE'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleTogglePausedChat}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                          allowChatWhenPaused
                            ? 'bg-neutral-900 border-neutral-700 text-neutral-200'
                            : 'bg-rose-950/60 border-rose-700/60 text-rose-300'
                        }`}
                        title={
                          isEn
                            ? 'Toggle whether viewers can chat while paused'
                            : 'Atur apakah penonton dapat mengirim chat saat dijeda'
                        }
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {allowChatWhenPaused
                            ? isEn
                              ? 'Pause Chat: On'
                              : 'Chat Jeda: Aktif'
                            : isEn
                            ? 'Pause Chat: Off'
                            : 'Chat Jeda: Tutup'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleEndLiveBroadcast()}
                        className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center"
                      >
                        {isEn ? 'End Live' : 'Akhiri Live'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 bg-neutral-950 border border-neutral-800 rounded-2xl p-2.5">
                    {isInvitedCurrentViewer && guestRequestStatus === 'idle' && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-[11px] font-bold text-emerald-300 flex items-center justify-between gap-2">
                        <span>
                          {isEn
                            ? 'You were invited as Multi-Guest — tap Join Multi-Guest to go on camera immediately.'
                            : 'Anda diundang Host sebagai Multi-Guest — ketuk Gabung Multi-Guest untuk langsung mengaktifkan kamera.'}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleToggleRemoteMute}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          {isRemoteMuted ? (
                            <VolumeX className="w-4 h-4 text-amber-400" />
                          ) : (
                            <Volume2 className="w-4 h-4 text-emerald-400" />
                          )}
                          <span>
                            {isRemoteMuted
                              ? isEn
                                ? 'Muted'
                                : 'Suara Mati'
                              : isEn
                              ? 'Sound On'
                              : 'Suara Aktif'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSendLike}
                          disabled={Boolean(streamEndedNotice)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 active:scale-95 border border-rose-500/40 text-xs font-extrabold text-rose-300 flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                        >
                          <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
                          <span>Like ({likesCount})</span>
                        </button>

                        {guestRequestStatus === 'idle' && (
                          <button
                            type="button"
                            disabled={!multiGuestOpen || guests.length >= 3 || Boolean(streamEndedNotice)}
                            onClick={handleRequestJoinMultiGuest}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-extrabold text-emerald-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span>{isEn ? 'Join Multi-Guest' : 'Gabung Multi-Guest'}</span>
                          </button>
                        )}

                        {guestRequestStatus === 'pending' && (
                          <button
                            type="button"
                            onClick={handleCancelMultiGuestRequest}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-bold text-amber-300 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{isEn ? 'Cancel Request' : 'Menunggu · Batalkan'}</span>
                          </button>
                        )}

                        {guestRequestStatus === 'joining' && (
                          <span className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-700 text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{isEn ? 'Preparing Cam...' : 'Menyiapkan Kamera...'}</span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setReportTarget({
                              reportedUserId: activeStream.hostId,
                              reportedUserName: activeStream.hostFarmName
                            });
                            setReportReasonInput('');
                            setReportNotice(null);
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-bold text-neutral-300 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5 text-rose-400" />
                          <span>{isEn ? 'Report' : 'Laporkan'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Active Multi-Guest Controls for Approved Guest */}
                    {guestRequestStatus === 'active' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-800">
                        <span className="text-[11px] font-bold text-emerald-400">
                          {isEn ? 'You are live as Multi-Guest' : 'Anda aktif sebagai Tamu Multi-Guest'}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleToggleGuestCamera}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                              guestCameraEnabled
                                ? 'bg-neutral-900 border-neutral-700 text-white'
                                : 'bg-rose-950/70 border-rose-700 text-rose-300'
                            }`}
                          >
                            {guestCameraEnabled ? (
                              <Camera className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <CameraOff className="w-3.5 h-3.5" />
                            )}
                            <span>{guestCameraEnabled ? (isEn ? 'Cam' : 'Kamera') : isEn ? 'Off' : 'Mati'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleToggleGuestMic}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                              guestMicEnabled
                                ? 'bg-neutral-900 border-neutral-700 text-white'
                                : 'bg-rose-950/70 border-rose-700 text-rose-300'
                            }`}
                          >
                            {guestMicEnabled ? (
                              <Mic className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <MicOff className="w-3.5 h-3.5" />
                            )}
                            <span>{guestMicEnabled ? (isEn ? 'Mic' : 'Mikrofon') : isEn ? 'Muted' : 'Bisu'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleSwitchGuestCamera()}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                          >
                            <SwitchCamera className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{isEn ? 'Flip' : 'Putar'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleLeaveMultiGuest}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                          >
                            {isEn ? 'Leave Guest' : 'Keluar Multi-Guest'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Real-Time Comments & Moderation Panel */}
              <div
                className={`${
                  mobileRoomTab === 'video' ? 'hidden lg:flex' : 'flex'
                } flex-col rounded-2xl bg-neutral-950 border border-neutral-800 overflow-hidden min-h-[360px] max-h-[65vh] lg:max-h-[640px]`}
              >
                <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-xs sm:text-sm font-black text-white">
                      {isEn ? 'Live Comments' : 'Komentar Live'}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {viewMode === 'broadcast' && blockedUsers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowBlockedPanel((prev) => !prev)}
                        className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-[11px] font-bold text-rose-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                        <span>
                          {isEn ? `Blocked (${blockedUsers.length})` : `Diblokir (${blockedUsers.length})`}
                        </span>
                      </button>
                    )}
                    <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                      {comments.length} {isEn ? 'msgs' : 'pesan'}
                    </span>
                  </div>
                </div>

                {/* Host Blocked Users Drawer */}
                {viewMode === 'broadcast' && showBlockedPanel && blockedUsers.length > 0 && (
                  <div className="p-3 border-b border-neutral-800 bg-neutral-900/80 space-y-2 shrink-0">
                    <div className="flex items-center justify-between text-[11px] font-bold text-rose-300">
                      <span>{isEn ? 'Blocked Users in This Room' : 'Daftar Pengguna Diblokir'}</span>
                      <button
                        type="button"
                        onClick={() => setShowBlockedPanel(false)}
                        className="text-neutral-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {blockedUsers.map((blk) => (
                        <div
                          key={blk.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-xs"
                        >
                          <span className="text-neutral-200 font-semibold truncate">{blk.targetUserName}</span>
                          <button
                            type="button"
                            onClick={() => handleUnblockUser(blk)}
                            className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Unlock className="w-3 h-3" />
                            <span>{isEn ? 'Unblock' : 'Buka Blokir'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pinned Comment Banner */}
                {pinnedComment && (
                  <div className="px-3.5 py-2.5 border-b border-rose-500/30 bg-rose-500/10 flex items-start justify-between gap-2 shrink-0">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-400">
                        <Pin className="w-3 h-3 shrink-0" />
                        <span>{isEn ? 'Pinned Comment' : 'Komentar Disematkan'}</span>
                      </div>
                      <p className="text-xs leading-snug break-words text-white">
                        <span className="font-bold text-emerald-300 mr-1">{pinnedComment.senderName}:</span>
                        <span>{pinnedComment.text}</span>
                      </p>
                    </div>
                    {viewMode === 'broadcast' && (
                      <button
                        type="button"
                        onClick={() =>
                          sendWsPayload({
                            type: 'live:unpin-comment',
                            streamId: activeStream.id,
                            hostSecret: hostSecretRef.current
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-[10px] font-bold text-neutral-300 cursor-pointer shrink-0"
                      >
                        {isEn ? 'Unpin' : 'Lepas'}
                      </button>
                    )}
                  </div>
                )}

                {!currentBreeder && viewMode === 'watch' && (
                  <div className="px-3.5 py-2 border-b border-neutral-800/80 bg-neutral-900/50 flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-neutral-400 shrink-0">
                      {isEn ? 'Name:' : 'Nama:'}
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={guestViewerName}
                      onChange={(e) => setGuestViewerName(e.target.value)}
                      placeholder={isEn ? 'Your name (optional)' : 'Nama Anda (opsional)'}
                      className="w-full px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 modal-scroll overscroll-contain">
                  {comments.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-center py-8">
                      <p className="text-xs text-neutral-500">
                        {isEn
                          ? 'No comments yet. Say hello!'
                          : 'Belum ada komentar. Sapa peserta Live sekarang!'}
                      </p>
                    </div>
                  ) : (
                    comments.map((c) => {
                      const isHostMsg = c.senderId === activeStream.hostId;
                      const isSelfMsg =
                        (viewMode === 'broadcast' && isHostMsg) ||
                        (viewMode === 'watch' && c.senderSessionId === viewerSessionId);
                      const isPinned = pinnedComment?.id === c.id;

                      return (
                        <div
                          key={c.id}
                          className={`group flex items-start justify-between gap-2 text-xs leading-relaxed rounded-lg px-2 py-1 -mx-2 ${
                            isPinned ? 'bg-rose-500/10 border border-rose-500/25' : 'hover:bg-neutral-900/70'
                          }`}
                        >
                          <div className="min-w-0 flex-1 break-words">
                            <span
                              className={`font-bold mr-1.5 ${
                                isHostMsg ? 'text-rose-400' : 'text-emerald-400'
                              }`}
                            >
                              {c.senderName}
                              {isHostMsg ? ' (Host)' : ''}:
                            </span>
                            <span className="text-neutral-200">{c.text}</span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 pt-0.5">
                            {viewMode === 'broadcast' && (
                              <button
                                type="button"
                                onClick={() => handleTogglePinComment(c)}
                                title={
                                  isPinned
                                    ? isEn
                                      ? 'Unpin Comment'
                                      : 'Lepas Sematan'
                                    : isEn
                                    ? 'Pin Comment'
                                    : 'Sematkan Komentar'
                                }
                                className={`p-1 rounded cursor-pointer transition-colors ${
                                  isPinned
                                    ? 'text-rose-400 bg-rose-500/15'
                                    : 'text-neutral-500 hover:text-rose-400 hover:bg-neutral-800'
                                }`}
                              >
                                {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                              </button>
                            )}

                            {viewMode === 'broadcast' && !isHostMsg && (
                              <button
                                type="button"
                                onClick={() => {
                                  setBlockConfirmTarget({
                                    targetSessionId: c.senderSessionId,
                                    targetUserId: c.senderId,
                                    targetUserName: c.senderName
                                  });
                                  setBlockReasonInput('');
                                }}
                                title={isEn ? 'Block User' : 'Blokir Pengguna'}
                                className="p-1 rounded text-neutral-500 hover:text-rose-400 hover:bg-neutral-800 cursor-pointer transition-colors"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {!isSelfMsg && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTarget({
                                    reportedUserId: c.senderId,
                                    reportedSessionId: c.senderSessionId,
                                    reportedUserName: c.senderName,
                                    commentId: c.id,
                                    commentText: c.text
                                  });
                                  setReportReasonInput('');
                                  setReportNotice(null);
                                }}
                                title={isEn ? 'Report User' : 'Laporkan Pengguna'}
                                className="p-1 rounded text-neutral-500 hover:text-amber-300 hover:bg-neutral-800 cursor-pointer transition-colors"
                              >
                                <Flag className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={commentsEndRef} />
                </div>

                {/* Inline Host Block Confirmation */}
                {viewMode === 'broadcast' && blockConfirmTarget && (
                  <form
                    onSubmit={handleConfirmBlockUser}
                    className="p-3 border-t border-rose-500/40 bg-rose-950/35 space-y-2 shrink-0"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-rose-300">
                        {isEn
                          ? `Block ${blockConfirmTarget.targetUserName}?`
                          : `Blokir ${blockConfirmTarget.targetUserName} dari Live ini?`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBlockConfirmTarget(null)}
                        className="text-neutral-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={200}
                      value={blockReasonInput}
                      onChange={(e) => setBlockReasonInput(e.target.value)}
                      placeholder={isEn ? 'Reason (optional)' : 'Alasan pemblokiran (opsional)'}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setBlockConfirmTarget(null)}
                        className="px-3 py-1 rounded-lg bg-neutral-800 text-neutral-300 text-xs font-bold cursor-pointer"
                      >
                        {isEn ? 'Cancel' : 'Batal'}
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        {isEn ? 'Confirm Block' : 'Blokir Sekarang'}
                      </button>
                    </div>
                  </form>
                )}

                {roomError && (
                  <div className="px-3.5 py-2 bg-rose-500/10 border-t border-rose-500/30 text-[11px] text-rose-300">
                    {roomError}
                  </div>
                )}

                <form
                  onSubmit={handleSendComment}
                  className="p-2.5 border-t border-neutral-800 flex items-center gap-2 shrink-0 bg-neutral-950"
                >
                  <input
                    type="text"
                    maxLength={300}
                    disabled={
                      Boolean(streamEndedNotice) ||
                      (viewMode === 'watch' && isPausedNow && !allowChatWhenPaused)
                    }
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder={
                      viewMode === 'watch' && isPausedNow && !allowChatWhenPaused
                        ? isEn
                          ? 'Chat is paused by Host...'
                          : 'Chat sementara ditutup saat siaran dijeda...'
                        : isEn
                        ? 'Write a live comment...'
                        : 'Tulis komentar langsung...'
                    }
                    className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={
                      !commentInput.trim() ||
                      Boolean(streamEndedNotice) ||
                      (viewMode === 'watch' && isPausedNow && !allowChatWhenPaused)
                    }
                    aria-label={isEn ? 'Send Comment' : 'Kirim Komentar'}
                    className="min-h-[42px] min-w-[42px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold flex items-center justify-center cursor-pointer disabled:opacity-40"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Report User Modal */}
        {reportTarget && (
          <div
            className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-black/85"
            onClick={() => setReportTarget(null)}
          >
            <form
              onSubmit={handleSubmitReport}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-neutral-900 border border-neutral-700 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-400" />
                  <h3 className="text-sm font-black text-white">
                    {isEn ? 'Report User' : 'Laporkan Pengguna'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs space-y-1">
                <p className="font-bold text-white">{reportTarget.reportedUserName}</p>
                {reportTarget.commentText && (
                  <p className="text-neutral-400 italic">&ldquo;{reportTarget.commentText}&rdquo;</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  {isEn ? 'Report Reason *' : 'Alasan Laporan *'}
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={300}
                  value={reportReasonInput}
                  onChange={(e) => setReportReasonInput(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Describe spam, harassment, fraud, or policy violations...'
                      : 'Jelaskan pelanggaran seperti spam, kata kasar, penipuan, atau konten terlarang...'
                  }
                  className="w-full p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>

              {reportNotice && (
                <div
                  className={`p-2.5 rounded-xl border text-xs ${
                    reportNotice.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  }`}
                >
                  {reportNotice.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-bold cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Batal'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingReport
                    ? isEn
                      ? 'Submitting...'
                      : 'Mengirim...'
                    : isEn
                    ? 'Submit Report'
                    : 'Kirim Laporan'}
                </button>
              </div>
            </form>
          </div>
        )}
        </div>
      </div>
    </>
  );
};
