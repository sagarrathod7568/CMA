export default function EventsPage({
  auth,
  events,
  eventForm,
  formError,
  onEventFormChange,
  onSubmitEvent,
}) {
  const visibleEvents = auth.role === 'admin'
    ? events
    : events.filter((item) => item.type === 'Event' || item.audience === 'All')

  return (
    <section className="events-page">
      {auth.role === 'admin' && (
        <article className="card announce-card">
          <div className="card-header">
            <div><h3>Announce an event</h3><p>This announcement will be visible to all students and parents</p></div>
          </div>
          <div className="event-form">
            <label>Headline
              <input
                value={eventForm.title}
                onChange={(event) => onEventFormChange({ ...eventForm, title: event.target.value })}
                placeholder="Enter event headline"
              />
            </label>
            <label>Paragraph
              <textarea
                value={eventForm.detail}
                onChange={(event) => onEventFormChange({ ...eventForm, detail: event.target.value })}
                placeholder="Write event details..."
              />
            </label>
            {formError && <p className="event-error">{formError}</p>}
            <button
              className="primary-button"
              type="button"
              onClick={onSubmitEvent}
              disabled={!eventForm.title.trim() || !eventForm.detail.trim()}
            >
              Announce event
            </button>
          </div>
        </article>
      )}

      <article className="card event-list-card">
        <div className="card-header">
          <div><h3>All events</h3><p>{visibleEvents.length} events and announcements</p></div>
        </div>
        <div className="event-list">
          {visibleEvents.map((item) => (
            <article className="event-row" key={item._id}>
              <div className="event-date">
                <strong>{new Date(item.date).getDate()}</strong>
                <span>{new Date(item.date).toLocaleDateString([], { month: 'short' })}</span>
              </div>
              <div className="event-copy">
                <div className="event-title-row">
                  <h4>{item.title}</h4>
                  {item.type === 'Event' && <span className="event-badge">Announcement</span>}
                </div>
                <p>{item.detail || item.branch || 'No additional details'}</p>
                <time className="event-time">
                  {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </time>
              </div>
            </article>
          ))}
          {visibleEvents.length === 0 && <p className="empty-state">No events announced yet</p>}
        </div>
      </article>
    </section>
  )
}
