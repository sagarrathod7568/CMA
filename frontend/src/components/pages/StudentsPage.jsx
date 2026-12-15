import { useEffect, useState } from 'react'
import StudentTable from './StudentTable'

function toDisplayDate(value) {
  if (!value) return 'Not provided'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not provided'
  return date.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })
}

function normalizeBelt(value) {
  if (value === 'Orange' || value === 'Brown') return 'Brown 1st'
  return value || 'White'
}

function StudentProfile({ auth, students }) {
  const [profileStudent, setProfileStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState('')

  useEffect(() => {
    let cancelled = false
    const loadProfile = async () => {
      setLoading(true)
      setProfileError('')
      try {
        const response = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${auth.token}` },
          cache: 'no-store',
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Unable to load profile')
        if (!cancelled) setProfileStudent(data.student || null)
      } catch (error) {
        if (!cancelled) setProfileError(error.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadProfile()
    return () => { cancelled = true }
  }, [auth.token])

  const student = profileStudent || students.find((item) =>
    auth.studentId
      ? String(item._id) === String(auth.studentId)
      : String(item.mobile || '').replace(/\D/g, '') === String(auth.mobile || '').replace(/\D/g, '')
  ) || students[0]

  if (loading && !student) {
    return <p className="student-profile-empty">Loading student profile...</p>
  }
  if (!student && profileError) {
    return <p className="student-profile-empty">{profileError}</p>
  }

  if (!student) {
    return <p className="student-profile-empty">Student profile details are unavailable.</p>
  }

  const initials = student.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="student-profile-page">
      <section className="student-profile-hero">
        <div className="student-profile-avatar">{initials}</div>
        <div className="student-profile-heading">
          <span className="student-profile-readonly">Read only</span>
          <h2>{student.name}</h2>
          <p>{student.studentId || 'Student ID unavailable'}</p>
        </div>
        <div className="student-profile-status">
          <span className={`status-pill ${String(student.feeStatus || 'Pending').toLowerCase()}`}>
            <i />{student.feeStatus || 'Pending'}
          </span>
          <small>Admission fees</small>
        </div>
      </section>

      <section className="student-profile-grid">
        <article className="student-profile-card">
          <h3>Personal details</h3>
          <div className="student-profile-fields">
            <div><span>Full name</span><strong>{student.name}</strong></div>
            <div><span>Gender</span><strong>{student.gender || 'Not provided'}</strong></div>
            <div><span>Date of birth</span><strong>{toDisplayDate(student.dateOfBirth)}</strong></div>
            <div><span>Registered mobile</span><strong>{student.mobile || 'Not provided'}</strong></div>
          </div>
        </article>

        <article className="student-profile-card">
          <h3>Academy details</h3>
          <div className="student-profile-fields">
            <div><span>Student ID</span><strong>{student.studentId || 'Not provided'}</strong></div>
            <div><span>Branch</span><strong>{student.branch || 'Not provided'}</strong></div>
            <div><span>Batch</span><strong>{student.batch || 'Not provided'}</strong></div>
            <div><span>Date of joining</span><strong>{toDisplayDate(student.dateOfJoining)}</strong></div>
          </div>
        </article>

        <article className="student-profile-card student-profile-belt-card">
          <h3>Training & fees</h3>
          <div className="student-profile-belt">
            <span className={`belt-pill ${normalizeBelt(student.belt).toLowerCase().replace(/\s+/g, '-')}`}>
              {normalizeBelt(student.belt)} Belt
            </span>
          </div>
          <div className="student-profile-fields">
            <div><span>Parent / guardian</span><strong>{student.guardianName || 'Not provided'}</strong></div>
            <div><span>Admission fee status</span><strong>{student.feeStatus || 'Pending'}</strong></div>
          </div>
        </article>
      </section>
    </div>
  )
}

export default function StudentsPage({ auth, activeNav, students, branches, onEditStudent }) {
  if (auth.role === 'student') {
    return <StudentProfile auth={auth} students={students} />
  }

  return (
    <section className="bottom-grid students-page-grid">
      <article className="card students-card">
        <div className="card-header">
          <div>
            <h3>{auth.role === 'student' ? 'My profile' : activeNav === 'Students' ? 'All students' : 'Recent admissions'}</h3>
            <p>{auth.role === 'student'
              ? 'Read-only student information'
              : activeNav === 'Students'
                ? `${students.length} registered students`
                : 'Latest registered students'}</p>
          </div>
        </div>
        <StudentTable auth={auth} students={students} onEditStudent={onEditStudent} />
      </article>
    </section>
  )
}
