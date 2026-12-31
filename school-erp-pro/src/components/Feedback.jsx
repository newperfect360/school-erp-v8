import { Component, useEffect, useState } from 'react';
import Icon from './Icon';
import { uiText } from '../design/marathiUi';

export function notify(message) {
  const type = /नाही|चुकी|भरा|तपासा|असावा|आधीच|wrong|failed|required|cannot|must|invalid|already|choose|select/i.test(message) ? 'error' : /save|जतन|यशस्वी/i.test(message) ? 'success' : 'info';
  window.dispatchEvent(new CustomEvent('erp-feedback', { detail: { message: uiText(message), type, id: Date.now() } }));
}

export default function Feedback() {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    let timer;
    const show = event => { setNotice(event.detail); clearTimeout(timer); timer = setTimeout(() => setNotice(null), 6500); };
    window.addEventListener('erp-feedback', show);
    return () => { window.removeEventListener('erp-feedback', show); clearTimeout(timer); };
  }, []);
  return notice && <div className={`toast toast-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}><span className="toast-icon"><Icon name={notice.type === 'success' ? 'check' : 'bell'} /></span><p>{notice.message}</p><button className="icon-button" onClick={() => setNotice(null)} aria-label="सूचना बंद करा"><Icon name="close" size={16} /></button></div>;
}

// After a new deployment, a tab opened earlier can hold an old bundle whose
// lazily loaded chunk no longer exists; that page then fails to open even
// though the live site is fine. Reload once to fetch the fresh bundle.
export const isStaleChunkError = error => /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|chunkloaderror|loading chunk .* failed/i.test(String(error?.message || error || ''));

export class PageBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) {
    console.error('PerfectEdu page failed to open:', this.props.page || '', error, info?.componentStack || '');
    if (!isStaleChunkError(error)) return;
    try {
      const key = 'perfectedu-chunk-reload';
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, String(Date.now()));
    } catch { /* storage unavailable: still reload once below */ }
    window.location.reload();
  }
  render() {
    // Retry reloads the whole app: re-rendering the same crashed page in the
    // same (possibly stale) bundle only shows this message again.
    if (this.state.failed) return <div className="empty-state error-state" role="alert"><Icon name="file" size={32} /><h2>हे पान उघडता आले नाही</h2><p>जतन केलेला डेटा बदललेला नाही. पुन्हा प्रयत्न करा.</p><button onClick={() => window.location.reload()}>पुन्हा प्रयत्न करा</button></div>;
    return this.props.children;
  }
}
