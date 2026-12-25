import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Shield, Plus, ChevronLeft, User, Check, X } from '../components/ui/Icons'
import { adminService } from '../services/adminService'
import { useAuth } from '../context/AuthContext'

export default function AdminUsers() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [approvals, setApprovals] = useState([])
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false)
  const [primaryAdminEmail, setPrimaryAdminEmail] = useState('rafieh123456@gmail.com')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [resolvingId, setResolvingId] = useState(null)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState(null)

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [usersRes, approvalsRes] = await Promise.all([
        adminService.getUsers(),
        adminService.getApprovals(),
      ])
      setUsers(usersRes.data)
      setApprovals(approvalsRes.data.approvals || [])
      setIsPrimaryAdmin(Boolean(approvalsRes.data.isPrimaryAdmin))
      if (approvalsRes.data.primaryAdminEmail) {
        setPrimaryAdminEmail(approvalsRes.data.primaryAdminEmail)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load accounts')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const handleCreateAdmin = async (e) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const res = await adminService.createAdmin(form)
      setForm({ name: '', email: '', password: '' })
      if (res.data.status === 'pending_approval') {
        toast.success(res.data.message || `Approval request sent to ${primaryAdminEmail}`)
        await fetchAll()
      } else {
        setUsers((prev) => [res.data.user, ...prev])
        toast.success('New admin created')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create admin')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleRole = async (target) => {
    const nextRole = target.role === 'admin' ? 'user' : 'admin'
    setUpdatingId(target.id)
    setError(null)
    try {
      const res = await adminService.updateUserRole(target.id, nextRole)
      if (res.data.status === 'pending_approval') {
        toast.success(res.data.message || `Approval request sent to ${primaryAdminEmail}`)
        await fetchAll()
      } else {
        setUsers((prev) => prev.map((u) => (u.id === target.id ? res.data.user : u)))
        toast.success(
          nextRole === 'admin'
            ? `${target.email} promoted to Admin`
            : `${target.email} set to Customer`,
        )
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update role')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleResolveApproval = async (approvalId, action) => {
    setResolvingId(approvalId)
    setError(null)
    try {
      if (action === 'approve') {
        await adminService.approveRequest(approvalId)
        toast.success('Admin request approved')
      } else {
        await adminService.rejectRequest(approvalId)
        toast.success('Admin request rejected')
      }
      await fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed')
    } finally {
      setResolvingId(null)
    }
  }

  const adminCount = users.filter((u) => u.role === 'admin').length

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-200 mb-2"
          >
            <ChevronLeft size={16} />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Shield size={26} className="text-primary-400 shrink-0" />
            Manage Admins
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {adminCount} admin{adminCount === 1 ? '' : 's'} · {users.length} total account
            {users.length === 1 ? '' : 's'} · Primary approver:{' '}
            <span className="text-gray-300 break-all">{primaryAdminEmail}</span>
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl">
          {error}
        </div>
      )}

      {/* Pending Admin Approvals */}
      {approvals.length > 0 && (
        <div className="bg-night-900 border border-amber-500/30 rounded-2xl overflow-hidden mb-8">
          <div className="px-5 py-4 border-b border-night-700 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-amber-300">
              Pending Admin Approvals ({approvals.length})
            </h2>
            {!isPrimaryAdmin && (
              <span className="text-xs text-gray-400">
                Awaiting approval from {primaryAdminEmail}
              </span>
            )}
          </div>
          <div className="divide-y divide-night-800">
            {approvals.map((req) => (
              <div
                key={req.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {req.name}{' '}
                    <span className="text-xs font-normal text-amber-300">
                      ({req.request_type === 'promote_user' ? 'Promote to Admin' : 'New Admin'})
                    </span>
                  </p>
                  <p className="text-xs text-gray-400 truncate">{req.email}</p>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">
                    Requested by: {req.requested_by_email || 'Admin'}
                  </p>
                </div>
                {isPrimaryAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleResolveApproval(req.id, 'approve')}
                      disabled={resolvingId === req.id}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-primary-600 text-white text-xs font-semibold rounded-lg hover:bg-primary-500 disabled:opacity-50"
                    >
                      <Check size={14} />
                      Approve
                    </button>
                    <button
                      onClick={() => handleResolveApproval(req.id, 'reject')}
                      disabled={resolvingId === req.id}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 border border-red-500/30 text-red-400 text-xs font-semibold rounded-lg hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <X size={14} />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Admin Form */}
      <div className="bg-night-900 border border-night-700 rounded-2xl p-5 sm:p-6 mb-8">
        <h2 className="text-lg font-semibold text-white mb-1 flex items-center gap-2">
          <Plus size={18} className="text-primary-400" />
          {isPrimaryAdmin ? 'Add New Admin' : 'Request New Admin'}
        </h2>
        {!isPrimaryAdmin && (
          <p className="text-xs text-gray-500 mb-4">
            Requests go to the primary admin ({primaryAdminEmail}) for approval.
          </p>
        )}
        <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
          <input
            type="text"
            required
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="px-4 py-2.5 bg-night-950 border border-night-700 rounded-xl text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <input
            type="email"
            required
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="px-4 py-2.5 bg-night-950 border border-night-700 rounded-xl text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            className="px-4 py-2.5 bg-night-950 border border-night-700 rounded-xl text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <div className="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500 transition-colors disabled:opacity-50"
            >
              <Plus size={16} />
              {saving
                ? 'Submitting...'
                : isPrimaryAdmin
                  ? 'Create Admin'
                  : 'Send for Approval'}
            </button>
          </div>
        </form>
      </div>

      {/* Users List */}
      <div className="bg-night-900 border border-night-700 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-night-700">
          <h2 className="text-base font-semibold text-white">All Accounts</h2>
        </div>
        {loading ? (
          <div className="py-12 text-center text-gray-500 text-sm">Loading accounts...</div>
        ) : users.length === 0 ? (
          <div className="py-12 text-center text-gray-500 text-sm">No accounts found.</div>
        ) : (
          <div className="divide-y divide-night-800">
            {users.map((u) => {
              const isSelf = u.id === currentUser?.id
              const isAdmin = u.role === 'admin'
              const isPrimary = u.email?.toLowerCase() === primaryAdminEmail.toLowerCase()
              return (
                <div
                  key={u.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        isAdmin ? 'bg-primary-500/15 text-primary-400' : 'bg-night-800 text-gray-400'
                      }`}
                    >
                      {isAdmin ? <Shield size={17} /> : <User size={17} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {u.name}{' '}
                        {isSelf && <span className="text-xs text-gray-500">(you)</span>}{' '}
                        {isPrimary && (
                          <span className="text-[11px] font-medium text-amber-300">(Primary)</span>
                        )}
                      </p>
                      <p className="text-xs text-gray-400 truncate">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span
                      className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                        isAdmin
                          ? 'bg-primary-500/15 text-primary-300 border border-primary-500/30'
                          : 'bg-night-800 text-gray-400 border border-night-700'
                      }`}
                    >
                      {isAdmin ? 'Admin' : 'Customer'}
                    </span>
                    <button
                      onClick={() => handleToggleRole(u)}
                      disabled={isSelf || isPrimary || updatingId === u.id}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                        isAdmin
                          ? 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                          : 'border-primary-500/30 text-primary-300 hover:bg-primary-500/10'
                      }`}
                    >
                      {updatingId === u.id
                        ? 'Saving...'
                        : isAdmin
                          ? 'Remove Admin'
                          : isPrimaryAdmin
                            ? 'Make Admin'
                            : 'Request Admin'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
