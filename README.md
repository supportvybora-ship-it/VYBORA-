# VYBORA Firebase-connected starter

Project: `vybora-62370`

## What is configured
- Expo / React Native starter app with VYBORA purple-gold UI
- Firebase JavaScript SDK installed
- Firebase project configuration filled in from the Firebase Web App details supplied by the owner
- Firebase app, Authentication and Firestore SDK initialization
- Premium plan preview and local-device plan editor
- Example Firestore rules file for later secure setup

## Run
1. Install Node.js LTS and Expo Go.
2. Extract this ZIP on a computer.
3. Open a terminal in this folder and run `npm install`.
4. Run `npx expo start`.
5. Scan the QR code with Expo Go.

## Important current status
Firebase SDK initialization is included, but this does NOT mean live sign-in or cloud database features are complete. The current Firestore rules shared by the owner deny all reads and writes; keep them unchanged for now. The Premium Plan Editor currently saves locally on the device only. Do not publish permissive rules.

## Next implementation steps
1. Add real signup/login screens using Firebase Authentication.
2. Create a secure admin identity using Firebase custom claims (set only by a trusted server/Admin SDK).
3. Deploy reviewed Firestore rules for users, plans, chats and subscriptions.
4. Move Premium Plan Editor data to Firestore with admin-only writes and audit history.
5. Implement chat, discovery, translation, calls, reporting and moderation.
6. Implement compliant Play Billing / Apple In-App Purchase for digital subscriptions.
7. Perform security, privacy, age-verification and store-policy testing before release.

## Subscriber safety
Plan price/benefit edits should apply to new purchases only unless existing subscribers explicitly agree to changes. Store immutable purchase records and preserve each subscriber's paid-through expiry.
