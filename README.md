# Screen for Two

A simple private screen sharing website for two people. It uses WebRTC for direct peer to peer screen sharing and WebSocket for room signaling and live chat.

## Run locally

Requirements: Node.js 18 or newer.

```bash
npm install
npm start
```

Open `http://localhost:3000` in your browser. You can test the app with two tabs on the same computer.

For real use with a friend on another network, deploy the Node app over HTTPS.

## How it works

1. One person clicks **Create room**.
2. The app creates a private room link.
3. The link is sent to the other person.
4. Both people can share their screen.
5. Both people can use the private chat in the room.
6. The same room allows no more than two people.

## Privacy

Screen and audio tracks use WebRTC and are sent directly between the two browsers whenever the network allows it. The server handles room signaling and relays chat messages only to the other person in the same room.

Screen sharing requires a secure browser context such as HTTPS or localhost.

## Deployment

The app can be deployed to a Node compatible host such as Render or Railway. Use:

```text
Build command: npm install
Start command: npm start
```

The service should provide HTTPS so browser screen sharing is allowed.


### Notification sounds
The chat includes two gentle local sounds: one when a friend joins and one when a new message arrives. The sound design is intentionally subtle and inspired by soft notification and bell chimes such as the royalty free examples found on Pixabay.

### Room controls

Inside a room you can copy the room link at any time or delete the current room. Deleting a room disconnects both people and returns them to the room creation screen.

The chat includes soft local notification sounds for sent messages, received messages, and a friend joining.

## Chat and room behavior

Each participant chooses a nickname before entering a room. The host is the person who creates the room and is the only person allowed to delete it. The room header shows both nicknames and their host/guest roles.

The chat has a small anti spam rule: after every 10 successfully sent messages, that sender receives a 1 second cooldown.

The message notification sound uses Universfield's "Simple Notification" from Pixabay: https://pixabay.com/sound-effects/simple-notification-152054/ and is used under the Pixabay Content License. The site references the original hosted audio so the full sound plays instead of being cut short by a local generated clip.
