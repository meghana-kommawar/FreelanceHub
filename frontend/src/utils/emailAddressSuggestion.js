export function getGmailSuggestion(email) {
  const trimmedEmail = email.trim()
  const atIndex = trimmedEmail.lastIndexOf('@')

  if (
    atIndex <= 0 ||
    trimmedEmail.slice(atIndex).toLowerCase() !== '@email.com'
  ) {
    return ''
  }

  return `${trimmedEmail.slice(0, atIndex)}@gmail.com`
}
