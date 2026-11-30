import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

export default withMermaid(
  defineConfig({
    title: 'WebLuaBridge',
    description: 'Embed a Lua 5.4 runtime in TypeScript and JavaScript — Deno, Node, Bun, and browsers',
    base: '/WebLuaBridge/',
    cleanUrls: true,
    lastUpdated: true,

    head: [
      ['link', { rel: 'icon', type: 'image/svg+xml', href: '/WebLuaBridge/favicon.svg' }]
    ],

    themeConfig: {
      logo: '/logo.svg',

      search: {
        provider: 'local'
      },

      outline: {
        level: [2, 3]
      },

      editLink: {
        pattern: 'https://github.com/Therosin/WebLuaBridge/edit/main/docs/:path',
        text: 'Edit this page on GitHub'
      },

      socialLinks: [
        { icon: 'github', link: 'https://github.com/Therosin/WebLuaBridge' }
      ],

      footer: {
        message: 'WebLuaBridge Documentation · Lua 5.4 via WebAssembly',
        copyright: 'Released under the GPL-3.0 License'
      },

      nav: [
        { text: 'Guide', link: '/guide/', activeMatch: '/guide/' },
        { text: 'Tutorials', link: '/tutorials/', activeMatch: '/tutorials/' },
        { text: 'Reference', link: '/reference/', activeMatch: '/reference/' },
        { text: 'Development', link: '/development/', activeMatch: '/development/' }
      ],

      sidebar: {
        '/guide/': [
          {
            text: 'Essentials',
            items: [
              { text: 'Introduction', link: '/guide/' },
              { text: 'Getting Started', link: '/guide/getting-started' },
              { text: 'Running Lua Code', link: '/guide/running-lua' },
              { text: 'Sharing Data & Functions', link: '/guide/sharing-data' }
            ]
          },
          {
            text: 'Isolation & Architecture',
            items: [
              { text: 'Scoped Execution', link: '/guide/scoped-execution' },
              { text: 'Event System', link: '/guide/event-system' },
              { text: 'Lifecycle Loop', link: '/guide/lifecycle' }
            ]
          },
          {
            text: 'Extending & Deploying',
            items: [
              { text: 'Exposing JS APIs', link: '/guide/exposing-js-apis' },
              { text: 'Browser & Node Bundles', link: '/guide/browser' },
              { text: 'Troubleshooting', link: '/guide/troubleshooting' }
            ]
          }
        ],

        '/tutorials/': [
          {
            text: 'Tutorials',
            items: [
              { text: 'Overview', link: '/tutorials/' },
              { text: 'Building a Plugin System', link: '/tutorials/plugin-system' },
              { text: 'Game Scripting with Lua', link: '/tutorials/game-scripting' }
            ]
          }
        ],

        '/reference/': [
          {
            text: 'Reference',
            items: [
              { text: 'Overview', link: '/reference/' },
              { text: 'API Reference', link: '/reference/api' },
              { text: 'Configuration', link: '/reference/configuration' },
              { text: 'Error Codes', link: '/reference/error-codes' },
              { text: 'Built-in Bindings', link: '/reference/built-in-bindings' },
              { text: 'Common Lua Helpers', link: '/reference/common-lua' }
            ]
          }
        ],

        '/development/': [
          {
            text: 'Development',
            items: [
              { text: 'Architecture & Contributing', link: '/development/' }
            ]
          }
        ]
      }
    },

    mermaid: {}
  })
);
