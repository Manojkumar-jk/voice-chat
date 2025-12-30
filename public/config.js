// WebRTC Configuration for production
const WEBRTC_CONFIG = {
    iceServers: [
        // Google's free STUN server
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        
        // Add Twilio TURN server here after setup
        // {
        //     urls: "turn:global.turn.twilio.com:3478",
        //     username: "YOUR_TWILIO_USERNAME",
        //     credential: "YOUR_TWILIO_CREDENTIAL"
        // }
    ]
};

// Export for use in client
window.WEBRTC_CONFIG = WEBRTC_CONFIG;