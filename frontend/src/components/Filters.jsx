export default function Filters({ filters, setFilters }) {
  const update = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))

  return (
    <div className="filters-bar">
      <div className="filter-group">
        <label>From</label>
        <input type="date" value={filters.date_from || ''} onChange={update('date_from')} />
      </div>
      <div className="filter-group">
        <label>To</label>
        <input type="date" value={filters.date_to || ''} onChange={update('date_to')} />
      </div>
      <div className="filter-group">
        <label>Category</label>
        <select value={filters.category || 'all'} onChange={update('category')}>
          <option value="all">All users</option>
          <option value="M">Men only</option>
          <option value="F">Women only</option>
        </select>
      </div>
      <div className="filter-group">
        <label>Search city / country</label>
        <input type="text" placeholder="e.g. Berlin, Germany" value={filters.search || ''} onChange={update('search')} />
      </div>
      <button className="reset-btn" onClick={() => setFilters({})}>Reset filters</button>
    </div>
  )
}
