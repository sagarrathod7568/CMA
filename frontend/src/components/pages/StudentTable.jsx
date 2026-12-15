export default function StudentTable({ auth, students, onEditStudent }) {
  const normalizeBelt = (belt) => belt === 'Orange' || belt === 'Brown' ? 'Brown 1st' : (belt || 'White')
  const getBeltClass = (belt) => normalizeBelt(belt).toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Branch</th>
            <th>Current belt</th>
            <th>Fee status</th>
            {auth.role === 'admin' && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student._id}>
              <td>
                <div className="student-cell">
                  <span className="student-avatar">
                    {student.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                  <div><strong>{student.name}</strong><small>{student.studentId}</small></div>
                </div>
              </td>
              <td>{student.branch}</td>
              <td><span className={`belt-pill ${getBeltClass(student.belt)}`}>{normalizeBelt(student.belt)}</span></td>
              <td><span className={`status-pill ${student.feeStatus.toLowerCase()}`}><i />{student.feeStatus}</span></td>
              {auth.role === 'admin' && (
                <td><button className="text-button" onClick={() => onEditStudent(student)}>Edit</button></td>
              )}
            </tr>
          ))}
          {students.length === 0 && (
            <tr><td colSpan={auth.role === 'admin' ? 5 : 4} className="empty-state">No matching students</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
