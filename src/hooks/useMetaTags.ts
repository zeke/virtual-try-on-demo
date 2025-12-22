import { useEffect } from 'react'

interface MetaTagsConfig {
  title?: string
  description?: string
  ogTitle?: string
  ogDescription?: string
  ogImage?: string
  ogUrl?: string
  ogType?: string
  twitterCard?: string
  twitterTitle?: string
  twitterDescription?: string
  twitterImage?: string
}

/**
 * Custom hook to manage document meta tags
 * Best practice for client-side meta tag management in React
 */
export function useMetaTags(config: MetaTagsConfig) {
  useEffect(() => {
    // Update page title
    if (config.title) {
      document.title = config.title
    }

    // Helper to set or update meta tag
    const setMetaTag = (selector: string, content: string) => {
      let element = document.querySelector(selector)
      if (!element) {
        element = document.createElement('meta')
        const [attr, value] = selector.match(/\[(.*?)="(.*?)"\]/)?.slice(1, 3) || []
        if (attr && value) {
          element.setAttribute(attr, value)
          document.head.appendChild(element)
        }
      }
      element.setAttribute('content', content)
    }

    // Set description
    if (config.description) {
      setMetaTag('meta[name="description"]', config.description)
    }

    // Set Open Graph tags
    if (config.ogTitle) {
      setMetaTag('meta[property="og:title"]', config.ogTitle)
    }
    if (config.ogDescription) {
      setMetaTag('meta[property="og:description"]', config.ogDescription)
    }
    if (config.ogImage) {
      setMetaTag('meta[property="og:image"]', config.ogImage)
    }
    if (config.ogUrl) {
      setMetaTag('meta[property="og:url"]', config.ogUrl)
    }
    if (config.ogType) {
      setMetaTag('meta[property="og:type"]', config.ogType)
    }

    // Set Twitter tags
    if (config.twitterCard) {
      setMetaTag('meta[name="twitter:card"]', config.twitterCard)
    }
    if (config.twitterTitle) {
      setMetaTag('meta[name="twitter:title"]', config.twitterTitle)
    }
    if (config.twitterDescription) {
      setMetaTag('meta[name="twitter:description"]', config.twitterDescription)
    }
    if (config.twitterImage) {
      setMetaTag('meta[name="twitter:image"]', config.twitterImage)
    }

    // Cleanup function - restore defaults on unmount
    return () => {
      if (config.title) {
        document.title = 'Does it look good?'
      }
    }
  }, [
    config.title,
    config.description,
    config.ogTitle,
    config.ogDescription,
    config.ogImage,
    config.ogUrl,
    config.ogType,
    config.twitterCard,
    config.twitterTitle,
    config.twitterDescription,
    config.twitterImage,
  ])
}
