import { X } from 'lucide-react'

export default function StudentAdmissionModal({
  open,
  auth,
  editingStudent,
  admission,
  branches,
  formError,
  onChange,
  onClose,
  onDelete,
  onSubmit,
}) {
  if (!open || auth.role !== 'admin') return null

  const isComplete = [
    admission.name,
    admission.dateOfBirth,
    admission.gender,
    admission.dateOfJoining,
    admission.branch,
    admission.batch,
    admission.belt,
    admission.feeStatus,
    admission.guardianName,
    admission.mobile,
  ].every((value) => String(value || '').trim())
    && String(admission.mobile).replace(/\D/g, '').length === 10

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>{editingStudent ? 'Edit student profile' : 'New student admission'}</h3>
            <p>{editingStudent ? 'Update registered student details' : 'Start a new registration'}</p>
          </div>
          <button type="button" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div className="form-grid">
            <label>Student name<input required value={admission.name} onChange={(event) => onChange({ ...admission, name: event.target.value })} placeholder="Enter full name" /></label>
            <label>Date of birth<input required value={admission.dateOfBirth} onChange={(event) => onChange({ ...admission, dateOfBirth: event.target.value })} type="date" /></label>
            <label>
              Gender
              <select required value={admission.gender} onChange={(event) => onChange({ ...admission, gender: event.target.value })}>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </label>
            <label>Date of joining<input required value={admission.dateOfJoining} onChange={(event) => onChange({ ...admission, dateOfJoining: event.target.value })} type="date" /></label>
            <label>
              Branch
              <select
                required
                value={admission.branch}
                onChange={(event) => {
                  const selectedBranch = branches.find((item) => item.name === event.target.value)
                  onChange({
                    ...admission,
                    branch: event.target.value,
                    batch: selectedBranch?.batches?.[0] || '',
                  })
                }}
                disabled={branches.length === 0}
              >
                <option value="" disabled>{branches.length === 0 ? 'Loading branches...' : 'Select branch'}</option>
                {branches.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
              </select>
            </label>
            <label>
              Batch
              <select required value={admission.batch} onChange={(event) => onChange({ ...admission, batch: event.target.value })} disabled={!admission.branch}>
                <option value="" disabled>Select batch</option>
                {(branches.find((item) => item.name === admission.branch)?.batches || []).map((batch) => (
                  <option key={batch} value={batch}>{batch}</option>
                ))}
              </select>
            </label>
            <label>
              Current belt
              <select required value={admission.belt} onChange={(event) => onChange({ ...admission, belt: event.target.value })}>
                <option>White</option>
                <option>Yellow</option>
                <option>Green</option>
                <option>Blue</option>
                <option>Brown 1st</option>
                <option>Brown 2nd</option>
                <option>Black</option>
              </select>
            </label>
            <label>
              Admission fees
              <select required value={admission.feeStatus} onChange={(event) => onChange({ ...admission, feeStatus: event.target.value })}>
                <option>Paid</option>
                <option>Pending</option>
                <option>Overdue</option>
              </select>
            </label>
            <label className="full-field">Parent / guardian name<input required value={admission.guardianName} onChange={(event) => onChange({ ...admission, guardianName: event.target.value })} placeholder="Enter guardian name" /></label>
            <label className="full-field">Registered mobile number<input required inputMode="numeric" maxLength={10} value={admission.mobile} onChange={(event) => onChange({ ...admission, mobile: event.target.value.replace(/\D/g, '') })} placeholder="10-digit mobile number" /></label>
          </div>
          {formError && <p className="form-error">{formError}</p>}
        </div>
        <div className="modal-actions">
          {editingStudent && (
            <button className="danger-button" type="button" onClick={onDelete}>Delete</button>
          )}
          <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
          <button className="primary-button" type="button" onClick={onSubmit} disabled={!isComplete}>
            {editingStudent ? 'Save changes' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  )
}
