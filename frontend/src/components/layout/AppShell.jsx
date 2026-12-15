import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function AppShell({
  auth,
  activeNav,
  sidebarOpen,
  profileMenuOpen,
  search,
  events,
  notificationOpen,
  onNavigate,
  onCloseSidebar,
  onToggleSidebar,
  onToggleProfile,
  onRequestLogout,
  onSearch,
  onToggleNotifications,
  onClearNotifications,
  onOpenEvents,
  onOpenAdmission,
  onOpenBranch,
  children,
}) {
  return (
    <div className="app-shell">
      <Sidebar
        auth={auth}
        activeNav={activeNav}
        open={sidebarOpen}
        profileMenuOpen={profileMenuOpen}
        onNavigate={onNavigate}
        onClose={onCloseSidebar}
        onToggleProfile={onToggleProfile}
        onRequestLogout={onRequestLogout}
      />
      <main className="main-content">
        <Topbar
          auth={auth}
          activeNav={activeNav}
          search={search}
          events={events}
          notificationOpen={notificationOpen}
          onOpenSidebar={onToggleSidebar}
          onSearch={onSearch}
          onToggleNotifications={onToggleNotifications}
          onClearNotifications={onClearNotifications}
          onOpenEvents={onOpenEvents}
          onOpenAdmission={onOpenAdmission}
          onOpenBranch={onOpenBranch}
        />
        <div className="content">{children}</div>
      </main>
    </div>
  )
}
