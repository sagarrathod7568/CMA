export function LogoutConfirmModal({ open, onClose, onConfirm }) {
  if (!open) return null

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal logout-confirm-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div><h3>Confirm logout</h3><p>Are you sure you want to logout?</p></div>
        </div>
        <div className="modal-actions">
          <button className="secondary-button" type="button" onClick={onClose}>No</button>
          <button className="primary-button" type="button" onClick={onConfirm}>Yes, logout</button>
        </div>
      </div>
    </div>
  )
}

export function DeleteConfirmModal({ deleteConfirm, onClose, onConfirm }) {
  if (!deleteConfirm) return null

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal delete-confirm-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Confirm delete</h3>
            <p>Delete {deleteConfirm.type} <strong>{deleteConfirm.item.name}</strong> permanently?</p>
          </div>
        </div>
        <div className="modal-actions">
          <button className="secondary-button" type="button" onClick={onClose}>No</button>
          <button className="danger-button" type="button" onClick={onConfirm}>Yes, delete</button>
        </div>
      </div>
    </div>
  )
}
