class PUBGVoiceClient {
    constructor() {
        // Auto-detect if we're on localhost or production
        const socketUrl = window.location.hostname === 'localhost' ? 
            'http://localhost:3000' : window.location.origin;
        this.socket = io(socketUrl);
        this.playerId = null;
        this.squadId = null;
        this.position = { x: 200, y: 200, z: 0 };
        this.isAlive = true;
        this.currentChannel = 'team';
        
        // Voice state
        this.mediaStream = null;
        this.audioContext = null;
        this.microphone = null;
        this.processor = null;
        this.isPushToTalkActive = false;
        this.isTalking = false;
        
        // Game state
        this.players = new Map();
        this.squadMembers = new Set();
        
        this.initializeEventListeners();
        this.initializeAudio();
    }

    initializeEventListeners() {
        // Socket events
        this.socket.on('joined-game', (data) => {
            this.playerId = data.playerId;
            this.squadId = data.squadId;
            this.position = data.position;
            this.updateStatus(`Joined as ${this.playerId} in squad ${this.squadId || 'None'}`);
            this.renderPlayer();
        });

        this.socket.on('player-position', (data) => {
            this.players.set(data.playerId, {
                ...this.players.get(data.playerId),
                position: data.position
            });
            this.renderPlayers();
        });

        this.socket.on('receive-voice', (data) => {
            this.handleIncomingVoice(data);
        });

        this.socket.on('player-status-update', (data) => {
            const player = this.players.get(data.playerId);
            if (player) {
                player.isAlive = data.isAlive;
                this.renderPlayers();
            }
        });

        this.socket.on('channel-changed', (data) => {
            this.currentChannel = data.channel;
            document.getElementById('voiceChannel').value = data.channel;
        });

        // Keyboard events
        document.addEventListener('keydown', (e) => {
            if (e.key.toLowerCase() === 'v' && !this.isPushToTalkActive) {
                this.startPushToTalk();
            }
        });

        document.addEventListener('keyup', (e) => {
            if (e.key.toLowerCase() === 'v' && this.isPushToTalkActive) {
                this.stopPushToTalk();
            }
        });

        // Map click for movement
        document.getElementById('gameMap').addEventListener('click', (e) => {
            if (!this.playerId) return;
            
            const rect = e.target.getBoundingClientRect();
            this.position.x = e.clientX - rect.left;
            this.position.y = e.clientY - rect.top;
            
            this.socket.emit('update-position', {
                playerId: this.playerId,
                position: this.position
            });
            
            this.renderPlayer();
        });

        // Push to talk button
        const pttButton = document.getElementById('pushToTalk');
        pttButton.addEventListener('mousedown', () => this.startPushToTalk());
        pttButton.addEventListener('mouseup', () => this.stopPushToTalk());
        pttButton.addEventListener('mouseleave', () => this.stopPushToTalk());
    }

    async initializeAudio() {
        try {
            // Get microphone access
            this.mediaStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    sampleRate: 48000
                }
            });

            // Create audio context for processing
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: 48000
            });

            this.microphone = this.audioContext.createMediaStreamSource(this.mediaStream);
            
            // Create processor for voice detection and transmission
            this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);
            
            this.processor.onaudioprocess = (e) => {
                if (this.isPushToTalkActive) {
                    const inputData = e.inputBuffer.getChannelData(0);
                    
                    // Simple voice activity detection
                    const rms = this.calculateRMS(inputData);
                    const isVoiceActive = rms > 0.01; // Threshold for voice detection
                    
                    if (isVoiceActive !== this.isTalking) {
                        this.isTalking = isVoiceActive;
                        this.updateVoiceIndicator();
                    }
                    
                    if (isVoiceActive) {
                        // Convert to simple format for transmission
                        const audioData = this.encodeAudioData(inputData);
                        
                        this.socket.emit('voice-data', {
                            playerId: this.playerId,
                            audioData: audioData,
                            isTalking: true
                        });
                    }
                }
            };

            this.microphone.connect(this.processor);
            this.processor.connect(this.audioContext.destination);

            this.updateStatus('Audio initialized successfully');
        } catch (error) {
            console.error('Failed to initialize audio:', error);
            this.updateStatus('Failed to access microphone');
        }
    }

    calculateRMS(audioData) {
        let sum = 0;
        for (let i = 0; i < audioData.length; i++) {
            sum += audioData[i] * audioData[i];
        }
        return Math.sqrt(sum / audioData.length);
    }

    encodeAudioData(inputData) {
        // Simple PCM encoding for demo (in production, use Opus)
        const buffer = new ArrayBuffer(inputData.length * 2);
        const view = new Int16Array(buffer);
        
        for (let i = 0; i < inputData.length; i++) {
            view[i] = Math.max(-32768, Math.min(32767, inputData[i] * 32768));
        }
        
        return Array.from(view);
    }

    handleIncomingVoice(data) {
        const { senderId, audioData, positionalData, senderPosition } = data;
        
        // Update voice activity display
        this.updateVoiceActivity(senderId, true);
        
        // Apply positional audio
        this.playPositionalAudio(audioData, positionalData);
        
        // Update player position if we have it
        if (senderPosition) {
            this.players.set(senderId, {
                ...this.players.get(senderId),
                position: senderPosition,
                isTalking: true
            });
            this.renderPlayers();
        }
        
        // Clear talking indicator after delay
        setTimeout(() => {
            const player = this.players.get(senderId);
            if (player) {
                player.isTalking = false;
                this.renderPlayers();
            }
            this.updateVoiceActivity(senderId, false);
        }, 500);
    }

    playPositionalAudio(audioData, positionalData) {
        if (!this.audioContext) return;

        try {
            // Convert back to audio buffer
            const buffer = this.audioContext.createBuffer(1, audioData.length, 48000);
            const channelData = buffer.getChannelData(0);
            
            for (let i = 0; i < audioData.length; i++) {
                channelData[i] = audioData[i] / 32768;
            }

            // Create audio source
            const source = this.audioContext.createBufferSource();
            source.buffer = buffer;

            // Apply positional audio effects
            const gainNode = this.audioContext.createGain();
            const pannerNode = this.audioContext.createStereoPanner();

            // Set volume based on distance
            gainNode.gain.value = positionalData.volume * 0.5; // Scale down for comfort

            // Set stereo position based on angle
            const panValue = Math.sin(positionalData.angle);
            pannerNode.pan.value = Math.max(-1, Math.min(1, panValue));

            // Connect audio graph
            source.connect(gainNode);
            gainNode.connect(pannerNode);
            pannerNode.connect(this.audioContext.destination);

            // Play audio
            source.start();
        } catch (error) {
            console.error('Failed to play positional audio:', error);
        }
    }

    startPushToTalk() {
        if (this.isPushToTalkActive || !this.playerId) return;
        
        this.isPushToTalkActive = true;
        this.updatePushToTalkButton();
        
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }

    stopPushToTalk() {
        if (!this.isPushToTalkActive) return;
        
        this.isPushToTalkActive = false;
        this.isTalking = false;
        this.updatePushToTalkButton();
        this.updateVoiceIndicator();
        
        // Send stop talking signal
        if (this.playerId) {
            this.socket.emit('voice-data', {
                playerId: this.playerId,
                audioData: [],
                isTalking: false
            });
        }
    }

    updatePushToTalkButton() {
        const button = document.getElementById('pushToTalk');
        const indicator = button.querySelector('.voice-indicator');
        
        if (this.isPushToTalkActive) {
            button.classList.add('active');
            indicator.classList.remove('inactive');
            indicator.classList.add('active');
        } else {
            button.classList.remove('active');
            indicator.classList.remove('active');
            indicator.classList.add('inactive');
        }
    }

    updateVoiceIndicator() {
        // Update self voice indicator
        this.renderPlayer();
    }

    updateVoiceActivity(playerId, isActive) {
        const activityDiv = document.getElementById('voiceActivity');
        const currentText = activityDiv.textContent;
        
        if (isActive) {
            if (!currentText.includes(playerId)) {
                activityDiv.textContent = currentText === 'Listening...' ? 
                    `🎤 ${playerId}` : `${currentText}, ${playerId}`;
            }
        } else {
            activityDiv.textContent = currentText.replace(new RegExp(`[, ]*🎤 ${playerId}[, ]*`), '')
                .replace(/^[, ]+|[, ]+$/g, '') || 'Listening...';
        }
    }

    renderPlayer() {
        if (!this.playerId) return;
        
        const map = document.getElementById('gameMap');
        let playerElement = document.getElementById(`player-${this.playerId}`);
        
        if (!playerElement) {
            playerElement = document.createElement('div');
            playerElement.id = `player-${this.playerId}`;
            playerElement.className = 'player self';
            playerElement.textContent = this.playerId.charAt(0).toUpperCase();
            map.appendChild(playerElement);
        }
        
        playerElement.style.left = `${this.position.x - 10}px`;
        playerElement.style.top = `${this.position.y - 10}px`;
        
        // Add talking animation
        if (this.isTalking) {
            playerElement.classList.add('talking');
        } else {
            playerElement.classList.remove('talking');
        }
    }

    renderPlayers() {
        const map = document.getElementById('gameMap');
        
        // Clear existing players (except self)
        const existingPlayers = map.querySelectorAll('.player:not(.self)');
        existingPlayers.forEach(p => p.remove());
        
        // Render other players
        for (const [playerId, player] of this.players) {
            if (playerId === this.playerId) continue;
            
            const playerElement = document.createElement('div');
            playerElement.className = `player ${this.squadMembers.has(playerId) ? 'squad' : 'enemy'}`;
            playerElement.textContent = playerId.charAt(0).toUpperCase();
            
            if (player.position) {
                playerElement.style.left = `${player.position.x - 10}px`;
                playerElement.style.top = `${player.position.y - 10}px`;
            }
            
            if (player.isTalking) {
                playerElement.classList.add('talking');
            }
            
            if (!player.isAlive) {
                playerElement.style.opacity = '0.5';
            }
            
            map.appendChild(playerElement);
        }
    }

    updateStatus(message) {
        document.getElementById('status').textContent = `Status: ${message}`;
    }
}

// Global functions for UI
let voiceClient;

function joinGame() {
    const playerId = document.getElementById('playerId').value.trim();
    const squadId = document.getElementById('squadId').value.trim();
    
    if (!playerId) {
        alert('Please enter a player ID');
        return;
    }
    
    if (!voiceClient) {
        voiceClient = new PUBGVoiceClient();
    }
    
    voiceClient.socket.emit('join-game', {
        playerId,
        squadId: squadId || null
    });
}

function changeChannel() {
    if (!voiceClient || !voiceClient.playerId) return;
    
    const channel = document.getElementById('voiceChannel').value;
    voiceClient.socket.emit('change-channel', {
        playerId: voiceClient.playerId,
        channel
    });
}

function toggleAlive() {
    if (!voiceClient || !voiceClient.playerId) return;
    
    voiceClient.isAlive = !voiceClient.isAlive;
    voiceClient.socket.emit('player-status', {
        playerId: voiceClient.playerId,
        isAlive: voiceClient.isAlive
    });
    
    voiceClient.updateStatus(`Player is ${voiceClient.isAlive ? 'alive' : 'dead'}`);
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    console.log('🎮 PUBG Voice Chat Client Ready');
});