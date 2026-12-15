import { useEffect, useState } from 'react'
import { clearStoredAuth, saveStoredAuth } from '../authStorage'
import AppShell from './layout/AppShell'
import StudentAdmissionModal from './modals/StudentAdmissionModal'
import BranchModal from './modals/BranchModal'
import { LogoutConfirmModal, DeleteConfirmModal } from './modals/ConfirmDialogs'
import DashboardPage from './pages/DashboardPage'
import BranchesPage from './pages/BranchesPage'
import EventsPage from './pages/EventsPage'
import StudentsPage from './pages/StudentsPage'
import AttendancePage from './pages/AttendancePage'

async function readJson(response) {
  const text = await response.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('The server returned an invalid response. Make sure the backend is running.')
  }
}

function toDateInputValue(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function normalizeBelt(value) {
  if (value === 'Orange' || value === 'Brown') return 'Brown 1st'
  return value || 'White'
}

export default function AppAuthenticatedView({ auth, setAuth }) {
  const [activeNav, setActiveNav] = useState(auth.role === 'admin' ? 'Dashboard' : 'My Profile')
  const [branch, setBranch] = useState('All branches')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [students, setStudents] = useState([])
  const [branches, setBranches] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [events, setEvents] = useState([])
  const [eventForm, setEventForm] = useState({ title: '', detail: '' })
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState(null)
  const [branchModalOpen, setBranchModalOpen] = useState(false)
  const [editingBranch, setEditingBranch] = useState(null)
  const [branchForm, setBranchForm] = useState({ name: '', address: '', batches: '' })
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [studentRevision, setStudentRevision] = useState(0)
  const [admission, setAdmission] = useState({
    name: '', dateOfBirth: '', gender: 'Male', dateOfJoining: '',
    branch: '', batch: '', guardianName: '', mobile: '',
    belt: 'White', feeStatus: 'Pending',
  })

  const openNav = (label) => {
    setActiveNav(label)
    setSidebarOpen(false)
    if (label === 'Students') {
      setSearch('')
      setBranch('All branches')
    }
  }

  const emptyAdmission = () => ({
    name: '', dateOfBirth: '', gender: 'Male', dateOfJoining: '',
    branch: branches[0]?.name || '',
    batch: branches[0]?.batches?.[0] || '',
    guardianName: '', mobile: '', belt: 'White', feeStatus: 'Pending',
  })

  const openStudentEditor = (student) => {
    setEditingStudent(student)
    const studentBranch = branches.find((item) => item.name === student.branch)
    const branchBatches = studentBranch?.batches || []
    setAdmission({
      name: student.name || '',
      dateOfBirth: toDateInputValue(student.dateOfBirth),
      gender: student.gender || 'Male',
      dateOfJoining: toDateInputValue(student.dateOfJoining),
      branch: student.branch || '',
      batch: branchBatches.includes(student.batch) ? student.batch : (branchBatches[0] || student.batch || ''),
      guardianName: student.guardianName || '',
      mobile: String(student.mobile || '').replace(/\D/g, '').slice(0, 10),
      belt: normalizeBelt(student.belt),
      feeStatus: student.feeStatus || 'Pending',
    })
    setFormError('')
    setModalOpen(true)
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
  }, [search, branch, auth?.token, auth?.role, studentRevision])

  useEffect(() => {
    if (!auth?.token) return
    const loadProfile = async () => {
      try {
        const response = await fetch('/api/profile', { headers: { Authorization: `Bearer ${auth.token}` } })
        if (response.ok) {
          const profile = await readJson(response)
          setAuth((current) => {
            if (current.name === profile.name && current.mobile === profile.mobile && current.studentName === profile.studentName) return current
            const updated = { ...current, ...profile }
            saveStoredAuth(updated)
            return updated
          })
        }
      } catch {
        // Stored session remains sufficient while the profile endpoint is unavailable.
      }
    }
    loadProfile()
  }, [auth?.token])

  const logout = async () => {
    if (auth?.token) await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${auth.token}` } })
    clearStoredAuth()
    setProfileMenuOpen(false)
    setLogoutConfirmOpen(false)
    setAuth(null)
  }

  const submitAdmission = async () => {
    setFormError('')
    const requiredFields = [admission.name, admission.dateOfBirth, admission.gender, admission.dateOfJoining, admission.branch, admission.batch, admission.belt, admission.feeStatus, admission.guardianName, admission.mobile]
    if (requiredFields.some((value) => !String(value || '').trim())) {
      setFormError('All student admission details are required.')
      return
    }
    if (String(admission.mobile).replace(/\D/g, '').length !== 10) {
      setFormError('Registered mobile number must be 10 digits.')
      return
    }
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
      const savedStudent = await readJson(response)
      setStudents((current) => editingStudent
        ? current.map((item) => item._id === savedStudent._id ? savedStudent : item)
        : [savedStudent, ...current])
      setStudentRevision((current) => current + 1)
      setModalOpen(false)
      setEditingStudent(null)
      setAdmission(emptyAdmission())
      setSearch('')
    } catch (error) {
      setFormError(error.message)
    }
  }

  const submitEvent = async () => {
    setFormError('')
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
        body: JSON.stringify(eventForm),
      })
      const data = await readJson(response)
      if (!response.ok) throw new Error(data.message || 'Unable to announce event')
      setEvents((current) => [data, ...current])
      setEventForm({ title: '', detail: '' })
    } catch (error) {
      setFormError(error.message)
    }
  }

  const markNotificationsRead = async () => {
    setNotificationOpen((open) => !open)
    if (notificationOpen) return
    try {
      await fetch('/api/events/read-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.token}` },
      })
      setEvents((current) => current.map((item) => ({
        ...item,
        readBy: [...new Set([...(item.readBy || []), auth.mobile])],
      })))
    } catch {
      // Notification state remains available in the current session.
    }
  }

  const clearNotifications = async () => {
    try {
      await fetch('/api/events/clear-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.token}` },
      })
      setEvents((current) => current.map((item) => ({
        ...item,
        clearedBy: [...new Set([...(item.clearedBy || []), auth.mobile])],
      })))
    } catch {
      setFormError('Unable to clear notifications')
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
      setBranches((current) => editingBranch
        ? current.map((item) => item._id === savedBranch._id ? savedBranch : item)
        : [...current, savedBranch].sort((a, b) => a.name.localeCompare(b.name)))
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
        setStudentRevision((current) => current + 1)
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
    Green: '#22a56a',
    Blue: '#3b82f6',
    'Brown 1st': '#92400e',
    'Brown 2nd': '#b45309',
    Black: '#1e293b',
  }
  const beltData = (dashboard?.beltDistribution || []).map((item) => ({
    name: normalizeBelt(item._id),
    value: item.value,
    color: beltColors[item._id] || '#94a3b8',
  }))
  const totalBelts = beltData.reduce((total, belt) => total + belt.value, 0)
  const adminName = auth.role === 'admin' ? (auth.name || 'CMA Admin') : 'Student'

  return (
    <>
      <AppShell
        auth={auth}
        activeNav={activeNav}
        sidebarOpen={sidebarOpen}
        profileMenuOpen={profileMenuOpen}
        search={search}
        events={events}
        notificationOpen={notificationOpen}
        onNavigate={openNav}
        onCloseSidebar={() => setSidebarOpen(false)}
        onToggleSidebar={() => setSidebarOpen(true)}
        onToggleProfile={() => setProfileMenuOpen((open) => !open)}
        onRequestLogout={() => { setProfileMenuOpen(false); setLogoutConfirmOpen(true) }}
        onSearch={setSearch}
        onToggleNotifications={markNotificationsRead}
        onClearNotifications={clearNotifications}
        onOpenEvents={() => setActiveNav('Events')}
        onOpenAdmission={() => {
          setEditingStudent(null)
          setAdmission(emptyAdmission())
          setFormError('')
          setModalOpen(true)
        }}
        onOpenBranch={() => { setEditingBranch(null); setBranchForm({ name: '', address: '', batches: '' }); setBranchModalOpen(true) }}
      >
        {auth.role === 'admin' && activeNav === 'Dashboard' && (
          <DashboardPage
            auth={auth}
            adminName={adminName}
            branch={branch}
            branches={branches}
            dashboard={dashboard}
            revenueData={revenueData}
            beltData={beltData}
            totalBelts={totalBelts}
            students={students}
            events={events}
            onBranchChange={setBranch}
            onOpenStudents={() => setActiveNav('Students')}
            onEditStudent={openStudentEditor}
          />
        )}
        {auth.role === 'admin' && activeNav === 'Branches' && (
          <BranchesPage
            branches={branches}
            onAddBranch={() => { setEditingBranch(null); setBranchForm({ name: '', address: '', batches: '' }); setBranchModalOpen(true) }}
            onEditBranch={(selectedBranch) => {
              setEditingBranch(selectedBranch)
              setBranchForm({ name: selectedBranch.name, address: selectedBranch.address || '', batches: (selectedBranch.batches || []).join('\n') })
              setBranchModalOpen(true)
            }}
          />
        )}
        {activeNav === 'Events' && (
          <EventsPage auth={auth} events={events} eventForm={eventForm} formError={formError} onEventFormChange={setEventForm} onSubmitEvent={submitEvent} />
        )}
        {auth.role === 'admin' && activeNav === 'Attendance' && (
          <AttendancePage auth={auth} branches={branches} />
        )}
        {auth.role === 'student' && activeNav === 'Attendance' && (
          <AttendancePage auth={auth} branches={branches} />
        )}
        {!['Dashboard', 'Branches', 'Events', 'Attendance'].includes(activeNav) && (
          <StudentsPage auth={auth} activeNav={activeNav} students={students} branches={branches} onEditStudent={openStudentEditor} />
        )}
      </AppShell>

      <StudentAdmissionModal
        open={modalOpen}
        auth={auth}
        editingStudent={editingStudent}
        admission={admission}
        branches={branches}
        formError={formError}
        onChange={setAdmission}
        onClose={() => { setModalOpen(false); setEditingStudent(null) }}
        onDelete={() => setDeleteConfirm({ type: 'student', item: editingStudent })}
        onSubmit={submitAdmission}
      />
      <BranchModal
        open={branchModalOpen}
        auth={auth}
        editingBranch={editingBranch}
        branchForm={branchForm}
        formError={formError}
        onChange={setBranchForm}
        onClose={() => { setBranchModalOpen(false); setEditingBranch(null) }}
        onDelete={() => setDeleteConfirm({ type: 'branch', item: editingBranch })}
        onSubmit={submitBranch}
      />
      <LogoutConfirmModal open={logoutConfirmOpen} onClose={() => setLogoutConfirmOpen(false)} onConfirm={logout} />
      <DeleteConfirmModal deleteConfirm={deleteConfirm} onClose={() => setDeleteConfirm(null)} onConfirm={confirmDelete} />
    </>
  )
}
