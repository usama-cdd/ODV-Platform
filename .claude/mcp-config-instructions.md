# Cloudflare MCP Setup Instructions

## ✅ Verified Configuration
- **Token:** Valid and active (ID: 96443e73829912aeb6036d9b81bb0062)
- **Account ID:** f1218bcf6b96e735b7c4fa0ce0d68851
- **Domain:** opendoorvalet.com (Zone ID: 62178e42314a78349439122eabfe189b)

---

## 🚀 Next Step: Configure LOCAL Claude Code

**IMPORTANT:** This must be done on your **LOCAL machine** (not RunPod), where you run Claude Code desktop app.

### Step 1: Create MCP Config File

On your **local machine** (Mac/Windows/Linux where Claude Code runs):

```bash
# Create config directory if it doesn't exist
mkdir -p ~/.config/claude-code

# Create config file
cat > ~/.config/claude-code/config.json << 'EOF'
{
  "mcpServers": {
    "cloudflare": {
      "command": "npx",
      "args": ["-y", "@cloudflare/mcp-server-cloudflare"],
      "env": {
        "CLOUDFLARE_API_TOKEN": "FePw8doN8hhED1B8AAwZ3h8R7YgrlUU6_fNjVN_z",
        "CLOUDFLARE_ACCOUNT_ID": "f1218bcf6b96e735b7c4fa0ce0d68851"
      }
    }
  }
}
EOF
```

### Step 2: Restart Claude Code

```bash
# Kill current Claude Code session
pkill -f claude-code

# Or just quit the app and reopen
```

### Step 3: Verify MCP Connection

In Claude Code, ask:
```
"Using Cloudflare MCP, list my Workers"
```

If working, Claude will query your Cloudflare account directly!

---

## 📋 What You Can Do Now

Once MCP is configured, you can ask Claude Code to:

### Voice AI Edge Deployment
```
"Using Cloudflare MCP, deploy a Worker that proxies voice requests to RunPod AI at localhost:80"
```
**Result:** Voice AI edge function at `https://voice-ai.opendoorvalet.workers.dev`

### DNS Management
```
"Using Cloudflare MCP, create a DNS record: ai.opendoorvalet.com → 213.192.2.88"
```
**Result:** Public domain for RunPod AI service

### Analytics Monitoring
```
"Using Cloudflare MCP, show me Workers analytics for the last 24 hours"
```
**Result:** Traffic stats, error rates, response times

### Cloudflare Tunnel Setup
```
"Using Cloudflare MCP, set up a tunnel for RunPod AI service"
```
**Result:** Auto-reconnecting HTTPS tunnel (replaces SSH tunnel)

---

## 🎯 Recommended First Use Case

**Deploy Voice AI Edge Worker** to save $4,068/year:

```javascript
// Ask Claude Code:
"Using Cloudflare MCP, create a Worker that:
1. Accepts POST /voice with {transcription, userId}
2. Forwards to RunPod AI at http://localhost:80/voice via SSH tunnel
3. Caches frequent commands in Workers KV for <10ms responses
4. Returns result to GSEAT Pro app"
```

This moves voice AI to Cloudflare's edge (global CDN) while keeping Nemotron backend on RunPod.

**Cost savings:**
- Current: $360/month RunPod GPU (24/7)
- After: $5/month Workers + $16/month RunPod (8hr/week for training)
- **Savings: $4,068/year**

---

## 🔐 Security Notes

- Token stored in `~/.config/claude-code/config.json` (local only)
- **Never commit to git** (already in `.gitignore`)
- Token expires: Check dashboard periodically
- Rotate every 90 days for security

---

## 🐛 Troubleshooting

### MCP not showing up in Claude Code
```bash
# Check Claude Code logs
tail -f ~/.claude-code/logs/mcp.log

# Common fix: Install npx globally
npm install -g npx
```

### "Permission denied" errors
- Go to https://dash.cloudflare.com/profile/api-tokens
- Click your token → Edit
- Add missing permissions (Workers:Edit, Account:Read, etc.)

---

**Next:** Copy the config to your local machine and restart Claude Code!
