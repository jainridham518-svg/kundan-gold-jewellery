import React, { useState, useEffect } from 'react';
import { ShieldCheck, KeyRound, UserPlus, Lock } from 'lucide-react';
import { adminFetch } from './adminApi.ts';

interface SecurityViewProps {
  currentUser: { username: string; role: 'owner' | 'staff'; totpEnabled: boolean };
  onReloadMe: () => void;
  onNotify: (msg: string) => void;
}

export const SecurityView: React.FC<SecurityViewProps> = ({ currentUser, onReloadMe, onNotify }) => {
  // 2FA Setup state
  const [setupQrSvg, setSetupQrSvg] = useState<string | null>(null);
  const [setupSecret, setSetupSecret] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  // Disable 2FA
  const [disablePwd, setDisablePwd] = useState('');
  const [disableCode, setDisableCode] = useState('');

  // Change password
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');

  // Owner-only staff & audit logs
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [newStaffUsername, setNewStaffUsername] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPwd, setNewStaffPwd] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'staff' | 'owner'>('staff');

  const loadOwnerSecurity = async () => {
    if (currentUser.role !== 'owner') return;
    const [uRes, aRes] = await Promise.all([
      adminFetch('/api/admin/users'),
      adminFetch('/api/admin/audit-logs?limit=60'),
    ]);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
    if (aRes.ok) setAuditLogs((await aRes.json()).logs || []);
  };

  useEffect(() => {
    loadOwnerSecurity();
  }, [currentUser.role]);

  const start2faSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/2fa/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: setupPassword }),
    });
    const data = await res.json();
    if (res.ok) {
      setSetupQrSvg(data.qrSvg);
      setSetupSecret(data.secret);
      setSetupPassword('');
      setRecoveryCodes(null);
    } else {
      onNotify(data.error || 'Could not start 2FA enrollment');
    }
  };

  const enable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/2fa/enable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: totpCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || '2FA verification failed');
      return;
    }
    setRecoveryCodes(data.recoveryCodes);
    setSetupQrSvg(null);
    setTotpCode('');
    onNotify('TOTP 2FA enabled. Save your recovery codes now.');
    onReloadMe();
    loadOwnerSecurity();
  };

  const disable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/2fa/disable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: disablePwd, code: disableCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not disable 2FA');
      return;
    }
    setDisablePwd('');
    setDisableCode('');
    onNotify('2FA disabled.');
    onReloadMe();
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: currPwd, newPassword: newPwd }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Password update failed');
      return;
    }
    setCurrPwd('');
    setNewPwd('');
    onNotify('Password updated securely.');
    loadOwnerSecurity();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: newStaffUsername,
        displayName: newStaffName,
        password: newStaffPwd,
        role: newStaffRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not create user');
      return;
    }
    setNewStaffUsername('');
    setNewStaffName('');
    setNewStaffPwd('');
    onNotify(data.message);
    loadOwnerSecurity();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
          Security, TOTP 2FA &amp; Access Audit
        </h2>
        <p className="text-xs text-[#6B635B]">
          Authenticated via HttpOnly Strict Session Cookie + CSRF Token + Origin Isolation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* TOTP 2FA Card */}
        <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#7D1922]" />
              <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
                Authenticator App (TOTP 2FA)
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded-sm text-[10px] font-semibold ${
                currentUser.totpEnabled ? 'bg-[#F0FDF4] text-[#166534]' : 'bg-[#FFFBEB] text-[#92400E]'
              }`}
            >
              {currentUser.totpEnabled ? 'Enabled' : 'Not Enrolled'}
            </span>
          </div>

          {!currentUser.totpEnabled && !setupQrSvg && (
            <form onSubmit={start2faSetup} className="space-y-3">
              <p className="text-[#6B635B]">
                Protect your account with Google Authenticator, 1Password, or Authy. QR codes are generated locally with zero external API calls.
              </p>
              <input
                type="password"
                required
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                placeholder="Confirm current password"
                className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#7D1922] text-[#FAF8F4] rounded-md font-semibold cursor-pointer"
              >
                Enroll TOTP 2FA Now
              </button>
            </form>
          )}

          {setupQrSvg && (
            <form onSubmit={enable2fa} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-4 items-center p-3 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md">
                <div
                  className="w-36 h-36 bg-[#FAF8F4] shrink-0"
                  dangerouslySetInnerHTML={{ __html: setupQrSvg }}
                />
                <div className="space-y-2">
                  <div className="font-semibold text-[#1C1917]">Scan with Authenticator App</div>
                  <div className="text-[11px] text-[#6B635B]">
                    Manual key: <code className="font-mono bg-[#FFFFFF] px-1.5 py-0.5 border border-[#E5DDD0]">{setupSecret}</code>
                  </div>
                  <input
                    type="text"
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="w-full px-3 py-2 bg-[#FFFFFF] border border-[#D4C8B4] rounded-md font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#1C1917] text-[#FAF8F4] rounded-md font-semibold cursor-pointer"
                  >
                    Verify &amp; Activate
                  </button>
                </div>
              </div>
            </form>
          )}

          {recoveryCodes && (
            <div className="p-4 bg-[#FFFBEB] border border-[#B5862A]/40 rounded-md space-y-2">
              <div className="font-semibold text-[#1C1917]">One-Time Recovery Codes (Shown Once)</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                {recoveryCodes.map((c) => (
                  <div key={c} className="bg-[#FFFFFF] px-2 py-1 border border-[#E5DDD0] rounded-sm text-center">
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentUser.totpEnabled && (
            <form onSubmit={disable2fa} className="space-y-2 pt-2 border-t border-[#E5DDD0]">
              <div className="font-semibold text-[#44403C]">Disable 2FA</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="password"
                  required
                  value={disablePwd}
                  onChange={(e) => setDisablePwd(e.target.value)}
                  placeholder="Current password"
                  className="px-2.5 py-1.5 bg-[#FAF8F4] border border-[#D4C8B4] rounded-sm"
                />
                <input
                  type="text"
                  required
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  placeholder="6-digit TOTP code"
                  className="px-2.5 py-1.5 bg-[#FAF8F4] border border-[#D4C8B4] rounded-sm font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 border border-[#991B1B]/40 text-[#991B1B] rounded-sm font-semibold cursor-pointer"
              >
                Disable 2FA
              </button>
            </form>
          )}
        </div>

        {/* Password Change */}
        <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#865F14]" />
            <h3 className="font-heading text-lg font-semibold text-[#1C1917]">Rotate Account Password</h3>
          </div>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div>
              <label className="block font-semibold mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currPwd}
                onChange={(e) => setCurrPwd(e.target.value)}
                className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">New Strong Password (min 12 chars)</label>
              <input
                type="password"
                required
                minLength={12}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#1C1917] text-[#FAF8F4] rounded-md font-semibold cursor-pointer"
            >
              Update Password
            </button>
          </form>
        </div>
      </div>

      {/* Owner-Only RBAC & Audit Log */}
      {currentUser.role === 'owner' && (
        <>
          <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#7D1922]" />
              <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
                Staff &amp; Owner Access Control (RBAC)
              </h3>
            </div>

            <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <input
                type="text"
                required
                value={newStaffUsername}
                onChange={(e) => setNewStaffUsername(e.target.value)}
                placeholder="username"
                className="px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
              <input
                type="text"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="Display Name"
                className="px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
              <input
                type="password"
                required
                minLength={12}
                value={newStaffPwd}
                onChange={(e) => setNewStaffPwd(e.target.value)}
                placeholder="Password (12+ chars)"
                className="px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
              <select
                value={newStaffRole}
                onChange={(e) => setNewStaffRole(e.target.value as any)}
                className="px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              >
                <option value="staff">Staff</option>
                <option value="owner">Owner</option>
              </select>
              <button
                type="submit"
                className="bg-[#7D1922] text-[#FAF8F4] rounded-md font-semibold px-3 py-2 cursor-pointer"
              >
                Create User
              </button>
            </form>

            <div className="overflow-x-auto border border-[#E5DDD0] rounded-md">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F4] border-b border-[#E5DDD0]">
                  <tr>
                    <th className="py-2.5 px-3">Username</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">2FA</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Last Login</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD0]">
                  {users.map((u) => (
                    <tr key={u.username}>
                      <td className="py-2.5 px-3 font-semibold font-mono">{u.username}</td>
                      <td className="py-2.5 px-3 uppercase">{u.role}</td>
                      <td className="py-2.5 px-3">{u.totp_enabled ? 'Active' : 'Off'}</td>
                      <td className="py-2.5 px-3">
                        {u.is_active ? 'Active' : 'Disabled'}
                        {u.locked_until > Date.now() ? ' (Locked)' : ''}
                      </td>
                      <td className="py-2.5 px-3 text-[#6B635B]">
                        {u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN') : 'Never'}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        {u.username !== currentUser.username && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch(`/api/admin/users/${encodeURIComponent(u.username)}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ isActive: !u.is_active }),
                              });
                              loadOwnerSecurity();
                            }}
                            className="text-[#7D1922] hover:underline font-semibold cursor-pointer"
                          >
                            {u.is_active ? 'Disable' : 'Enable'}
                          </button>
                        )}
                        {u.locked_until > Date.now() && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch(`/api/admin/users/${encodeURIComponent(u.username)}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ unlock: true }),
                              });
                              loadOwnerSecurity();
                            }}
                            className="text-[#166534] hover:underline font-semibold cursor-pointer"
                          >
                            Unlock
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#1C1917]" />
              <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
                Immutable Security &amp; ERP Audit Log
              </h3>
            </div>
            <div className="max-h-72 overflow-y-auto border border-[#E5DDD0] rounded-md divide-y divide-[#E5DDD0]">
              {auditLogs.map((l) => (
                <div key={l.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-[#7D1922]">{l.action}</span>{' '}
                    <span className="text-[#1C1917]">by {l.actor}</span>
                    {l.target_id && <span className="text-[#6B635B]"> ({l.target_type}: {l.target_id})</span>}
                  </div>
                  <div className="text-[11px] text-[#6B635B] tabular-nums">
                    {l.ip_address} &middot; {new Date(l.created_at).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
