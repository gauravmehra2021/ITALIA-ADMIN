import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from './Icons';
import { Alert, Spinner, timeAgo } from './ui';
import { systemApi, type SystemCheck } from '../services/platformApi';

const STATUS_TONE: Record<string, string> = {
  Sent: 'green', Queued: 'blue', Retrying: 'gold', Failed: 'red', Simulated: 'gray', Gone: 'gray',
};

/**
 * Super Admin only: shows whether the live server can send email and pop-ups, with the mail server's
 * real error, and sends a test email. Nothing here needs a login to the server.
 */
export function SystemCheckCard({ defaultEmail }: { defaultEmail: string }) {
  const [data, setData] = useState<SystemCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [to, setTo] = useState(defaultEmail);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ sent: boolean; message: string; seconds: number } | null>(null);

  async function load() {
    setLoading(true);
    try {
      setData(await systemApi.checks());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the system check.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function sendTest(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      setResult(await systemApi.emailTest(to.trim()));
    } catch (err) {
      setResult({ sent: false, message: err instanceof Error ? err.message : 'Could not send the test email.', seconds: 0 });
    } finally {
      setBusy(false);
      void load();
    }
  }

  const email = data?.email;
  const push = data?.push;
  return (
    <section className="card profile-card syscheck">
      <div className="profile-card-head">
        <span className="stat-icon tone-purple"><Icon.Activity size={18} /></span>
        <div>
          <h3>System check</h3>
          <p className="muted small">Is the live server sending emails and pop-ups? Only the Super Admin sees this.</p>
        </div>
        <button type="button" className="icon-btn profile-head-btn" onClick={() => void load()} title="Refresh" aria-label="Refresh">
          <Icon.Refresh size={17} />
        </button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {loading && !data && <Spinner label="Checking…" />}

      {email && push && (
        <div className="syscheck-grid">
          <div className="syscheck-block">
            <h4><Icon.Mail size={16} /> Email {email.on ? <span className="badge badge-green">On</span> : <span className="badge badge-red">Off</span>}</h4>
            {!email.on && <Alert tone="error">{email.whyOff}</Alert>}
            <dl className="syscheck-dl">
              <dt>Mail server</dt><dd>{email.host ? `${email.host}:${email.port}` : '—'}</dd>
              <dt>Login (SMTP user)</dt><dd>{email.user || '—'}</dd>
              <dt>Sender</dt><dd>{email.from}</dd>
              <dt>Password</dt><dd>{email.passwordSet ? 'Set (hidden)' : 'Missing'}</dd>
              <dt>Last sent</dt><dd>{email.lastSentAtUtc ? timeAgo(email.lastSentAtUtc) : 'None since the server started'}</dd>
            </dl>
            {email.lastError && (
              <Alert tone="warn">Last problem {email.lastFailedAtUtc ? timeAgo(email.lastFailedAtUtc) : ''}: {email.lastError}</Alert>
            )}

            <form className="syscheck-test" onSubmit={sendTest}>
              <label htmlFor="sys-to">Send a test email to</label>
              <div className="syscheck-row">
                <input id="sys-to" type="email" value={to} onChange={(e) => setTo(e.target.value)} required />
                <button type="submit" className="btn btn-primary" disabled={busy || !to.trim()}>
                  {busy ? 'Sending…' : <><Icon.Send size={15} /> Send test</>}
                </button>
              </div>
            </form>
            {result && (
              <Alert tone={result.sent ? 'success' : 'error'}>
                {result.message}{result.seconds > 0 ? ` (${result.seconds.toFixed(1)} s)` : ''}
              </Alert>
            )}
          </div>

          <div className="syscheck-block">
            <h4><Icon.Bell size={16} /> Pop-ups (Web Push) {push.on ? <span className="badge badge-green">On</span> : <span className="badge badge-red">Off</span>}</h4>
            {!push.on && <Alert tone="error">Pop-up keys (WebPush__PublicKey / WebPush__PrivateKey) are missing on the server.</Alert>}
            <dl className="syscheck-dl">
              <dt>Server key</dt><dd>{push.publicKeyStart ?? '—'}</dd>
              <dt>Contact</dt><dd>{push.subject}</dd>
            </dl>
            <p className="muted small">
              Students turn pop-ups on in their portal (Profile → Pop-ups) and can press “Send test pop-up” there.
            </p>
          </div>
        </div>
      )}

      {email && email.recent.length > 0 && (
        <>
          <h4 className="syscheck-sub">Last emails (since the server started)</h4>
          <div className="table-wrap">
            <table className="table syscheck-table">
              <thead><tr><th>When</th><th>To</th><th>Subject</th><th>Status</th><th>Problem</th></tr></thead>
              <tbody>
                {email.recent.map((r) => (
                  <tr key={r.id}>
                    <td data-label="When">{timeAgo(r.atUtc)}</td>
                    <td data-label="To">{r.to}</td>
                    <td data-label="Subject">{r.subject}</td>
                    <td data-label="Status"><span className={`badge badge-${STATUS_TONE[r.status] ?? 'gray'}`}>{r.status}{r.attempt > 1 ? ` (try ${r.attempt})` : ''}</span></td>
                    <td data-label="Problem" className="syscheck-err">{r.error ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {push && push.recent.length > 0 && (
        <>
          <h4 className="syscheck-sub">Last pop-ups</h4>
          <div className="table-wrap">
            <table className="table syscheck-table">
              <thead><tr><th>When</th><th>Service</th><th>Status</th><th>Problem</th></tr></thead>
              <tbody>
                {push.recent.map((r, i) => (
                  <tr key={`${r.atUtc}-${i}`}>
                    <td data-label="When">{timeAgo(r.atUtc)}</td>
                    <td data-label="Service">{r.service}</td>
                    <td data-label="Status"><span className={`badge badge-${STATUS_TONE[r.status] ?? 'gray'}`}>{r.status}</span></td>
                    <td data-label="Problem" className="syscheck-err">{r.error ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
