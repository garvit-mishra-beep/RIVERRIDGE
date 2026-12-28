'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import {
  Plus,
  Save,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Lock,
  Layers,
  X,
} from 'lucide-react';

interface PermissionItem {
  id: string;
  code: string;
  name: string;
  module: string;
  description?: string;
}

interface RoleItem {
  id: string;
  name: string;
  description?: string;
  isSystemRole: boolean;
  workerCount: number;
  permissions: Array<{ id: string; code: string; name: string; module: string }>;
}

export default function RolePermissionMatrixPage() {
  const router = useRouter();

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>([]);
  const [, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [csrfToken, setCsrfToken] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New role modal
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [createRoleLoading, setCreateRoleLoading] = useState(false);
  const [createRoleError, setCreateRoleError] = useState<string | null>(null);

  const fetchMatrix = async () => {
    try {
      // 1. Fetch CSRF token
      const csrfRes = await fetch('/api/proxy/api/v1/public/csrf-token');
      const csrfData = await csrfRes.json();
      if (csrfData?.data?.csrfToken) setCsrfToken(csrfData.data.csrfToken);

      // 2. Fetch roles
      const rolesRes = await fetch('/api/proxy/api/v1/worker/admin/roles');
      if (rolesRes.status === 401 || rolesRes.status === 403) {
        router.push('/');
        return;
      }
      const rolesData = await rolesRes.json();

      // 3. Fetch permissions
      const permsRes = await fetch('/api/proxy/api/v1/worker/admin/permissions');
      const permsData = await permsRes.json();

      if (rolesData?.success && rolesData?.data) {
        setRoles(rolesData.data);
        if (!selectedRoleId && rolesData.data.length > 0) {
          const target = rolesData.data.find((r: RoleItem) => r.name !== 'OWNER') || rolesData.data[0];
          setSelectedRoleId(target.id);
          setSelectedPermissionIds(target.permissions.map((p: any) => p.id));
        }
      }

      if (permsData?.success && permsData?.data) {
        setPermissions(permsData.data);
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to load permission matrix.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatrix();
  }, []);

  const activeRole = roles.find((r) => r.id === selectedRoleId);

  const handleSelectRole = (role: RoleItem) => {
    setSelectedRoleId(role.id);
    setSelectedPermissionIds(role.permissions.map((p) => p.id));
    setStatusMessage(null);
  };

  const handleTogglePermission = (permId: string) => {
    if (activeRole?.name === 'OWNER') return; // OWNER permissions cannot be toggled

    if (selectedPermissionIds.includes(permId)) {
      setSelectedPermissionIds(selectedPermissionIds.filter((id) => id !== permId));
    } else {
      setSelectedPermissionIds([...selectedPermissionIds, permId]);
    }
  };

  const handleSavePermissions = async () => {
    if (!activeRole) return;
    setSaving(true);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/proxy/api/v1/worker/admin/roles/${activeRole.id}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ permissionIds: selectedPermissionIds }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setStatusMessage({ type: 'error', text: data?.error?.message || 'Failed to update permissions.' });
        setSaving(false);
        return;
      }

      setStatusMessage({
        type: 'success',
        text: `Permissions updated for ${activeRole.name}. Associated worker sessions will refresh immediately.`,
      });

      // Update local roles state
      setRoles(
        roles.map((r) =>
          r.id === activeRole.id
            ? {
                ...r,
                permissions: permissions.filter((p) => selectedPermissionIds.includes(p.id)),
              }
            : r
        )
      );
    } catch {
      setStatusMessage({ type: 'error', text: 'Network error saving role permissions.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateRoleError(null);
    setCreateRoleLoading(true);

    try {
      const res = await fetch('/api/proxy/api/v1/worker/admin/roles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          name: newRoleName.toUpperCase().replace(/\s+/g, '_'),
          description: newRoleDesc,
          permissionIds: [],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setCreateRoleError(data?.error?.message || 'Failed to create role.');
        setCreateRoleLoading(false);
        return;
      }

      setShowCreateRoleModal(false);
      setNewRoleName('');
      setNewRoleDesc('');
      setStatusMessage({ type: 'success', text: `Role ${data.data.name} created. You can now configure its permissions.` });
      await fetchMatrix();
      setSelectedRoleId(data.data.id);
      setSelectedPermissionIds([]);
    } catch {
      setCreateRoleError('Network error communicating with role administration service.');
    } finally {
      setCreateRoleLoading(false);
    }
  };

  // Group permissions by module
  const modules = Array.from(new Set(permissions.map((p) => p.module))).sort();

  return (
    <WorkerShell
      pageTitle="Roles & Configurable RBAC Matrix"
      pageSubtitle="Configure enterprise permissions, authority boundaries, and module access"
    >
      <div className="max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Subheader & Create Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E5E0D8]/60">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="text-xs text-[#6B6862] hover:text-[#7A1C30] flex items-center gap-1 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Operations Overview</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateRoleModal(true)}
            className="bg-[#141414] hover:bg-[#202020] text-white px-3.5 py-1.5 rounded-[4px] text-xs font-medium flex items-center gap-1.5 shadow-none transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus size={14} />
            <span>Create Custom Role</span>
          </button>
        </div>

        {/* Status Message */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-[4px] text-xs flex items-start gap-2.5 font-mono ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border border-rose-200 text-rose-900'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={16} className="text-rose-700 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 font-sans">{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[#8A8A8A] hover:text-[#141414]"
            >
              ×
            </button>
          </div>
        )}

        {/* Roles Horizontal Selector */}
        <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] space-y-4 shadow-none">
          <span className="text-[11px] uppercase tracking-wider text-[#6B6862] font-mono block">
            Select Operational Role to Configure
          </span>

          <div className="flex flex-wrap gap-2">
            {roles.map((r) => {
              const isSelected = r.id === selectedRoleId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleSelectRole(r)}
                  className={`px-3 py-1.5 rounded-[4px] text-xs border transition-colors flex items-center gap-2 cursor-pointer font-mono ${
                    isSelected
                      ? 'bg-[#7A1C30] border-[#7A1C30] text-white font-semibold'
                      : 'bg-[#FDFCFB] border-[#CBD5E1] text-[#475569] hover:border-[#7A1C30]'
                  }`}
                >
                  {r.name === 'OWNER' && <Lock size={12} className={isSelected ? 'text-amber-200' : 'text-amber-700'} />}
                  <span>{r.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                    isSelected ? 'bg-black/30 text-white' : 'bg-[#EBE7DF] text-[#57534E]'
                  }`}>
                    {r.workerCount}
                  </span>
                </button>
              );
            })}
          </div>

          {activeRole && (
            <div className="pt-3 text-xs text-[#475569] flex flex-col sm:flex-row sm:items-center justify-between border-t border-[#E5E0D8] gap-3">
              <div>
                <strong className="text-[#141414]">{activeRole.name}</strong>:{' '}
                {activeRole.description || 'Configurable operational role'} &bull;{' '}
                <span className="text-[#7A1C30] font-semibold">{selectedPermissionIds.length}</span> of{' '}
                {permissions.length} permissions granted
              </div>

              {activeRole.name !== 'OWNER' && (
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  disabled={saving}
                  className="bg-[#2D5A27] hover:bg-[#1E3F1B] text-white px-4 py-1.5 rounded-[4px] text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-50 transition-colors shadow-none"
                >
                  <Save size={13} />
                  <span>{saving ? 'Saving Changes...' : 'Save Permissions'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 2D Permissions Matrix Grid */}
        <div className="bg-white border border-[#E5E0D8] rounded-[4px] p-5 sm:p-6 space-y-6 shadow-none">
          <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
            <h2 className="text-xs font-bold text-[#141414] uppercase tracking-wider flex items-center gap-2">
              <Layers size={16} className="text-[#7A1C30]" />
              <span>Permission Assignments Matrix</span>
            </h2>

            {activeRole?.name === 'OWNER' && (
              <span className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded flex items-center gap-1 font-mono">
                <Lock size={12} />
                <span>OWNER Role is Immutable</span>
              </span>
            )}
          </div>

          <div className="space-y-6">
            {modules.map((mod) => {
              const modulePerms = permissions.filter((p) => p.module === mod);

              return (
                <div key={mod} className="border border-[#E5E0D8] bg-[#FDFCFB] rounded-[4px] p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                    <span className="text-xs font-bold text-[#7A1C30] tracking-wider uppercase font-mono">
                      Module: {mod}
                    </span>
                    <span className="text-[10px] text-[#8A8A8A] font-mono">
                      {modulePerms.filter((p) => selectedPermissionIds.includes(p.id)).length} of{' '}
                      {modulePerms.length} assigned
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {modulePerms.map((perm) => {
                      const isChecked =
                        activeRole?.name === 'OWNER' || selectedPermissionIds.includes(perm.id);
                      const isOwner = activeRole?.name === 'OWNER';

                      return (
                        <label
                          key={perm.id}
                          className={`p-3 rounded-[4px] border flex items-start gap-3 transition-colors ${
                            isOwner
                              ? 'bg-[#F8FAFC] border-[#CBD5E1] cursor-not-allowed opacity-90'
                              : isChecked
                              ? 'bg-amber-50/40 border-[#7A1C30]/40 text-[#141414] cursor-pointer'
                              : 'bg-white border-[#CBD5E1] text-[#64748B] hover:border-[#7A1C30] cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={isOwner}
                            checked={isChecked}
                            onChange={() => handleTogglePermission(perm.id)}
                            className="mt-0.5 rounded border-[#CBD5E1] text-[#7A1C30] focus:ring-[#7A1C30] disabled:opacity-50"
                          />
                          <div className="space-y-0.5 flex-1 min-w-0">
                            <span className="text-xs font-semibold block text-[#141414] font-mono truncate">
                              {perm.code}
                            </span>
                            <p className="text-[10px] text-[#6B6862] leading-tight">
                              {perm.description || `Grant authority to execute ${perm.code}`}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Create Role Modal */}
      {showCreateRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-[#CBD5E1] rounded-[4px] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <h3 className="text-sm font-serif font-normal text-[#141414] flex items-center gap-2">
                <Plus size={16} className="text-[#7A1C30]" />
                <span>Create Custom Role</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateRoleModal(false)}
                className="text-[#8A8A8A] hover:text-[#141414] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {createRoleError && (
              <div className="bg-rose-50 border border-rose-200 p-2.5 rounded text-rose-900 text-xs">
                {createRoleError}
              </div>
            )}

            <form onSubmit={handleCreateRole} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#475569] font-medium mb-1">Role Identifier Name</label>
                <input
                  type="text"
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. CUTTING_SUPERVISOR"
                  className="w-full px-2.5 py-1.5 bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414] uppercase focus:outline-none focus:border-[#7A1C30] font-mono"
                />
              </div>

              <div>
                <label className="block text-[#475569] font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Operational responsibilities and scope"
                  className="w-full px-2.5 py-1.5 bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414] focus:outline-none focus:border-[#7A1C30]"
                />
              </div>

              <div className="pt-2 border-t border-[#E5E0D8] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateRoleModal(false)}
                  className="px-3 py-1.5 border border-[#CBD5E1] text-[#475569] hover:bg-[#F5F2ED] rounded-[4px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createRoleLoading || !newRoleName.trim()}
                  className="bg-[#141414] hover:bg-[#202020] text-white px-3.5 py-1.5 rounded-[4px] font-medium disabled:opacity-50 cursor-pointer"
                >
                  {createRoleLoading ? 'Creating...' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkerShell>
  );
}
