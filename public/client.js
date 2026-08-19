import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

// Screen for Two client

const setupScreen = document.getElementById('setupScreen');
const callScreen = document.getElementById('callScreen');
const createBtn = document.getElementById('createBtn');
const linkBox = document.getElementById('linkBox');
const linkInput = document.getElementById('linkInput');
const copyBtn = document.getElementById('copyBtn');
const callCopyBtn = document.getElementById('callCopyBtn');
const deleteRoomBtn = document.getElementById('deleteRoomBtn');
const leaveRoomBtn = document.getElementById('leaveRoomBtn');
const micBtn = document.getElementById('micBtn');
const nicknameDialog = document.getElementById('nicknameDialog');
const nicknameTitle = document.getElementById('nicknameTitle');
const nicknameHint = document.getElementById('nicknameHint');
const nicknameInput = document.getElementById('nicknameInput');
const nicknameContinueBtn = document.getElementById('nicknameContinueBtn');
const localPersonName = document.getElementById('localPersonName');
const localPersonRole = document.getElementById('localPersonRole');
const remotePersonName = document.getElementById('remotePersonName');
const remotePersonRole = document.getElementById('remotePersonRole');
const remotePersonChip = document.getElementById('remotePersonChip');
const localPersonChip = document.getElementById('localPersonChip');
const localMicStatus = document.getElementById('localMicStatus');
const remoteMicStatus = document.getElementById('remoteMicStatus');
const localPersonAvatar = document.getElementById('localPersonAvatar');
const remotePersonAvatar = document.getElementById('remotePersonAvatar');
const googleLoginBtn = document.getElementById('googleLoginBtn');
const googleLoginText = document.getElementById('googleLoginText');
const profileAvatar = document.getElementById('profileAvatar');
const profileName = document.getElementById('profileName');
const profileStatus = document.getElementById('profileStatus');

const statusEl = document.getElementById('status');
const qualitySelect = document.getElementById('qualitySelect');
const startBtn = document.getElementById('startShareBtn');
const stopBtn = document.getElementById('stopShareBtn');
const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
const remoteAudio = document.getElementById('remoteAudio');
const localLiveTag = document.getElementById('localLiveTag');
const remoteLiveTag = document.getElementById('remoteLiveTag');
const localEmptyHint = document.getElementById('localEmptyHint');
const remoteEmptyHint = document.getElementById('remoteEmptyHint');
const localTile = document.getElementById('localTile');
const remoteTile = document.getElementById('remoteTile');
const localFullscreenBtn = document.getElementById('localFullscreenBtn');
const remoteFullscreenBtn = document.getElementById('remoteFullscreenBtn');

const chatMessages = document.getElementById('chatMessages');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');
const chatState = document.getElementById('chatState');

// Gentle local notification sounds. Browsers may require a user gesture before audio can play.
const friendConnectedSound = new Audio('/sounds/friend_connected.wav');
const messageReceivedSound = new Audio('https://cdn.pixabay.com/download/audio/2023/06/01/audio_77fe776ce5.mp3?filename=simple-notification-152054.mp3');
const messageSentSound = new Audio('/sounds/message_sent.wav');
[friendConnectedSound, messageReceivedSound, messageSentSound].forEach((audio) => {
  audio.preload = 'auto';
});
friendConnectedSound.volume = 0.22;
messageReceivedSound.volume = 0.16;
messageSentSound.volume = 0.12;

function playSound(audio) {
  try {
    // Use a fresh instance so a new notification never cuts off an existing one.
    const instance = audio.cloneNode(true);
    instance.volume = audio.volume;
    const playPromise = instance.play();
    if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
    instance.addEventListener('ended', () => instance.remove());
  } catch {}
}

function unlockSounds() {
  [friendConnectedSound, messageReceivedSound, messageSentSound].forEach((audio) => audio.load());
}

document.addEventListener('pointerdown', unlockSounds, { once: true });
document.addEventListener('keydown', unlockSounds, { once: true });

let ws;
let pc;
let polite = false;
let makingOffer = false;
let ignoreOffer = false;
let localStream = null;
let microphoneStream = null;
let microphoneTrack = null;
let microphoneEnabled = false;
let roomId = null;
let connectedToPeer = false;
let serverConnected = false;
let isHost = false;
let myNick = '';
let friendNick = '';
let friendIsHost = false;
let friendIsMuted = true;
let friendIsSpeaking = false;
let myIsSpeaking = false;
let microphoneAnalyser = null;
let microphoneAudioContext = null;
let speakingTimer = null;
let myProfile = { name: '', photoURL: '' };
let auth = null;
let firebaseReady = false;
let pendingRoomAction = null;
let chatCooldownUntil = 0;
let chatCooldownTimer = null;

const QUALITY = {
  low: { width: 1280, height: 720, frameRate: 15, bitrate: 1500000 },
  medium: { width: 1920, height: 1080, frameRate: 30, bitrate: 4000000 },
  high: { width: 1920, height: 1080, frameRate: 60, bitrate: 8000000 },
  ultra: { width: 3840, height: 2160, frameRate: 30, bitrate: 12000000 },
};

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

function setStatus(text) {
  statusEl.textContent = text;
}

function setChatState(text) {
  chatState.textContent = text;
}

function genRoomId() {
  return (
    Math.random().toString(36).slice(2, 8) +
    Math.random().toString(36).slice(2, 8)
  );
}

function getRoomFromUrl() {
  return new URLSearchParams(location.search).get('room');
}

function toggleFullscreen(tile) {
  const isFullscreen = document.fullscreenElement || document.webkitFullscreenElement;

  if (isFullscreen) {
    if (document.exitFullscreen) document.exitFullscreen();
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    return;
  }

  if (tile.requestFullscreen) tile.requestFullscreen();
  else if (tile.webkitRequestFullscreen) tile.webkitRequestFullscreen();
}

localFullscreenBtn.addEventListener('click', () => toggleFullscreen(localTile));
remoteFullscreenBtn.addEventListener('click', () => toggleFullscreen(remoteTile));

function initFirebaseAuth() {
  const config = window.SFT_FIREBASE_CONFIG || {};
  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
    googleLoginBtn?.setAttribute('title', 'Configure Firebase in firebase-config.js first');
    return;
  }
  try {
    const app = initializeApp(config);
    auth = getAuth(app);
    firebaseReady = true;
    onAuthStateChanged(auth, (user) => {
      if (user) {
        myProfile = { name: user.displayName || user.email?.split('@')[0] || 'Guest', photoURL: user.photoURL || '' };
        myNick = myProfile.name.slice(0, 24);
        localStorage.setItem('sft_nickname', myNick);
        localStorage.setItem('sft_photoURL', myProfile.photoURL);
        profileName.textContent = myProfile.name;
        profileStatus.textContent = 'Signed in with Google';
        googleLoginText.textContent = 'Sign out';
        setAvatar(profileAvatar, myProfile.name, myProfile.photoURL);
        setAvatar(localPersonAvatar, myProfile.name || myNick, myProfile.photoURL || '');
        if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'profile-state', name: myNick, photoURL: myProfile.photoURL }));
      } else {
        myProfile = { name: localStorage.getItem('sft_nickname') || '', photoURL: localStorage.getItem('sft_photoURL') || '' };
        profileName.textContent = myProfile.name || 'Not signed in';
        profileStatus.textContent = myProfile.name ? 'Using saved local profile' : 'Sign in with Google to keep your profile';
        googleLoginText.textContent = 'Continue with Google';
        setAvatar(profileAvatar, myProfile.name, myProfile.photoURL);
        setAvatar(localPersonAvatar, myProfile.name, myProfile.photoURL);
      }
    });
  } catch (err) { console.warn('Firebase initialization failed:', err); }
}

googleLoginBtn?.addEventListener('click', async () => {
  if (!firebaseReady || !auth) {
    alert('Google login is not configured yet. Open public/firebase-config.js and add your Firebase web app configuration, then enable Google Sign-In in Firebase Authentication.');
    return;
  }
  try {
    if (auth.currentUser) await signOut(auth);
    else await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    console.warn('Google sign-in failed:', err);
    if (err?.code !== 'auth/popup-closed-by-user') alert('Could not sign in with Google. Check the Firebase Authorized Domains and Google provider settings.');
  }
});

initFirebaseAuth();

createBtn.addEventListener('click', () => {
  pendingRoomAction = 'create';
  showNicknameDialog(false);
});

function showNicknameDialog(joiningExisting) {
  nicknameTitle.textContent = joiningExisting ? 'Choose your nickname' : 'Choose your nickname';
  nicknameHint.textContent = joiningExisting
    ? 'This is the name the host and your friend will see in the room.'
    : 'This is the name your friend will see in the room.';
  nicknameInput.value = localStorage.getItem('sft_nickname') || '';
  nicknameDialog.classList.remove('hidden');
  setTimeout(() => nicknameInput.focus(), 0);
}

function continueWithNickname() {
  const nick = nicknameInput.value.trim().slice(0, 24);
  if (!nick) { nicknameInput.focus(); return; }
  myNick = nick;
  localStorage.setItem('sft_nickname', nick);
  nicknameDialog.classList.add('hidden');
  if (pendingRoomAction === 'create') {
    roomId = genRoomId();
    const url = `${location.origin}${location.pathname}?room=${roomId}`;
    linkInput.value = url;
    linkBox.classList.remove('hidden');
    history.replaceState(null, '', `?room=${roomId}`);
    enterCall();
  } else {
    enterCall();
  }
}

nicknameContinueBtn.addEventListener('click', continueWithNickname);
nicknameInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') continueWithNickname(); });

copyBtn.addEventListener('click', async () => {
  linkInput.select();
  try {
    await navigator.clipboard.writeText(linkInput.value);
  } catch {
    document.execCommand('copy');
  }
  copyBtn.textContent = 'Copied';
  setTimeout(() => (copyBtn.textContent = 'Copy'), 1500);
});

async function copyRoomLink(button) {
  const url = `${location.origin}${location.pathname}?room=${roomId}`;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const helper = document.createElement('textarea');
    helper.value = url;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
  }
  button.textContent = 'Copied';
  setTimeout(() => (button.textContent = 'Copy room link'), 1500);
}

callCopyBtn.addEventListener('click', () => copyRoomLink(callCopyBtn));

function micIcon(muted) {
  return muted
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14a2.5 2.5 0 0 0 2.5-2.5V6A2.5 2.5 0 0 0 12 3.5 2.5 2.5 0 0 0 9.5 6v5.5A2.5 2.5 0 0 0 12 14Z"/><path d="m4 4 16 16M6.5 10.5v1A5.5 5.5 0 0 0 12 17a5.5 5.5 0 0 0 4.4-2.2M12 17v4M9 21h6"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.5" y="3" width="5" height="11" rx="2.5"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/></svg>';
}

function setMicStatus(element, muted) {
  if (!element) return;
  element.innerHTML = micIcon(muted);
  element.title = muted ? 'Microphone muted' : 'Microphone on';
  element.setAttribute('aria-label', muted ? 'Microphone muted' : 'Microphone on');
  element.classList.toggle('muted', muted);
}

function setSpeaking(element, speaking) {
  if (!element) return;
  const chip = element.closest('.person-chip');
  chip?.classList.toggle('speaking', speaking);
  element.classList.toggle('speaking', speaking);
}

function setAvatar(img, name, url) {
  if (!img) return;
  if (url) {
    img.src = url;
    img.classList.add('has-photo');
    img.alt = name || 'Profile';
  } else {
    img.removeAttribute('src');
    img.classList.remove('has-photo');
    img.alt = '';
  }
}

function updateMicButton(notifyPeer = true) {
  const muted = !microphoneTrack || !microphoneTrack.enabled;
  setMicStatus(localMicStatus, muted);
  if (!microphoneTrack) {
    micBtn.textContent = 'Enable microphone';
    micBtn.classList.remove('danger');
    micBtn.classList.add('secondary');
  } else {
    micBtn.textContent = microphoneTrack.enabled ? 'Mute microphone' : 'Unmute microphone';
    micBtn.classList.toggle('danger', microphoneTrack.enabled);
    micBtn.classList.toggle('secondary', !microphoneTrack.enabled);
  }
  if (notifyPeer && ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'mic-state', muted }));
  }
}

function startSpeakingDetection() {
  if (!microphoneStream || !microphoneTrack) return;
  stopSpeakingDetection();
  try {
    microphoneAudioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = microphoneAudioContext.createMediaStreamSource(microphoneStream);
    microphoneAnalyser = microphoneAudioContext.createAnalyser();
    microphoneAnalyser.fftSize = 512;
    microphoneAnalyser.smoothingTimeConstant = 0.72;
    source.connect(microphoneAnalyser);
    const data = new Uint8Array(microphoneAnalyser.fftSize);
    let lastSent = null;
    const tick = () => {
      if (!microphoneTrack || !microphoneAnalyser) return;
      microphoneAnalyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const value of data) { const x = (value - 128) / 128; sum += x * x; }
      const rms = Math.sqrt(sum / data.length);
      const speaking = microphoneTrack.enabled && rms > 0.055;
      if (speaking !== myIsSpeaking) {
        myIsSpeaking = speaking;
        setSpeaking(localMicStatus, speaking);
      }
      if (speaking !== lastSent && ws?.readyState === WebSocket.OPEN) {
        lastSent = speaking;
        ws.send(JSON.stringify({ type: 'speaking-state', speaking }));
      }
      speakingTimer = requestAnimationFrame(tick);
    };
    tick();
  } catch (err) { console.warn('Speaking detection unavailable:', err); }
}

function stopSpeakingDetection() {
  if (speakingTimer) cancelAnimationFrame(speakingTimer);
  speakingTimer = null;
  if (microphoneAudioContext) { try { microphoneAudioContext.close(); } catch {} }
  microphoneAudioContext = null;
  microphoneAnalyser = null;
  myIsSpeaking = false;
  setSpeaking(localMicStatus, false);
}

async function enableMicrophone() {
  if (microphoneTrack) {
    microphoneTrack.enabled = !microphoneTrack.enabled;
    microphoneEnabled = microphoneTrack.enabled;
    if (microphoneEnabled) startSpeakingDetection(); else { myIsSpeaking = false; setSpeaking(localMicStatus, false); if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'speaking-state', speaking: false })); }
    updateMicButton();
    return;
  }
  try {
    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
    microphoneTrack = microphoneStream.getAudioTracks()[0] || null;
    if (!microphoneTrack) throw new Error('No microphone track returned');
    microphoneEnabled = true;
    startSpeakingDetection();
    if (pc && microphoneTrack) pc.addTrack(microphoneTrack, new MediaStream([microphoneTrack]));
    microphoneTrack.addEventListener('ended', () => {
      microphoneTrack = null;
      microphoneEnabled = false;
      stopSpeakingDetection();
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'mic-state', muted: true }));
      updateMicButton();
    });
    updateMicButton();
  } catch (err) {
    console.warn('Microphone permission failed:', err);
    alert('Could not access your microphone. Check the browser microphone permission and try again.');
  }
}

function stopMicrophone() {
  if (microphoneStream) microphoneStream.getTracks().forEach((track) => track.stop());
  stopSpeakingDetection();
  microphoneStream = null;
  microphoneTrack = null;
  microphoneEnabled = false;
  updateMicButton();
}

async function leaveRoom() {
  if (!roomId) return;
  const confirmed = window.confirm('Leave this room? The room will remain available for the other person.');
  if (!confirmed) return;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'leave-room' }));
  }
  cleanupAndReturnHome('You left the room');
}

function cleanupAndReturnHome(statusText = '') {
  if (localStream) stopShare();
  stopMicrophone();
  if (remoteAudio) remoteAudio.srcObject = null;
  if (remoteVideo) remoteVideo.srcObject = null;
  if (pc) { try { pc.close(); } catch {} pc = null; }
  if (ws) { try { ws.close(); } catch {} ws = null; }
  roomId = null;
  connectedToPeer = false;
  serverConnected = false;
  isHost = false;
  friendNick = '';
  deleteRoomBtn.classList.add('hidden');
  history.replaceState(null, '', location.pathname);
  callScreen.classList.add('hidden');
  setupScreen.classList.remove('hidden');
  linkBox.classList.add('hidden');
  linkInput.value = '';
  chatMessages.innerHTML = '';
  setChatState('Offline');
  if (statusText) setStatus(statusText);
}

micBtn.addEventListener('click', enableMicrophone);
leaveRoomBtn.addEventListener('click', leaveRoom);

deleteRoomBtn.addEventListener('click', () => {
  if (!roomId) return;
  const confirmed = window.confirm('Delete this room? Both people will leave the room and the link will stop working.');
  if (!confirmed) return;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'delete-room' }));
  }
  cleanupAndReturnHome('Room deleted');
});

window.addEventListener('load', () => {
  const existingRoom = getRoomFromUrl();
  if (existingRoom) {
    roomId = existingRoom;
    pendingRoomAction = 'join';
    showNicknameDialog(true);
  }
});

function enterCall() {
  setupScreen.classList.add('hidden');
  callScreen.classList.remove('hidden');
  setStatus('Connecting to server');
  setChatState('Connecting');
  connectWS();
}

function connectWS() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}`);

  ws.addEventListener('open', () => {
    serverConnected = true;
    setStatus('Connected to server');
    setChatState(connectedToPeer ? 'Friend online' : 'Connected');
    updateChatAvailability();
    ws.send(JSON.stringify({ type: 'join', room: roomId, nick: myNick || 'Guest', photoURL: myProfile.photoURL || localStorage.getItem('sft_photoURL') || '' }));
  });

  ws.addEventListener('message', async (event) => {
    const msg = JSON.parse(event.data);

    switch (msg.type) {
      case 'joined':
        polite = msg.polite;
        serverConnected = true;
        connectedToPeer = Boolean(msg.hasPeer);
        isHost = Boolean(msg.isHost);
        myNick = msg.nick || myNick || 'Guest';
        friendNick = msg.peerNick || '';
        friendIsHost = Boolean(msg.peerIsHost);
        friendIsMuted = msg.peerMuted !== false;
        friendIsSpeaking = Boolean(msg.peerSpeaking);
        setAvatar(remotePersonAvatar, friendNick, msg.peerPhotoURL || '');
        setSpeaking(remoteMicStatus, friendIsSpeaking);
        setMicStatus(localMicStatus, true);
        setMicStatus(remoteMicStatus, friendIsMuted);
        localPersonName.textContent = myNick;
        localPersonRole.textContent = isHost ? 'Host' : 'Guest';
        localPersonChip.classList.add('online');
        deleteRoomBtn.classList.toggle('hidden', !isHost);
        remotePersonName.textContent = friendNick || 'Waiting for friend';
        remotePersonRole.textContent = friendNick ? (friendIsHost ? 'Host' : 'Guest') : '';
        remotePersonChip.classList.toggle('online', connectedToPeer);
        setStatus(connectedToPeer ? 'Connected. You can share your screen' : 'Room ready. Waiting for your friend');
        setChatState(connectedToPeer ? 'Friend online' : 'Connected');
        updateChatAvailability();
        setupPeerConnection();
        // Try to start the voice call automatically; the button remains available if permission is denied.
        enableMicrophone().catch(() => {});
        if (!connectedToPeer) addSystemMessage('You are connected. Waiting for your friend to join.');
        break;

      case 'peer-joined':
        connectedToPeer = true;
        friendNick = msg.nick || 'Friend';
        friendIsHost = Boolean(msg.isHost);
        friendIsMuted = msg.muted !== false;
        friendIsSpeaking = Boolean(msg.speaking);
        setMicStatus(remoteMicStatus, friendIsMuted);
        setSpeaking(remoteMicStatus, friendIsSpeaking);
        setAvatar(remotePersonAvatar, friendNick, msg.photoURL || '');
        remotePersonName.textContent = friendNick;
        remotePersonRole.textContent = friendIsHost ? 'Host' : 'Guest';
        remotePersonChip.classList.add('online');
        setStatus('Connected. You can share your screen');
        setChatState('Friend online');
        updateChatAvailability();
        if (!pc) setupPeerConnection();
        if (microphoneTrack && pc.getSenders().every((sender) => sender.track !== microphoneTrack)) {
          pc.addTrack(microphoneTrack, new MediaStream([microphoneTrack]));
        }
        await renegotiate();
        addSystemMessage('Your friend joined the room.');
        playSound(friendConnectedSound);
        break;

      case 'peer-left':
        connectedToPeer = false;
        friendNick = '';
        friendIsMuted = true;
        friendIsSpeaking = false;
        setMicStatus(remoteMicStatus, true);
        setSpeaking(remoteMicStatus, false);
        setAvatar(remotePersonAvatar, '', '');
        remotePersonName.textContent = 'Waiting for friend';
        remotePersonRole.textContent = '';
        remotePersonChip.classList.remove('online');
        setStatus('Your friend left the call');
        setChatState('Offline');
        remoteVideo.srcObject = null;
        remoteAudio.srcObject = null;
        remoteEmptyHint.classList.remove('hidden');
        remoteLiveTag.classList.add('hidden');
        remoteFullscreenBtn.classList.add('hidden');
        addSystemMessage('Your friend left the room.');
        break;

      case 'host-promoted':
        isHost = true;
        localPersonRole.textContent = 'Host';
        deleteRoomBtn.classList.remove('hidden');
        addSystemMessage('You are now the host of this room.');
        break;

      case 'room-full':
        alert('This room already has two people. Create a new room and send a new link.');
        break;

      case 'offer':
      case 'answer':
        await handleRemoteDescription(msg);
        break;

      case 'ice-candidate':
        try {
          if (msg.candidate) await pc.addIceCandidate(msg.candidate);
        } catch (err) {
          if (!ignoreOffer) console.error('Failed to add ICE candidate:', err);
        }
        break;

      case 'room-deleted':
        if (localStream) stopShare();
        stopMicrophone();
        remoteAudio.srcObject = null;
        if (pc) { try { pc.close(); } catch {} pc = null; }
        if (ws) { try { ws.close(); } catch {} ws = null; }
        connectedToPeer = false;
        serverConnected = false;
        isHost = false;
        deleteRoomBtn.classList.add('hidden');
        roomId = null;
        history.replaceState(null, '', location.pathname);
        callScreen.classList.add('hidden');
        setupScreen.classList.remove('hidden');
        linkBox.classList.add('hidden');
        linkInput.value = '';
        chatMessages.innerHTML = '';
        setChatState('Offline');
        setStatus('Room deleted');
        break;

      case 'mic-state':
        friendIsMuted = msg.muted !== false;
        friendIsSpeaking = Boolean(msg.speaking);
        setMicStatus(remoteMicStatus, friendIsMuted);
        setSpeaking(remoteMicStatus, friendIsSpeaking);
        setAvatar(remotePersonAvatar, friendNick, msg.photoURL || '');
        break;

      case 'speaking-state':
        friendIsSpeaking = msg.speaking === true && !friendIsMuted;
        setSpeaking(remoteMicStatus, friendIsSpeaking);
        break;

      case 'profile-state':
        friendNick = msg.name || friendNick || 'Friend';
        remotePersonName.textContent = friendNick;
        setAvatar(remotePersonAvatar, friendNick, msg.photoURL || '');
        break;

      case 'chat':
        addMessage(msg.text, 'friend', msg.sentAt, msg.nick || friendNick || 'Friend');
        playSound(messageReceivedSound);
        break;

      case 'chat-cooldown':
        beginChatCooldown(Number(msg.remaining) || 1000);
        break;

      case 'delete-denied':
        alert('Only the host can delete this room.');
        break;
    }
  });

  ws.addEventListener('close', () => {
    connectedToPeer = false;
    serverConnected = false;
    setChatState('Offline');
    setStatus('Server connection lost. Reload the page');
    updateChatAvailability();
  });

  ws.addEventListener('error', () => {
    serverConnected = false;
    setChatState('Offline');
    setStatus('Connection error');
    updateChatAvailability();
  });
}

async function renegotiate() {
  if (!pc || !ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    makingOffer = true;
    await pc.setLocalDescription();
    ws.send(JSON.stringify({ type: 'offer', description: pc.localDescription }));
  } catch (err) {
    console.error('Renegotiation failed:', err);
  } finally {
    makingOffer = false;
  }
}

function setupPeerConnection() {
  pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

  pc.onicecandidate = ({ candidate }) => {
    if (candidate && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'ice-candidate', candidate }));
    }
  };

  pc.ontrack = (event) => {
    if (event.track.kind === 'audio') {
      if (!remoteAudio.srcObject) remoteAudio.srcObject = new MediaStream();
      if (!remoteAudio.srcObject.getAudioTracks().some((track) => track.id === event.track.id)) {
        remoteAudio.srcObject.addTrack(event.track);
      }
      remoteAudio.play().catch(() => {});
      return;
    }

    remoteVideo.srcObject = event.streams[0] || new MediaStream([event.track]);
    remoteEmptyHint.classList.add('hidden');
    remoteLiveTag.classList.remove('hidden');
    remoteFullscreenBtn.classList.remove('hidden');

    event.track.addEventListener('ended', () => {
      remoteEmptyHint.classList.remove('hidden');
      remoteLiveTag.classList.add('hidden');
      remoteFullscreenBtn.classList.add('hidden');
    });
  };

  pc.onnegotiationneeded = renegotiate;

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') {
      setStatus('Call connected');
    } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
      setStatus('Connection is unstable. Try reloading the page');
    }
  };
}

async function handleRemoteDescription(msg) {
  const description = msg.description;
  const offerCollision =
    description.type === 'offer' && (makingOffer || pc.signalingState !== 'stable');

  ignoreOffer = !polite && offerCollision;
  if (ignoreOffer) return;

  await pc.setRemoteDescription(description);

  if (description.type === 'offer') {
    await pc.setLocalDescription();
    ws.send(JSON.stringify({ type: 'answer', description: pc.localDescription }));
  }
}

startBtn.addEventListener('click', startShare);
stopBtn.addEventListener('click', stopShare);

async function startShare() {
  if (!pc) {
    alert('The room is still connecting. Please try again in a moment.');
    return;
  }

  const q = QUALITY[qualitySelect.value];

  try {
    localStream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        width: { ideal: q.width },
        height: { ideal: q.height },
        frameRate: { ideal: q.frameRate },
      },
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
  } catch (err) {
    console.warn('Screen sharing cancelled:', err);
    return;
  }

  localVideo.srcObject = localStream;
  localEmptyHint.classList.add('hidden');
  localLiveTag.classList.remove('hidden');
  localFullscreenBtn.classList.remove('hidden');
  startBtn.disabled = true;
  stopBtn.disabled = false;
  qualitySelect.disabled = true;

  for (const track of localStream.getTracks()) {
    const sender = pc.addTrack(track, localStream);

    if (track.kind === 'video') {
      const params = sender.getParameters();
      if (!params.encodings) params.encodings = [{}];
      params.encodings[0].maxBitrate = q.bitrate;
      params.encodings[0].maxFramerate = q.frameRate;
      try {
        await sender.setParameters(params);
      } catch (err) {
        console.warn('Could not adjust bitrate:', err);
      }
    }

    track.addEventListener('ended', () => stopShare());
  }
}

function stopShare() {
  if (!localStream) return;

  localStream.getTracks().forEach((track) => {
    track.stop();
    const sender = pc.getSenders().find((s) => s.track === track);
    if (sender) pc.removeTrack(sender);
  });

  localStream = null;
  localVideo.srcObject = null;
  localEmptyHint.classList.remove('hidden');
  localLiveTag.classList.add('hidden');
  localFullscreenBtn.classList.add('hidden');
  startBtn.disabled = false;
  stopBtn.disabled = true;
  qualitySelect.disabled = false;
}

function addMessage(text, author, sentAt = Date.now(), displayName = '') {
  const wrapper = document.createElement('div');
  wrapper.className = `chat-message ${author}`;

  const body = document.createElement('div');
  body.className = 'chat-bubble';
  body.textContent = text;

  const meta = document.createElement('div');
  meta.className = 'chat-meta';
  meta.textContent = `${author === 'me' ? `${displayName || myNick || 'You'}` : `${displayName || friendNick || 'Friend'}`} · ${formatTime(sentAt)}`;

  wrapper.append(body, meta);
  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addSystemMessage(text) {
  const el = document.createElement('div');
  el.className = 'chat-system';
  el.textContent = text;
  chatMessages.appendChild(el);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function updateChatAvailability() {
  const serverAvailable = serverConnected && ws && ws.readyState === WebSocket.OPEN;
  const coolingDown = Date.now() < chatCooldownUntil;
  chatInput.disabled = !serverAvailable || coolingDown;
  sendChatBtn.disabled = !(serverAvailable && connectedToPeer) || coolingDown;
  chatInput.placeholder = coolingDown ? 'Slow down for a moment...' : (serverAvailable ? 'Type a message...' : 'Connecting to chat...');
  chatInput.title = coolingDown ? 'Chat cooldown is active.' : (serverAvailable && !connectedToPeer ? 'Waiting for your friend to join.' : '');
}

function beginChatCooldown(duration = 1000) {
  chatCooldownUntil = Date.now() + duration;
  if (chatCooldownTimer) clearInterval(chatCooldownTimer);
  chatCooldownTimer = setInterval(() => {
    if (Date.now() >= chatCooldownUntil) {
      clearInterval(chatCooldownTimer);
      chatCooldownTimer = null;
      chatCooldownUntil = 0;
      updateChatAvailability();
      return;
    }
    updateChatAvailability();
  }, 100);
  updateChatAvailability();
}

chatForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const text = chatInput.value.trim();
  const available = connectedToPeer && ws && ws.readyState === WebSocket.OPEN;
  if (!text || !available || Date.now() < chatCooldownUntil) return;

  ws.send(JSON.stringify({ type: 'chat', text }));
  addMessage(text, 'me', Date.now(), myNick || 'You');
  playSound(messageSentSound);
  chatInput.value = '';
  chatInput.focus();
});

chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

updateChatAvailability();
