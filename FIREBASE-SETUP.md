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
`multiplayer.html` provides authenticated room creation and joining. `online-chess.html` runs the live chess room, with Firestore listeners and transactions syncing moves between players. See section 8 for the MVP security limitations.

## 8. First real-time multiplayer release (Spark plan)
- `multiplayer.html` lets an authenticated player create a private Chess room or join one with a six-character code.
- `online-chess.html` is the live room board. Firestore `onSnapshot` streams room updates to both browsers, and Firestore transactions prevent two moves from overwriting each other.
- Before using this release, publish the updated `firestore.rules` file in Firebase Console → Firestore Database → Rules.
- Multiplayer rooms are stored in `multiplayerRooms/{ROOMCODE}`. The host plays White and the joining player plays Black. Both users must have an existing `users/{uid}` profile.
- This first Spark-compatible version validates legal moves in the browser and restricts room membership and fields with Firestore rules. It is a playable MVP, not cheat-proof: a modified browser could submit an invalid FEN or move history. Do not use it for prizes, paid tournaments, or competitive rankings until move validation is moved to a trusted backend.
- Firestore Spark quotas apply. Avoid creating many test rooms; waiting rooms can be removed by their host from the Firebase Console for now.

## 9. Friends and private challenges
- The homepage sidebar has an Add friends panel. Signed-in players can search the public username directory, send and accept friend requests, and challenge accepted friends to Chess.
- Friend requests are stored in `friendRequests/{SENDER_UID}_{RECIPIENT_UID}`. Accepted connections are stored in `friendships/{REQUEST_ID}`.
- A friend challenge creates a room with `invitedUid`; only that invited account can see and accept it in the Add friends panel. The room code is shown only to a host while a room is waiting, and is hidden after the second player joins.
- Publish the complete current `firestore.rules` file before testing friends or private challenges. The rules allow signed-in users to read usernames for discovery, but keep profile documents private.

## OMNI Social: friends and chess invitations

The homepage sidebar now includes **Profile Settings** followed by **Add Friend**. The Add Friend panel supports username discovery, incoming and outgoing friend requests, accepted friends, and private chess challenges. A badge on the sidebar button counts incoming friend requests and pending chess invitations in real time while the homepage is open.

Before using these features, publish the complete `firestore.rules` file from this project in Firebase Console → Firestore Database → Rules. The rules add access for `friendRequests` and `friendships`, and restrict private chess-room invitations to the invited account. Do not publish only part of the rules file; retain the existing `users` and `usernames` protections.

To test, sign in with two different registered OMNI accounts in separate browsers or devices. Search the second account by username, send a friend request, accept it on the second account, then use **Challenge** from either account's friends list. The receiving account will see a sidebar notification and can accept or decline the chess invitation from **Add Friend** → **Game invitations**.


## OMNI Social and Match Chat update

Publish the complete `firestore.rules` file included in this project before testing the social update. The update adds:
- `publicProfiles`: limited public player cards (username, avatar, age group, online/last-seen, and match totals). It does not expose email or exact age.
- Friend request and friendship access for authenticated players.
- Private `multiplayerRooms/{roomCode}/chatMessages` access restricted to the two players in that match.

New accounts must enter an age of 13 or older. OMNI stores only an age band (for example `18-24`) for aggregate statistics, not the exact age. Existing accounts are not automatically asked to re-enter age.

Presence is best-effort browser presence. Closing a browser or losing connectivity can delay the last-seen update; it is not a guaranteed real-time heartbeat. Match win/loss totals are currently client-updated and are not tamper-proof. Do not use them for prizes, paid competitions, or ranked rewards until server-side validation is added.

Match chat is stored under the room and is deleted by a connected player after the room is marked finished. If both players close the page abruptly at the same moment, cleanup may be delayed; do not treat it as a secure private messaging archive.
