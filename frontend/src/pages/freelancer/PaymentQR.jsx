import { useEffect, useState } from 'react'
import freelancerAuthApi from '../../services/freelancerAuthApi.js'
import './FreelancerPages.css'

export default function PaymentQR() {
  const [hasQr, setHasQr] = useState(false)
  const [uploadedAt, setUploadedAt] = useState(null)
  const [preview, setPreview] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    freelancerAuthApi.get('/profile/payment-qr', { responseType: 'blob' }).then((response) => {
      if (!active) return
      objectUrl = URL.createObjectURL(response.data)
      setPreview(objectUrl); setHasQr(true); setUploadedAt(response.headers['x-uploaded-at'] || null)
    }).catch((requestError) => {
      if (active && requestError.response?.status !== 404) setError(requestError.response?.data?.message || 'Payment QR status could not be checked.')
    })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [])

  async function upload() {
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a PNG or JPEG image smaller than 5 MB.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await freelancerAuthApi.put('/profile/payment-qr', file, { headers: { 'Content-Type': file.type } })
      if (!data?.success) throw new Error(data?.message || 'Payment QR could not be uploaded.')
      const oldPreview = preview
      const nextPreview = URL.createObjectURL(file)
      setPreview(nextPreview); setHasQr(true); setUploadedAt(new Date().toISOString()); setFile(null)
      if (oldPreview) URL.revokeObjectURL(oldPreview)
      setNotice('Payment QR uploaded securely.')
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Payment QR could not be uploaded.') }
    finally { setBusy(false) }
  }

  async function remove() {
    if (!window.confirm('Remove your saved payment QR code?')) return
    setBusy(true); setError('')
    try {
      const { data } = await freelancerAuthApi.delete('/profile/payment-qr')
      if (!data?.success) throw new Error(data?.message || 'Payment QR could not be removed.')
      if (preview) URL.revokeObjectURL(preview)
      setPreview(''); setHasQr(false); setUploadedAt(null); setNotice('Payment QR removed.')
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Payment QR could not be removed.') }
    finally { setBusy(false) }
  }

  return <section className="fh-page fh-section">
    <p className="fh-muted">Only clients with a current contract can retrieve this QR code to submit a payment.</p>
    {error && <p className="fh-error" role="alert">{error}</p>}{notice && <p className="fh-success" role="status">{notice}</p>}
    <article className="fh-card fh-qr-card">
      <p>{hasQr ? `QR code uploaded${uploadedAt ? ` on ${new Date(uploadedAt).toLocaleDateString()}` : ''}.` : 'No payment QR code uploaded.'}</p>
      {preview && <img className="fh-qr-preview" src={preview} alt="Your saved payment QR code" />}
      <label>Upload QR code (PNG or JPEG, max 5 MB)<input type="file" accept="image/png,image/jpeg" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
      <div className="fh-inline-actions"><button type="button" className="fh-button" disabled={!file || busy} onClick={() => void upload()}>{hasQr ? 'Replace QR Code' : 'Upload QR Code'}</button>{hasQr && <button type="button" className="fh-button fh-button--secondary" disabled={busy} onClick={() => void remove()}>Remove QR Code</button>}</div>
    </article>
  </section>
}
