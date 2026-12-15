export default function BranchesPage({ branches, onAddBranch, onEditBranch }) {
  return (
    <section className="branches-page-grid">
      <article className="card branches-card">
        <div className="card-header">
          <div><h3>Branches</h3><p>All branches and batches</p></div>
          <button className="text-button" onClick={onAddBranch}>+ Add branch</button>
        </div>
        <div className="branch-list">
          {branches.map((branch) => (
            <div className="branch-row" key={branch._id}>
              <div className="branch-name">
                <strong>{branch.name}</strong>
                {branch.address && <span>{branch.address}</span>}
              </div>
              <div className="batch-list">
                {(branch.batches || []).length
                  ? (branch.batches || []).map((batch) => <span className="batch-pill" key={batch}>{batch}</span>)
                  : <span className="empty-state">No batches</span>}
              </div>
              <button className="text-button" onClick={() => onEditBranch(branch)}>Edit</button>
            </div>
          ))}
          {branches.length === 0 && <p className="empty-state">No branches found</p>}
        </div>
      </article>
    </section>
  )
}
