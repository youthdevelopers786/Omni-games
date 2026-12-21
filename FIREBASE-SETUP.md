# OMNI GAMES Firebase setup (authentication milestone)

## 1. Enable providers
In Firebase Console → Authentication → Sign-in method, enable Google, GitHub and Anonymous. Email/Password must be enabled for email registration/login. Phone is optional and is not wired into this milestone's sign-in screen yet. Apple is intentionally postponed.

For GitHub, register an OAuth App. Homepage: `https://omni-games.pages.dev/`. Authorization callback URL: `https://omni-verse-net-yd.firebaseapp.com/__/auth/handler`. Paste the Client ID and Client Secret into Firebase Authentication → GitHub provider. Never commit the GitHub client secret.

## 2. Create Cloud Firestore
Firebase Console → Build → Firestore Database → Create database. Choose a region close to your users and finish creation. The sign-in page needs Firestore to check and reserve usernames.

## 3. Publish security rules
Open Firestore → Rules, replace the starter rules with the contents of `firestore.rules`, then click Publish. These rules let a signed-in user read their own profile, create their own profile and claim an unused username document; usernames cannot be edited or deleted from the client. The app reserves usernames transactionally.

## 4. Authorized domains
Authentication → Settings → Authorized domains. Ensure `omni-games.pages.dev` is listed. Add your local development hostname (for example `localhost`) if testing locally.

## 5. Player account settings
The profile page lets players update their display name and avatar, view their username/account type/join date, and send a password-reset email for email-and-password accounts. Guest account conversion and username changes are not included yet.

## 6. Important limitations in this milestone
- Phone OTP is not included in this first sign-in page; Firebase Phone Auth needs reCAPTCHA and SMS quota configuration.
- Apple sign-in is postponed as requested.
- Guest accounts are anonymous Firebase accounts. Link/upgrade flow to preserve guest progress will be added in a later milestone.
- Username changes are deliberately not exposed yet. A secure username-change flow needs a trusted backend/Cloud Function to release and reserve names safely.
- Do not put service-account credentials or GitHub client secrets in website files.


## 7. Multiplayer page
`multiplayer.html` and `multiplayer.css` are a presentation-only landing page for the upcoming multiplayer milestone. Room creation, room codes, presence and real-time gameplay are not implemented yet. We will build and secure those flows in the next development step.
