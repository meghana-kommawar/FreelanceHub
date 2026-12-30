import axios from 'axios'

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')

const feedbackApi = axios.create({
  baseURL: `${apiBaseUrl}/feedback`,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
})

export default feedbackApi
