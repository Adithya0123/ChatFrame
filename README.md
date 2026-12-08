# Chatframe

A zero-build, installable Progressive Web App (PWA) for chatting directly from your browser with **Anthropic Claude**, **OpenAI ChatGPT**, or any **OpenAI-compatible custom endpoint** (Groq, Together AI, OpenRouter, Ollama, etc.).

## Features

- **Multi-Provider Support**: Switch between Claude, ChatGPT, and Custom OpenAI-compatible APIs with dynamic provider accent themes.
- **Direct Browser-to-Provider Calls**: API keys are sent directly from your browser to the chosen AI provider.
- **Client-Side Key Encryption**: Optional API key saving encrypts credentials in the browser using Web Crypto (`PBKDF2` + `AES-GCM`) before storing them in Cloud Firestore.
- **Firebase Authentication & Chat History**: Email/password, password reset, and Google sign-in, with per-provider session history stored in Firestore.
- **Customizable Responses**: Configure response format instructions, tone, and length before starting a conversation.
- **Dark & Light Modes + Responsive Mobile PWA**: Offline-capable service worker, installable manifest, and mobile-optimized settings drawer.

## Project Structure

```text
ChatFrame/
├── index.html                  # App shell & semantic markup
├── manifest.json               # PWA manifest
├── service-worker.js           # Offline asset caching
├── assets/
│   └── icons/                  # App & favicon icons
└── src/
    ├── styles/
    │   ├── base.css            # Theme tokens (dark/light), reset, keyframes
    │   ├── layout.css          # Header, sidebar, chat area, message composer
    │   ├── components.css      # Splash, auth card, dropdowns, modals, history drawer
    │   └── responsive.css      # Tablet & mobile layout + bottom navigation
    └── js/
        ├── main.js             # Entry point, SW registration, DOM event bindings
        ├── state.js            # Shared state, provider metadata, UI helpers
        ├── theme.js            # Color mode & provider accent theme switching
        ├── crypto.js           # Web Crypto PBKDF2 + AES-GCM encryption helpers
        ├── firebase.js         # Firebase Auth & Firestore persistence
        ├── api.js              # Provider model discovery & chat completion calls
        ├── chat.js             # Conversation lifecycle, markdown rendering, prompts
        ├── markdown.js         # Lightweight markdown-to-HTML parser (sanitized via DOMPurify)
        ├── auth.js             # Auth UI, saved keys, user dropdown, account deletion
        ├── history.js          # History drawer rendering & session restoration
        ├── help.js             # Help modal FAQ accordion & search filter
        └── mobile.js           # Mobile navigation, back-button state, touch guards
```

## Running Locally

Because the app uses native ES modules (`type="module"`) and a Service Worker, serve the directory over HTTP rather than opening `index.html` via `file://`:

```bash
# Python 3
python -m http.server 8080

# Or Node.js
npx serve .
```

Then open `http://localhost:8080` in your browser.

## Firestore Security Rules

Ensure your Firebase project's Firestore rules restrict user data to the authenticated owner:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
