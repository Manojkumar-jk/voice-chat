const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.static('public'));

// Game state
const players = new Map();
const squads = new Map();

// Voice channel types
const CHANNELS = {
  TEAM: 'team',
  PROXIMITY: 'proximity',
  SPECTATOR: 'spectator',
  MUTED: 'muted'
};

// Game constants
const MAX_PROXIMITY_DISTANCE = 30;
const MAX_SQUAD_SIZE = 4;

class Player {
  constructor(id, socketId) {
    this.id = id;
    this.socketId = socketId;
    this.position = { x: 0, y: 0, z: 0 };
    this.squadId = null;
    this.isAlive = true;
    this.channel = CHANNELS.TEAM;
    this.isTalking = false;
  }
}

class Squad {
  constructor(id) {
    this.id = id;
    this.members = new Set();
    this.maxSize = MAX_SQUAD_SIZE;
  }

  addMember(playerId) {
    if (this.members.size < this.maxSize) {
      this.members.add(playerId);
      return true;
    }
    return false;
  }

  removeMember(playerId) {
    this.members.delete(playerId);
  }

  getMembers() {
    return Array.from(this.members);
  }
}

// Calculate distance between two positions
function calculateDistance(pos1, pos2) {
  const dx = pos1.x - pos2.x;
  const dy = pos1.y - pos2.y;
  const dz = pos1.z - pos2.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Determine who should receive voice from sender
function getVoiceReceivers(senderId) {
  const sender = players.get(senderId);
  if (!sender || !sender.isAlive) return [];

  const receivers = [];
  
  for (const [playerId, player] of players) {
    if (playerId === senderId || !player.isAlive) continue;

    let shouldReceive = false;

    switch (sender.channel) {
      case CHANNELS.TEAM:
        // Squad members can always hear each other
        shouldReceive = sender.squadId && sender.squadId === player.squadId;
        break;
        
      case CHANNELS.PROXIMITY:
        // Players within proximity distance
        const distance = calculateDistance(sender.position, player.position);
        shouldReceive = distance <= MAX_PROXIMITY_DISTANCE;
        break;
        
      case CHANNELS.SPECTATOR:
        // Only dead players in same squad
        shouldReceive = !player.isAlive && sender.squadId === player.squadId;
        break;
        
      case CHANNELS.MUTED:
        shouldReceive = false;
        break;
    }

    if (shouldReceive) {
      // Calculate positional audio data
      const distance = calculateDistance(sender.position, player.position);
      const volume = Math.max(0, 1 - distance / MAX_PROXIMITY_DISTANCE);
      
      // Calculate direction (simplified 2D angle)
      const angle = Math.atan2(
        sender.position.y - player.position.y,
        sender.position.x - player.position.x
      );

      receivers.push({
        playerId,
        socketId: player.socketId,
        volume,
        angle,
        distance
      });
    }
  }

  return receivers;
}

io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  // Player joins game
  socket.on('join-game', (data) => {
    const { playerId, squadId } = data;
    
    const player = new Player(playerId, socket.id);
    players.set(playerId, player);

    // Join or create squad
    if (squadId) {
      let squad = squads.get(squadId);
      if (!squad) {
        squad = new Squad(squadId);
        squads.set(squadId, squad);
      }
      
      if (squad.addMember(playerId)) {
        player.squadId = squadId;
        socket.join(`squad-${squadId}`);
      }
    }

    socket.emit('joined-game', {
      playerId,
      squadId: player.squadId,
      position: player.position
    });

    console.log(`Player ${playerId} joined squad ${squadId}`);
  });

  // Update player position
  socket.on('update-position', (data) => {
    const { playerId, position } = data;
    const player = players.get(playerId);
    
    if (player) {
      player.position = position;
      
      // Broadcast position to squad members for positional audio
      if (player.squadId) {
        socket.to(`squad-${player.squadId}`).emit('player-position', {
          playerId,
          position
        });
      }
    }
  });

  // Voice data routing (SFU style)
  socket.on('voice-data', (data) => {
    const { playerId, audioData, isTalking } = data;
    const player = players.get(playerId);
    
    if (!player) return;

    player.isTalking = isTalking;

    // Get receivers based on voice channel logic
    const receivers = getVoiceReceivers(playerId);

    // Forward voice data to each receiver with positional info
    receivers.forEach(receiver => {
      io.to(receiver.socketId).emit('receive-voice', {
        senderId: playerId,
        audioData,
        positionalData: {
          volume: receiver.volume,
          angle: receiver.angle,
          distance: receiver.distance
        },
        senderPosition: player.position
      });
    });
  });

  // Change voice channel
  socket.on('change-channel', (data) => {
    const { playerId, channel } = data;
    const player = players.get(playerId);
    
    if (player && Object.values(CHANNELS).includes(channel)) {
      player.channel = channel;
      socket.emit('channel-changed', { channel });
    }
  });

  // Player death/revival
  socket.on('player-status', (data) => {
    const { playerId, isAlive } = data;
    const player = players.get(playerId);
    
    if (player) {
      player.isAlive = isAlive;
      
      // Notify squad members
      if (player.squadId) {
        socket.to(`squad-${player.squadId}`).emit('player-status-update', {
          playerId,
          isAlive
        });
      }
    }
  });

  // Disconnect handling
  socket.on('disconnect', () => {
    // Find and remove player
    for (const [playerId, player] of players) {
      if (player.socketId === socket.id) {
        // Remove from squad
        if (player.squadId) {
          const squad = squads.get(player.squadId);
          if (squad) {
            squad.removeMember(playerId);
            
            // Clean up empty squads
            if (squad.members.size === 0) {
              squads.delete(player.squadId);
            }
          }
        }
        
        players.delete(playerId);
        console.log(`Player ${playerId} disconnected`);
        break;
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🎮 PUBG-style voice server running on port ${PORT}`);
  console.log(`🎧 Voice channels: ${Object.values(CHANNELS).join(', ')}`);
  console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
});