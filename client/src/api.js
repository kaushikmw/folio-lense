const BASE_URL = import.meta.env.VITE_API_URL || '';

// ─── Helper: safely parse JSON or return status code error ───────
async function safeParseJson(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch (err) {
    return { error: `Server response error (${response.status}): ${response.statusText || 'Unable to parse response'}` };
  }
}

// ─── Core fetch utility ───────────────────────────────────────────
export async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('foliolens_token');

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await safeParseJson(response);

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong');
  }

  return data;
}

// ─── Upload CAS PDF ───────────────────────────────────────────────
// Uses multipart/form-data — do NOT set Content-Type manually
export async function uploadCasPdf(file, password) {
  const token = localStorage.getItem('foliolens_token');

  const formData = new FormData();
  formData.append('pdfFile', file);
  formData.append('pdfPassword', password);

  const response = await fetch(`${BASE_URL}/api/upload`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  const data = await safeParseJson(response);

  if (!response.ok) {
    throw new Error(data.error || 'Upload failed');
  }

  return data;
}

// ─── Fetch all snapshots for the current user ─────────────────────
export async function fetchSnapshots() {
  return apiFetch('/api/snapshots');
}

// ─── Fetch report summary for a snapshot ──────────────────────────
export async function fetchReportSummary(snapshotId) {
  return apiFetch(`/api/report/${snapshotId}/summary`);
}

// ─── Fetch report holdings for a snapshot ─────────────────────────
export async function fetchReportHoldings(snapshotId) {
  return apiFetch(`/api/report/${snapshotId}/holdings`);
}

// ─── Fetch progress comparison for a snapshot ─────────────────────
export async function fetchProgress(snapshotId) {
  return apiFetch(`/api/progress/${snapshotId}`);
}

// ─── Fetch analytics timeline ───────────────────────────────────────
export async function fetchAnalyticsTimeline() {
  return apiFetch('/api/analytics/timeline');
}

// ─── Export all snapshots ───────────────────────────────────────────
export async function exportAllSnapshots() {
  const token = localStorage.getItem('foliolens_token');
  const apiBaseUrl = import.meta.env.VITE_API_URL || '';
  const response = await fetch(`${apiBaseUrl}/api/snapshots/export-all`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to export snapshots');
  }
  return response.blob();
}

// ─── Update snapshot NAV (creates a new snapshot) ──────────────────
export async function updateReportNav(snapshotId) {
  return apiFetch(`/api/report/${snapshotId}/update-nav`, {
    method: 'POST',
  });
}

// ─── Delete a snapshot ──────────────────────────────────────────────
export async function deleteSnapshot(snapshotId) {
  return apiFetch(`/api/snapshots/${snapshotId}`, {
    method: 'DELETE',
  });
}
