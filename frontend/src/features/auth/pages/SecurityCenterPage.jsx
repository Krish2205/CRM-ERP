import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '@/shared/api/httpClient.js';
import { RefreshCw, Shield, Users } from 'lucide-react';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';
import { FilterBar, inputCls, selectCls } from '@/shared/ui/layout/PageShell.jsx';
import PasswordStrengthMeter from '@/features/auth/components/PasswordStrengthMeter.jsx';
import { evaluatePasswordStrength } from '@/features/auth/utils/passwordPolicy.js';

function groupPermissionsByModule(permissions) {
  return permissions.reduce((acc, permission) => {
    const module = permission.module || 'misc';
    if (!acc[module]) acc[module] = [];
    acc[module].push(permission);
    return acc;
  }, {});
}

function compactRoleNames(roleNames) {
  if (!roleNames?.length) return 'No role';
  if (roleNames.length <= 2) return roleNames.join(', ');
  return `${roleNames.slice(0, 2).join(', ')} +${roleNames.length - 2}`;
}

export default function SecurityCenterPage() {
  const { hasPermission, user } = useAuth();
  const canManageAccess = hasPermission('users:update');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const [permissions, setPermissions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [passwordChangeFilter, setPasswordChangeFilter] = useState('all');

  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserActive, setNewUserActive] = useState(true);
  const [newUserRoleNames, setNewUserRoleNames] = useState(['viewer']);
  const createUserStrength = useMemo(
    () => evaluatePasswordStrength(newUserPassword, newUserEmail),
    [newUserPassword, newUserEmail],
  );

  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedRolePermissionCodes, setSelectedRolePermissionCodes] = useState([]);
  const [roleEditName, setRoleEditName] = useState('');
  const [roleEditDescription, setRoleEditDescription] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDescription, setNewRoleDescription] = useState('');

  const [editingUser, setEditingUser] = useState(null);
  const [editEmail, setEditEmail] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editRoleNames, setEditRoleNames] = useState([]);
  const editUserStrength = useMemo(
    () => evaluatePasswordStrength(editPassword, editEmail),
    [editPassword, editEmail],
  );

  const permissionGroups = useMemo(() => groupPermissionsByModule(permissions), [permissions]);
  const selectedRole = roles.find((role) => role.id === selectedRoleId) || null;

  const loadStaticData = useCallback(async () => {
    const [permResponse, roleResponse] = await Promise.all([
      api.get('/auth/permissions'),
      api.get('/auth/roles'),
    ]);
    setPermissions(permResponse.data || []);
    setRoles(roleResponse.data || []);
  }, []);

  const loadUsers = useCallback(async () => {
    const params = {
      page,
      page_size: pageSize,
    };
    if (searchTerm.trim()) params.search = searchTerm.trim();
    if (roleFilter) params.role = roleFilter;
    if (statusFilter !== 'all') params.is_active = statusFilter === 'active';
    if (passwordChangeFilter !== 'all') params.must_change_password = passwordChangeFilter === 'required';

    const response = await api.get('/auth/users/query', { params });
    const payload = response.data || {};
    setUsers(payload.items || []);
    setTotalUsers(payload.total || 0);
    setTotalPages(payload.total_pages || 1);
    if (payload.page && payload.page !== page) setPage(payload.page);
  }, [page, pageSize, passwordChangeFilter, roleFilter, searchTerm, statusFilter]);

  const loadAccessData = useCallback(async () => {
    if (!canManageAccess) return;
    await Promise.all([loadStaticData(), loadUsers()]);
  }, [canManageAccess, loadStaticData, loadUsers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchTerm(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    loadAccessData().catch(() => setMessage('Failed to load access control data.'));
  }, [loadAccessData]);

  useEffect(() => {
    if (!selectedRole) {
      setSelectedRolePermissionCodes([]);
      setRoleEditName('');
      setRoleEditDescription('');
      return;
    }
    setSelectedRolePermissionCodes(selectedRole.permission_codes || []);
    setRoleEditName(selectedRole.name || '');
    setRoleEditDescription(selectedRole.description || '');
  }, [selectedRoleId, selectedRole]);

  const refreshAll = async () => {
    setBusy(true);
    setMessage('');
    try {
      await loadAccessData();
    } catch {
      setMessage('Refresh failed.');
    } finally {
      setBusy(false);
    }
  };

  const createUser = async () => {
    if (!newUserEmail.trim() || !newUserFullName.trim() || !createUserStrength.meetsPolicy) return;
    setBusy(true);
    setMessage('');
    try {
      await api.post('/auth/users', {
        email: newUserEmail.trim(),
        full_name: newUserFullName.trim(),
        password: newUserPassword,
        role_names: newUserRoleNames,
        is_active: newUserActive,
      });
      setNewUserEmail('');
      setNewUserFullName('');
      setNewUserPassword('');
      setNewUserRoleNames(['viewer']);
      setNewUserActive(true);
      await Promise.all([loadStaticData(), loadUsers()]);
      setMessage('User created successfully.');
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Failed to create user.');
    } finally {
      setBusy(false);
    }
  };

  const openEditUser = (row) => {
    setEditingUser(row);
    setEditEmail(row.email || '');
    setEditFullName(row.full_name || '');
    setEditPassword('');
    setEditIsActive(Boolean(row.is_active));
    setEditRoleNames(row.roles || []);
  };

  const closeEditUser = () => {
    setEditingUser(null);
    setEditEmail('');
    setEditFullName('');
    setEditPassword('');
    setEditRoleNames([]);
    setEditIsActive(true);
  };

  const saveEditedUser = async () => {
    if (!editingUser || !editEmail.trim() || !editFullName.trim()) return;
    if (editPassword.trim() && !editUserStrength.meetsPolicy) return;
    setBusy(true);
    setMessage('');
    try {
      await api.put(`/auth/users/${editingUser.id}`, {
        email: editEmail.trim(),
        full_name: editFullName.trim(),
        password: editPassword.trim() ? editPassword : undefined,
        is_active: editIsActive,
        role_names: editRoleNames,
      });
      await Promise.all([loadStaticData(), loadUsers()]);
      closeEditUser();
      setMessage('User updated.');
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Failed to update user.');
    } finally {
      setBusy(false);
    }
  };

  const deleteUser = async (row) => {
    const confirmed = window.confirm(`Delete user "${row.email}"? This cannot be undone.`);
    if (!confirmed) return;
    setBusy(true);
    setMessage('');
    try {
      await api.delete(`/auth/users/${row.id}`);
      await Promise.all([loadStaticData(), loadUsers()]);
      setMessage('User deleted.');
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Failed to delete user.');
    } finally {
      setBusy(false);
    }
  };

  const createRole = async () => {
    if (!newRoleName.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      await api.post('/auth/roles', {
        name: newRoleName.trim(),
        description: newRoleDescription.trim() || null,
        permission_codes: [],
      });
      setNewRoleName('');
      setNewRoleDescription('');
      await loadStaticData();
      setMessage('Role created.');
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Failed to create role.');
    } finally {
      setBusy(false);
    }
  };

  const saveRoleChanges = async () => {
    if (!selectedRole) return;
    setBusy(true);
    setMessage('');
    try {
      await api.put(`/auth/roles/${selectedRole.id}`, {
        name: roleEditName.trim(),
        description: roleEditDescription.trim() || null,
        permission_codes: selectedRolePermissionCodes,
      });
      await loadStaticData();
      setMessage('Role updated.');
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Failed to update role.');
    } finally {
      setBusy(false);
    }
  };

  const deleteRole = async () => {
    if (!selectedRole) return;
    const confirmed = window.confirm(`Delete role "${selectedRole.name}"? This cannot be undone.`);
    if (!confirmed) return;
    setBusy(true);
    setMessage('');
    try {
      await api.delete(`/auth/roles/${selectedRole.id}`);
      setSelectedRoleId(null);
      setSelectedRolePermissionCodes([]);
      await loadStaticData();
      setMessage('Role deleted.');
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Failed to delete role.');
    } finally {
      setBusy(false);
    }
  };

  if (!canManageAccess) {
    return (
      <div className="ui-panel ui-panel-padding text-sm text-slate-600">
        You do not have permission to manage access control.
      </div>
    );
  }

  return (
    <div className="ui-page-width py-6 space-y-4">
      <section className="ui-panel ui-panel-padding">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-display font-extrabold text-ink flex items-center gap-2">
              <Shield size={20} className="text-slate-700" />
              Security Center
            </h1>
            <p className="text-sm text-slate-500 mt-1">Enterprise user and role administration at scale.</p>
          </div>
          <button
            onClick={refreshAll}
            disabled={busy}
            className="h-10 px-4 text-body bg-sunken rounded-control text-highlight-strong hover:bg-ice disabled:opacity-50 inline-flex items-center gap-2"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </section>

      <section className="ui-panel ui-panel-padding space-y-4">
        <h2 className="text-section font-bold text-ink">Create User</h2>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
          <input
            value={newUserEmail}
            onChange={(event) => setNewUserEmail(event.target.value)}
            type="email"
            placeholder="email"
            className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
          />
          <input
            value={newUserFullName}
            onChange={(event) => setNewUserFullName(event.target.value)}
            placeholder="full name"
            className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
          />
          <input
            value={newUserPassword}
            onChange={(event) => setNewUserPassword(event.target.value)}
            type="password"
            placeholder="initial password"
            className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
          />
          <label className="flex items-center gap-2 text-sm text-slate-700 px-1">
            <input
              type="checkbox"
              checked={newUserActive}
              onChange={(event) => setNewUserActive(event.target.checked)}
            />
            Active user
          </label>
        </div>
        <PasswordStrengthMeter password={newUserPassword} email={newUserEmail} />
        <div className="flex flex-wrap gap-3">
          {roles.map((role) => (
            <label key={`new-${role.id}`} className="text-sm flex items-center gap-1">
              <input
                type="checkbox"
                checked={newUserRoleNames.includes(role.name)}
                onChange={(event) => {
                  if (event.target.checked) {
                    setNewUserRoleNames((prev) => [...new Set([...prev, role.name])]);
                  } else {
                    setNewUserRoleNames((prev) => prev.filter((name) => name !== role.name));
                  }
                }}
                disabled={busy}
              />
              {role.name}
            </label>
          ))}
        </div>
        <button
          onClick={createUser}
          disabled={busy || !newUserEmail.trim() || !newUserFullName.trim() || !createUserStrength.meetsPolicy}
          className="h-10 px-4 bg-brand text-on-brand rounded-control text-body font-semibold shadow-primary hover:bg-brand-hover disabled:opacity-50"
        >
          Create User
        </button>
      </section>

      <section className="ui-panel ui-panel-padding space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <h2 className="text-section font-bold text-ink flex items-center gap-2">
            <Users size={18} className="text-slate-700" />
            Users Directory
          </h2>
          <div className="text-sm text-slate-500">
            Showing {users.length} of {totalUsers} users
          </div>
        </div>

        <FilterBar>
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name or email"
            className={`${inputCls} flex-1 min-w-48`}
          />
          <select
            value={roleFilter}
            onChange={(event) => {
              setPage(1);
              setRoleFilter(event.target.value);
            }}
            className={`${selectCls} w-full sm:w-44`}
          >
            <option value="">All roles</option>
            {roles.map((role) => (
              <option key={`rf-${role.id}`} value={role.name}>{role.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(event) => {
              setPage(1);
              setStatusFilter(event.target.value);
            }}
            className={`${selectCls} w-full sm:w-40`}
          >
            <option value="all">All status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            value={passwordChangeFilter}
            onChange={(event) => {
              setPage(1);
              setPasswordChangeFilter(event.target.value);
            }}
            className={`${selectCls} w-full sm:w-52`}
          >
            <option value="all">All security states</option>
            <option value="required">Password change required</option>
            <option value="not_required">Password change not required</option>
          </select>
        </FilterBar>

        <div className="overflow-x-auto border border-line rounded-card">
          <table className="min-w-full text-sm">
            <thead className="bg-sunken text-ink-secondary">
              <tr>
                <th className="text-left px-3 py-2">User</th>
                <th className="text-left px-3 py-2">Roles</th>
                <th className="text-left px-3 py-2">Status</th>
                <th className="text-left px-3 py-2">Security</th>
                <th className="text-right px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((row) => (
                <tr key={row.id} className="border-t border-slate-200">
                  <td className="px-3 py-2">
                    <p className="font-medium text-slate-900">{row.full_name || '-'}</p>
                    <p className="text-xs text-slate-500">{row.email}</p>
                  </td>
                  <td className="px-3 py-2 text-slate-700">{compactRoleNames(row.roles)}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-1 text-xs rounded-full ${row.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {row.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {row.must_change_password ? (
                      <span className="px-2 py-1 text-xs rounded-full bg-amber-50 text-amber-700">
                        Password change required
                      </span>
                    ) : (
                      <span className="px-2 py-1 text-xs rounded-full bg-slate-100 text-slate-600">
                        Normal
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right space-x-2">
                    <button
                      onClick={() => openEditUser(row)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    {row.id !== user?.id && (
                      <button
                        onClick={() => deleteUser(row)}
                        className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No users found for current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span>Rows per page</span>
            <select
              value={pageSize}
              onChange={(event) => {
                setPage(1);
                setPageSize(Number(event.target.value));
              }}
              className="px-2 py-1 border border-slate-300 rounded-lg bg-white"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={busy || page <= 1}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600">Page {page} of {totalPages}</span>
            <button
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={busy || page >= totalPages}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <section className="ui-panel ui-panel-padding grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="space-y-3">
          <h2 className="text-section font-bold text-ink">Roles</h2>
          <div className="space-y-2 max-h-[340px] overflow-y-auto">
            {roles.map((role) => (
              <button
                key={role.id}
                onClick={() => setSelectedRoleId(role.id)}
                className={`w-full text-left p-3 rounded-lg border ${selectedRoleId === role.id ? 'border-slate-700 bg-slate-50' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <p className="font-medium text-slate-900">{role.name}{role.is_system ? ' (system)' : ''}</p>
                <p className="text-xs text-slate-500">{role.description || 'No description'}</p>
                <p className="text-xs text-slate-400 mt-1">Assigned: {role.assigned_users_count ?? 0}</p>
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-200 space-y-2">
            <input
              value={newRoleName}
              onChange={(event) => setNewRoleName(event.target.value)}
              placeholder="new role name"
              className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
            />
            <input
              value={newRoleDescription}
              onChange={(event) => setNewRoleDescription(event.target.value)}
              placeholder="description"
              className="w-full h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
            />
            <button
              onClick={createRole}
              disabled={busy || !newRoleName.trim()}
              className="w-full px-3 py-2 bg-nav-active text-on-nav-active rounded-lg text-sm font-semibold disabled:opacity-50"
            >
              Create Role
            </button>
          </div>
        </div>

        <div className="xl:col-span-2 space-y-3">
          <h2 className="text-section font-bold text-ink">Role Permissions</h2>
          {!selectedRole ? (
            <p className="text-sm text-slate-500">Select a role to edit permissions.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  value={roleEditName}
                  onChange={(event) => setRoleEditName(event.target.value)}
                  disabled={selectedRole.is_system}
                  className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink disabled:bg-slate-100"
                  placeholder="role name"
                />
                <input
                  value={roleEditDescription}
                  onChange={(event) => setRoleEditDescription(event.target.value)}
                  className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
                  placeholder="description"
                />
              </div>
              <div className="max-h-[360px] overflow-y-auto border border-slate-200 rounded-lg p-3 space-y-3">
                {Object.entries(permissionGroups).map(([module, modulePermissions]) => (
                  <div key={module}>
                    <p className="text-xs uppercase font-semibold text-slate-500 mb-1">{module}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {modulePermissions.map((permission) => (
                        <label key={permission.code} className="text-sm border border-slate-200 rounded-lg px-2 py-1.5 flex gap-2">
                          <input
                            type="checkbox"
                            checked={selectedRolePermissionCodes.includes(permission.code)}
                            onChange={(event) => {
                              if (event.target.checked) {
                                setSelectedRolePermissionCodes((prev) => [...new Set([...prev, permission.code])]);
                              } else {
                                setSelectedRolePermissionCodes((prev) => prev.filter((code) => code !== permission.code));
                              }
                            }}
                          />
                          <span>{permission.code}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={saveRoleChanges}
                  disabled={busy}
                  className="h-10 px-4 bg-brand text-on-brand rounded-control text-body font-semibold shadow-primary hover:bg-brand-hover disabled:opacity-50"
                >
                  Save Role
                </button>
                {!selectedRole.is_system && (
                  <button
                    onClick={deleteRole}
                    disabled={busy}
                    className="px-4 py-2 border border-red-300 text-red-700 rounded-lg text-sm font-semibold disabled:opacity-50"
                  >
                    Delete Role
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {message && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
          {message}
        </section>
      )}

      {editingUser && (
        <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Edit User</h3>
              <button onClick={closeEditUser} className="text-sm text-slate-500 hover:text-slate-700">Close</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input
                value={editEmail}
                onChange={(event) => setEditEmail(event.target.value)}
                placeholder="email"
                className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
              />
              <input
                value={editFullName}
                onChange={(event) => setEditFullName(event.target.value)}
                placeholder="full name"
                className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
              />
              <input
                value={editPassword}
                onChange={(event) => setEditPassword(event.target.value)}
                type="password"
                placeholder="new password (optional)"
                className="h-10 px-3 border border-control rounded-control bg-surface text-body text-ink"
              />
              <label className="text-sm flex items-center gap-2 px-1">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(event) => setEditIsActive(event.target.checked)}
                />
                Active
              </label>
            </div>
            {editPassword.trim() && (
              <PasswordStrengthMeter password={editPassword} email={editEmail} />
            )}
            <div className="flex flex-wrap gap-3">
              {roles.map((role) => (
                <label key={`edit-${role.id}`} className="text-sm flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={editRoleNames.includes(role.name)}
                    onChange={(event) => {
                      if (event.target.checked) {
                        setEditRoleNames((prev) => [...new Set([...prev, role.name])]);
                      } else {
                        setEditRoleNames((prev) => prev.filter((name) => name !== role.name));
                      }
                    }}
                  />
                  {role.name}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={closeEditUser}
                className="h-10 px-4 bg-sunken rounded-control text-body text-highlight-strong hover:bg-ice"
              >
                Cancel
              </button>
              <button
                onClick={saveEditedUser}
                disabled={busy || !editEmail.trim() || !editFullName.trim() || (editPassword.trim() && !editUserStrength.meetsPolicy)}
                className="h-10 px-4 bg-brand text-on-brand rounded-control text-body font-semibold shadow-primary hover:bg-brand-hover disabled:opacity-50"
              >
                Save User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
