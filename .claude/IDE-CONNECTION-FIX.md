# IDE Connection Fix for RunPod

## Problem
IDE connection breaks mid-session on RunPod due to:
- Network timeouts (15-30 min idle)
- WebSocket connection drops
- Resource throttling
- Container management

## Solutions

### 1. **Keep-Alive Script** (Recommended)
```bash
# Start the keep-alive service
./.claude/scripts/keep-ide-alive.sh

# Stop when done
kill $(cat /tmp/.ide-keepalive.pid)
```

### 2. **VS Code Settings**
Add to settings.json:
```json
{
  "remote.SSH.connectTimeout": 300,
  "remote.SSH.showLoginTerminal": true,
  "remote.SSH.useLocalServer": false,
  "remote.SSH.enableDynamicForwarding": false
}
```

### 3. **RunPod Specific**
- Use **Secure Cloud** pods (more stable than Community Cloud)
- Select regions with lower latency to your location
- Choose pods with persistent storage enabled
- Increase pod resources (at least 16GB RAM for VS Code)

### 4. **Alternative Connections**
Instead of `/ide`, consider:
- **SSH + VS Code Remote**: More stable long-term connection
- **Jupyter Lab**: Built for RunPod, rarely disconnects
- **Code Server**: Web-based VS Code alternative

### 5. **Recovery Commands**
When connection drops:
```bash
# Check if VS Code server is running
ps aux | grep code-server

# Restart VS Code server
pkill -f code-server
code-server --bind-addr 0.0.0.0:8080

# Check port forwarding
netstat -tuln | grep 8080
```

### 6. **Prevent Future Drops**
```bash
# Add to RunPod startup script
echo "keepalive 60 10 3" >> /etc/ssh/sshd_config
systemctl reload sshd

# Set TCP keepalive
echo 60 > /proc/sys/net/ipv4/tcp_keepalive_time
echo 10 > /proc/sys/net/ipv4/tcp_keepalive_intvl
echo 3 > /proc/sys/net/ipv4/tcp_keepalive_probes
```

## Quick Reconnect
When disconnected, just run:
```bash
/ide
```
Or use the reconnect command in VS Code (F1 → "Remote-SSH: Connect to Host")