const io = require('socket.io-client');

// Connect to RedAlert
const socket = io('https://redalert.orielhaim.com', {
    auth: {
        apiKey: 'your-api-key-here'
    }
});

// Connection events
socket.on('connect', () => {
    console.log('Connected to RedAlert');
});

socket.on('disconnect', () => {
    console.log('Disconnected from RedAlert');
});

// Listen to all alerts (array of alerts)
socket.on('alert', (alerts) => {
    alerts.forEach(alert => {
        console.log(`🚨 ${alert.type?.toUpperCase()} Alert!`);
        console.log(`Title: ${alert.title}`);
        console.log(`Cities: ${alert.cities.join(', ')}`);
        console.log(`Instructions: ${alert.instructions}`);
        
        handleEmergencyAlert(alert);
    });
});

// Listen to specific alert types (single alert object)
socket.on('missiles', (alert) => {
    console.log(`🚨 MISSILE Alert!`);
    console.log(`Title: ${alert.title}`);
    console.log(`Cities: ${alert.cities.join(', ')}`);
    console.log(`Instructions: ${alert.instructions}`);
    showMissileAlert(alert.cities, alert.instructions);
});

socket.on('endAlert', (alert) => {
    console.log(`🚨 END EVENT`);
    console.log(`Title: ${alert.title}`);
    console.log(`Cities: ${alert.cities.join(', ')}`);
    console.log(`Instructions: ${alert.instructions}`);
    showEndAlert(alert.cities, alert.instructions);
});

function handleEmergencyAlert(alert) {
    // Your emergency response logic here
    switch(alert.type) {
        case 'missiles':
            showMissileAlert(alert.cities, alert.instructions);
            break;
        case 'earthQuake':
            showEarthquakeAlert(alert.cities, alert.instructions);
            break;
        // ... other alert types
    }
}