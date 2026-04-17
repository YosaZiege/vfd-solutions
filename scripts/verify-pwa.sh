#!/bin/bash

# PWA Verification Script for Vercel Deployment
# Run this after deployment completes

echo "🔍 Verifying PWA Configuration on Vercel..."
echo ""

DOMAIN1="https://mouvement-doc-plateform.vercel.app"
DOMAIN2="https://ocpvfds.vercel.app"

# Function to test URL
test_url() {
    local url=$1
    local description=$2
    
    echo -n "Testing $description... "
    status=$(curl -s -o /dev/null -w "%{http_code}" "$url")
    
    if [ "$status" -eq 200 ]; then
        echo "✅ OK ($status)"
        return 0
    else
        echo "❌ FAILED ($status)"
        return 1
    fi
}

echo "📍 Testing Primary Domain: $DOMAIN1"
echo "----------------------------------------"
test_url "$DOMAIN1/manifest.json" "Manifest"
test_url "$DOMAIN1/sw.js" "Service Worker"
test_url "$DOMAIN1/icon-192x192.png" "Icon 192x192"
test_url "$DOMAIN1/icon-512x512.png" "Icon 512x512"
test_url "$DOMAIN1/apple-touch-icon.png" "Apple Touch Icon"
test_url "$DOMAIN1/offline" "Offline Page"
echo ""

echo "📍 Testing Secondary Domain: $DOMAIN2"
echo "----------------------------------------"
test_url "$DOMAIN2/manifest.json" "Manifest"
test_url "$DOMAIN2/sw.js" "Service Worker"
test_url "$DOMAIN2/icon-192x192.png" "Icon 192x192"
test_url "$DOMAIN2/icon-512x512.png" "Icon 512x512"
test_url "$DOMAIN2/apple-touch-icon.png" "Apple Touch Icon"
test_url "$DOMAIN2/offline" "Offline Page"
echo ""

echo "🔎 Checking Service Worker Content..."
echo "----------------------------------------"
if curl -s "$DOMAIN2/sw.js" | grep -q "vfd-solutions-v2"; then
    echo "✅ Service Worker version is v2 (latest)"
else
    echo "⚠️  Service Worker might be cached (old version)"
fi
echo ""

echo "🔎 Checking Manifest Content..."
echo "----------------------------------------"
if curl -s "$DOMAIN2/manifest.json" | grep -q "VFD Solutions"; then
    echo "✅ Manifest has correct name"
else
    echo "❌ Manifest name might be incorrect"
fi

if curl -s "$DOMAIN2/manifest.json" | grep -q "source=pwa"; then
    echo "✅ Manifest has PWA tracking parameter"
else
    echo "❌ Manifest missing PWA tracking"
fi
echo ""

echo "📋 Next Steps:"
echo "----------------------------------------"
echo "1. Visit: $DOMAIN2"
echo "2. Open Chrome DevTools (F12)"
echo "3. Go to Application tab → Manifest"
echo "4. Go to Application tab → Service Workers"
echo "5. Look for install prompt (⊕ icon in address bar)"
echo "6. Test offline mode in Network tab"
echo ""
echo "📱 Mobile Testing:"
echo "----------------------------------------"
echo "Android: Menu → Add to Home screen"
echo "iOS: Share → Add to Home Screen"
echo ""
echo "✨ Done! Your PWA should now work on Vercel."
