import { useEffect } from 'react'

const SITE_URL = 'https://adossagadao.vercel.app'

function setMeta(selector, create, value) {
  let element = document.head.querySelector(selector)
  if (!element) {
    element = create()
    document.head.appendChild(element)
  }
  element.setAttribute(value.attr, value.content)
}

/**
 * Titre, description et indexation de la page.
 * `noindex` demande aux moteurs de recherche de ne pas lister la page (admin, connexion, inscription).
 */
export function usePageTitle(title, description, { noindex = false } = {}) {
  useEffect(() => {
    document.title = title ? `${title} · ADOSSA-GADAO` : 'ADOSSA-GADAO · Fête traditionnelle Tem'
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description)

    const path = window.location.pathname === '/' ? '/' : window.location.pathname.replace(/\/$/, '')
    setMeta('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), { attr: 'href', content: `${SITE_URL}${path}` })
    setMeta('meta[property="og:url"]', () => { const m = document.createElement('meta'); m.setAttribute('property', 'og:url'); return m }, { attr: 'content', content: `${SITE_URL}${path}` })
    if (title) setMeta('meta[property="og:title"]', () => { const m = document.createElement('meta'); m.setAttribute('property', 'og:title'); return m }, { attr: 'content', content: `${title} · ADOSSA-GADAO` })

    const robots = document.head.querySelector('meta[name="robots"]')
    if (noindex) {
      if (robots) robots.setAttribute('content', 'noindex, nofollow')
      else {
        const m = document.createElement('meta')
        m.name = 'robots'
        m.content = 'noindex, nofollow'
        document.head.appendChild(m)
      }
    } else robots?.remove()
  }, [title, description, noindex])
}
