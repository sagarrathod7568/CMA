import { useEffect, useMemo, useRef, useState } from 'react'

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
const attendanceDateKey = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

export default function AttendancePage({ auth, branches }) {
  const readOnly = auth.role === 'student'
  const [branch, setBranch] = useState(branches[0]?.name || '')
  const [batch, setBatch] = useState(branches[0]?.batches?.[0] || '')
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const previousCurrentMonthRef = useRef(monthKey(new Date()))
  const monthOptions = useMemo(() => (
    [0, 1, 2].map((offset) => {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - offset, 1)
      return {
        value: monthKey(date),
        label: date.toLocaleDateString([], { month: 'long', year: 'numeric' }),
      }
    })
  ), [currentDate])
  const [month, setMonth] = useState(() => monthKey(new Date()))
  const [students, setStudents] = useState([])
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [history, setHistory] = useState(null)
  const [savingKeys, setSavingKeys] = useState([])

  const selectedBranch = branches.find((item) => item.name === branch)
  const batches = selectedBranch?.batches || []
  const [year, monthIndex] = month.split('-').map(Number)
  const daysInMonth = new Date(year, monthIndex, 0).getDate()
  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1)

  useEffect(() => {
    const updateCurrentMonth = () => {
      const nextDate = new Date()
      const nextMonth = monthKey(nextDate)
      setCurrentDate((current) => {
        if (monthKey(current) === nextMonth) return current
        return nextDate
      })
      if (previousCurrentMonthRef.current !== nextMonth) {
        setMonth((selectedMonth) => (
          selectedMonth === previousCurrentMonthRef.current ? nextMonth : selectedMonth
        ))
        previousCurrentMonthRef.current = nextMonth
      }
    }

    updateCurrentMonth()
    const intervalId = window.setInterval(updateCurrentMonth, 60 * 1000)
    window.addEventListener('focus', updateCurrentMonth)
    document.addEventListener('visibilitychange', updateCurrentMonth)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', updateCurrentMonth)
      document.removeEventListener('visibilitychange', updateCurrentMonth)
    }
  }, [])

  useEffect(() => {
    if (!branches.length) return
    if (!branch) setBranch(branches[0]?.name || '')
  }, [branches])

  useEffect(() => {
    if (!selectedBranch) return
    if (!batches.includes(batch)) setBatch(batches[0] || '')
  }, [branch, batches.join('|')])

  useEffect(() => {
    if (readOnly || !branch || !batch || !month) return
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const response = await fetch(`/api/attendance?branch=${encodeURIComponent(branch)}&batch=${encodeURIComponent(batch)}&month=${month}`, {
          headers: { Authorization: `Bearer ${auth.token}` },
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Unable to load attendance')
        setStudents(data.students || [])
        setRecords(data.records || [])
      } catch (loadError) {
        setError(loadError.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [branch, batch, month, auth.token])

  const getStatus = (studentId, day) => {
    const date = `${month}-${String(day).padStart(2, '0')}`
    const record = records.find((item) =>
      String(item.student) === String(studentId)
      && attendanceDateKey(item.date) === date
    )
    if (record?.status) return record.status
    const [year, monthIndex] = date.split('-').map(Number)
    return new Date(year, monthIndex - 1, day).getDay() === 0 ? 'Holiday' : ''
  }

  const refreshRegister = async () => {
    const response = await fetch(
      `/api/attendance?branch=${encodeURIComponent(branch)}&batch=${encodeURIComponent(batch)}&month=${month}`,
      { headers: { Authorization: `Bearer ${auth.token}` }, cache: 'no-store' }
    )
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Unable to refresh attendance')
    setStudents(data.students || [])
    setRecords(data.records || [])
  }

  const refreshHistory = async (student) => {
    const response = await fetch(`/api/attendance/history/${student._id}`, {
      headers: { Authorization: `Bearer ${auth.token}` },
      cache: 'no-store',
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Unable to load attendance history')
    setHistory(data)
  }

  useEffect(() => {
    if (!readOnly) return
    const loadStudentHistory = async () => {
      setLoading(true)
      setError('')
      try {
        const student = {
          _id: auth.studentId,
          name: auth.studentName || auth.name || 'Student',
          studentId: auth.mobile,
        }
        setSelectedStudent(student)
        await refreshHistory(student)
      } catch (historyError) {
        setError(historyError.message)
      } finally {
        setLoading(false)
      }
    }
    loadStudentHistory()
  }, [readOnly, auth.studentId, auth.token])

  const setStatus = async (student, day, status) => {
    const date = `${month}-${String(day).padStart(2, '0')}`
    const savingKey = `${student._id}-${date}`
    setSavingKeys((current) => [...new Set([...current, savingKey])])
    setError('')

    setRecords((current) => {
      const next = current.filter((entry) =>
        !(String(entry.student) === String(student._id) && attendanceDateKey(entry.date) === date)
      )
      if (status) {
        next.push({
          student: String(student._id),
          date: `${date}T00:00:00.000Z`,
          status,
        })
      }
      return next
    })

    try {
      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
        body: JSON.stringify({
          records: [{ student: student._id, branch, batch, date, status }],
        }),
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Unable to save attendance')
      }
      const saved = await response.json()
      if (!saved) throw new Error('Attendance was not saved')
      await refreshRegister()
      if (selectedStudent && String(selectedStudent._id) === String(student._id)) {
        await refreshHistory(student)
      }
    } catch (saveError) {
      await refreshRegister().catch(() => {})
      setError(saveError.message)
    } finally {
      setSavingKeys((current) => current.filter((key) => key !== savingKey))
    }
  }

  const openHistory = async (student) => {
    setSelectedStudent(student)
    setHistory(null)
    try {
      await refreshHistory(student)
    } catch (historyError) {
      setError(historyError.message)
    }
  }

  if (readOnly) {
    return (
      <section className="attendance-page">
        <article className="card attendance-readonly-card">
          <div className="attendance-readonly-header">
            <div>
              <h3>My attendance</h3>
              <p>{auth.studentName || auth.name || 'Student'} · Read only</p>
            </div>
          </div>
          {error && <p className="attendance-error">{error}</p>}
          {loading || !history ? (
            <p className="attendance-empty">Loading attendance...</p>
          ) : (
            <div className="attendance-history-body">
              <div className="attendance-summary">
                <div><strong>{history.summary.Present}</strong><span>Present</span></div>
                <div><strong>{history.summary.Absent}</strong><span>Absent</span></div>
                <div><strong>{history.summary.Holiday}</strong><span>Holiday</span></div>
              </div>
              <div className="attendance-month-list">
                {(history.months || []).map((month) => (
                  <div className="attendance-month-row" key={month.monthKey}>
                    <strong>{month.month}</strong>
                    <span><i className="month-present" />Present <b>{month.Present}</b></span>
                    <span><i className="month-absent" />Absent <b>{month.Absent}</b></span>
                    <span><i className="month-holiday" />Holiday <b>{month.Holiday}</b></span>
                  </div>
                ))}
                {(history.months || []).length === 0 && <p className="attendance-empty">No monthly attendance records</p>}
              </div>
              <div className="attendance-history-list">
                {history.records.map((record) => (
                  <div key={record.date} className="attendance-history-row">
                    <span>{new Date(record.date).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <strong className={`history-status ${record.status.toLowerCase()}`}>{record.status}</strong>
                  </div>
                ))}
                {history.records.length === 0 && <p className="attendance-empty">No attendance records in the last 3 months</p>}
              </div>
            </div>
          )}
        </article>
      </section>
    )
  }

  return (
    <section className="attendance-page">
      <article className="card attendance-card">
        <div className="attendance-toolbar">
          <div>
            <h3>Attendance register</h3>
            <p>Mark day-by-day attendance by branch and batch</p>
          </div>
          <div className="attendance-filters">
            <label>
              Branch
              <select value={branch} onChange={(event) => setBranch(event.target.value)}>
                {branches.map((item) => <option key={item._id} value={item.name}>{item.name}</option>)}
              </select>
            </label>
            <label>
              Batch
              <select value={batch} onChange={(event) => setBatch(event.target.value)}>
                {batches.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label>
              Month
              <select value={month} onChange={(event) => setMonth(event.target.value)}>
                {monthOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
          </div>
        </div>

        {error && <p className="attendance-error">{error}</p>}
        {loading ? (
          <p className="attendance-empty">Loading attendance...</p>
        ) : (
          <div className="attendance-table-wrap">
            <table className="attendance-table">
              <thead>
                <tr>
                  <th className="attendance-student-heading">Student</th>
                  {days.map((day) => (
                    <th
                      key={day}
                      className={new Date(year, monthIndex - 1, day).getDay() === 0 ? 'attendance-sunday' : ''}
                    >
                      <span>{day}</span>
                      <small>{new Date(year, monthIndex - 1, day).toLocaleDateString([], { weekday: 'narrow' })}</small>
                    </th>
                  ))}
                  <th className="attendance-details-heading">Details</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student._id}>
                    <td className="attendance-student">
                      <strong>{student.name}</strong>
                      <small>{student.studentId}</small>
                    </td>
                    {days.map((day) => (
                      <td key={day}>
                        {savingKeys.includes(`${student._id}-${month}-${String(day).padStart(2, '0')}`) ? (
                          <span className="attendance-saving">•</span>
                        ) : (
                        <select
                          className={`attendance-status ${getStatus(student._id, day).toLowerCase()}`}
                          value={getStatus(student._id, day)}
                          onChange={(event) => setStatus(student, day, event.target.value)}
                          aria-label={`${student.name} attendance for ${day}`}
                        >
                          <option value="">-</option>
                          <option value="Present">P</option>
                          <option value="Absent">A</option>
                          <option value="Holiday">H</option>
                        </select>
                        )}
                      </td>
                    ))}
                    <td className="attendance-details">
                      <button type="button" className="text-button" onClick={() => openHistory(student)}>View</button>
                    </td>
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr><td className="attendance-empty" colSpan={days.length + 2}>No students found for this branch and batch</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </article>

      {selectedStudent && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setSelectedStudent(null)}>
          <div className="modal attendance-history-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{selectedStudent.name}</h3>
                <p>{selectedStudent.studentId} · Last 3 months</p>
              </div>
              <button type="button" onClick={() => setSelectedStudent(null)}>×</button>
            </div>
            {!history ? (
              <p className="attendance-empty">Loading attendance history...</p>
            ) : (
              <div className="attendance-history-body">
                <div className="attendance-summary">
                  <div><strong>{history.summary.Present}</strong><span>Present</span></div>
                  <div><strong>{history.summary.Absent}</strong><span>Absent</span></div>
                  <div><strong>{history.summary.Holiday}</strong><span>Holiday</span></div>
                </div>
                <div className="attendance-month-list">
                  {(history.months || []).map((month) => (
                    <div className="attendance-month-row" key={month.monthKey}>
                      <strong>{month.month}</strong>
                      <span><i className="month-present" />Present <b>{month.Present}</b></span>
                      <span><i className="month-absent" />Absent <b>{month.Absent}</b></span>
                      <span><i className="month-holiday" />Holiday <b>{month.Holiday}</b></span>
                    </div>
                  ))}
                  {(history.months || []).length === 0 && <p className="attendance-empty">No monthly attendance records</p>}
                </div>
                <div className="attendance-history-list">
                  {history.records.map((record) => (
                    <div key={record.date} className="attendance-history-row">
                      <span>{new Date(record.date).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      <strong className={`history-status ${record.status.toLowerCase()}`}>{record.status}</strong>
                    </div>
                  ))}
                  {history.records.length === 0 && <p className="attendance-empty">No attendance records in the last 3 months</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
