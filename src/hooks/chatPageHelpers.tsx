import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export function renderChatMessageContent(content: string) {
  return content.split('\n').map((line, index, lines) => {
    const postMatch = line.trim().match(/^\/posts\/([0-9a-f-]+)$/i)
    const storyMatch = line.trim().match(/^\/stories(?:\?story=([0-9a-f-]+))?$/i)
    const contentNode = postMatch
      ? <Link className="chat-shared-link" to={`/posts/${postMatch[1]}`}>Open shared post</Link>
      : storyMatch
        ? <Link className="chat-shared-link" to={storyMatch[1] ? `/stories?story=${storyMatch[1]}` : '/stories'}>Open shared story</Link>
        : line
    return <span key={`chat-line-${index}`}>{contentNode}{index < lines.length - 1 && <br />}</span>
  })
}

export function useChatKeyboardViewportLock() {
  useEffect(() => {
    if (window.innerWidth > 799) return
    const root = document.documentElement
    const body = document.body
    const viewport = window.visualViewport
    let keyboardWasOpen = false

    const getKeyboardInset = () => {
      if (!viewport) return 0
      return Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    }

    const isKeyboardOpen = () => {
      const active = document.activeElement
      const editing = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement
      return Boolean(viewport && (getKeyboardInset() > 80 || (editing && viewport.height < window.innerHeight - 80)))
    }

    const scrollMessagesToBottom = () => {
      const messages = document.querySelector('.chat-messages') as HTMLElement | null
      if (!messages) return
      messages.scrollTop = Math.max(0, messages.scrollHeight - messages.clientHeight)
    }

    const apply = () => {
      const chat = document.querySelector('.chat-screen') as HTMLElement | null
      const composer = document.querySelector('.chat-compose-area') as HTMLElement | null
      if (!chat) return

      const activeElement = document.activeElement
      const composerElement = document.querySelector('.chat-compose-area') as HTMLElement | null
      const activeIsChatComposer = Boolean(composerElement && activeElement instanceof HTMLElement && composerElement.contains(activeElement))
      const activeIsGroupMemberSearch = Boolean(activeElement instanceof HTMLElement && activeElement.closest('.community-group-members-panel'))
      const keyboardOpen = isKeyboardOpen()

      // The chat composer must only react to the chat message input. Group-member
      // search is a separate modal input and must never pull the composer above
      // its keyboard or move the chat viewport.
      if (keyboardOpen && activeIsGroupMemberSearch && viewport) {
        const keyboardInset = Math.min(
          Math.max(0, getKeyboardInset()),
          Math.max(0, window.innerHeight - 250),
        )
        const visibleHeight = Math.max(250, viewport.height)
        document.querySelectorAll('.modal-backdrop:has(.community-group-members-panel)').forEach((element) => {
          const backdrop = element as HTMLElement
          backdrop.style.setProperty('height', String(visibleHeight) + 'px', 'important')
          backdrop.style.setProperty('bottom', String(keyboardInset) + 'px', 'important')
          backdrop.style.setProperty('top', '0px', 'important')
          backdrop.style.setProperty('padding', '10px 12px', 'important')
          backdrop.style.setProperty('align-items', 'flex-end', 'important')
        })
        chat.style.removeProperty('position')
        chat.style.removeProperty('top')
        chat.style.removeProperty('right')
        chat.style.removeProperty('bottom')
        chat.style.removeProperty('left')
        chat.style.removeProperty('width')
        chat.style.removeProperty('--chat-viewport-offset')
        chat.style.removeProperty('transform')
        chat.style.removeProperty('height')
        chat.style.removeProperty('max-height')
        if (composer) {
          composer.style.removeProperty('bottom')
          composer.style.removeProperty('position')
          composer.style.removeProperty('z-index')
        }
        keyboardWasOpen = false
        root.style.setProperty('overflow', 'hidden')
        body.style.setProperty('overflow', 'hidden')
        return
      }

      document.querySelectorAll('.modal-backdrop:has(.community-group-members-panel)').forEach((element) => {
        const backdrop = element as HTMLElement
        backdrop.style.removeProperty('height')
        backdrop.style.removeProperty('bottom')
        backdrop.style.removeProperty('top')
        backdrop.style.removeProperty('padding')
        backdrop.style.removeProperty('align-items')
      })

      if (keyboardOpen && activeIsChatComposer && viewport) {
        const rawKeyboardInset = getKeyboardInset()
        // Ignore transient visualViewport values during keyboard animation.
        if (viewport.height < 250) return
        const keyboardInset = Math.min(
          Math.max(0, rawKeyboardInset),
          Math.max(0, window.innerHeight - 250),
        )
        const visibleHeight = Math.max(250, viewport.height)

        // Keep the whole chat viewport locked to the visual viewport while
        // Android resizes/pans the page for the keyboard. This prevents the
        // header and message bubbles from being dragged upward when the composer
        // receives focus.
        chat.style.setProperty('position', 'fixed', 'important')
        chat.style.setProperty('top', `${Math.max(0, viewport.offsetTop)}px`, 'important')
        chat.style.setProperty('right', '0px', 'important')
        chat.style.setProperty('bottom', 'auto', 'important')
        chat.style.setProperty('left', '0px', 'important')
        chat.style.setProperty('width', '100%', 'important')
        chat.style.setProperty('--chat-viewport-offset', '0px')
        chat.style.setProperty('transform', 'none', 'important')
        chat.style.setProperty('height', `${visibleHeight}px`, 'important')
        chat.style.setProperty('max-height', `${visibleHeight}px`, 'important')

        if (composer) {
          composer.style.setProperty('bottom', `${keyboardInset}px`, 'important')
          composer.style.setProperty('position', 'fixed', 'important')
          composer.style.setProperty('z-index', '99999', 'important')
        }

        root.style.setProperty('overflow', 'hidden')
        body.style.setProperty('overflow', 'hidden')

        const justOpened = !keyboardWasOpen
        keyboardWasOpen = true
        window.requestAnimationFrame(() => {
          window.scrollTo(0, 0)
          if (justOpened) {
            scrollMessagesToBottom()
            window.requestAnimationFrame(scrollMessagesToBottom)
          }
        })
      } else {
        keyboardWasOpen = false
        chat.style.removeProperty('position')
        chat.style.removeProperty('top')
        chat.style.removeProperty('right')
        chat.style.removeProperty('bottom')
        chat.style.removeProperty('left')
        chat.style.removeProperty('width')
        chat.style.removeProperty('--chat-viewport-offset')
        chat.style.removeProperty('transform')
        chat.style.removeProperty('height')
        chat.style.removeProperty('max-height')

        if (composer) {
          composer.style.removeProperty('bottom')
          composer.style.removeProperty('position')
          composer.style.removeProperty('z-index')
        }

        root.style.removeProperty('overflow')
        body.style.removeProperty('overflow')
      }
    }

    const onFocus = () => {
      window.setTimeout(apply, 0)
      window.setTimeout(apply, 80)
      window.setTimeout(apply, 220)
      window.setTimeout(apply, 450)
      window.setTimeout(settleLatestMessage, 500)
    }
    const onBlur = () => window.setTimeout(apply, 120)

    const settleLatestMessage = () => {
      if (!isKeyboardOpen()) return
      window.requestAnimationFrame(() => {
        scrollMessagesToBottom()
        window.setTimeout(scrollMessagesToBottom, 60)
        window.setTimeout(scrollMessagesToBottom, 180)
        window.setTimeout(scrollMessagesToBottom, 350)
      })
    }

    viewport?.addEventListener('resize', apply)
    viewport?.addEventListener('scroll', apply)
    document.addEventListener('input', settleLatestMessage)
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onBlur)
    apply()

    return () => {
      viewport?.removeEventListener('resize', apply)
      viewport?.removeEventListener('scroll', apply)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onBlur)
      document.removeEventListener('input', settleLatestMessage)
      root.style.removeProperty('overflow')
      body.style.removeProperty('overflow')
      const chat = document.querySelector('.chat-screen') as HTMLElement | null
      const composer = document.querySelector('.chat-compose-area') as HTMLElement | null
      chat?.style.removeProperty('top')
      chat?.style.removeProperty('left')
      chat?.style.removeProperty('--chat-viewport-offset')
      chat?.style.removeProperty('transform')
      chat?.style.removeProperty('height')
      chat?.style.removeProperty('max-height')
      composer?.style.removeProperty('bottom')
      composer?.style.removeProperty('position')
      composer?.style.removeProperty('z-index')
    }
  }, [])
}
