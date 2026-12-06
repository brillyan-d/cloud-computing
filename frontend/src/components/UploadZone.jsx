export default function UploadZone({
  id,
  title,
  description,
  columns = [],
  fileName,
  fileSize,
  onChange,
  onRemove,
  inputRef,
}) {
  const hasFile = !!fileName

  return (
    <div className={`upload-zone ${hasFile ? 'upload-zone--active' : ''}`}>
      {!hasFile ? (
        <label htmlFor={id} className="upload-zone__label">
          <div className="upload-zone__icon-box">
            <svg className="upload-zone__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>

          <p className="upload-zone__title">{title}</p>
          <p className="upload-zone__desc">{description}</p>

          {columns.length > 0 && (
            <div className="upload-zone__columns">
              {columns.map((col) => (
                <span key={col} className="upload-zone__col-chip">{col}</span>
              ))}
            </div>
          )}

          <span className="upload-zone__cta">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            Pilih File (.xlsx / .csv)
          </span>

          <input
            ref={inputRef}
            id={id}
            type="file"
            accept=".xlsx,.csv"
            onChange={onChange}
            className="sr-only"
          />
        </label>
      ) : (
        <div className="upload-zone__file-row">
          <div className="upload-zone__file-info">
            <div className="upload-zone__file-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="upload-zone__file-meta">
              <span className="upload-zone__file-label">{title}</span>
              <p className="upload-zone__file-name" title={fileName}>{fileName}</p>
              {fileSize && <span className="upload-zone__file-size">{fileSize}</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={onRemove}
            className="upload-zone__remove"
            aria-label="Hapus file"
            title="Hapus berkas"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}
