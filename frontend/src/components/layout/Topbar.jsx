import { Bell, Menu, Search } from 'lucide-react'

export default function Topbar({
  auth,
  activeNav,
  search,
  events,
  notificationOpen,
  onOpenSidebar,
  onSearch,
  onToggleNotifications,
  onClearNotifications,
  onOpenEvents,
  onOpenAdmission,
  onOpenBranch,
}) {
  const visibleEvents = events.filter((item) =>
    auth.role === 'admin'
      || item.type === 'Event'
      || item.audience === 'All',
  )
  const hasUnread = visibleEvents.some((item) =>
    !(item.clearedBy || []).includes(auth.mobile)
    && !(item.readBy || []).includes(auth.mobile),
  )

  return (
    <header className="topbar">
      <button className="menu-button" onClick={onOpenSidebar} aria-label="Open menu">
        <Menu size={21} />
      </button>
      <div className="page-heading">
        <p>Academy overview</p>
        <h1>{activeNav}</h1>
      </div>
      <div className="top-actions">
        {auth.role === 'admin' && (
          <label className="search-box">
            <Search size={17} />
            <input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search students" />
          </label>
        )}
        <div className="notification-wrapper">
          <button className="icon-button" aria-label="Notifications" onClick={onToggleNotifications}>
            <Bell size={19} />
            {hasUnread && <span className="notification-dot" />}
          </button>
          {notificationOpen && (
            <div className="notification-panel">
              <div className="notification-header">
                <div>
                  <strong>Notifications</strong>
                  <span>{visibleEvents.filter((item) => !(item.clearedBy || []).includes(auth.mobile)).length} announcements</span>
                </div>
                <button type="button" onClick={onClearNotifications}>Clear all</button>
              </div>
              <div className="notification-list">
                {visibleEvents.filter((item) => !(item.clearedBy || []).includes(auth.mobile)).map((item) => (
                  <button className="notification-item" type="button" key={item._id} onClick={onOpenEvents}>
                    <span className="notification-marker" />
                    <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                    <time>{new Date(item.date).toLocaleDateString([], { day: 'numeric', month: 'short' })}</time>
                  </button>
                ))}
                {visibleEvents.every((item) => (item.clearedBy || []).includes(auth.mobile)) && (
                  <p className="notification-empty">No notifications</p>
                )}
              </div>
            </div>
          )}
        </div>
        {auth.role === 'admin' && (
          <button className="primary-button" onClick={onOpenAdmission}>+ New admission</button>
        )}
        {auth.role === 'admin' && activeNav === 'Branches' && (
          <button className="primary-button" onClick={onOpenBranch}>+ New branch</button>
        )}
      </div>
    </header>
  )
}
