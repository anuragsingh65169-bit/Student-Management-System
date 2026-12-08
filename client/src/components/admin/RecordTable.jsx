export default function RecordTable({ records, columns, getActions, emptyTitle = 'No matching records', emptyMessage = 'No records match these filters.' }) {
  if (!records.length) {
    return <div className="management-empty"><h2>{emptyTitle}</h2><p>{emptyMessage}</p></div>
  }

  return (
    <div className="management-table-scroll">
      <table className="management-table">
        <thead><tr>{columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}{getActions && <th scope="col">Actions</th>}</tr></thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              {columns.map((column) => <td className={column.numeric ? 'numeric-cell' : undefined} key={column.key}>{column.render ? column.render(record) : record[column.key]}</td>)}
              {getActions && <td><div className="management-row-actions">
                {getActions(record).map((action) => (
                  <button key={action.label} type="button" className={`text-action${action.danger ? ' text-action-danger' : ''}${action.positive ? ' text-action-positive' : ''}`} onClick={action.onClick} disabled={action.disabled}>
                    {action.label}
                  </button>
                ))}
              </div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
