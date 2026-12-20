import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Avatar, Button, EmptyState, ErrorState, Loading } from '../components/ui'
import { CallInviteControls } from '../components/calling/CallInviteControls'
import { useAuth } from '../hooks/AuthProvider'
import { loadConversations } from '../utils/chatData'
import { userFacingError } from '../utils/userFacingError'

function PageHeading({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return <div className="page-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div></div>
}

export function CallsPage() {
  const { session } = useAuth()
  const [conversations, setConversations] = useState<Awaited<ReturnType<typeof loadConversations>>>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    let active = true
    if (!session?.user) {
      setConversations([])
      setIsLoading(false)
      return () => { active = false }
    }
    void loadConversations().then((rows) => {
      if (active) setConversations(rows)
    }).catch((caught) => {
      if (active) setError(userFacingError(caught, 'Could not load call contacts.'))
    }).finally(() => {
      if (active) setIsLoading(false)
    })
    return () => { active = false }
  }, [session?.user.id])
  const visible = conversations.filter((conversation) => {
    const name = conversation.member.display_name || conversation.member.username || ''
    return name.toLowerCase().includes(query.trim().toLowerCase())
  })
  return (
    <section className="page-stack calls-page">
      <PageHeading eyebrow="VOICE & VIDEO" title="Calls" description="Start a private call from your conversations." />
      <form className="structure-search" role="search" onSubmit={(event) => event.preventDefault()}>
        <Search size={18} aria-hidden="true" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search call contacts" placeholder="Search people" />
      </form>
      {isLoading ? <Loading label="Loading call contacts" /> : error ? <ErrorState title="Could not load calls" description={error} /> : visible.length ? (
        <div className="calls-list">
          {visible.map((conversation) => {
            const name = conversation.member.display_name || conversation.member.username
            return (
              <article className="call-row" key={conversation.id}>
                <Link className="call-row__person" to={`/chat/${conversation.id}`}>
                  <Avatar name={name} image={conversation.member.avatar_url ?? undefined} />
                  <span><strong>{name}</strong><small>@{conversation.member.username}</small></span>
                </Link>
                <CallInviteControls recipientId={conversation.member.id} peerName={name} compact hideIncomingPrompt />
              </article>
            )
          })}
        </div>
      ) : <EmptyState title="No call contacts" description="Start a conversation first, then call from here." action={<Button to="/chat" variant="outline">Open chats</Button>} />}
    </section>
  )
}
