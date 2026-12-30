import { Check, ChevronDown, Search } from 'lucide-react'
import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
} from 'libphonenumber-js'
import PhoneNumberInput from 'react-phone-number-input/input'
import flags from 'react-phone-number-input/flags'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import './PhoneInput.css'

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
const countryOptions = [...new Set(getCountries())]
  .map((countryCode) => ({
    countryCode,
    name: regionNames.of(countryCode) || countryCode,
    callingCode: getCountryCallingCode(countryCode),
  }))
  .sort((first, second) =>
    first.name.localeCompare(second.name) ||
    first.countryCode.localeCompare(second.countryCode),
  )

const countryByCode = new Map(
  countryOptions.map((country) => [country.countryCode, country]),
)

const callingCodeGroups = (() => {
  const groups = new Map()

  countryOptions.forEach((country) => {
    const countries = groups.get(country.callingCode) || []
    countries.push(country)
    groups.set(country.callingCode, countries)
  })

  return [...groups.entries()]
    .map(([callingCode, countries]) => ({
      callingCode,
      countries,
    }))
    .sort((first, second) =>
      first.countries[0].name.localeCompare(second.countries[0].name),
    )
})()

function PhoneInput({
  value = '',
  onChange,
  onBlur,
  error = '',
  required = false,
  disabled = false,
  defaultCountry = 'IN',
  placeholder = 'Enter your phone number',
  id,
  invalid = false,
  describedBy,
}) {
  const generatedId = useId()
  const inputId = id || `phone-input-${generatedId}`
  const listboxId = `${inputId}-country-listbox`
  const searchId = `${inputId}-country-search`
  const errorId = `${inputId}-error`
  const countryFromValue = value
    ? parsePhoneNumberFromString(value)?.country
    : undefined
  const initialCountry = countryFromValue && isSupportedCountry(countryFromValue)
    ? countryFromValue
    : isSupportedCountry(defaultCountry)
      ? defaultCountry
      : 'IN'
  const [selectedCountry, setSelectedCountry] = useState(initialCountry)
  const [isOpen, setIsOpen] = useState(false)
  const [opensAbove, setOpensAbove] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [validationError, setValidationError] = useState('')
  const rootRef = useRef(null)
  const toggleRef = useRef(null)
  const searchRef = useRef(null)
  const optionRefs = useRef([])
  const selectedCountryOption = countryByCode.get(selectedCountry) || countryByCode.get('IN')

  const filteredGroups = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return callingCodeGroups

    return callingCodeGroups.reduce((matches, group) => {
      const dialQuery = normalizedQuery.replace(/^\+/, '')
      const callingCodeMatches =
        dialQuery.length > 0 && group.callingCode.startsWith(dialQuery)
      const matchedCountries = group.countries.filter(({ countryCode, name }) =>
        countryCode.toLocaleLowerCase().includes(normalizedQuery) ||
        name.toLocaleLowerCase().includes(normalizedQuery),
      )

      if (callingCodeMatches) {
        matches.push(group)
      } else if (matchedCountries.length > 0) {
        matches.push({ ...group, countries: matchedCountries })
      }

      return matches
    }, [])
  }, [query])

  const filteredCountries = useMemo(
    () => filteredGroups.flatMap((group) => group.countries),
    [filteredGroups],
  )
  const visibleError = error || (invalid ? '' : validationError)
  const describedByIds = [
    describedBy,
    visibleError ? errorId : '',
  ].filter(Boolean).join(' ') || undefined

  useEffect(() => {
    if (!isOpen) return undefined

    searchRef.current?.focus({ preventScroll: true })
    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false)
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        toggleRef.current?.focus({ preventScroll: true })
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const focusOption = (index) => {
    if (filteredCountries.length === 0) return
    const nextIndex = (index + filteredCountries.length) % filteredCountries.length
    setActiveIndex(nextIndex)
    optionRefs.current[nextIndex]?.focus()
  }

  const handlePhoneChange = (nextValue) => {
    const nextPhone = nextValue || ''
    const parsedPhone = nextPhone
      ? parsePhoneNumberFromString(nextPhone)
      : undefined

    if (parsedPhone?.country && isSupportedCountry(parsedPhone.country)) {
      setSelectedCountry(parsedPhone.country)
    }
    setValidationError('')
    onChange?.(nextPhone)
  }

  const handlePaste = (event) => {
    const pastedPhone = event.clipboardData.getData('text').trim()
    if (!pastedPhone.startsWith('+')) return

    const parsedPhone = parsePhoneNumberFromString(pastedPhone)
    if (!parsedPhone) return

    event.preventDefault()
    if (parsedPhone.country && isSupportedCountry(parsedPhone.country)) {
      setSelectedCountry(parsedPhone.country)
    }
    setValidationError('')
    onChange?.(parsedPhone.number)
  }

  const handleBlur = (event) => {
    if (required && !value) {
      setValidationError('Phone number is required.')
    } else if (value && !isValidPhoneNumber(value)) {
      setValidationError('Enter a valid phone number for the selected country.')
    } else {
      setValidationError('')
    }

    onBlur?.(event)
  }

  const selectCountry = (country) => {
    const parsedPhone = value ? parsePhoneNumberFromString(value) : undefined
    const nationalNumber = parsedPhone?.nationalNumber || ''

    setSelectedCountry(country.countryCode)
    setIsOpen(false)
    setQuery('')
    setValidationError('')
    onChange?.(
      nationalNumber ? `+${country.callingCode}${nationalNumber}` : '',
    )
    toggleRef.current?.focus({ preventScroll: true })
  }

  const toggleDropdown = () => {
    if (isOpen) {
      setIsOpen(false)
      return
    }

    const bounds = rootRef.current?.getBoundingClientRect()
    if (bounds) {
      const spaceBelow = window.innerHeight - bounds.bottom
      setOpensAbove(spaceBelow < 230 && bounds.top > spaceBelow)
    }
    setActiveIndex(0)
    setIsOpen(true)
  }

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusOption(0)
    } else if (event.key === 'Enter' && filteredCountries[activeIndex]) {
      event.preventDefault()
      selectCountry(filteredCountries[activeIndex])
    }
  }

  const handleOptionKeyDown = (event, index) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusOption(index + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (index === 0) searchRef.current?.focus({ preventScroll: true })
      else focusOption(index - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusOption(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusOption(filteredCountries.length - 1)
    }
  }

  const visibleGroups = filteredGroups.reduce(
    (result, group) => ({
      groups: [
        ...result.groups,
        { ...group, firstOptionIndex: result.nextIndex },
      ],
      nextIndex: result.nextIndex + group.countries.length,
    }),
    { groups: [], nextIndex: 0 },
  ).groups
  const invalidState = Boolean(visibleError || invalid)

  return (
    <div
      className="phone-input"
      data-disabled={disabled || undefined}
      ref={rootRef}
    >
      <button
        aria-label={`Selected country: ${selectedCountryOption.name}, +${selectedCountryOption.callingCode}`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        className="phone-input__country"
        disabled={disabled}
        onClick={toggleDropdown}
        ref={toggleRef}
        type="button"
      >
        {(() => {
          const Flag = flags[selectedCountryOption.countryCode]
          return (
            <Flag
              aria-hidden="true"
              className="phone-input__flag"
              title={selectedCountryOption.name}
            />
          )
        })()}
        <span className="phone-input__calling-code">
          +{selectedCountryOption.callingCode}
        </span>
        <ChevronDown aria-hidden="true" size={15} />
      </button>

      <PhoneNumberInput
        aria-describedby={describedByIds}
        aria-invalid={invalidState}
        autoComplete="tel"
        className="phone-input__number"
        defaultCountry={selectedCountry}
        disabled={disabled}
        id={inputId}
        onBlur={handleBlur}
        onChange={handlePhoneChange}
        onPaste={handlePaste}
        placeholder={placeholder}
        required={required}
        type="tel"
        value={value || undefined}
      />

      {visibleError && (
        <span className="phone-input__error" id={errorId} role="alert">
          {visibleError}
        </span>
      )}

      {isOpen && (
        <div
          className={`phone-input__dropdown${opensAbove ? ' phone-input__dropdown--above' : ''}`}
        >
          <label className="phone-input__search-label" htmlFor={searchId}>
            <Search aria-hidden="true" size={16} />
            <input
              aria-activedescendant={filteredCountries[activeIndex]
                ? `${listboxId}-${filteredCountries[activeIndex].countryCode}`
                : undefined}
              aria-controls={listboxId}
              aria-expanded="true"
              aria-label="Search countries by name or calling code"
              autoComplete="off"
              id={searchId}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search countries or calling codes"
              ref={searchRef}
              role="combobox"
              value={query}
            />
          </label>

          <ul
            aria-label="Countries grouped by calling code"
            className="phone-input__country-list"
            id={listboxId}
            role="listbox"
          >
            {visibleGroups.length > 0 ? visibleGroups.map((group) => (
              <li
                aria-label={`Calling code +${group.callingCode}`}
                className="phone-input__group"
                key={group.callingCode}
                role="group"
              >
                <div className="phone-input__group-code">
                  +{group.callingCode}
                </div>
                {group.countries.map((country, index) => {
                  const optionIndex = group.firstOptionIndex + index
                  const Flag = flags[country.countryCode]
                  const isSelected = country.countryCode === selectedCountry

                  return (
                    <button
                      aria-selected={isSelected}
                      className="phone-input__option"
                      data-selected={isSelected || undefined}
                      id={`${listboxId}-${country.countryCode}`}
                      key={country.countryCode}
                      onClick={() => selectCountry(country)}
                      onFocus={() => setActiveIndex(optionIndex)}
                      onKeyDown={(event) => handleOptionKeyDown(event, optionIndex)}
                      ref={(element) => { optionRefs.current[optionIndex] = element }}
                      role="option"
                      type="button"
                    >
                      <Flag
                        aria-hidden="true"
                        className="phone-input__flag"
                        title={country.name}
                      />
                      <span className="phone-input__country-name">{country.name}</span>
                      {isSelected && <Check aria-hidden="true" size={16} />}
                    </button>
                  )
                })}
              </li>
            )) : (
              <li className="phone-input__empty" role="option" aria-selected="false">
                No matching countries
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

export default PhoneInput
