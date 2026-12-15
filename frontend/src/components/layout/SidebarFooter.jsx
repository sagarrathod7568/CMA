import { ChevronRight, Settings } from 'lucide-react'

export default function SidebarFooter({
  auth,
  profileMenuOpen,
  onToggleProfile,
  onRequestLogout,
}) {
  const adminName = auth.role === 'admin' ? (auth.name || 'CMA Admin') : 'Student'
  const studentDisplayName = auth.role === 'student'
    ? (auth.name || auth.guardianName || auth.studentName || 'Student / Parent')
    : ''
  const displayName = auth.role === 'admin' ? adminName : studentDisplayName
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="sidebar-footer">
      {auth.role === 'admin' && (
        <button type="button" className="nav-item">
          <Settings size={19} />
          <span>Settings</span>
        </button>
      )}
      <button className="admin-profile" type="button" onClick={onToggleProfile}>
        <div className="admin-avatar">{initials}</div>
        <div className="admin-meta">
          <strong>{displayName}</strong>
          <span>{auth.role === 'admin' ? 'Super Admin' : auth.mobile}</span>
        </div>
        <ChevronRight size={16} />
      </button>
      {profileMenuOpen && (
        <div className="profile-menu">
          <div className="profile-menu-info">
            <strong>{displayName}</strong>
            <span>{auth.mobile}</span>
          </div>
          <button type="button" onClick={onRequestLogout}>Logout</button>
        </div>
      )}
    </div>
  )
}
