'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import {
  UserPlus,
  KeyRound,
  Ban,
  CheckCircle,
  Search,
  Filter,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';

interface WorkerItem {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  department: string;
  status: string;
  roles: string[];
  createdAt: string;
}

interface RoleItem {
  id: string;
  name: string;
  description?: string;
}

export default function WorkerAdministrationPage() {
  const router = useRouter();

  const [workers, setWorkers] = useState<WorkerItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [csrfToken, setCsrfToken] = useState('');

  // Creation modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDept, setNewDept] = useState('');
  const [newPassword, setNewPassword] = useState('Riverridge@2026');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Status/action alert
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchData = async () => {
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
      if (rolesData?.success && rolesData?.data) {
        setRoles(rolesData.data);
      }

      // 3. Fetch workers
      const workersRes = await fetch('/api/proxy/api/v1/worker/admin/workers?limit=100');
      const workersData = await workersRes.json();
      if (workersData?.success && workersData?.data) {
        setWorkers(workersData.data);
      }
    } catch {
      setActionMessage({ type: 'error', text: 'Error fetching administration data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);

    try {
      const res = await fetch('/api/proxy/api/v1/worker/admin/workers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          employeeCode: newCode,
          fullName: newName,
          email: newEmail,
          department: newDept,
          password: newPassword,
          roleIds: selectedRoleIds,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setCreateError(data?.error?.message || 'Failed to create worker.');
        setCreateLoading(false);
        return;
      }

      setShowCreateModal(false);
      setNewCode('');
      setNewName('');
      setNewEmail('');
      setNewDept('');
      setSelectedRoleIds([]);
      setActionMessage({ type: 'success', text: `Worker ${data.data.fullName} created successfully.` });
      await fetchData();
    } catch {
      setCreateError('Network error communicating with worker service.');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleToggleStatus = async (worker: WorkerItem) => {
    const newStatus = worker.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE';
    const confirmText =
      newStatus === 'DEACTIVATED'
        ? `Are you sure you want to deactivate ${worker.fullName}? All their active sessions will be terminated immediately.`
        : `Activate worker ${worker.fullName}?`;

    if (!window.confirm(confirmText)) return;

    try {
      const res = await fetch(`/api/proxy/api/v1/worker/admin/workers/${worker.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionMessage({ type: 'error', text: data?.error?.message || 'Failed to change worker status.' });
        return;
      }

      setActionMessage({
        type: 'success',
        text: `Worker ${worker.fullName} is now ${newStatus}. Active sessions were updated.`,
      });
      await fetchData();
    } catch {
      setActionMessage({ type: 'error', text: 'Network error updating worker status.' });
    }
  };

  const handleRevokeSessions = async (worker: WorkerItem) => {
    if (!window.confirm(`Revoke all active sessions for ${worker.fullName}?`)) return;

    try {
      const res = await fetch(`/api/proxy/api/v1/worker/admin/workers/${worker.id}/revoke-sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionMessage({ type: 'error', text: data?.error?.message || 'Failed to revoke sessions.' });
        return;
      }

      setActionMessage({ type: 'success', text: data.data.message || 'Sessions revoked successfully.' });
    } catch {
      setActionMessage({ type: 'error', text: 'Network error revoking sessions.' });
    }
  };

  const filteredWorkers = workers.filter((w) => {
    const matchesSearch =
      search === '' ||
      w.fullName.toLowerCase().includes(search.toLowerCase()) ||
      w.email.toLowerCase().includes(search.toLowerCase()) ||
      w.employeeCode.toLowerCase().includes(search.toLowerCase());
    const matchesDept = departmentFilter === '' || w.department === departmentFilter;
    return matchesSearch && matchesDept;
  });

  const departments = Array.from(new Set(workers.map((w) => w.department))).sort();

  return (
    <WorkerShell
      pageTitle="Worker Directory & Governance"
      pageSubtitle="Manage internal staff accounts, factory departments, and role assignments"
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
            onClick={() => setShowCreateModal(true)}
            className="bg-[#141414] hover:bg-[#202020] text-white px-3.5 py-1.5 rounded-[4px] text-xs font-medium flex items-center gap-1.5 shadow-none transition-colors cursor-pointer self-start sm:self-auto"
          >
            <UserPlus size={14} />
            <span>Create Worker Account</span>
          </button>
        </div>

        {/* Action Notice */}
        {actionMessage && (
          <div
            className={`p-3.5 rounded-[4px] text-xs flex items-start gap-2.5 font-mono ${
              actionMessage.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border border-rose-200 text-rose-900'
            }`}
          >
            {actionMessage.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={16} className="text-rose-700 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 font-sans">{actionMessage.text}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-[#8A8A8A] hover:text-[#141414]"
            >
              ×
            </button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="bg-white border border-[#E5E0D8] p-4 rounded-[4px] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search size={15} className="absolute left-3 top-2.5 text-[#8A8A8A] pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by code, name, email..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414] placeholder-[#8A8A8A] focus:outline-none focus:border-[#7A1C30]"
            />
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto">
            <Filter size={15} className="text-[#8A8A8A]" />
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="text-xs bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] px-3 py-1.5 text-[#141414] focus:outline-none focus:border-[#7A1C30]"
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <span className="text-xs font-mono text-[#6B6862] shrink-0">
              {filteredWorkers.length} workers
            </span>
          </div>
        </div>

        {/* Worker Accounts Table */}
        <div className="bg-white border border-[#E5E0D8] rounded-[4px] overflow-hidden shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[#475569] uppercase tracking-wider text-[11px] font-semibold">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Worker Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Assigned Roles</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8] text-[#141414]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#8A8A8A]">
                      Loading worker directory...
                    </td>
                  </tr>
                ) : filteredWorkers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#8A8A8A]">
                      No worker accounts match the filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredWorkers.map((w) => {
                    const isOwnerWorker = w.roles.includes('OWNER');
                    const isActive = w.status === 'ACTIVE';

                    return (
                      <tr key={w.id} className="hover:bg-[#FDFCFB] transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-[#7A1C30]">
                          {w.employeeCode}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#141414]">{w.fullName}</div>
                          <div className="text-[11px] text-[#6B6862] font-mono">{w.email}</div>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">{w.department}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {w.roles.map((role) => (
                              <span
                                key={role}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                                  role === 'OWNER'
                                    ? 'bg-[#EBE7DF] border-[#D5CFBF] text-[#7A1C30] font-semibold'
                                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569]'
                                }`}
                              >
                                {role}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border font-bold ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                : 'bg-rose-50 text-rose-900 border-rose-200'
                            }`}
                          >
                            {w.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* Revoke Sessions Button */}
                            <button
                              type="button"
                              onClick={() => handleRevokeSessions(w)}
                              title="Revoke active sessions"
                              className="p-1 text-[#8A8A8A] hover:text-amber-800 hover:bg-amber-50 rounded transition-colors cursor-pointer"
                            >
                              <KeyRound size={14} />
                            </button>

                            {/* Toggle Deactivation Button (except for OWNER) */}
                            {!isOwnerWorker && (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(w)}
                                title={isActive ? 'Deactivate Worker' : 'Activate Worker'}
                                className={`p-1 rounded transition-colors cursor-pointer ${
                                  isActive
                                    ? 'text-[#8A8A8A] hover:text-rose-700 hover:bg-rose-50'
                                    : 'text-[#8A8A8A] hover:text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {isActive ? <Ban size={14} /> : <CheckCircle size={14} />}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Creation Modal Dialog */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-[#CBD5E1] rounded-[4px] max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <h2 className="font-serif text-lg font-normal text-[#141414] flex items-center gap-2">
                <UserPlus size={18} className="text-[#7A1C30]" />
                <span>Create New Worker Account</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-[#8A8A8A] hover:text-[#141414] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 text-xs rounded">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateWorker} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#475569] font-medium mb-1">Employee Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="WRK-1007"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#475569] font-medium mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Sanjay Rao"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#475569] font-medium mb-1">Work Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="sanjay.rao@riverridge.internal"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414]"
                  />
                </div>
                <div>
                  <label className="block text-[#475569] font-medium mb-1">Department *</label>
                  <input
                    type="text"
                    required
                    placeholder="Stitching"
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#475569] font-medium mb-1">Initial Password *</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-1.5 bg-[#FDFCFB] border border-[#CBD5E1] rounded-[4px] text-[#141414] font-mono"
                />
                <p className="text-[10px] text-[#6B6862] mt-0.5">
                  Min 8 chars, 1 uppercase, 1 lowercase, 1 number.
                </p>
              </div>

              <div>
                <label className="block text-[#475569] font-medium mb-1.5">Assign Roles</label>
                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-[#F8FAFC] border border-[#E5E0D8] rounded-[4px]">
                  {roles.map((role) => {
                    const isSelected = selectedRoleIds.includes(role.id);
                    return (
                      <label
                        key={role.id}
                        className="flex items-center gap-2 cursor-pointer p-1 hover:bg-white rounded"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedRoleIds([...selectedRoleIds, role.id]);
                            } else {
                              setSelectedRoleIds(selectedRoleIds.filter((id) => id !== role.id));
                            }
                          }}
                          className="rounded border-[#CBD5E1] text-[#7A1C30] focus:ring-[#7A1C30]"
                        />
                        <span className="font-mono text-xs">{role.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E0D8]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 border border-[#CBD5E1] text-[#475569] hover:bg-[#F5F2ED] rounded-[4px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-4 py-1.5 bg-[#141414] hover:bg-[#202020] text-white rounded-[4px] font-medium cursor-pointer"
                >
                  {createLoading ? 'Provisioning Account...' : 'Create Worker'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkerShell>
  );
}
