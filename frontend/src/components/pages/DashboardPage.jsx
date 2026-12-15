import { Activity, ChevronDown, ChevronRight, CircleDollarSign, ClipboardCheck, Users, WalletCards } from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import StudentTable from './StudentTable'

function Kpi({ label, value, change, icon: Icon, tone }) {
  return (
    <article className="kpi-card">
      <div className={`kpi-icon ${tone}`}><Icon size={20} /></div>
      <div className="kpi-content">
        <span>{label}</span>
        <strong>{value}</strong>
        <small className={tone === 'orange' ? 'neutral-change' : ''}>{change}</small>
      </div>
      <button className="kpi-menu" aria-label="More">•••</button>
    </article>
  )
}

function ActivityItem({ time, title, detail, tone }) {
  return (
    <div className="activity-item">
      <div className={`activity-marker ${tone}`} />
      <div className="activity-copy"><strong>{title}</strong><span>{detail}</span></div>
      <time>{time}</time>
    </div>
  )
}

export default function DashboardPage({
  auth,
  adminName,
  branch,
  branches,
  dashboard,
  revenueData,
  beltData,
  totalBelts,
  students,
  events,
  onBranchChange,
  onOpenStudents,
  onEditStudent,
}) {
  return (
    <>
      <section className="filter-row">
        <div>
          <h2>Good morning, {adminName}</h2>
          <p>Here is what is happening with your academy today.</p>
        </div>
        <label className="filter-select">
          <select value={branch} onChange={(event) => onBranchChange(event.target.value)}>
            <option>All branches</option>
            {branches.map((item) => (
              <option key={item.name}>{item.name}</option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
      </section>

      <section className="kpi-grid">
        <Kpi label="Active students" value={dashboard?.activeStudents?.toLocaleString() || '0'} change="+6.2%" icon={Users} tone="blue" />
        <Kpi label="Monthly collection" value="₹8.42L" change="+12.5%" icon={CircleDollarSign} tone="green" />
        <Kpi label="Pending fees" value={`₹${((dashboard?.pendingFees?.amount || 0) / 100000).toFixed(2)}L`} change={`${dashboard?.pendingFees?.count || 0} records`} icon={WalletCards} tone="orange" />
        <Kpi label="Attendance today" value={`${dashboard?.attendanceToday || 0}%`} change="+3.1%" icon={ClipboardCheck} tone="purple" />
      </section>

      <section className="analytics-grid">
        <article className="card revenue-card">
          <div className="card-header">
            <div><h3>Fee collection</h3><p>January – June 2026</p></div>
            <button className="period-button">6 months <ChevronDown size={14} /></button>
          </div>
          <div className="chart-summary">
            <div><span>This month</span><strong>₹1,42,600</strong></div>
            <div className="legend"><span><i className="legend-dot fees" />Collected</span><span><i className="legend-dot expenses" />Pending</span></div>
          </div>
          <div className="area-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueData} margin={{ top: 12, right: 4, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="feeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2c64b8" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#2c64b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0f4" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#88919f', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: '#88919f', fontSize: 12 }} tickFormatter={(value) => `${value}k`} />
                <Tooltip />
                <Area type="monotone" dataKey="fees" stroke="#2c64b8" strokeWidth={2.5} fill="url(#feeFill)" />
                <Area type="monotone" dataKey="pending" stroke="#b8c2d1" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="card belt-card">
          <div className="card-header">
            <div><h3>Belt distribution</h3><p>All active students</p></div>
            <button className="more-button" aria-label="More">•••</button>
          </div>
          <div className="belt-chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={beltData} dataKey="value" innerRadius={62} outerRadius={82} startAngle={90} endAngle={-270} stroke="none" paddingAngle={3}>
                  {beltData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="chart-center"><strong>{dashboard?.activeStudents?.toLocaleString() || '0'}</strong><span>Students</span></div>
          </div>
          <div className="belt-legend">
            {beltData.map((belt) => (
              <div key={belt.name}><span><i style={{ background: belt.color }} />{belt.name}</span><strong>{totalBelts ? Math.round((belt.value / totalBelts) * 100) : 0}%</strong></div>
            ))}
          </div>
        </article>
      </section>

      <section className="bottom-grid">
        <StudentsCard auth={auth} students={students} branches={branches} onEditStudent={onEditStudent} onOpenStudents={onOpenStudents} />
        <article className="card activity-card">
          <div className="card-header"><div><h3>Today's activity</h3><p>Sunday, 15 December</p></div></div>
          <div className="activity-list">
            {events.slice(0, 4).map((event, index) => (
              <ActivityItem
                key={event._id}
                time={new Date(event.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                title={event.title}
                detail={event.detail || event.branch || ''}
                tone={['blue', 'green', 'orange', 'purple'][index % 4]}
              />
            ))}
            {events.length === 0 && <div className="empty-state">No recent activity</div>}
          </div>
        </article>
      </section>
    </>
  )
}

function StudentsCard({ auth, students, onEditStudent, onOpenStudents }) {
  return (
    <article className="card students-card">
      <div className="card-header">
        <div><h3>Recent admissions</h3><p>Latest registered students</p></div>
        {auth.role === 'admin' && (
          <button className="text-button" onClick={onOpenStudents}>View all <ChevronRight size={15} /></button>
        )}
      </div>
      <StudentTable auth={auth} students={students} onEditStudent={onEditStudent} />
    </article>
  )
}
