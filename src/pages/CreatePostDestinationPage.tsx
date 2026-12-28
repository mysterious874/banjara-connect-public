import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/create-hub.css'
import { Check, Globe, Users, Send, X, ImagePlus, Sparkles } from 'lucide-react'
import { Avatar, Button, Loading } from '../components/ui'
import { useAuth } from '../hooks/AuthProvider'
import { supabase } from '../utils/supabase'
import { deletePostMedia, uploadPostMedia, validatePostMedia } from '../utils/mediaData'
import { userFacingError } from '../utils/userFacingError'

type Community = { id: string; name: string }

export default function CreatePostPage() {
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState('')

  useEffect(() => {
    if (!mediaFile || (!mediaFile.type.startsWith('image/') && !mediaFile.type.startsWith('video/'))) {
      setMediaPreviewUrl('')
      return
    }
    const url = URL.createObjectURL(mediaFile)
    setMediaPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [mediaFile])
  const [groups, setGroups] = useState<Community[]>([])
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([])
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [sharePublic, setSharePublic] = useState(true)
  const [shareCommunity, setShareCommunity] = useState(false)
  const [communityPickerOpen, setCommunityPickerOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!session?.user) {
      setGroups([])
      setGroupsLoading(false)
      return () => { active = false }
    }
    void (async () => {
      try {
        const { data: memberships, error: membershipError } = await supabase
          .from('community_group_members').select('group_id').eq('user_id', session.user.id)
        if (membershipError) throw membershipError
        const ids = (memberships ?? []).map((row) => row.group_id)
        if (!ids.length) {
          if (active) setGroups([])
          return
        }
        const { data, error: groupError } = await supabase
          .from('community_groups').select('id,name').in('id', ids).order('name')
        if (groupError) throw groupError
        if (active) setGroups((data ?? []) as Community[])
      } catch (caught) {
        if (active) setError(userFacingError(caught, 'Could not load your communities.'))
      } finally {
        if (active) setGroupsLoading(false)
      }
    })()
    return () => { active = false }
  }, [session?.user.id])

  function handleMediaChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    setError('')
    if (!file) { setMediaFile(null); return }
    try {
      validatePostMedia(file)
      setMediaFile(file)
    } catch (caught) {
      event.target.value = ''
      setMediaFile(null)
      setError(userFacingError(caught, 'This media file could not be selected.'))
    }
  }

  function toggleCommunityDestination(enabled: boolean) {
    setShareCommunity(enabled)
    if (enabled) setCommunityPickerOpen(true)
  }

  function toggleGroup(id: string) {
    setSelectedGroupIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session?.user) { setError('Sign in before creating a post.'); return }
    if (!sharePublic && !shareCommunity) { setError('Choose at least one sharing destination.'); return }
    if (shareCommunity && !selectedGroupIds.length) { setCommunityPickerOpen(true); setError('Select at least one community group.'); return }
    if (!text.trim() && !mediaFile) { setError('Add some text or choose a photo/video.'); return }

    setIsSaving(true)
    setError('')
    const destinations: Array<{ group_id: string | null }> = [
      ...(sharePublic ? [{ group_id: null }] : []),
      ...(shareCommunity ? selectedGroupIds.map((group_id) => ({ group_id })) : []),
    ]
    const createdIds: string[] = []
    const uploadedPaths: string[] = []
    try {
      // The current schema stores one destination per post row. Create one row for
      // the public feed and one for each selected group, reusing the same content.
      let sharedMedia: Awaited<ReturnType<typeof uploadPostMedia>> | null = null
      for (const destination of destinations) {
        const { data, error: insertError } = await supabase.from('posts').insert({
          user_id: session.user.id,
          group_id: destination.group_id,
          content: text.trim(),
          media_urls: sharedMedia ? [sharedMedia.path] : [],
          media_type: sharedMedia?.type ?? (mediaFile?.type.startsWith('video/') ? 'video' : mediaFile ? 'image' : null),
        }).select('id').single()
        if (insertError) throw insertError
        createdIds.push(data.id)

        // Upload the selected file once, then reuse its storage path for every
        // destination row. Re-uploading the same video for each group made
        // multi-destination publishing fragile on mobile connections.
        if (mediaFile && !sharedMedia) {
          sharedMedia = await uploadPostMedia(mediaFile, session.user.id, data.id)
          uploadedPaths.push(sharedMedia.path)
          const { error: updateError } = await supabase.from('posts')
            .update({ media_urls: [sharedMedia.path], media_type: sharedMedia.type })
            .eq('id', data.id).eq('user_id', session.user.id)
          if (updateError) throw updateError
        }
      }
      navigate(`/posts/${createdIds[0]}`, { replace: true })
    } catch (caught) {
      if (uploadedPaths.length) await deletePostMedia(uploadedPaths).catch(() => undefined)
      if (createdIds.length) await supabase.from('posts').delete().in('id', createdIds).eq('user_id', session.user.id)
      setError(userFacingError(caught, 'Could not publish to all selected destinations. Please try again.'))
    } finally {
      setIsSaving(false)
    }
  }

  return <section className="page-stack page-stack--narrow create-hub">
    <header className="create-hub__top">
      <div className="create-hub__heading">
        <span className="eyebrow">YOUR SPACE TO EXPRESS</span>
        <h1>Let’s create<br /><em>something meaningful.</em></h1>
        <p>Share a thought, a moment or a memory with your people.</p>
      </div>
      <div className="create-hub__art" aria-hidden="true">
        <span className="create-hub__art-orbit create-hub__art-orbit--one" />
        <span className="create-hub__art-orbit create-hub__art-orbit--two" />
        <span className="create-hub__art-sun" />
        <span className="create-hub__art-spark">✦</span>
        <ImagePlus size={39} strokeWidth={1.5} />
      </div>
    </header>

    <form className="create-hub__form" onSubmit={submit}>
      <section className="create-hub__upload">
        <div className="create-hub__section-title">
          <span className="create-hub__step">01</span>
          <div><h2>Add your moment</h2><p>Photos and videos bring your story to life.</p></div>
        </div>
        <label className="create-hub__dropzone" htmlFor="post-media">
          {mediaPreviewUrl && mediaFile?.type.startsWith('image/') ? <img className="create-hub__media-preview" src={mediaPreviewUrl} alt="Selected post preview" /> : mediaPreviewUrl && mediaFile?.type.startsWith('video/') ? <video className="create-hub__media-preview" src={mediaPreviewUrl} controls playsInline /> : <span className="create-hub__upload-icon"><ImagePlus size={30} /></span>}
          <strong>{mediaFile ? 'Change your photo or video' : 'Choose a photo or video'}</strong>
          <span>{mediaFile ? mediaFile.name : 'Tap here to browse your gallery'}</span>
          <small>JPG, PNG, WEBP, GIF, MP4, WebM or MOV · max 50 MB</small>
        </label>
        <input id="post-media" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={handleMediaChange} />
        {mediaFile && <button type="button" className="create-hub__remove-media" onClick={() => setMediaFile(null)}><X size={15} /> Remove media</button>}
      </section>

      <section className="create-hub__write">
        <div className="create-hub__section-title">
          <span className="create-hub__step">02</span>
          <div><h2>Tell your story</h2><p>What would you like everyone to know?</p></div>
        </div>
        <div className="create-hub__author">
          <Avatar name={profile?.display_name || profile?.username || 'Your profile'} image={profile?.avatar_url ?? undefined} />
          <div><strong>{profile?.display_name || profile?.username || 'Your profile'}</strong><span>Creating a new post</span></div>
        </div>
        <label className="visually-hidden" htmlFor="post-text">Write your post</label>
        <textarea id="post-text" value={text} onChange={(event) => setText(event.target.value)} placeholder="Start with a thought, a feeling, or a little story…" maxLength={500} />
        <div className="create-hub__write-footer"><span>Keep it real. Keep it you.</span><span>{text.length}/500</span></div>
      </section>

      <section className="create-hub__destinations">
        <div className="create-hub__section-title">
          <span className="create-hub__step">03</span>
          <div><h2>Where should it go?</h2><p>Choose who gets to see your post.</p></div>
        </div>
        <div className="create-hub__destination-grid">
          <label className={`create-hub__destination${sharePublic ? ' is-selected' : ''}`}>
            <input type="checkbox" checked={sharePublic} onChange={(event) => setSharePublic(event.target.checked)} />
            <span className="create-hub__destination-icon"><Globe size={22} /></span>
            <span className="create-hub__destination-copy"><strong>Public</strong><small>Share with everyone</small></span>
            <span className="create-hub__check"><Check size={15} /></span>
          </label>
          <label className={`create-hub__destination${shareCommunity ? ' is-selected' : ''}`}>
            <input type="checkbox" checked={shareCommunity} onChange={(event) => toggleCommunityDestination(event.target.checked)} />
            <span className="create-hub__destination-icon"><Users size={22} /></span>
            <span className="create-hub__destination-copy"><strong>Community</strong><small>{selectedGroupIds.length ? `${selectedGroupIds.length} groups selected` : 'Share with your groups'}</small></span>
            <span className="create-hub__check"><Check size={15} /></span>
          </label>
        </div>
        {shareCommunity && <button type="button" className="create-hub__group-picker" onClick={() => setCommunityPickerOpen(true)}><Users size={17} /><span>Select community groups</span><strong>{selectedGroupIds.length}</strong><span aria-hidden="true">›</span></button>}
      </section>

      {error && <p className="field__error" role="alert">{error}</p>}
      <div className="create-hub__publish">
        <div><Sparkles size={17} /><span>Ready when you are.</span></div>
        <Button type="submit" disabled={(!text.trim() && !mediaFile) || isSaving || groupsLoading}>{isSaving ? 'Publishing…' : 'Share your post'} {!isSaving && <Send size={17} />}</Button>
      </div>
    </form>

    {communityPickerOpen && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommunityPickerOpen(false) }} className="create-hub__modal-backdrop">
      <section role="dialog" aria-modal="true" aria-labelledby="community-picker-title" className="create-post-box create-hub__modal">
        <div className="create-hub__modal-head">
          <div><span className="eyebrow">YOUR CIRCLES</span><h2 id="community-picker-title">Choose communities</h2><p className="micro-note">Select every group that should receive this post.</p></div>
          <button type="button" aria-label="Close community picker" className="button button--outline button--icon" onClick={() => setCommunityPickerOpen(false)}><X size={18} /></button>
        </div>
        {groupsLoading ? <Loading label="Loading your communities" /> : groups.length ? <div className="create-hub__group-list">{groups.map((group) => <label key={group.id} className="create-hub__group-row">
          <input type="checkbox" checked={selectedGroupIds.includes(group.id)} onChange={() => toggleGroup(group.id)} />
          <span>{group.name}</span>
          {selectedGroupIds.includes(group.id) && <Check size={18} />}
        </label>)}</div> : <p className="micro-note">You have not joined any community groups yet.</p>}
        <div className="create-hub__modal-footer"><span>{selectedGroupIds.length} selected</span><Button type="button" onClick={() => { setCommunityPickerOpen(false); if (selectedGroupIds.length) setError('') }}>Done</Button></div>
      </section>
    </div>}
  </section>
}
}
