#!/usr/bin/env node
/**
 * Test AI Endpoints Connectivity
 * Quick diagnostic script to check if DigitalOcean AI Brain is accessible
 */

const endpoints = [
  { name: 'HTTPS Primary', url: 'https://ai.opendoorvalet.com/voice' },
  { name: 'HTTP Fallback', url: 'http://147.182.141.200:8000/api/voice/query' },
  { name: 'Local Dev', url: 'http://localhost:8000/api/voice/query' },
];

async function testEndpoint(endpoint) {
  console.log(`\n🔍 Testing: ${endpoint.name}`);
  console.log(`   URL: ${endpoint.url}`);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(endpoint.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: 'test connection',
        userId: 'test-user',
        context: {
          interface: 'diagnostic',
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.ok) {
      console.log(`   ✅ Status: ${response.status} - ACCESSIBLE`);
      try {
        const data = await response.json();
        console.log(`   📦 Response: ${JSON.stringify(data).substring(0, 100)}...`);
      } catch (e) {
        console.log(`   ⚠️  Response not JSON`);
      }
      return true;
    } else {
      console.log(`   ❌ Status: ${response.status} - ${response.statusText}`);
      return false;
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      console.log(`   ⏱️  TIMEOUT (>5s) - Endpoint unreachable`);
    } else if (error.message.includes('fetch')) {
      console.log(`   ❌ Network Error: ${error.message}`);
    } else {
      console.log(`   ❌ Error: ${error.message}`);
    }
    return false;
  }
}

async function main() {
  console.log('🚀 ODV Platform - AI Endpoints Diagnostic');
  console.log('==========================================\n');

  const results = [];

  for (const endpoint of endpoints) {
    const success = await testEndpoint(endpoint);
    results.push({ ...endpoint, success });
  }

  console.log('\n\n📊 SUMMARY');
  console.log('==========================================');

  const working = results.filter(r => r.success);
  const failing = results.filter(r => !r.success);

  console.log(`✅ Working: ${working.length}/${results.length}`);
  working.forEach(r => console.log(`   - ${r.name}`));

  if (failing.length > 0) {
    console.log(`\n❌ Failing: ${failing.length}/${results.length}`);
    failing.forEach(r => console.log(`   - ${r.name}`));
  }

  console.log('\n==========================================');

  if (working.length === 0) {
    console.log('\n⚠️  WARNING: All endpoints are unreachable!');
    console.log('   Possible causes:');
    console.log('   1. DigitalOcean droplet is down');
    console.log('   2. Network connectivity issues');
    console.log('   3. Firewall blocking requests');
    console.log('   4. Service not running on droplet');
    console.log('\n💡 Solutions:');
    console.log('   - Check droplet status: doctl compute droplet list');
    console.log('   - SSH to droplet: ssh root@147.182.141.200');
    console.log('   - Check service: pm2 status');
    console.log('   - App will use OFFLINE MODE with pattern matching');
  } else {
    console.log('\n✅ System operational! At least one endpoint is working.');
  }
}

main();
