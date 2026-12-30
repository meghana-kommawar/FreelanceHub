import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './TabNavigation.css'

export default function TabNavigation({ items, activeId, onChange, ariaLabel, className = '' }) {
  const tabRefs = useRef([])
  const navigate = useNavigate()

  function handleKeyDown(event, index) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    let nextIndex = index
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + items.length) % items.length
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % items.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = items.length - 1
    const nextItem = items[nextIndex]
    tabRefs.current[nextIndex]?.focus()
    if (nextItem?.href) navigate(nextItem.href)
    else if (onChange) onChange(nextItem.id)
  }

  return (
    <div className={`fh-tab-navigation ${className}`} role="tablist" aria-label={ariaLabel}>
      {items.map((item, index) => {
        const selected = item.id === activeId
        const content = <>{item.label}{item.count !== undefined && <span className="fh-tab-navigation__count">{item.count}</span>}</>
        const props = {
          ref: (element) => { tabRefs.current[index] = element },
          role: 'tab',
          'aria-selected': selected,
          tabIndex: selected ? 0 : -1,
          className: `fh-tab-navigation__tab${selected ? ' is-active' : ''}`,
          onKeyDown: (event) => handleKeyDown(event, index),
        }

        return item.href ? (
          <Link key={item.id} {...props} to={item.href}>{content}</Link>
        ) : (
          <button
            key={item.id}
            {...props}
            type="button"
            onClick={() => onChange(item.id)}
          >
            {content}
          </button>
        )
      })}
    </div>
  )
}
