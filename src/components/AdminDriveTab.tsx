import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  FolderOpen,
  HardDrive,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { apiRequest } from '../lib/api';
import {
  clearDriveAccessToken,
  CloudBackupRecord,
  deleteCloudBackupRecord,
  getDriveAccessToken,
  googleSignIn,
  googleSignOut,
  initFirebaseAuth,
  listCloudBackupRecords,
  saveCloudBackupRecord,
} from '../lib/firebase';
import {
  deleteDriveFile,
  downloadDriveFileContent,
  DriveAuthError,
  DriveFileItem,
  formatDriveBytes,
  listDriveFiles,
  uploadFileToDrive,
  uploadJsonBackupToDrive,
} from '../lib/googleDrive';
import { AdminOverview, LobbyGame } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AdminDriveTabProps {
  overview: AdminOverview | null;
}

type ConfirmDeleteState =
  | { kind: 'drive'; file: DriveFileItem }
  | { kind: 'backup'; record: CloudBackupRecord }
  | null;

export function AdminDriveTab({ overview }: AdminDriveTabProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [backups, setBackups] = useState<CloudBackupRecord[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsError, setBackupsError] = useState<string | null>(null);

  const [creatingBackup, setCreatingBackup] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const flash = useCallback((kind: 'ok' | 'err', text: string) => {
    setStatusBanner({ kind, text });
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur?.text === text ? null : cur));
    }, 4500);
  }, []);

  const loadBackups = useCallback(async () => {
    setBackupsLoading(true);
    setBackupsError(null);
    try {
      const items = await listCloudBackupRecords();
      setBackups(items);
    } catch (err) {
      setBackupsError(
        err instanceof Error ? err.message : 'Failed to load cloud backup records.'
      );
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  const loadFiles = useCallback(
    async (token: string, queryText = searchQuery) => {
      setFilesLoading(true);
      setFilesError(null);
      try {
        const list = await listDriveFiles(token, queryText, 25);
        setFiles(list);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearDriveAccessToken();
          setDriveToken(null);
          setAuthNotice(err.message);
        } else {
          setFilesError(
            err instanceof Error ? err.message : 'Failed to load Google Drive files.'
          );
        }
      } finally {
        setFilesLoading(false);
      }
    },
    [searchQuery]
  );

  useEffect(() => {
    const unsubscribe = initFirebaseAuth(
      (signedInUser, accessToken) => {
        setGoogleUser(signedInUser);
        const token = accessToken || getDriveAccessToken();
        setDriveToken(token);
        setIsCheckingAuth(false);
        void loadBackups();
        if (token) {
          void loadFiles(token, '');
        }
      },
      () => {
        setGoogleUser(null);
        setDriveToken(null);
        setFiles([]);
        setBackups([]);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [loadBackups, loadFiles]);

  const handleGoogleConnect = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      setGoogleUser(res.user);
      setDriveToken(res.accessToken);
      flash('ok', 'Connected to Google Drive and Firebase Cloud.');
      await Promise.all([loadFiles(res.accessToken, searchQuery), loadBackups()]);
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await googleSignOut();
      setGoogleUser(null);
      setDriveToken(null);
      setFiles([]);
      setBackups([]);
      setAuthNotice(null);
      flash('ok', 'Signed out from Google account.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to sign out.');
    }
  };

  const handleCreateBackup = async () => {
    const token = driveToken || getDriveAccessToken();
    if (!token || !googleUser) {
      setAuthNotice('Please sign in with Google to save a backup to Google Drive.');
      return;
    }

    setCreatingBackup(true);
    try {
      let games: LobbyGame[] = [];
      try {
        const res = await apiRequest<{ games: LobbyGame[] }>('/api/admin/games');
        games = res.games || [];
      } catch {
        // Fallback to public catalog if admin list fails
        const res = await apiRequest<{ games: LobbyGame[] }>('/api/games');
        games = res.games || [];
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `aeropulse-backup-${timestamp}.json`;
      const snapshot = {
        app: 'AeroPulse Aviator',
        exportedAt: new Date().toISOString(),
        exportedBy: googleUser.email || googleUser.uid,
        gamesCount: games.length,
        usersCount: overview?.users.length || 0,
        transactionsCount: overview?.transactions.length || 0,
        roundsCount: overview?.rounds.length || 0,
        settings: overview?.settings || null,
        games,
        users: (overview?.users || []).map((u) => ({
          id: u.id,
          name: u.name,
          balance: u.balance,
          role: u.role,
          blocked: u.blocked,
          createdAt: u.createdAt,
        })),
        transactions: overview?.transactions || [],
        rounds: overview?.rounds || [],
      };

      const uploaded = await uploadJsonBackupToDrive(token, fileName, snapshot);
      const summary = `${games.length} games, ${snapshot.usersCount} players, ${snapshot.transactionsCount} transactions`;

      await saveCloudBackupRecord({
        title: `Full Backup (${new Date().toLocaleDateString()})`,
        fileName: uploaded.name || fileName,
        driveFileId: uploaded.id,
        mimeType: uploaded.mimeType || 'application/json',
        sizeBytes: Number(uploaded.size || JSON.stringify(snapshot).length),
        summary,
      });

      flash('ok', `Backup saved to Google Drive: ${uploaded.name}`);
      await Promise.all([loadFiles(token, searchQuery), loadBackups()]);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveToken(null);
        setAuthNotice(err.message);
      } else {
        flash('err', err instanceof Error ? err.message : 'Failed to create Drive backup.');
      }
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleUploadLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const token = driveToken || getDriveAccessToken();
    if (!token) {
      setAuthNotice('Please sign in with Google to upload files.');
      return;
    }

    setUploadingFile(true);
    try {
      const uploaded = await uploadFileToDrive(token, file);
      flash('ok', `Uploaded "${uploaded.name}" to Google Drive.`);
      await loadFiles(token, searchQuery);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveToken(null);
        setAuthNotice(err.message);
      } else {
        flash('err', err instanceof Error ? err.message : 'Failed to upload file.');
      }
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDownloadFile = async (file: DriveFileItem) => {
    const token = driveToken || getDriveAccessToken();
    if (!token) {
      setAuthNotice('Please sign in with Google to download files.');
      return;
    }
    setDownloadingId(file.id);
    try {
      const blob = await downloadDriveFileContent(token, file.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveToken(null);
        setAuthNotice(err.message);
      } else {
        flash('err', err instanceof Error ? err.message : 'Failed to download file.');
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      if (confirmDelete.kind === 'drive') {
        const token = driveToken || getDriveAccessToken();
        if (!token) {
          setAuthNotice('Please sign in with Google to delete Drive files.');
          setConfirmDelete(null);
          return;
        }
        await deleteDriveFile(token, confirmDelete.file.id);
        flash('ok', `Deleted "${confirmDelete.file.name}" from Google Drive.`);
        await loadFiles(token, searchQuery);
      } else {
        await deleteCloudBackupRecord(confirmDelete.record.id);
        flash('ok', `Removed backup record "${confirmDelete.record.title}".`);
        await loadBackups();
      }
      setConfirmDelete(null);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearDriveAccessToken();
        setDriveToken(null);
        setAuthNotice(err.message);
        setConfirmDelete(null);
      } else {
        flash('err', err instanceof Error ? err.message : 'Delete failed.');
      }
    } finally {
      setDeleting(false);
    }
  };

  const needsDriveAuth = !googleUser || !driveToken;

  if (isCheckingAuth) {
    return (
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-6 space-y-3 animate-pulse">
        <div className="h-5 w-48 rounded bg-[#2A2C30]" />
        <div className="h-4 w-72 rounded bg-[#2A2C30]" />
        <div className="h-10 w-52 rounded-full bg-[#2A2C30]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {statusBanner && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-medium ${
            statusBanner.kind === 'ok'
              ? 'bg-[#28B800]/15 border border-[#28B800]/40 text-[#9DF78A]'
              : 'bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-200'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {/* Connect / Account Header */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5">
        {needsDriveAuth ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                <Cloud className="w-4 h-4" />
                Firebase Cloud &amp; Google Drive
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Connect Google Drive for Cloud Backups &amp; Files
              </h2>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {googleUser
                  ? 'Your Firebase session is active, but Google Drive access needs to be reconnected to browse, upload, or back up files.'
                  : 'Sign in with Google to save live app backups to Google Drive, browse and download your files, and keep backup history synced in Firestore.'}
              </p>
              {authNotice && (
                <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 mt-2">
                  {authNotice}
                </p>
              )}
            </div>
            <div className="shrink-0">
              <GoogleSignInButton
                onClick={handleGoogleConnect}
                loading={isSigningIn}
                label={googleUser ? 'Reconnect Google Drive' : 'Sign in with Google'}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {googleUser.photoURL ? (
                <img
                  src={googleUser.photoURL}
                  alt={googleUser.displayName || 'Google Account'}
                  className="w-11 h-11 rounded-full object-cover border border-white/15 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
                  <HardDrive className="w-5 h-5 text-sky-300" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {googleUser.displayName || 'Google Account Connected'}
                </div>
                <div className="text-xs text-neutral-400 truncate">
                  {googleUser.email}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCreateBackup}
                disabled={creatingBackup}
                className="h-9 px-3.5 rounded-xl bg-[#28B800] hover:bg-[#23A100] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Cloud className="w-3.5 h-3.5" />
                {creatingBackup ? 'Saving Backup...' : 'Backup App to Drive'}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
                className="h-9 px-3.5 rounded-xl bg-[#26272B] hover:bg-[#32343A] border border-[#3A3D45] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingFile ? 'Uploading...' : 'Upload File'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleUploadLocalFile}
              />

              <button
                type="button"
                onClick={handleDisconnect}
                className="h-9 px-3 rounded-xl bg-transparent hover:bg-white/5 border border-[#3A3D45] text-neutral-300 hover:text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Disconnect
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Drive File Browser */}
      {!needsDriveAuth && (
        <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-sky-400" />
                Google Drive Files
              </h3>
              <p className="text-[11px] text-neutral-400">
                Browse, download, or manage files directly in your connected Google Drive.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && driveToken) {
                      void loadFiles(driveToken, searchQuery);
                    }
                  }}
                  placeholder="Search Drive..."
                  className="h-9 pl-8 pr-3 rounded-lg bg-[#0E0E13] border border-[#2A2C30] text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-sky-400 w-44 sm:w-56"
                />
              </div>
              <button
                type="button"
                onClick={() => driveToken && loadFiles(driveToken, searchQuery)}
                disabled={filesLoading}
                className="h-9 px-3 rounded-lg bg-[#26272B] hover:bg-[#32343A] border border-[#3A3D45] text-xs text-neutral-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${filesLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {filesError && (
            <div className="rounded-xl bg-[#E5092F]/15 border border-[#E5092F]/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
              <span>{filesError}</span>
              <button
                type="button"
                onClick={() => driveToken && loadFiles(driveToken, searchQuery)}
                className="underline font-semibold cursor-pointer whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {filesLoading ? (
            <div className="space-y-2 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-[#26272B]" />
              ))}
            </div>
          ) : files.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2F3238] py-8 px-4 text-center text-xs text-neutral-400">
              No matching files found in Google Drive.
            </div>
          ) : (
            <div className="divide-y divide-[#2A2C30] rounded-xl border border-[#2A2C30] overflow-hidden">
              {files.map((file) => {
                const isJson = file.mimeType === 'application/json' || file.name.endsWith('.json');
                const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                return (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#15161A] hover:bg-[#1E2026] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[#26272B] flex items-center justify-center shrink-0">
                        {isFolder ? (
                          <FolderOpen className="w-4 h-4 text-amber-400" />
                        ) : isJson ? (
                          <FileJson className="w-4 h-4 text-[#4ADE80]" />
                        ) : (
                          <FileText className="w-4 h-4 text-sky-400" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {formatDriveBytes(file.size)}
                          {file.modifiedTime
                            ? ` · ${new Date(file.modifiedTime).toLocaleDateString()}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open in Google Drive"
                          className="w-8 h-8 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-neutral-200 flex items-center justify-center"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {!isFolder && (
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(file)}
                          disabled={downloadingId === file.id}
                          title="Download file"
                          className="w-8 h-8 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-neutral-200 flex items-center justify-center cursor-pointer disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDelete({ kind: 'drive', file })}
                        title="Delete file from Google Drive"
                        className="w-8 h-8 rounded-lg bg-[#E5092F]/15 hover:bg-[#E5092F]/30 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Firestore Backup Log */}
      {googleUser && (
        <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[#4ADE80]" />
                Saved Cloud Backup History
              </h3>
              <p className="text-[11px] text-neutral-400">
                Backup metadata synced securely to Firebase Firestore.
              </p>
            </div>
            <button
              type="button"
              onClick={loadBackups}
              disabled={backupsLoading}
              className="h-8 px-3 rounded-lg bg-[#26272B] hover:bg-[#32343A] border border-[#3A3D45] text-xs text-neutral-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${backupsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {backupsError && (
            <div className="rounded-xl bg-[#E5092F]/15 border border-[#E5092F]/40 px-3.5 py-2.5 text-xs text-rose-200">
              {backupsError}
            </div>
          )}

          {backupsLoading ? (
            <div className="space-y-2 animate-pulse">
              {[0, 1].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-[#26272B]" />
              ))}
            </div>
          ) : backups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2F3238] py-7 px-4 text-center text-xs text-neutral-400">
              No backups recorded yet. Click &ldquo;Backup App to Drive&rdquo; above to create your first cloud snapshot.
            </div>
          ) : (
            <div className="divide-y divide-[#2A2C30] rounded-xl border border-[#2A2C30] overflow-hidden">
              {backups.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#15161A]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {rec.title}
                    </div>
                    <div className="text-[11px] text-neutral-400 truncate">
                      {rec.fileName} · {formatDriveBytes(rec.sizeBytes)}
                      {rec.summary ? ` · ${rec.summary}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ kind: 'backup', record: rec })}
                      title="Remove backup log entry"
                      className="w-8 h-8 rounded-lg bg-[#E5092F]/15 hover:bg-[#E5092F]/30 text-rose-300 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Explicit Confirmation Modal for Destructive Operations */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#E5092F]/15 text-[#E5092F] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white">
                  {confirmDelete.kind === 'drive'
                    ? 'Delete file from Google Drive?'
                    : 'Delete backup record?'}
                </h4>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {confirmDelete.kind === 'drive'
                    ? `Are you sure you want to permanently delete "${confirmDelete.file.name}" from your Google Drive? This action cannot be undone.`
                    : `Are you sure you want to remove the Firestore backup log entry "${confirmDelete.record.title}"? The file in Google Drive will not be deleted.`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={deleting}
                className="h-9 px-4 rounded-xl bg-[#26272B] hover:bg-[#32343A] text-xs font-semibold text-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="h-9 px-4 rounded-xl bg-[#E5092F] hover:bg-[#C8082A] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
