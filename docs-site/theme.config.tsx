import React from 'react'
import { DocsThemeConfig, useConfig } from 'nextra-theme-docs'
import { useRouter } from 'next/router'

const SITE_TITLE = 'Docker, Explained'
const SITE_DESCRIPTION =
  'A practical, ground-up guide to Docker — from why containers exist to how to actually use the CLI.'

const config: DocsThemeConfig = {
  logo: (
    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
      <span style={{ fontSize: '1.25rem' }}>🐳</span>
      <span>{SITE_TITLE}</span>
    </span>
  ),
footer: {
    component: null,
  },
  sidebar: {
    defaultMenuCollapseLevel: 1,
    toggleButton: true,
  },
  toc: {
    backToTop: true,
    float: true,
  },
  search: {
    placeholder: 'Search docs…',
  },
  darkMode: true,
  nextThemes: {
    defaultTheme: 'system',
  },
  feedback: {
    content: null,
  },
  editLink: {
    component: null,
  },
  head: function useHead() {
    const { title } = useConfig()
    const router = useRouter()
    const fullTitle = title ? `${title} — ${SITE_TITLE}` : SITE_TITLE
    const url = `https://docker-explained.example.com${router.asPath}`

    return (
      <>
        <title>{fullTitle}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content={SITE_DESCRIPTION} />
        <meta name="og:title" content={fullTitle} />
        <meta name="og:description" content={SITE_DESCRIPTION} />
        <meta name="og:url" content={url} />
        <meta name="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={fullTitle} />
        <meta name="twitter:description" content={SITE_DESCRIPTION} />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </>
    )
  },
  navigation: {
    prev: true,
    next: true,
  },
  color: {
    hue: 200,
    saturation: 90,
  },
}

export default config
