import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, ExternalLink, GraduationCap, HeartHandshake, MapPin, Plus, ShieldCheck, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, EmptyState, Input, Loading } from '../components/ui'
import { useAuth } from '../hooks/AuthProvider'
import { supabase } from '../utils/supabase'
import { userFacingError } from '../utils/userFacingError'

type ResourceKind = 'event' | 'job' | 'education' | 'business' | 'help'
type ResourceStatus = 'pending' | 'published' | 'rejected' | 'closed'
type CommunityResource = {
  id: string
  user_id: string
  kind: ResourceKind
  title: string
  description: string
  city: string
  location_text: string
  organization: string
  external_url: string
  starts_at: string | null
  status: ResourceStatus
  created_at: string
}
const categories: Array<{ value: ResourceKind | 'all'; label: string; icon: typeof CalendarDays }> = [
  { value: 'all', label: 'All', icon: ShieldCheck },
  { value: 'event', label: 'Events', icon: CalendarDays },
  { value: 'job', label: 'Jobs', icon: BriefcaseBusiness },
  { value: 'education', label: 'Education', icon: GraduationCap },
  { value: 'business', label: 'Businesses', icon: Store },
  { value: 'help', label: 'Community help', icon: HeartHandshake },
]
const kindLabels: Record<ResourceKind, string> = {
  event: 'Community event',
  job: 'Job opportunity',
  education: 'Education & scholarship',
  business: 'Community business',
  help: 'Help request',
}
function formatDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
function ResourceIcon({ kind }: { kind: ResourceKind }) {
  const Icon = categories.find((item) => item.value === kind)?.icon ?? ShieldCheck
  return <span className="community-group-card__icon"><Icon size={19} /></span>
}

export function CommunityHubPage() {
  const { session } = useAuth()
  const [resources, setResources] = useState<CommunityResource[]>([])
  const [category, setCategory] = useState<ResourceKind | 'all'>('all')
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [kind, setKind] = useState<ResourceKind>('event')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [city, setCity] = useState('')
  const [locationText, setLocationText] = useState('')
  const [organization, setOrganization] = useState('')
  const [externalUrl, setExternalUrl] = useState('')
  const [startsAt, setStartsAt] = useState('')

  async function loadResources() {
    if (!session?.user.id) {
      setResources([])
      setIsAdmin(false)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data: roleData, error: roleError } = await supabase.from('profiles').select('is_admin').eq('id', session.user.id).maybeSingle()
      if (roleError) throw roleError
      setIsAdmin(roleData?.is_admin === true)
      const { data, error: loadError } = await supabase
        .from('community_resources')
        .select('id,user_id,kind,title,description,city,location_text,organization,external_url,starts_at,status,created_at')
        .order('created_at', { ascending: false })
        .limit(100)
      if (loadError) throw loadError
      setResources((data ?? []) as CommunityResource[])
    } catch (caught) {
      setError(userFacingError(caught, 'Could not load community resources.'))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { void loadResources() }, [session?.user.id])

  async function submitResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session?.user.id || isSaving) return
    setIsSaving(true)
    setError('')
    setSuccess('')
    try {
      const { error: insertError } = await supabase.from('community_resources').insert({
        user_id: session.user.id,
        kind,
        title: title.trim(),
        description: description.trim(),
        city: city.trim(),
        location_text: locationText.trim(),
        organization: organization.trim(),
        external_url: externalUrl.trim(),
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      })
      if (insertError) throw insertError
      setTitle('')
      setDescription('')
      setCity('')
      setLocationText('')
      setOrganization('')
      setExternalUrl('')
      setStartsAt('')
      setShowForm(false)
      setSuccess('Submitted. A community moderator will review it before it appears publicly.')
      await loadResources()
    } catch (caught) {
      setError(userFacingError(caught, 'Could not submit this resource. Please try again.'))
    } finally {
      setIsSaving(false)
    }
  }

  async function moderate(resourceId: string, nextStatus: 'published' | 'rejected') {
    if (!session?.user.id || !isAdmin) return
    setError('')
    try {
      const { error: updateError } = await supabase.from('community_resources').update({
        status: nextStatus,
        reviewed_by: session.user.id,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq('id', resourceId)
      if (updateError) throw updateError
      await loadResources()
    } catch (caught) {
      setError(userFacingError(caught, 'Could not update this submission.'))
    }
  }

  const visibleResources = resources.filter((resource) =>
    (category === 'all' || resource.kind === category)
    && (resource.status === 'published' || (isAdmin && resource.status === 'pending') || resource.user_id === session?.user.id)
  )
  const publishedCount = resources.filter((resource) => resource.status === 'published').length
  const pendingCount = resources.filter((resource) => resource.status === 'pending' && isAdmin).length

  return <section className="page-stack page-stack--narrow">
    <Button to="/community" variant="quiet"><ArrowLeft size={16} />Community</Button>
    <div className="page-heading">
      <div><span className="eyebrow">MORE THAN A SOCIAL FEED</span><h1>Community hub</h1><p>Find opportunities, meetups, local businesses and ways to support one another.</p></div>
      <Button onClick={() => { setError(''); setSuccess(''); setShowForm((current) => !current) }}><Plus size={16} />Share a resource</Button>
    </div>

    <Button to="/connect" variant="outline">Member directory <ArrowRight size={16} /></Button>
    <div className="settings-group">
      <div className="section-heading"><div><span className="eyebrow">THE COMMUNITY BOARD</span><h2>Discover and contribute</h2></div><span className="micro-note">{publishedCount} published</span></div>
      <p className="micro-note">Member submissions are reviewed before they become visible to everyone. Never post passwords, bank details, identity documents or another person's private information.</p>
      <div className="theme-control__choices" role="group" aria-label="Filter community resources">
        {categories.map((item) => {
          const Icon = item.icon
          return <button key={item.value} type="button" className={category === item.value ? 'is-active' : ''} onClick={() => setCategory(item.value)}><Icon size={15} />{item.label}</button>
        })}
      </div>
    </div>

    {showForm && <section className="settings-group">
      <h2>Share with the community</h2>
      <form className="form-stack" onSubmit={submitResource}>
        <label className="field"><span className="field__label">What are you sharing?</span><select className="field__control" value={kind} onChange={(event) => setKind(event.target.value as ResourceKind)}><option value="event">Community event</option><option value="job">Job opportunity</option><option value="education">Education or scholarship</option><option value="business">Community business</option><option value="help">Community help request</option></select></label>
        <Input label="Title" value={title} onChange={(event) => setTitle(event.target.value)} minLength={4} maxLength={120} placeholder="Give it a clear title" required />
        <label className="field"><span className="field__label">Details</span><textarea className="field__control field__textarea" value={description} onChange={(event) => setDescription(event.target.value)} minLength={20} maxLength={2500} rows={5} placeholder="Share useful details. Do not include private or sensitive personal information." required /></label>
        <Input label="City / district" value={city} onChange={(event) => setCity(event.target.value)} maxLength={120} placeholder="e.g. Nashik" />
        <Input label="Venue / address (optional)" value={locationText} onChange={(event) => setLocationText(event.target.value)} maxLength={240} placeholder="Public venue only" />
        <Input label="Organization / business (optional)" value={organization} onChange={(event) => setOrganization(event.target.value)} maxLength={160} />
        {kind === 'event' && <label className="field"><span className="field__label">Event date and time</span><input className="field__control" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>}
        <Input label="Public website / application link (optional)" value={externalUrl} onChange={(event) => setExternalUrl(event.target.value)} type="url" placeholder="https://…" />
        <p className="micro-note">Your submission starts as pending and will be published only after moderator review.</p>
        {error && <p className="field__error" role="alert">{error}</p>}
        <div className="dialog-copy__actions"><Button type="button" variant="quiet" onClick={() => setShowForm(false)} disabled={isSaving}>Cancel</Button><Button type="submit" disabled={isSaving}>{isSaving ? 'Submitting…' : 'Submit for review'} <ArrowRight size={16} /></Button></div>
      </form>
    </section>}

    {error && !showForm && <p className="field__error" role="alert">{error}</p>}
    {success && <p className="micro-note" role="status">{success}</p>}
    {isLoading ? <Loading label="Loading community resources…" /> : visibleResources.length === 0 ? <EmptyState title="Nothing here yet" description="Be the first to share a useful community event, opportunity, business or help request." action={<Button onClick={() => setShowForm(true)}>Share a resource <Plus size={16} /></Button>} /> : <div className="community-groups-list">
      {visibleResources.map((resource) => <article className="community-group-card" key={resource.id}>
        <ResourceIcon kind={resource.kind} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="eyebrow">{kindLabels[resource.kind]}{resource.status !== 'published' ? ` · ${resource.status}` : ''}</div>
          <strong>{resource.title}</strong>
          <p>{resource.description}</p>
          {(resource.city || resource.location_text) && <small><MapPin size={13} /> {[resource.location_text, resource.city].filter(Boolean).join(' · ')}</small>}
          {resource.organization && <small>{resource.organization}</small>}
          {resource.starts_at && <small>{formatDate(resource.starts_at)}</small>}
          {resource.external_url && <small><a href={resource.external_url} target="_blank" rel="noopener noreferrer">Open link <ExternalLink size={13} /></a></small>}
          <small>Shared {formatDate(resource.created_at)}</small>
          {isAdmin && resource.status === 'pending' && <div className="dialog-copy__actions"><Button  onClick={() => void moderate(resource.id, 'published')}>Approve</Button><Button variant="quiet" onClick={() => void moderate(resource.id, 'rejected')}>Reject</Button></div>}
        </div>
      </article>)}
    </div>}
    <p className="micro-note"><ShieldCheck size={14} /> Please follow our <Link className="text-link" to="/community-guidelines">Community Guidelines</Link> when sharing resources.</p>
    {isAdmin && pendingCount > 0 && <p className="micro-note"><ShieldCheck size={14} /> {pendingCount} submission(s) awaiting moderation.</p>}
  </section>
}
