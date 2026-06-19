import { getNotificationDownloadUrl } from '../api/client';

export function downloadReport(notificationId: string, filename?: string): void {
  const url = getNotificationDownloadUrl(notificationId);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename || `KisanRakshak_${notificationId}.pdf`;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function openReportInNewTab(notificationId: string): void {
  const url = getNotificationDownloadUrl(notificationId);
  window.open(url, '_blank', 'noopener,noreferrer');
}
