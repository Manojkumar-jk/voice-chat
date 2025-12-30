# 🎮 PUBG-Style Voice Chat

A real-time voice chat system that mimics PUBG's voice architecture with positional audio, squad communication, and ultra-low latency.

## 🔥 Key Features

- **SFU Architecture**: Server forwards voice streams without mixing (like PUBG)
- **Positional Audio**: Volume and stereo panning based on player positions
- **Squad Voice Chat**: Team members can always hear each other
- **Proximity Chat**: Hear nearby players regardless of team
- **Push-to-Talk**: V key or mouse button activation
- **Real-time Movement**: Click to move on the map
- **Voice Activity Detection**: Visual indicators for who's talking
- **Multiple Channels**: Team, Proximity, Spectator, Muted

## 🧠 Architecture Highlights

### Voice Routing (Not Mixing)
```
Player A Mic → Voice Server → Players B, C, D
                    ↓
            (Routes, doesn't mix)
```

### Positional Audio Calculation
```javascript
// Distance-based volume
volume = max(0, 1 - distance / MAX_DISTANCE)

// Angle-based stereo panning  
angle = atan2(sender.y - receiver.y, sender.x - receiver.x)
panValue = sin(angle)
```

### Voice Channel Logic
- **Team**: Squad members only
- **Proximity**: Players within 30 units
- **Spectator**: Dead players in same squad
- **Muted**: Nobody

## 🚀 Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start the server**:
   ```bash
   npm start
   ```

3. **Open multiple browser tabs**:
   - Go to `http://localhost:3000`
   - Enter different player names
   - Use same squad ID to be teammates

4. **Test voice chat**:
   - Click on map to move around
   - Hold V or click "Push to Talk" button
   - Try different voice channels
   - Move closer/farther to test positional audio

## 🎧 How It Works

### Client-Side Audio Processing
- Captures microphone with Web Audio API
- Applies voice activity detection
- Encodes audio data (simplified PCM for demo)
- Sends to server with position metadata

### Server-Side Voice Routing
- Receives voice data from sender
- Calculates who should receive based on:
  - Squad membership
  - Distance (proximity chat)
  - Player status (alive/dead)
- Forwards to appropriate receivers with positional data

### Positional Audio Rendering
- Each receiver gets individual audio stream
- Client applies volume based on distance
- Client applies stereo panning based on angle
- Real-time mixing happens on client (not server)

## 🎮 Game Mechanics

### Squad System
- Max 4 players per squad
- Squad members always hear each other
- Visual indicators for squad vs enemy players

### Voice Channels
- **Team**: Default squad communication
- **Proximity**: Hear players within 30 units
- **Spectator**: Dead players can talk to dead squadmates
- **Muted**: Disable voice transmission

### Player Status
- Alive/Dead affects voice routing
- Dead players can't use proximity chat
- Visual opacity changes for dead players

## 🔧 Technical Details

### Audio Format
- Sample Rate: 48kHz
- Encoding: PCM 16-bit (demo) / Opus (production)
- Buffer Size: 4096 samples
- Latency Target: <100ms

### Network Protocol
- WebSocket for signaling
- Real-time voice data transmission
- Position updates for spatial audio

### Scaling Considerations
- Only speaking players send data
- Only nearby/squad players receive data
- Server CPU stays low (no mixing)
- Bandwidth scales with active speakers, not total players

## 🎯 Production Enhancements

For a production system, consider:

1. **Opus Codec**: Replace PCM with Opus for better compression
2. **WebRTC**: Use WebRTC for P2P when possible
3. **Jitter Buffer**: Handle network variations
4. **Echo Cancellation**: Advanced audio processing
5. **Load Balancing**: Multiple voice servers
6. **Authentication**: Secure player verification
7. **Anti-Cheat**: Voice transmission validation

## 🧪 Testing Scenarios

- ✅ Squad voice chat
- ✅ Proximity chat with distance
- ✅ Player death/revival
- ✅ Channel switching
- ✅ Push-to-talk functionality
- ✅ Positional audio (left/right)
- ✅ Multiple squads interaction

## 🎪 Demo Tips

1. **Open 3-4 browser tabs** for full experience
2. **Use headphones** to hear positional audio clearly  
3. **Move players around** to test distance effects
4. **Try different squads** to test team vs proximity chat
5. **Toggle alive/dead** to test spectator mode

This implementation demonstrates the core concepts of PUBG-style voice chat with real working positional audio and squad mechanics!