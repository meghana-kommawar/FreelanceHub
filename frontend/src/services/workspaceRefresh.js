export const WORKSPACE_REFRESH_EVENT = 'freelancehub:workspace-refresh'

export function notifyWorkspaceRefresh(detail = {}) {
  window.dispatchEvent(new CustomEvent(WORKSPACE_REFRESH_EVENT, { detail }))
}

export function installWorkspaceRefresh(api) {
  api.interceptors.response.use(
    (response) => {
      const method = String(response.config?.method || '').toLowerCase()
      if (['post', 'put', 'patch', 'delete'].includes(method)) {
        notifyWorkspaceRefresh({
          method,
          url: response.config?.url || '',
          status: response.status,
        })
      }
      return response
    },
    (error) => Promise.reject(error),
  )
}
