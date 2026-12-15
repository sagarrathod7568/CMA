import { X } from 'lucide-react'

export default function BranchModal({
  open,
  auth,
  editingBranch,
  branchForm,
  formError,
  onChange,
  onClose,
  onDelete,
  onSubmit,
}) {
  if (!open || auth.role !== 'admin') return null

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div><h3>{editingBranch ? 'Edit branch' : 'Add branch'}</h3><p>Manage branch and batch details</p></div>
          <button type="button" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="form-grid">
          <label className="full-field">
            Branch name
            <input value={branchForm.name} onChange={(event) => onChange({ ...branchForm, name: event.target.value })} placeholder="Enter branch name" />
          </label>
          <label className="full-field">
            Address
            <input value={branchForm.address} onChange={(event) => onChange({ ...branchForm, address: event.target.value })} placeholder="Enter branch address" />
          </label>
          <label className="full-field">
            Batches
            <textarea className="batch-textarea" value={branchForm.batches} onChange={(event) => onChange({ ...branchForm, batches: event.target.value })} placeholder={'1st Batch 6:30 PM - 7:30 PM\n2nd Batch 7:30 PM - 8:30 PM'} />
          </label>
        </div>
        {formError && <p className="form-error">{formError}</p>}
        <div className="modal-actions">
          {editingBranch && (
            <button className="danger-button" type="button" onClick={onDelete}>Delete</button>
          )}
          <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
          <button className="primary-button" type="button" onClick={onSubmit} disabled={!branchForm.name.trim()}>
            {editingBranch ? 'Save branch' : 'Add branch'}
          </button>
        </div>
      </div>
    </div>
  )
}
