import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BriefcaseBusiness } from 'lucide-react'
import clientPortalApi from '../../services/clientPortalApi.js'

const categories = [
  'Web Development', 'Mobile App Development', 'Artificial Intelligence', 'UI/UX Design',
  'Graphic Design', 'Digital Marketing', 'Content Writing', 'Data Science',
  'Cloud and DevOps', 'Video Editing', 'Cybersecurity', 'Other',
]
const skillOptions = [
  'JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Python',
  'Java', 'C#', 'UI/UX Design', 'Figma', 'Graphic Design', 'SEO', 'Content Writing',
  'Data Analysis', 'AWS', 'DevOps', 'Cybersecurity',
]

function splitSkills(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
}

export default function ClientPostProjectPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const editingProjectId = params.get('edit')
  const [form, setForm] = useState({
    title: '', category: '', description: '', requiredSkills: '', skillEntry: '',
    experienceLevel: 'beginner', freelancerCount: 1, attachments: '',
    minimumBudget: '', maximumBudget: '', deadline: '', timeline: '',
  })
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadedProjectId, setLoadedProjectId] = useState('')
  const [error, setError] = useState('')
  const loadingProject = Boolean(editingProjectId) && loadedProjectId !== editingProjectId

  useEffect(() => {
    let active = true
    if (!editingProjectId) return () => { active = false }
    clientPortalApi.get('/projects').then(({ data }) => {
      const project = data.projects?.find((item) => String(item._id) === editingProjectId)
      if (!project) throw new Error('Project could not be found.')
      if (active) {
        setForm({
          title: project.title || '',
          category: project.category || '',
          description: project.description || '',
          requiredSkills: project.requiredSkills || '',
          skillEntry: '',
          experienceLevel: project.experienceLevel || 'beginner',
          freelancerCount: project.freelancerCount || 1,
          attachments: (project.attachments || []).join('\n'),
          minimumBudget: String(project.minimumBudget ?? project.budget ?? ''),
          maximumBudget: String(project.maximumBudget ?? project.budget ?? ''),
          deadline: project.deadline ? new Date(project.deadline).toISOString().slice(0, 10) : '',
          timeline: project.timeline || '',
        })
      }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || requestError.message || 'Project could not be loaded.')
    }).finally(() => {
      if (active) setLoadedProjectId(editingProjectId)
    })
    return () => { active = false }
  }, [editingProjectId])

  function setField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function addSkill(event) {
    event.preventDefault()
    const skill = form.skillEntry.trim()
    const skills = splitSkills(form.requiredSkills)
    if (skill && !skills.some((item) => item.toLowerCase() === skill.toLowerCase())) {
      setForm((current) => ({ ...current, requiredSkills: [...skills, skill].join(', '), skillEntry: '' }))
    } else if (skill) {
      setForm((current) => ({ ...current, skillEntry: '' }))
    }
  }

  function removeSkill(skillToRemove) {
    setForm((current) => ({
      ...current,
      requiredSkills: splitSkills(current.requiredSkills).filter((item) => item.toLowerCase() !== skillToRemove.toLowerCase()).join(', '),
    }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    const minBudget = Number(form.minimumBudget)
    const maxBudget = Number(form.maximumBudget)
    const attachmentLinks = form.attachments.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)
    if (!splitSkills(form.requiredSkills).length) {
      setError('Add at least one required skill.')
      return
    }
    if (!Number.isInteger(minBudget) || !Number.isInteger(maxBudget) || minBudget < 1 || maxBudget < minBudget) {
      setError('Enter whole-rupee budgets and ensure the maximum is at least the minimum.')
      return
    }
    if (attachmentLinks.length > 5 || attachmentLinks.some((item) => {
      try { return new URL(item).protocol !== 'https:' } catch { return true }
    })) {
      setError('Use up to five valid HTTPS links for project attachments.')
      return
    }
    setBusy(true)
    try {
      const payload = {
        ...form,
        budget: Number(form.maximumBudget),
        minimumBudget: Number(form.minimumBudget),
        maximumBudget: Number(form.maximumBudget),
        freelancerCount: Number(form.freelancerCount),
        attachments: attachmentLinks,
      }
      const { data } = editingProjectId
        ? await clientPortalApi.patch(`/projects/${editingProjectId}`, payload)
        : await clientPortalApi.post('/projects', payload)
      if (data?.success !== true) throw new Error(data?.message || 'Project could not be published.')
      navigate(`/client/projects?tab=projects${editingProjectId ? `&project=${editingProjectId}` : ''}`, {
        replace: true,
        state: { message: editingProjectId ? 'Project updated successfully.' : 'Project published successfully.' },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Project could not be published.')
    } finally {
      setBusy(false)
    }
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <section>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {loadingProject ? <p className="portal-loading" role="status">Loading project...</p> : (
      <>
      <form className="client-project-form portal-panel" onSubmit={submit}>
        <div className="client-form-grid">
          <label className="client-field">Project Title<input name="title" value={form.title} onChange={setField} minLength={5} maxLength={120} required /></label>
          <label className="client-field">Project Category<select name="category" value={form.category} onChange={setField} required><option value="">Select category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <label className="client-field client-form-grid__wide">Project Description<textarea name="description" value={form.description} onChange={setField} minLength={30} maxLength={5000} rows={4} required /><small>{form.description.length}/5,000 characters</small></label>
          <div className="client-field client-form-grid__wide">
            <label htmlFor="client-skill-entry">Required Skills</label>
            <div className="client-skill-entry">
              <input id="client-skill-entry" list="client-skill-options" value={form.skillEntry} onChange={(event) => setForm((current) => ({ ...current, skillEntry: event.target.value }))} onKeyDown={(event) => { if (event.key === 'Enter') addSkill(event) }} />
              <datalist id="client-skill-options">{skillOptions.map((skill) => <option key={skill} value={skill} />)}</datalist>
              <button type="button" className="portal-action--secondary" onClick={addSkill}>Add</button>
            </div>
            <div className="client-skill-tags">{splitSkills(form.requiredSkills).map((skill) => <button key={skill.toLowerCase()} type="button" onClick={() => removeSkill(skill)} aria-label={`Remove ${skill}`}>{skill} ×</button>)}</div>
            <input type="hidden" name="requiredSkills" value={form.requiredSkills} />
          </div>
          <label className="client-field">Minimum Budget (INR)<input name="minimumBudget" type="number" min="1" max="10000000" step="1" value={form.minimumBudget} onChange={setField} required /></label>
          <label className="client-field">Maximum Budget (INR)<input name="maximumBudget" type="number" min={form.minimumBudget || 1} max="10000000" step="1" value={form.maximumBudget} onChange={setField} required /></label>
          <label className="client-field">Project Deadline<input name="deadline" type="date" min={today} value={form.deadline} onChange={setField} required /></label>
          <label className="client-field">Experience Level<select name="experienceLevel" value={form.experienceLevel} onChange={setField}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="expert">Expert</option></select></label>
          <label className="client-field">Number of Freelancers<input name="freelancerCount" type="number" min="1" max="20" step="1" value={form.freelancerCount} onChange={setField} required /></label>
          <label className="client-field">Estimated Timeline<select name="timeline" value={form.timeline} onChange={setField} required><option value="">Select timeline</option><option>Less than 1 week</option><option>1–2 weeks</option><option>2–4 weeks</option><option>1–3 months</option><option>More than 3 months</option></select></label>
          <label className="client-field client-form-grid__wide">Project Attachment Links<textarea name="attachments" value={form.attachments} onChange={setField} rows={2} placeholder="Enter up to five HTTPS links, one per line" /><small>HTTPS links only, up to five.</small></label>
        </div>
        <div className="client-form-footer">
          <div className="portal-action-row">
            <button type="button" className="portal-action--secondary" onClick={() => setPreview(true)}>Preview Project</button>
            <button type="submit" className="portal-action" disabled={busy}>{busy ? 'Saving...' : editingProjectId ? 'Save Changes' : 'Publish Project'}</button>
          </div>
        </div>
      </form>

      {preview && (
        <div className="client-modal-backdrop" role="presentation">
          <section className="client-confirm-modal client-preview-modal" role="dialog" aria-modal="true" aria-labelledby="project-preview-heading">
            <button type="button" className="client-modal-close" onClick={() => setPreview(false)} aria-label="Close preview">×</button>
            <span className="portal-status"><BriefcaseBusiness size={15} /> Project Preview</span>
            <h2 id="project-preview-heading">{form.title || 'Project title'}</h2>
            <p>{form.category || 'Category'} · {form.experienceLevel} · {form.freelancerCount} freelancer(s)</p>
            <p>{form.description || 'Project description will appear here.'}</p>
            <p><strong>Skills:</strong> {form.requiredSkills || 'No skills selected'}</p>
            <p><strong>Budget:</strong> ₹{form.minimumBudget || '—'}–₹{form.maximumBudget || '—'} · <strong>Deadline:</strong> {form.deadline || '—'}</p>
            <button type="button" className="portal-action" onClick={() => setPreview(false)}>Continue editing</button>
          </section>
        </div>
      )}
      </>
      )}
    </section>
  )
}
