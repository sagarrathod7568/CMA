import {
  Activity, Award, CalendarDays, ClipboardCheck, GraduationCap,
  LayoutDashboard, ShieldCheck, Users, WalletCards,
} from 'lucide-react'

const adminNavItems = [
  ['Dashboard', LayoutDashboard],
  ['Branches', ShieldCheck],
  ['Students', Users],
  ['Admissions', GraduationCap],
  ['Fees & Payments', WalletCards],
  ['Attendance', ClipboardCheck],
  ['Belt Examinations', Award],
  ['Events', CalendarDays],
  ['Performance', Activity],
]

export default function SidebarNav({ role, activeNav, onNavigate }) {
  const visibleNavItems = role === 'admin'
    ? adminNavItems
    : [['My Profile', Users], ['Attendance', ClipboardCheck], ['Events', CalendarDays]]

  return (
    <nav className="nav-list">
      {visibleNavItems.map(([label, Icon]) => (
        <button
          key={label}
          type="button"
          className={`nav-item ${activeNav === label ? 'active' : ''}`}
          onClick={() => onNavigate(label)}
        >
          <Icon size={19} strokeWidth={1.8} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  )
}
