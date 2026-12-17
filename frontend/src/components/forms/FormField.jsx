/**
 * @param {import('react').HTMLAttributes<HTMLDivElement> & {
 *   label: string
 *   htmlFor: string
 *   error?: string
 *   hint?: string
 *   required?: boolean
 *   children: import('react').ReactNode
 * }} props
 */
export function FormField({ label, htmlFor, error, hint, required, children, className = '', ...rest }) {
  const fieldId = htmlFor
  const errorId = error ? `${fieldId}-error` : undefined
  const hintId = hint ? `${fieldId}-hint` : undefined

  return (
    <div className={`form-field ${error ? 'form-field--error' : ''} ${className}`.trim()} {...rest}>
      <label className="form-field__label" htmlFor={fieldId}>
        {label}
        {required ? <span className="form-field__required" aria-hidden="true"> *</span> : null}
      </label>
      {hint ? (
        <p className="form-field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p className="form-field__error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/**
 * @param {import('react').InputHTMLAttributes<HTMLInputElement>} props
 */
export function TextInput({ className = '', ...props }) {
  return <input className={`form-input ${className}`.trim()} {...props} />
}

/**
 * @param {import('react').TextareaHTMLAttributes<HTMLTextAreaElement>} props
 */
export function Textarea({ className = '', ...props }) {
  return <textarea className={`form-input form-textarea ${className}`.trim()} {...props} />
}

/**
 * @param {import('react').SelectHTMLAttributes<HTMLSelectElement>} props
 */
export function Select({ className = '', children, ...props }) {
  return (
    <select className={`form-input form-select ${className}`.trim()} {...props}>
      {children}
    </select>
  )
}