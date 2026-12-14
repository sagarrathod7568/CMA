import { useEffect, useState } from 'react'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  Activity, Award, Bell, CalendarDays, ChevronDown, ChevronRight,
  CircleDollarSign, ClipboardCheck, GraduationCap, LayoutDashboard, Menu,
  Search, Settings, ShieldCheck, Users, WalletCards, X,
} from 'lucide-react'

async function readJson(response) {
  const text = await response.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('The server returned an invalid response. Make sure the backend is running.')
  }
}

const navItems = [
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

export default function App() {
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('cma-auth')
    return saved ? JSON.parse(saved) : null
  })
  const [loginForm, setLoginForm] = useState({ mobile: '', password: '' })
  const [loginError, setLoginError] = useState('')
  const [loginMode, setLoginMode] = useState('student')
  const [activeNav, setActiveNav] = useState('Dashboard')
  const [branch, setBranch] = useState('All branches')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [students, setStudents] = useState([])
  const [branches, setBranches] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [events, setEvents] = useState([])
  const [formError, setFormError] = useState('')
  const [editingStudent, setEditingStudent] = useState(null)
  const [branchModalOpen, setBranchModalOpen] = useState(false)
  const [editingBranch, setEditingBranch] = useState(null)
  const [branchForm, setBranchForm] = useState({ name: '', address: '', batches: '' })
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [admission, setAdmission] = useState({
    name: '',
    dateOfBirth: '',
    branch: '',
    batch: '',
    guardianName: '',
    mobile: '',
    belt: 'White',
    feeStatus: 'Pending',
  })

  const openNav = (label) => {
    setActiveNav(label)
    setSidebarOpen(false)
    if (label === 'Students') {
      setSearch('')
      setBranch('All branches')
    }
  }

  useEffect(() => {
    if (!auth) return
    const headers = { Authorization: `Bearer ${auth.token}` }
    const load = async () => {
      try {
        const [studentResponse, branchResponse, dashboardResponse, eventResponse] = await Promise.all([
          fetch(`/api/students?search=${encodeURIComponent(search)}&branch=${encodeURIComponent(auth.role === 'student' ? 'All branches' : branch)}`, { headers }),
          fetch('/api/branches', { headers }),
          auth.role === 'admin' ? fetch('/api/dashboard', { headers }) : Promise.resolve({ ok: false }),
          fetch('/api/events', { headers }),
        ])
        if (studentResponse.ok) setStudents(await readJson(studentResponse))
        if (branchResponse.ok) {
          const data = await readJson(branchResponse)
          setBranches(data)
          setAdmission((current) => ({
            ...current,
            branch: current.branch || data[0]?.name || '',
            batch: current.batch || data[0]?.batches?.[0] || '',
          }))
        }
        if (dashboardResponse.ok) setDashboard(await readJson(dashboardResponse))
        if (eventResponse.ok) setEvents(await readJson(eventResponse))
      } catch {
        setFormError('Cannot connect to the backend. Start MongoDB and the CMA API.')
      }
    }
    load()
  }, [search, branch, auth?.token, auth?.role])

  useEffect(() => {
    if (!auth?.token) return
    const loadProfile = async () => {
      try {
        const response = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${auth.token}` },
        })
        if (response.ok) {
          const profile = await readJson(response)
          setAuth((current) => {
            if (current.name === profile.name && current.mobile === profile.mobile && current.studentName === profile.studentName) return current
            const updated = { ...current, ...profile }
            localStorage.setItem('cma-auth', JSON.stringify(updated))
            return updated
          })
        }
      } catch {
        // The stored session is sufficient while the profile endpoint is unavailable.
      }
    }
    loadProfile()
  }, [auth?.token])

  const login = async (event) => {
    event.preventDefault()
    setLoginError('')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: loginForm.mobile,
          password: loginMode === 'admin' ? loginForm.password : '',
          role: loginMode,
        }),
      })
      const data = await readJson(response)
      if (!response.ok) throw new Error(data.message || 'Login failed')
      localStorage.setItem('cma-auth', JSON.stringify(data))
      setAuth(data)
      setActiveNav(data.role === 'admin' ? 'Dashboard' : 'My Profile')
    } catch (error) {
      setLoginError(error.message)
    }
  }

  const logout = async () => {
    if (auth?.token) await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${auth.token}` } })
    localStorage.removeItem('cma-auth')
    setProfileMenuOpen(false)
    setLogoutConfirmOpen(false)
    setAuth(null)
  }

  const submitAdmission = async () => {
    setFormError('')
    try {
      const response = await fetch(editingStudent ? `/api/students/${editingStudent._id}` : '/api/students', {
        method: editingStudent ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
        body: JSON.stringify(admission),
      })
      if (!response.ok) {
        const error = await readJson(response)
        throw new Error(error.message || 'Unable to save admission')
      }
      setModalOpen(false)
      setEditingStudent(null)
      setAdmission({ name: '', dateOfBirth: '', branch: branches[0]?.name || '', batch: branches[0]?.batches?.[0] || '', guardianName: '', mobile: '', belt: 'White', feeStatus: 'Pending' })
      setSearch('')
    } catch (error) {
      setFormError(error.message)
    }
  }

  const submitBranch = async () => {
    setFormError('')
    try {
      const batches = branchForm.batches.split('\n').map((batch) => batch.trim()).filter(Boolean)
      const response = await fetch(editingBranch ? `/api/branches/${editingBranch._id}` : '/api/branches', {
        method: editingBranch ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
        body: JSON.stringify({ name: branchForm.name, address: branchForm.address, batches, active: true }),
      })
      if (!response.ok) {
        const error = await readJson(response)
        throw new Error(error.message || 'Unable to save branch')
      }
      const savedBranch = await readJson(response)
      setBranches((current) => {
        if (editingBranch) return current.map((item) => item._id === savedBranch._id ? savedBranch : item)
        return [...current, savedBranch].sort((a, b) => a.name.localeCompare(b.name))
      })
      setBranchModalOpen(false)
      setEditingBranch(null)
      setBranchForm({ name: '', address: '', batches: '' })
    } catch (error) {
      setFormError(error.message)
    }
  }

  const confirmDelete = async () => {
    if (!deleteConfirm) return
    setFormError('')
    try {
      const response = await fetch(`/api/${deleteConfirm.type}s/${deleteConfirm.item._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` },
      })
      if (!response.ok && response.status !== 204) {
        const error = await readJson(response)
        throw new Error(error.message || 'Unable to delete')
      }
      if (deleteConfirm.type === 'student') {
        setStudents((current) => current.filter((item) => item._id !== deleteConfirm.item._id))
        setModalOpen(false)
        setEditingStudent(null)
      } else {
        setBranches((current) => current.filter((item) => item._id !== deleteConfirm.item._id))
        setBranchModalOpen(false)
        setEditingBranch(null)
      }
      setDeleteConfirm(null)
    } catch (error) {
      setFormError(error.message)
      setDeleteConfirm(null)
    }
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const revenueData = monthNames.slice(0, 6).map((month, index) => {
    const records = (dashboard?.monthlyFees || []).filter((record) => record._id.month === index + 1)
    const paid = records.find((record) => record._id.status === 'Paid')?.amount || 0
    const pending = records.find((record) => record._id.status !== 'Paid')?.amount || 0
    return { month, fees: Math.round(paid / 1000), pending: Math.round(pending / 1000) }
  })

  const beltColors = {
    White: '#94a3b8',
    Yellow: '#f4c84a',
    Orange: '#f97316',
    Green: '#22a56a',
    Blue: '#3b82f6',
    Brown: '#92400e',
    Black: '#1e293b',
  }
  const beltData = (dashboard?.beltDistribution || []).map((item) => ({
    name: item._id,
    value: item.value,
    color: beltColors[item._id] || '#94a3b8',
  }))
  const totalBelts = beltData.reduce((total, belt) => total + belt.value, 0)

  if (!auth) {
    return (
      <main className="login-page">
        <form className="login-card" onSubmit={login}>
          <div className="login-brand"><div className="brand-mark">C<span>MA</span></div><p>Academy Management</p></div>
          <h1>Welcome back</h1>
          <p className="login-subtitle">Sign in to your CMA account</p>
          <div className="login-tabs">
            <button type="button" className={loginMode === 'student' ? 'active' : ''} onClick={() => { setLoginMode('student'); setLoginError('') }}>Student / Parent</button>
            <button type="button" className={loginMode === 'admin' ? 'active' : ''} onClick={() => { setLoginMode('admin'); setLoginError('') }}>Admin</button>
          </div>
          <label>Mobile number<input inputMode="numeric" maxLength={10} value={loginForm.mobile} onChange={(event) => setLoginForm({ ...loginForm, mobile: event.target.value.replace(/\D/g, '') })} placeholder="Enter 10-digit mobile number" required /></label>
          {loginMode === 'admin' && (
            <label>Password<input type="password" value={loginForm.password} onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })} placeholder="Enter password" required /></label>
          )}
          {loginError && <p className="login-error">{loginError}</p>}
          <button className="login-button" type="submit">Login</button>
        </form>
      </main>
    )
  }

  const visibleNavItems = auth.role === 'admin'
    ? navItems
    : [['My Profile', Users]]
  const adminName = auth.role === 'admin' ? (auth.name || 'CMA Admin') : 'Student'
  const studentDisplayName = auth.role === 'student'
    ? (auth.name || auth.guardianName || auth.studentName || 'Student / Parent')
    : ''

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">C<span>MA</span></div>
          <button className="close-sidebar" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        <nav className="nav-list">
          {visibleNavItems.map(([label, Icon]) => (
            <button
              key={label}
              className={`nav-item ${activeNav === label ? 'active' : ''}`}
              onClick={() => openNav(label)}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          {auth.role === 'admin' && <button className="nav-item"><Settings size={19} /><span>Settings</span></button>}
          <button className="admin-profile" type="button" onClick={() => setProfileMenuOpen((open) => !open)}>
            <div className="admin-avatar">{auth.role === 'admin' ? adminName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() : studentDisplayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>
            <div className="admin-meta"><strong>{auth.role === 'admin' ? adminName : studentDisplayName}</strong><span>{auth.role === 'admin' ? 'Super Admin' : auth.mobile}</span></div>
            <ChevronRight size={16} />
          </button>
          {profileMenuOpen && (
            <div className="profile-menu">
              <div className="profile-menu-info">
                <strong>{auth.role === 'admin' ? adminName : studentDisplayName}</strong>
                <span>{auth.mobile}</span>
              </div>
              <button type="button" onClick={() => { setProfileMenuOpen(false); setLogoutConfirmOpen(true) }}>Logout</button>
            </div>
          )}
        </div>
      </aside>

      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

      <main className="main-content">
        <header className="topbar">
          <button className="menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
          <div className="page-heading">
            <p>Academy overview</p>
            <h1>{activeNav}</h1>
          </div>
          <div className="top-actions">
            {auth.role === 'admin' && <label className="search-box">
              <Search size={17} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search students" />
            </label>}
            <button className="icon-button" aria-label="Notifications"><Bell size={19} /><span className="notification-dot" /></button>
            {auth.role === 'admin' && <button className="primary-button" onClick={() => setModalOpen(true)}>+ New admission</button>}
            {auth.role === 'admin' && activeNav === 'Branches' && <button className="primary-button" onClick={() => { setEditingBranch(null); setBranchForm({ name: '', address: '', batches: '' }); setBranchModalOpen(true) }}>+ New branch</button>}
          </div>
        </header>

        <div className="content">
          {auth.role === 'admin' && activeNav === 'Dashboard' && (
          <>
          <section className="filter-row">
            <div>
              <h2>Good morning, {auth.role === 'admin' ? adminName : 'Student'}</h2>
              <p>Here is what is happening with your academy today.</p>
            </div>
            <label className="filter-select">
              <select value={branch} onChange={(event) => setBranch(event.target.value)}>
                <option>All branches</option>
                {branches.map((item) => (
                  <option key={item.name}>{item.name}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
          </section>
          </>
          )}

          {auth.role === 'admin' && activeNav === 'Dashboard' && (
          <>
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
          </>
          )}

          {auth.role === 'admin' && activeNav === 'Branches' && (
            <section className="branches-page-grid">
              <article className="card branches-card">
                <div className="card-header">
                  <div><h3>Branches</h3><p>All branches and batches</p></div>
                  <button className="text-button" onClick={() => { setEditingBranch(null); setBranchForm({ name: '', address: '', batches: '' }); setBranchModalOpen(true) }}>+ Add branch</button>
                </div>
                <div className="branch-list">
                  {branches.map((branch) => (
                    <div className="branch-row" key={branch._id}>
                      <div className="branch-name">
                        <strong>{branch.name}</strong>
                        {branch.address && <span>{branch.address}</span>}
                      </div>
                      <div className="batch-list">
                        {(branch.batches || []).length ? (branch.batches || []).map((batch) => <span className="batch-pill" key={batch}>{batch}</span>) : <span className="empty-state">No batches</span>}
                      </div>
                      <button className="text-button" onClick={() => {
                        setEditingBranch(branch)
                        setBranchForm({ name: branch.name, address: branch.address || '', batches: (branch.batches || []).join('\n') })
                        setBranchModalOpen(true)
                      }}>Edit</button>
                    </div>
                  ))}
                  {branches.length === 0 && <p className="empty-state">No branches found</p>}
                </div>
              </article>
            </section>
          )}

          {activeNav !== 'Branches' && <section className={activeNav === 'Students' ? 'bottom-grid students-page-grid' : 'bottom-grid'}>
            <article className="card students-card">
              <div className="card-header">
                <div>
                  <h3>{auth.role === 'student' ? 'My profile' : activeNav === 'Students' ? 'All students' : 'Recent admissions'}</h3>
                  <p>{auth.role === 'student' ? 'Read-only student information' : activeNav === 'Students' ? `${students.length} registered students` : 'Latest registered students'}</p>
                </div>
                {auth.role === 'admin' && activeNav === 'Dashboard' && <button className="text-button" onClick={() => setActiveNav('Students')}>View all <ChevronRight size={15} /></button>}
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Student</th><th>Branch</th><th>Current belt</th><th>Fee status</th>{auth.role === 'admin' && <th>Action</th>}</tr></thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student._id}>
                        <td><div className="student-cell"><span className="student-avatar">{student.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div><strong>{student.name}</strong><small>{student.studentId}</small></div></div></td>
                        <td>{student.branch}</td>
                        <td><span className={`belt-pill ${student.belt.toLowerCase()}`}>{student.belt}</span></td>
                        <td><span className={`status-pill ${student.feeStatus.toLowerCase()}`}><i />{student.feeStatus}</span></td>
                        {auth.role === 'admin' && (
                          <td><button className="text-button" onClick={() => {
                            setEditingStudent(student)
                            const studentBranch = branches.find((item) => item.name === student.branch)
                            setAdmission({
                              name: student.name || '',
                              dateOfBirth: student.dateOfBirth ? student.dateOfBirth.slice(0, 10) : '',
                              branch: student.branch || '',
                              batch: student.batch && (studentBranch?.batches || []).includes(student.batch)
                                ? student.batch
                                : studentBranch?.batches?.[0] || '',
                              guardianName: student.guardianName || '',
                              mobile: student.mobile || '',
                              belt: student.belt || 'White',
                              feeStatus: student.feeStatus || 'Pending',
                            })
                            setModalOpen(true)
                          }}>Edit</button></td>
                        )}
                      </tr>
                    ))}
                    {students.length === 0 && <tr><td colSpan={auth.role === 'admin' ? 5 : 4} className="empty-state">No matching students</td></tr>}
                  </tbody>
                </table>
              </div>
            </article>

            {auth.role === 'admin' && activeNav === 'Dashboard' && <article className="card activity-card">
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
            </article>}
          </section>}
        </div>
      </main>

      {modalOpen && auth.role === 'admin' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setModalOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div><h3>{editingStudent ? 'Edit student profile' : 'New student admission'}</h3><p>{editingStudent ? 'Update registered student details' : 'Start a new registration'}</p></div>
              <button onClick={() => { setModalOpen(false); setEditingStudent(null) }}><X size={18} /></button>
            </div>
            <div className="form-grid">
              <label>Student name<input value={admission.name} onChange={(event) => setAdmission({ ...admission, name: event.target.value })} placeholder="Enter full name" /></label>
              <label>Date of birth<input value={admission.dateOfBirth} onChange={(event) => setAdmission({ ...admission, dateOfBirth: event.target.value })} type="date" /></label>
              <label>Branch
                <select
                  value={admission.branch}
                  onChange={(event) => setAdmission({ ...admission, branch: event.target.value, batch: '' })}
                  disabled={branches.length === 0}
                >
                  <option value="" disabled>{branches.length === 0 ? 'Loading branches...' : 'Select branch'}</option>
                  {branches.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                </select>
              </label>
              <label>Batch
                <select
                  value={admission.batch}
                  onChange={(event) => setAdmission({ ...admission, batch: event.target.value })}
                  disabled={!admission.branch}
                >
                  <option value="" disabled>Select batch</option>
                  {(branches.find((item) => item.name === admission.branch)?.batches || []).map((batch) => <option key={batch} value={batch}>{batch}</option>)}
                </select>
              </label>
              <label>Current belt<select value={admission.belt} onChange={(event) => setAdmission({ ...admission, belt: event.target.value })}><option>White</option><option>Yellow</option><option>Orange</option><option>Green</option><option>Blue</option><option>Brown</option><option>Black</option></select></label>
              <label>Fee status<select value={admission.feeStatus} onChange={(event) => setAdmission({ ...admission, feeStatus: event.target.value })}><option>Paid</option><option>Pending</option><option>Overdue</option></select></label>
              <label className="full-field">Parent / guardian name<input value={admission.guardianName} onChange={(event) => setAdmission({ ...admission, guardianName: event.target.value })} placeholder="Enter guardian name" /></label>
              <label className="full-field">Registered mobile number<input inputMode="numeric" maxLength={10} value={admission.mobile} onChange={(event) => setAdmission({ ...admission, mobile: event.target.value.replace(/\D/g, '') })} placeholder="10-digit mobile number" /></label>
            </div>
            {formError && <p className="form-error">{formError}</p>}
            <div className="modal-actions">
              {editingStudent && (
                <button className="danger-button" type="button" onClick={() => setDeleteConfirm({ type: 'student', item: editingStudent })}>Delete</button>
              )}
              <button className="secondary-button" onClick={() => { setModalOpen(false); setEditingStudent(null) }}>Cancel</button>
              <button className="primary-button" onClick={submitAdmission} disabled={!admission.name || !admission.branch}>{editingStudent ? 'Save changes' : 'Continue'}</button>
            </div>
          </div>
        </div>
      )}
      {branchModalOpen && auth.role === 'admin' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setBranchModalOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div><h3>{editingBranch ? 'Edit branch' : 'Add branch'}</h3><p>Manage branch and batch details</p></div>
              <button onClick={() => { setBranchModalOpen(false); setEditingBranch(null) }}><X size={18} /></button>
            </div>
            <div className="form-grid">
              <label className="full-field">Branch name<input value={branchForm.name} onChange={(event) => setBranchForm({ ...branchForm, name: event.target.value })} placeholder="Enter branch name" /></label>
              <label className="full-field">Address<input value={branchForm.address} onChange={(event) => setBranchForm({ ...branchForm, address: event.target.value })} placeholder="Enter branch address" /></label>
              <label className="full-field">Batches<textarea className="batch-textarea" value={branchForm.batches} onChange={(event) => setBranchForm({ ...branchForm, batches: event.target.value })} placeholder={'1st Batch 6:30 PM - 7:30 PM\n2nd Batch 7:30 PM - 8:30 PM'} /></label>
            </div>
            {formError && <p className="form-error">{formError}</p>}
            <div className="modal-actions">
              {editingBranch && (
                <button className="danger-button" type="button" onClick={() => setDeleteConfirm({ type: 'branch', item: editingBranch })}>Delete</button>
              )}
              <button className="secondary-button" onClick={() => { setBranchModalOpen(false); setEditingBranch(null) }}>Cancel</button>
              <button className="primary-button" onClick={submitBranch} disabled={!branchForm.name.trim()}>{editingBranch ? 'Save branch' : 'Add branch'}</button>
            </div>
          </div>
        </div>
      )}
      {logoutConfirmOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setLogoutConfirmOpen(false)}>
          <div className="modal logout-confirm-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div><h3>Confirm logout</h3><p>Are you sure you want to logout?</p></div>
            </div>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setLogoutConfirmOpen(false)}>No</button>
              <button className="primary-button" onClick={logout}>Yes, logout</button>
            </div>
          </div>
        </div>
      )}
      {deleteConfirm && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setDeleteConfirm(null)}>
          <div className="modal delete-confirm-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Confirm delete</h3>
                <p>Delete {deleteConfirm.type} <strong>{deleteConfirm.item.name}</strong> permanently?</p>
              </div>
            </div>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setDeleteConfirm(null)}>No</button>
              <button className="danger-button" onClick={confirmDelete}>Yes, delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
