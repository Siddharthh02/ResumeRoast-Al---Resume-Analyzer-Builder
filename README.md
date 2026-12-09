# ResumeRoast AI — Resume Analyzer & Builder

ResumeRoast AI analyzes a resume against a target role and optional job description, provides ATS-oriented feedback, and helps users improve resume wording and structure.

## Requirements

- Node.js 20 or newer
- MongoDB database (optional for analysis, required for saved resume history)
- Groq API key (required for AI-enhanced analysis)
- Google OAuth 2.0 Web client ID (required for Google sign-in)

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values. Do not commit `.env`.

3. Generate a strong session secret:

   ```bash
   openssl rand -base64 48
   ```

   Put the generated value in `SESSION_SECRET`. The application refuses to create sessions when this secret is shorter than 32 characters.

4. Configure Google OAuth:
   - Create a Google OAuth 2.0 Client ID of type **Web application**.
   - Add your local origin (for example, `http://localhost:3000`) to **Authorized JavaScript origins**.
   - Put the client ID in `GOOGLE_CLIENT_ID`.

5. Start the server:

   ```bash
   npm start
   ```

6. Open `http://localhost:3000`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | Yes for sign-in | Random secret of at least 32 characters used to sign HttpOnly session cookies. |
| `GOOGLE_CLIENT_ID` | Yes for Google sign-in | Google OAuth Web client ID; verified on the server. |
| `GROQ_API_KEY` | Yes for AI-enhanced analysis | Server-side Groq API key. Never expose it in browser code. |
| `MONGODB_URI` | For saved history | MongoDB connection string. |
| `NODE_ENV` | Recommended | Set to `production` in production so session cookies are Secure. |
| `ENABLE_DEMO_LOGIN` | No | Defaults to disabled. Set to `true` only for temporary demo/testing environments. |
| `PORT` | No | Server port; defaults to `3000`. |

For production, configure these values in your hosting provider's environment/secrets settings rather than uploading a `.env` file. Use a new, unique `SESSION_SECRET` in production. Rotating it invalidates all existing sessions.

## Authentication and resume-history security

- Google ID tokens are verified by the server, including the verified-email claim.
- The server issues a signed, HttpOnly, SameSite=Lax session cookie; user identity is not trusted from browser local storage or request-body email fields.
- Resume save, list, and delete operations derive the account email from the verified session.
- Delete operations match both the resume ID and the signed-in user's email.
- AI analysis and PDF extraction endpoints require a valid session.
- PDF uploads are limited to 8 MB, checked for PDF signature, and extracted text is limited to 20,000 characters.
- State-changing API requests reject cross-origin browser requests.

Existing records saved under an old demo email are not automatically reassigned to a new demo session. Real Google users continue to see records associated with their verified Google email.

## Demo sign-in

Demo sign-in is disabled by default. To enable it temporarily for a test deployment, set `ENABLE_DEMO_LOGIN=true` and configure `SESSION_SECRET`. Each demo sign-in receives a separate temporary identity. Do not enable demo sign-in on a production deployment containing real user data.

## Checks

Run the server syntax check:

```bash
npm test
```

This check validates JavaScript syntax only; it does not replace end-to-end tests of Google OAuth, Groq, MongoDB, or deployment configuration.
