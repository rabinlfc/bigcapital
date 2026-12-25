# Gmail invoices

Finds the invoices attached to the emails of a Gmail account, to save them as
documents or discard them. It's the **Gmail Invoices** tab of the Documents page,
for the users who can create attachments. It's behind the `gmail-invoices`
front-end feature flag and needs a local AI model.

## Setup

1. In the [Google Cloud Console](https://console.cloud.google.com):
   - Enable the **Gmail API** for the project.
   - Add the `https://www.googleapis.com/auth/gmail.readonly` scope to the OAuth
     consent screen. While the app is in testing, add the Gmail accounts as test
     users. A public app needs Google's verification for this scope.
   - Create an OAuth client ID of the type **Web application**, or use the one of
     the Google sign-in. Add the address of the web app, e.g.
     `http://localhost:4000`, to its **Authorized JavaScript origins**.
2. In `packages/webapp/.env`:

   ```bash
   VITE_FEATURE_FLAGS=gmail-invoices
   VITE_GOOGLE_CLIENT_ID=<client id>.apps.googleusercontent.com
   ```

3. In the root `.env`, set the local AI model, see
   [AI assistant](./ai-assistant.md#configuration). It replaces OpenAI for the
   other AI features too. Scanned files need a vision model.

   ```bash
   LOCAL_API_KEY=<key>
   LOCAL_API_BASE_URL=http://localhost:1234/v1
   LOCAL_API_MODEL=<model id>
   ```

4. Restart the server and the web app.

## How it works

- The browser reads Gmail itself with a read-only token. The token lasts an hour
  and is kept in the memory of the page, the server never gets it.
- **Disconnect** only forgets the token, as revoking the access would disconnect
  the other apps of the same Google project too. Remove the access in the
  [Google account](https://myaccount.google.com/connections).
- PDF, PNG and JPG attachments since the selected date are sent one by one to
  `POST /api/ai/invoice-classifications`, which asks the local model what they
  are. The server doesn't save them, and refuses the request if only OpenAI is
  configured. Images under 20 KB are skipped as email signature icons.
- **New** shows the undecided invoices of the last fetch, and the files that
  couldn't be checked, e.g. a PDF with a password or one over 20 MB.
- **Already fetched** shows the rest: what an earlier fetch has found, what was
  saved or discarded, and what isn't an invoice. They can still be saved there.
- **Block sender** always leaves out the emails of that address: their files
  aren't downloaded or checked, and what was already fetched is hidden, except
  the saved ones. The **Blocked senders** tab also accepts a whole domain, which
  includes its subdomains, and unblocks them. The next fetch then finds their
  emails since the selected date.
- A fetch that was stopped or has failed is continued by the next one.
- The list and the blocked senders are in the local storage of the browser, for
  each organization. Another browser starts over, and clearing the site data
  clears them.
