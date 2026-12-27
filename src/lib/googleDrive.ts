export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
}

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
  }
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

function assertOkOrThrowAuth(res: Response, fallbackMessage: string): void {
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError(
      'Google Drive session expired or permission missing. Please reconnect with Google.',
      res.status
    );
  }
  if (!res.ok) {
    throw new Error(`${fallbackMessage} (HTTP ${res.status})`);
  }
}

export async function listDriveFiles(
  accessToken: string,
  searchQuery = '',
  pageSize = 20
): Promise<DriveFileItem[]> {
  const escaped = searchQuery.trim().replace(/'/g, "\\'");
  const qParts = ['trashed = false'];
  if (escaped) {
    qParts.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    pageSize: String(Math.min(50, Math.max(1, pageSize))),
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink)',
    orderBy: 'modifiedTime desc',
    q: qParts.join(' and '),
  });

  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    assertOkOrThrowAuth(res, 'Failed to load files from Google Drive');
  }

  const data = (await res.json()) as { files?: DriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function uploadJsonBackupToDrive(
  accessToken: string,
  fileName: string,
  payload: unknown
): Promise<DriveFileItem> {
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json' });
  const file = new File([blob], fileName, { type: 'application/json' });
  return uploadFileToDrive(accessToken, file);
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File
): Promise<DriveFileItem> {
  const metadata = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const res = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,iconLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!res.ok) {
    assertOkOrThrowAuth(res, 'Failed to upload file to Google Drive');
  }

  return (await res.json()) as DriveFileItem;
}

export async function downloadDriveFileContent(
  accessToken: string,
  fileId: string
): Promise<Blob> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    assertOkOrThrowAuth(res, 'Failed to download file from Google Drive');
  }

  return res.blob();
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok && res.status !== 204) {
    assertOkOrThrowAuth(res, 'Failed to delete file from Google Drive');
  }
}

export function formatDriveBytes(raw?: string | number): string {
  const bytes = Number(raw || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
