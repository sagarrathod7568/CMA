import SidebarBrand from './SidebarBrand'
import SidebarNav from './SidebarNav'
import SidebarFooter from './SidebarFooter'

export default function Sidebar({
  auth,
  activeNav,
  open,
  profileMenuOpen,
  onNavigate,
  onClose,
  onToggleProfile,
  onRequestLogout,
}) {
  return (
    <>
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <SidebarBrand onClose={onClose} />
        <SidebarNav role={auth.role} activeNav={activeNav} onNavigate={onNavigate} />
        <SidebarFooter
          auth={auth}
          profileMenuOpen={profileMenuOpen}
          onToggleProfile={onToggleProfile}
          onRequestLogout={onRequestLogout}
        />
      </aside>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
    </>
  )
}
