import { X } from 'lucide-react'

export default function SidebarBrand({ onClose }) {
  return (
    <div className="brand">
      <div className="brand-mark">C<span>MA</span></div>
      <button className="close-sidebar" onClick={onClose} aria-label="Close menu">
        <X size={18} />
      </button>
    </div>
  )
}
